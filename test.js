const assert = require('node:assert');
const { CARDS, TYPE_LABELS, newGame, nextCard, msToMidnight } = require('./game.js');

assert.ok(CARDS.length >= 55, 'deck size ' + CARDS.length);
for (const c of CARDS) assert.ok(TYPE_LABELS[c.type], 'no label for ' + c.type);

const s = newGame(['A', 'B', 'C']);
const order = [];
for (let i = 0; i < 200; i++) {
  const card = nextCard(s);
  order.push(card.player);
  assert.ok(!card.text.includes('{'), 'placeholder left: ' + card.text);
  if (card.q !== undefined) assert.notStrictEqual(card.q, card.player);
}
assert.deepStrictEqual(order.slice(0, 4), ['A', 'B', 'C', 'A']);

assert.strictEqual(msToMidnight(new Date(2026, 11, 31, 23, 59, 50)), 10000);
assert.strictEqual(msToMidnight(new Date(2027, 0, 1, 0, 0, 5)), Infinity);
assert.strictEqual(msToMidnight(new Date(2026, 11, 21)), Infinity);
for (const c of CARDS) assert.ok(!/\}-/.test(c.text), 'suffix on placeholder: ' + c.text);
console.log('ok');
