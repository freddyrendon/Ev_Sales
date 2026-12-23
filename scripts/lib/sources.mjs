// Pure parsing helpers for the three public data sources.
// No network or file access here, so everything is unit-testable.

export const STATE_NAMES = {
    AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
    CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia',
    FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
    IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
    ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
    MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada',
    NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
    NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
    PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota',
    TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
    WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

export function parseCsvLine(line) {
    const fields = [];
    let field = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quoted) {
            if (ch === '"' && line[i + 1] === '"') { field += '"'; i++; }
            else if (ch === '"') quoted = false;
            else field += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ',') { fields.push(field); field = ''; }
        else field += ch;
    }
    fields.push(field);
    return fields;
}

const UPPER_MAKES = new Set(['BMW', 'GMC', 'MINI', 'VW', 'BYD', 'RAM']);
const UPPER_WORDS = new Set(['EV', 'EUV', 'PHEV', 'BEV', 'EQ', 'GT', 'XC', 'AWD', 'SUV', 'HEV']);

const titleWord = (word) => word
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : part))
    .join('-');

function tidyModelWord(word, make) {
    const upper = word.toUpperCase();
    if (make === 'BMW' && /^I[X\d]/.test(upper)) return 'i' + upper.slice(1);
    if (upper === 'E-TRON') return 'e-tron';
    if (/\d/.test(word) || UPPER_WORDS.has(upper)) return upper;
    return titleWord(word);
}

export function tidyName(make, model) {
    const makeUpper = make.trim().toUpperCase();
    const makeTidy = UPPER_MAKES.has(makeUpper) ? makeUpper : makeUpper.split(/\s+/).map(titleWord).join(' ');
    // some states tag the drivetrain onto the model: "RAV4 PRIME (PHEV)"
    const modelTidy = model.replace(/\((?:phev|bev|ev|hev)\)/gi, ' ').trim().split(/\s+/).filter(Boolean)
        .map((word) => tidyModelWord(word, makeUpper)).join(' ');
    return `${makeTidy} ${modelTidy}`.trim();
}

const isoDate = (month, day, year) =>
    `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

// Feed an Atlas EV Hub registration CSV one line at a time (header first).
export function createAtlasAggregator() {
    const counts = new Map();
    let cols = null;
    let asOf = null;

    return {
        addLine(line) {
            if (!line.trim()) return;
            const fields = parseCsvLine(line);
            if (!cols) {
                const at = (name) => fields.findIndex((f) => f.trim().toLowerCase() === name);
                cols = {
                    make: at('vehicle make'), model: at('vehicle model'), count: at('vehicle count'),
                    snapshot: at('dmv snapshot (date)'), latest: at('latest dmv snapshot flag'),
                };
                const missing = Object.entries(cols).filter(([, i]) => i < 0).map(([k]) => k);
                if (missing.length) throw new Error(`CSV is missing columns: ${missing.join(', ')}`);
                return;
            }
            if ((fields[cols.latest] || '').trim().toLowerCase() !== 'true') return;
            const make = (fields[cols.make] || '').trim();
            const model = (fields[cols.model] || '').trim();
            if (!make || !model) return;
            const count = Number(fields[cols.count]);
            if (!Number.isFinite(count) || count <= 0) return;
            const name = tidyName(make, model);
            counts.set(name, (counts.get(name) || 0) + count);
            if (!asOf) {
                const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(fields[cols.snapshot] || '');
                if (m) asOf = isoDate(m[1], m[2], m[3]);
            }
        },
        result() {
            return { counts, asOf };
        },
    };
}

export function topModels(counts, n = 3) {
    return [...counts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
        .slice(0, n);
}

export function findAtlasLinks(html) {
    const links = {};
    const re = /href="([^"]*\/([A-Z]{2})_EV_Registrations[^"]*\.csv)"/g;
    let m;
    while ((m = re.exec(html))) {
        if (!STATE_NAMES[m[2]]) continue;
        links[m[2]] = new URL(m[1], 'https://www.atlasevhub.com').href;
    }
    return links;
}

// Plug-in vehicles per state: the Electric (EV) and Plug-In Hybrid (PHEV)
// columns added together, to match the model data, which includes both.
export function parseAfdcTotals(html) {
    const totals = {};
    const known = new Set(Object.values(STATE_NAMES));
    const re = /headers="state">\s*([^<]+?)\s*<\/td>\s*<td headers="Electric">\s*([\d,]+)\s*<\/td>(?:\s*<td headers="PHEV">\s*([\d,]+)\s*<\/td>)?/g;
    const num = (text) => Number((text || '0').replace(/,/g, ''));
    let m;
    while ((m = re.exec(html))) {
        if (known.has(m[1])) totals[m[1]] = num(m[2]) + num(m[3]);
    }
    return totals;
}
