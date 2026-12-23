import test from 'node:test';
import assert from 'node:assert/strict';
import {
    valueFor, rankStates, nationalTotal, growthPercent, formatValue, formatCompact,
    nextYearIndex, evsPerPort, phevShare,
} from './metrics.js';

const states = {
    Alpha: { ev: [10, 30], phev: [10, 10], population: [1000, 2000], ports: 8 },
    Beta: { ev: [50, 60], phev: [0, 0], population: [100000, 100000] },
    Gamma: { ev: [10, 30], phev: [10, 10] },
    Empty: {},
};

test('valueFor returns totals and per-1,000 figures', () => {
    assert.equal(valueFor(states.Alpha, 1, 'total'), 40);
    assert.equal(valueFor(states.Alpha, 1, 'perCapita'), 20);
    assert.equal(valueFor(states.Alpha, 0, 'perCapita'), 20);
});

test('valueFor is null when something is missing', () => {
    assert.equal(valueFor(states.Gamma, 1, 'perCapita'), null);
    assert.equal(valueFor(states.Empty, 0, 'total'), null);
    assert.equal(valueFor(undefined, 0, 'total'), null);
    assert.equal(valueFor(states.Alpha, 5, 'total'), null);
    assert.equal(valueFor({ ev: [1], phev: [1], population: [0] }, 0, 'perCapita'), null);
});

test('rankStates sorts descending, ties by name, missing last', () => {
    const ranked = rankStates(states, 1, 'total');
    assert.deepEqual(ranked.map((r) => r.name), ['Beta', 'Alpha', 'Gamma', 'Empty']);
    assert.deepEqual(ranked.map((r) => r.rank), [1, 2, 3, null]);
    assert.deepEqual(rankStates(states, 1, 'perCapita').map((r) => r.name), ['Alpha', 'Beta', 'Empty', 'Gamma']);
});

test('nationalTotal ignores states without data', () => {
    assert.equal(nationalTotal(states, 0), 20 + 50 + 20);
});

test('growthPercent compares two years', () => {
    assert.equal(growthPercent(states.Alpha, 0, 1), 100);
    assert.equal(growthPercent(states.Empty, 0, 1), null);
    assert.equal(growthPercent({ ev: [0, 5], phev: [0, 0] }, 0, 1), null);
});

test('formatters never print NaN or undefined', () => {
    assert.equal(formatValue(293500, 'total'), '293,500');
    assert.equal(formatValue(36.94, 'perCapita'), '36.9');
    assert.equal(formatValue(null, 'total'), '—');
    assert.equal(formatValue(NaN, 'perCapita'), '—');
    assert.equal(formatCompact(7454800), '7.5M');
    assert.equal(formatCompact(293500), '294K');
    assert.equal(formatCompact(950), '950');
    assert.equal(formatCompact(null), '—');
});

test('nextYearIndex advances and stops at the end', () => {
    assert.equal(nextYearIndex(0, 3), 1);
    assert.equal(nextYearIndex(2, 3), null);
});

test('evsPerPort and phevShare', () => {
    assert.equal(evsPerPort(states.Alpha, 1), 5);
    assert.equal(evsPerPort(states.Beta, 1), null);
    assert.equal(phevShare(states.Alpha, 1), 25);
    assert.equal(phevShare(states.Empty, 0), null);
});
