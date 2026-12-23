// Pulls EV registration data from public sources and writes data/state-evs.json.
//   npm run refresh-data
// Sources:
//   - US DOE Alternative Fuels Data Center: plug-in vehicle counts for every state
//     and year, plus charging ports per state
//   - US Census Bureau: state population estimates
//   - Atlas EV Hub: make/model registrations for the states that publish them
//   - Washington State DOL open data API: make/model registrations for Washington
import { readFile, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import {
    STATE_NAMES, createAtlasAggregator, findAtlasLinks, parseAfdcYear, parseCensusPopulation,
    parseStationPorts, tidyMake, tidyName, topModels,
} from './lib/sources.mjs';
import { mergeStateData } from './lib/merge.mjs';

const OUT_FILE = fileURLToPath(new URL('../data/state-evs.json', import.meta.url));
const ATLAS_PAGE = 'https://www.atlasevhub.com/materials/state-ev-registration-data/';
const AFDC_PAGE = 'https://afdc.energy.gov/vehicle-registration';
const STATIONS_PAGE = 'https://afdc.energy.gov/stations/states';
const CENSUS_BASE = 'https://www2.census.gov/programs-surveys/popest/datasets';
const FIRST_YEAR = 2016;
const TOP_MODELS = 10;
const TOP_MAKES = 6;
const WA_API = 'https://data.wa.gov/resource/f6w7-q2d2.json';
const HEADERS = { 'User-Agent': 'ev-sales-data-refresh' };
const today = new Date().toISOString().slice(0, 10);

async function get(url) {
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return res;
}

// Every year AFDC publishes, oldest first. Stops at the first gap after data starts.
async function fetchHistory() {
    const thisYear = new Date().getFullYear();
    const years = [];
    const perYear = [];
    for (let year = FIRST_YEAR; year <= thisYear; year++) {
        const res = await fetch(`${AFDC_PAGE}?year=${year}`, { headers: HEADERS });
        // 404 means "not published (yet)"; anything else is a real failure
        if (res.status === 404) {
            if (years.length) break;
            continue;
        }
        if (!res.ok) throw new Error(`${year}: ${res.status} ${res.statusText}`);
        const table = parseAfdcYear(await res.text());
        if (Object.keys(table).length < 51) throw new Error(`${year}: table is missing states`);
        years.push(year);
        perYear.push(table);
    }
    if (years.length === 0) throw new Error('no year returned a full table');
    const byState = {};
    for (const name of Object.keys(perYear[0])) {
        byState[name] = {
            ev: perYear.map((table) => table[name].ev),
            phev: perYear.map((table) => table[name].phev),
        };
    }
    return { years, byState };
}

// The file name carries its vintage; take the newest one that exists.
async function fetchPopulation() {
    const thisYear = new Date().getFullYear();
    for (let vintage = thisYear; vintage >= 2023; vintage--) {
        const url = `${CENSUS_BASE}/2020-${vintage}/state/totals/NST-EST${vintage}-ALLDATA.csv`;
        const res = await fetch(url, { headers: HEADERS });
        if (!res.ok) continue;
        const population = parseCensusPopulation(await res.text());
        if (Object.keys(population.states).length >= 51) return population;
    }
    throw new Error('no population file found');
}

async function fetchPorts() {
    const ports = parseStationPorts(await (await get(STATIONS_PAGE)).text());
    if (Object.keys(ports).length < 51) throw new Error('station table is missing states');
    return ports;
}

const modelSummary = (counts, makes, total, source, asOf) => ({
    source,
    asOf,
    total,
    top: topModels(counts, TOP_MODELS),
    makes: topModels(makes, TOP_MAKES),
});

async function fetchAtlasState(url) {
    const res = await get(url);
    const aggregator = createAtlasAggregator();
    const lines = createInterface({ input: Readable.fromWeb(res.body), crlfDelay: Infinity });
    for await (const line of lines) aggregator.addLine(line);
    const { counts, makes, total, asOf } = aggregator.result();
    if (counts.size === 0) throw new Error('no latest-snapshot rows found');
    return modelSummary(counts, makes, total, 'Atlas EV Hub', asOf || today);
}

async function fetchWashington() {
    const query = new URLSearchParams({
        $select: 'make,model,count(*) as n', $group: 'make,model', $order: 'n DESC', $limit: '5000',
    });
    const rows = await (await get(`${WA_API}?${query}`)).json();
    const counts = new Map();
    const makes = new Map();
    let total = 0;
    for (const row of rows) {
        if (!row.make || !row.model) continue;
        const count = Number(row.n);
        const name = tidyName(row.make, row.model);
        const make = tidyMake(row.make);
        counts.set(name, (counts.get(name) || 0) + count);
        makes.set(make, (makes.get(make) || 0) + count);
        total += count;
    }
    if (counts.size === 0) throw new Error('API returned no rows');
    return modelSummary(counts, makes, total, 'Washington State DOL', today);
}

async function runLimited(jobs, limit) {
    const queue = [...jobs];
    await Promise.all(Array.from({ length: limit }, async () => {
        while (queue.length) await queue.shift()();
    }));
}

async function main() {
    let previous = null;
    try {
        previous = JSON.parse(await readFile(OUT_FILE, 'utf8'));
    } catch { /* first run */ }

    const optional = async (label, task) => {
        try {
            const value = await task();
            console.log(`ok      ${label}`);
            return value;
        } catch (err) {
            console.log(`FAILED  ${label}: ${err.message}`);
            return null;
        }
    };

    let history = await optional('DOE registrations by year', fetchHistory);
    if (history && previous && previous.years && history.years.length < previous.years.length) {
        console.log(`FAILED  DOE registrations by year: only ${history.years.length} years found, had ${previous.years.length}; keeping previous`);
        history = null;
    }
    if (!history && !previous) {
        console.error('No registration data and no previous data file; nothing written.');
        process.exit(1);
    }
    const population = await optional('Census population', fetchPopulation);
    const ports = await optional('DOE charging ports', fetchPorts);

    const models = {};
    const failures = [];
    const record = (name, label) => async (task) => {
        try {
            models[name] = await task();
            console.log(`ok      ${label}: ${models[name].top.slice(0, 3).map((m) => m.name).join(', ')}`);
        } catch (err) {
            failures.push(name);
            console.log(`FAILED  ${label}: ${err.message}`);
        }
    };

    let links = {};
    try {
        links = findAtlasLinks(await (await get(ATLAS_PAGE)).text());
    } catch (err) {
        console.log(`FAILED  Atlas EV Hub link list: ${err.message}`);
        // every state that had Atlas data before keeps it
        for (const [name, entry] of Object.entries((previous && previous.states) || {})) {
            if (entry.models && entry.models.source === 'Atlas EV Hub') failures.push(name);
        }
    }
    delete links.WA; // Washington comes from the state's own live API

    const jobs = Object.entries(links).map(([code, url]) => () =>
        record(STATE_NAMES[code], `${STATE_NAMES[code]} (Atlas)`)(() => fetchAtlasState(url)));
    jobs.push(() => record('Washington', 'Washington (state API)')(fetchWashington));
    await runLimited(jobs, 4);

    // A state that had model data before but is no longer listed keeps its old entry.
    for (const [name, entry] of Object.entries((previous && previous.states) || {})) {
        if (entry.models && !models[name] && !failures.includes(name)) failures.push(name);
    }

    const data = mergeStateData({ previous, history, population, ports, models, failures, today });
    await writeFile(OUT_FILE, JSON.stringify(data, null, 2) + '\n');
    const withModels = Object.values(data.states).filter((s) => s.models).length;
    console.log(`\nWrote ${OUT_FILE}: ${Object.keys(data.states).length} states, ${data.years[0]}-${data.years.at(-1)}, ${withModels} with model data.`);
    if (failures.length) console.log(`Kept previous model data for: ${failures.join(', ')}`);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
