import test from 'node:test';
import assert from 'node:assert/strict';
import { alignPopulation, mergeStateData } from './merge.mjs';

const waModels = { source: 'Washington State DOL', asOf: '2026-12-23', total: 9, top: [{ name: 'Tesla Model Y', count: 9 }], makes: [{ name: 'Tesla', count: 9 }] };
const oldTx = {
    ev: [1, 2], phev: [1, 1], population: [10, 11], ports: 5,
    models: { source: 'Atlas EV Hub', asOf: '2026-01-01', total: 4, top: [{ name: 'Tesla Model 3', count: 4 }], makes: [] },
};
const history = {
    years: [2019, 2020, 2021],
    byState: {
        Washington: { ev: [1, 2, 3], phev: [1, 1, 1] },
        Texas: { ev: [4, 5, 6], phev: [2, 2, 2] },
        Ohio: { ev: [7, 8, 9], phev: [3, 3, 3] },
    },
};
const population = { years: [2020, 2021], states: { Washington: [100, 110], Texas: [200, 210], Ohio: [300, 310] } };

test('alignPopulation pads early years with the first estimate and late years with the last', () => {
    assert.deepEqual(alignPopulation([2018, 2019, 2020, 2021, 2022], [2020, 2021], [100, 110]), [100, 100, 100, 110, 110]);
});

test('mergeStateData builds the file shape', () => {
    const out = mergeStateData({
        previous: { years: [2019, 2020], states: { Texas: oldTx } },
        history, population, ports: { Washington: 50, Texas: 60 },
        models: { Washington: waModels }, failures: ['Texas'], today: '2026-12-23',
    });
    assert.equal(out.generatedAt, '2026-12-23');
    assert.deepEqual(out.years, [2019, 2020, 2021]);
    assert.deepEqual(out.states.Washington, {
        ev: [1, 2, 3], phev: [1, 1, 1], population: [100, 100, 110], ports: 50, models: waModels,
    });
    // failed model source: previous models survive, everything else is fresh
    assert.deepEqual(out.states.Texas.models, oldTx.models);
    assert.deepEqual(out.states.Texas.ev, [4, 5, 6]);
    assert.equal(out.states.Texas.ports, 60);
    // totals only, and no ports published for it
    assert.deepEqual(out.states.Ohio, { ev: [7, 8, 9], phev: [3, 3, 3], population: [300, 300, 310] });
});

test('mergeStateData keeps previous population and ports when those sources fail', () => {
    const previous = { years: [2019, 2020, 2021], states: { Texas: { ...oldTx, population: [10, 11, 12] } } };
    const out = mergeStateData({ previous, history, population: null, ports: null, models: {}, failures: [], today: 't' });
    assert.deepEqual(out.states.Texas.population, [10, 11, 12]);
    assert.equal(out.states.Texas.ports, 5);
    assert.equal(out.states.Ohio.population, undefined);
});

test('mergeStateData keeps the previous history when the history source fails', () => {
    const previous = { years: [2019, 2020], states: { Texas: oldTx } };
    const out = mergeStateData({ previous, history: null, population, ports: null, models: {}, failures: ['Texas'], today: 't' });
    assert.deepEqual(out.years, [2019, 2020]);
    assert.deepEqual(out.states.Texas.ev, [1, 2]);
    assert.deepEqual(out.states.Texas.population, [200, 200]);
    assert.deepEqual(out.states.Texas.models, oldTx.models);
});

test('mergeStateData stretches previous population when history gains a year and the census fails', () => {
    const previous = { years: [2019, 2020], states: { Texas: oldTx } };
    const out = mergeStateData({ previous, history, population: null, ports: null, models: {}, failures: [], today: 't' });
    assert.deepEqual(out.states.Texas.population, [10, 11, 11]);
});
