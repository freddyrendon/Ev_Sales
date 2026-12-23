import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from './store.js';

test('store notifies subscribers only when something changes', () => {
    const store = createStore({ year: 0, metric: 'total' });
    const calls = [];
    store.subscribe((state, changed) => calls.push([state.year, state.metric, [...changed]]));
    store.set({ year: 1 });
    store.set({ year: 1 });
    store.set({ year: 2, metric: 'perCapita' });
    assert.deepEqual(calls, [[1, 'total', ['year']], [2, 'perCapita', ['year', 'metric']]]);
    assert.equal(store.get().year, 2);
});
