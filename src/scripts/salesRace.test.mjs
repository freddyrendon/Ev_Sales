import test from 'node:test';
import assert from 'node:assert/strict';
import { raceFrames } from './salesRace.js';

test('raceFrames accumulates sales per model, one frame per year, sorted', () => {
    const rows = [
        'year,vehicle,sales',
        '2011,Chevy Volt,7',
        '2011,Nissan Leaf,9',
        '2012,Chevy Volt,23',
        '2012,Tesla Model S,2',
        '2012,Bad Row,abc',
        '',
    ];
    assert.deepEqual(raceFrames(rows), [
        { year: 2011, bars: [{ name: 'Nissan Leaf', value: 9 }, { name: 'Chevy Volt', value: 7 }] },
        { year: 2012, bars: [{ name: 'Chevy Volt', value: 30 }, { name: 'Nissan Leaf', value: 9 }, { name: 'Tesla Model S', value: 2 }] },
    ]);
});
