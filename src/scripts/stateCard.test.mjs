import test from 'node:test';
import assert from 'node:assert/strict';
import { cardHtml, cardPosition } from './stateCard.js';

const washington = {
    year: 2025,
    metric: 'total',
    total: 293500,
    perCapita: 36.71,
    rank: 4,
    models: [
        { name: 'Tesla Model Y', count: 68361 },
        { name: 'Tesla Model 3', count: 39264 },
        { name: 'Nissan Leaf', count: 13306 },
        { name: 'Hyundai Ioniq 5', count: 9000 },
    ],
};

test('cardHtml shows both figures, the year, rank and the top three models', () => {
    const html = cardHtml('Washington', washington);
    assert.match(html, /Washington/);
    assert.match(html, /#4/);
    assert.match(html, /293,500/);
    assert.match(html, /36\.7/);
    assert.match(html, /2025/);
    assert.match(html, /Tesla Model Y[\s\S]*68,361[\s\S]*Tesla Model 3[\s\S]*39,264[\s\S]*Nissan Leaf/);
    assert.doesNotMatch(html, /Ioniq/);
    assert.match(html, /width:\s*100%/);
    assert.match(html, /width:\s*57%/);
    assert.match(html, /Click for details/);
    assert.doesNotMatch(html, /sold|sales/i);
});

test('cardHtml leads with the selected metric', () => {
    const total = cardHtml('Washington', washington);
    const perCapita = cardHtml('Washington', { ...washington, metric: 'perCapita' });
    assert.ok(total.indexOf('293,500') < total.indexOf('36.7'));
    assert.ok(perCapita.indexOf('36.7') < perCapita.indexOf('293,500'));
});

test('cardHtml handles a state with a total but no model data', () => {
    const html = cardHtml('Ohio', { year: 2025, metric: 'total', total: 50400, perCapita: null, rank: 20 });
    assert.match(html, /50,400/);
    assert.match(html, /Model breakdown not published/);
    assert.doesNotMatch(html, /NaN|undefined|null/);
});

test('cardHtml handles a state with no data at all', () => {
    const html = cardHtml('Puerto Rico', { year: 2025, metric: 'total', total: null, perCapita: null, rank: null });
    assert.match(html, /Puerto Rico/);
    assert.match(html, /No data/);
    assert.doesNotMatch(html, /NaN|undefined|null|#/);
});

test('cardHtml escapes text', () => {
    const html = cardHtml('<b>X</b>', {
        year: 1, metric: 'total', total: 1, perCapita: 1, rank: 1, models: [{ name: 'A & <i>B</i>', count: 1 }],
    });
    assert.doesNotMatch(html, /<b>X<\/b>|<i>B<\/i>/);
    assert.match(html, /&lt;b&gt;X/);
    assert.match(html, /A &amp; &lt;i&gt;B/);
});

test('cardPosition sits right of and below the cursor by default', () => {
    assert.deepEqual(
        cardPosition({ x: 100, y: 100 }, { w: 280, h: 200 }, { w: 1440, h: 900 }),
        { left: 116, top: 116 },
    );
});

test('cardPosition flips at the right and bottom edges', () => {
    assert.deepEqual(
        cardPosition({ x: 1400, y: 100 }, { w: 280, h: 200 }, { w: 1440, h: 900 }),
        { left: 1400 - 16 - 280, top: 116 },
    );
    assert.deepEqual(
        cardPosition({ x: 100, y: 850 }, { w: 280, h: 200 }, { w: 1440, h: 900 }),
        { left: 116, top: 850 - 16 - 200 },
    );
});

test('cardPosition never goes off the top-left on a tiny screen', () => {
    const pos = cardPosition({ x: 200, y: 100 }, { w: 280, h: 200 }, { w: 320, h: 250 });
    assert.ok(pos.left >= 0 && pos.top >= 0);
});
