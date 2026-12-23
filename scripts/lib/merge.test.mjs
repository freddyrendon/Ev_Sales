import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeStateData } from './merge.mjs';

const wa = { topModels: [{ name: 'Tesla Model Y', count: 9 }], modelsSource: 'Washington State DOL', modelsAsOf: '2026-12-23' };
const oldTx = { totalEvs: 1, topModels: [{ name: 'Tesla Model 3', count: 4 }], modelsSource: 'Atlas EV Hub', modelsAsOf: '2026-01-01' };

test('mergeStateData builds the file shape', () => {
    const out = mergeStateData({
        previous: { states: { Texas: oldTx, Vermont: oldTx } },
        totals: { Washington: 100, Texas: 200, Ohio: 300, Vermont: 5 },
        totalsYear: 2024,
        models: { Washington: wa },
        failures: ['Texas'],
        today: '2026-12-23',
    });
    assert.equal(out.generatedAt, '2026-12-23');
    assert.equal(out.totalsYear, 2024);
    assert.deepEqual(out.states.Washington, { totalEvs: 100, ...wa });
    // failed source: previous model data survives, total is refreshed
    assert.deepEqual(out.states.Texas.topModels, oldTx.topModels);
    assert.equal(out.states.Texas.modelsAsOf, '2026-01-01');
    assert.equal(out.states.Texas.totalEvs, 200);
    // totals only
    assert.deepEqual(out.states.Ohio, { totalEvs: 300 });
    // not a failure and no new models: stale model data is not carried over
    assert.deepEqual(out.states.Vermont, { totalEvs: 5 });
});

test('mergeStateData keeps previous totals when the totals source failed', () => {
    const out = mergeStateData({
        previous: { totalsYear: 2023, states: { Ohio: { totalEvs: 7 } } },
        totals: null, totalsYear: null, models: {}, failures: [], today: '2026-12-23',
    });
    assert.equal(out.totalsYear, 2023);
    assert.deepEqual(out.states.Ohio, { totalEvs: 7 });
});
