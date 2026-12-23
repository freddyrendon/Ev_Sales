import test from 'node:test';
import assert from 'node:assert/strict';
import { cardHtml, cardPosition } from './stateCard.js';

const washington = {
    totalEvs: 191400,
    modelsSource: 'Washington State DOL',
    modelsAsOf: '2026-12-23',
    topModels: [
        { name: 'Tesla Model Y', count: 68361 },
        { name: 'Tesla Model 3', count: 39264 },
        { name: 'Nissan Leaf', count: 13306 },
    ],
};

test('cardHtml shows total and ranked models with scaled bars', () => {
    const html = cardHtml('Washington', washington);
    assert.match(html, /Washington/);
    assert.match(html, /191,400/);
    assert.match(html, /registered/);
    assert.match(html, /Tesla Model Y[\s\S]*68,361[\s\S]*Tesla Model 3[\s\S]*39,264[\s\S]*Nissan Leaf/);
    assert.match(html, /width:\s*100%/);
    assert.match(html, /width:\s*57%/);
    assert.match(html, /width:\s*19%/);
    assert.doesNotMatch(html, /sold|sales/i);
});

test('cardHtml handles a state with a total but no model data', () => {
    const html = cardHtml('Ohio', { totalEvs: 50400 });
    assert.match(html, /50,400/);
    assert.match(html, /Model breakdown not published/);
});

test('cardHtml handles a state with no entry at all', () => {
    const html = cardHtml('Puerto Rico', undefined);
    assert.match(html, /Puerto Rico/);
    assert.match(html, /No data/);
});

test('cardHtml escapes text', () => {
    const html = cardHtml('<b>X</b>', { totalEvs: 1, topModels: [{ name: 'A & <i>B</i>', count: 1 }] });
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

test('cardHtml labels the total with its year when given one', () => {
    assert.match(cardHtml('Ohio', { totalEvs: 50400 }, 2025), /registered · 2025/);
    assert.doesNotMatch(cardHtml('Ohio', { totalEvs: 50400 }), /·/);
});
