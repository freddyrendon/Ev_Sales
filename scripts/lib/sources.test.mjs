import test from 'node:test';
import assert from 'node:assert/strict';
import {
    parseCsvLine, tidyName, createAtlasAggregator, topModels,
    findAtlasLinks, parseAfdcTotals, STATE_NAMES,
} from './sources.mjs';

const HEADER = 'State,ZIP Code,Registration Date,Vehicle Make,Vehicle Model,Vehicle Model Year,Drivetrain Type,Vehicle GVWR Class,Vehicle GVWR Category,Vehicle Count,DMV Snapshot ID,DMV Snapshot (Date),Latest DMV Snapshot Flag';
const row = (make, model, count, flag, snap = 'DMV Snapshot (10/6/2026)') =>
    `"VT","05401","1/1/2026","${make}","${model}","2023","BEV","1","Light-Duty (Class 1-2A)",${count},9,"${snap}",${flag}`;

test('parseCsvLine keeps quoted commas and escaped quotes in one field', () => {
    assert.deepEqual(parseCsvLine('"VT","MODEL S, PLAID",3'), ['VT', 'MODEL S, PLAID', '3']);
    assert.deepEqual(parseCsvLine('a,"say ""hi""",'), ['a', 'say "hi"', '']);
});

test('tidyName produces readable names', () => {
    assert.equal(tidyName('TESLA', 'MODEL Y'), 'Tesla Model Y');
    assert.equal(tidyName('BMW', 'I3'), 'BMW i3');
    assert.equal(tidyName('VOLKSWAGEN', 'ID.4'), 'Volkswagen ID.4');
    assert.equal(tidyName('KIA', 'EV6'), 'Kia EV6');
    assert.equal(tidyName('FORD', 'F-150 LIGHTNING'), 'Ford F-150 Lightning');
    assert.equal(tidyName('Chevrolet', 'bolt ev'), 'Chevrolet Bolt EV');
    assert.equal(tidyName('TOYOTA', 'RAV4 PRIME'), 'Toyota RAV4 Prime');
    assert.equal(tidyName('NISSAN', ' Leaf '), 'Nissan Leaf');
    assert.equal(tidyName('TOYOTA', 'RAV4 PRIME (PHEV)'), 'Toyota RAV4 Prime');
    assert.equal(tidyName('Toyota', 'Prius Prime (phev)'), 'Toyota Prius Prime');
});

test('aggregator sums latest-snapshot rows and merges spelling variants', () => {
    const agg = createAtlasAggregator();
    agg.addLine(HEADER);
    agg.addLine(row('TESLA', 'MODEL Y', 5, 'True'));
    agg.addLine(row('Tesla', 'Model Y ', 2, 'TRUE'));
    agg.addLine(row('TESLA', 'MODEL Y', 100, 'False', 'DMV Snapshot (1/7/2020)'));
    agg.addLine(row('NISSAN', 'LEAF', 4, 'True'));
    agg.addLine('');
    const { counts, asOf } = agg.result();
    assert.equal(counts.get('Tesla Model Y'), 7);
    assert.equal(counts.get('Nissan Leaf'), 4);
    assert.equal(counts.size, 2);
    assert.equal(asOf, '2026-10-06');
});

test('aggregator skips rows with no make or model', () => {
    const agg = createAtlasAggregator();
    agg.addLine(HEADER);
    agg.addLine(row('', '', 9, 'True'));
    agg.addLine(row('TESLA', '', 9, 'True'));
    assert.equal(agg.result().counts.size, 0);
});

test('topModels sorts by count then name', () => {
    const counts = new Map([['B', 5], ['A', 5], ['C', 9], ['D', 1]]);
    assert.deepEqual(topModels(counts), [
        { name: 'C', count: 9 }, { name: 'A', count: 5 }, { name: 'B', count: 5 },
    ]);
});

test('findAtlasLinks maps state codes to absolute URLs', () => {
    const html = '<a href="/public/dmv/CO_EV_Registrations_12_2026.csv">x</a>'
        + '<a href="https://www.atlasevhub.com/public/dmv/NC_EV_Registrations.csv">y</a>'
        + '<a href="/other/file.csv">z</a>';
    assert.deepEqual(findAtlasLinks(html), {
        CO: 'https://www.atlasevhub.com/public/dmv/CO_EV_Registrations_12_2026.csv',
        NC: 'https://www.atlasevhub.com/public/dmv/NC_EV_Registrations.csv',
    });
});

test('parseAfdcTotals adds the Electric and PHEV columns per state', () => {
    const html = `<tr><td headers="state">California</td>
          <td headers="Electric">
            1,533,900
          </td>
          <td headers="PHEV"> 447,100 </td></tr>
        <tr><td headers="state">Ohio</td><td headers="Electric">50,400</td></tr>
        <tr><td headers="state">United States</td><td headers="Electric">4,503,700</td></tr>`;
    assert.deepEqual(parseAfdcTotals(html), { California: 1981000, Ohio: 50400 });
});

test('STATE_NAMES covers 50 states plus DC', () => {
    assert.equal(Object.keys(STATE_NAMES).length, 51);
    assert.equal(STATE_NAMES.DC, 'District of Columbia');
});
