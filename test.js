const assert = require('node:assert');
const { CARDS, SPICY_CARDS, TYPE_LABELS, newGame, nextCard, msToMidnight, countdownStep, BUNTETES, nameError, countdownText } = require('./game.js');

assert.ok(CARDS.length >= 118, 'deck size ' + CARDS.length);
assert.ok(SPICY_CARDS.length >= 120, 'spicy deck size ' + SPICY_CARDS.length);
const ALL = [...CARDS, ...SPICY_CARDS]; // every rule on card text holds for spicy cards too
const seen = new Set();
for (const c of ALL) { const k = c.text.toLowerCase(); assert.ok(!seen.has(k), 'duplicate card: ' + c.text); seen.add(k); }
for (const c of ALL) assert.ok(TYPE_LABELS[c.type], 'no label for ' + c.type);

// personal cards only, so turn-order checks don't depend on where cards for everyone land in the shuffle
const personal = CARDS.filter(c => c.text.includes('{p}')), forAll = CARDS.find(c => !c.text.includes('{p}'));
const game = names => Object.assign(newGame(names), { deck: personal.slice() });
const s = game(['A', 'B', 'C']);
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
for (const c of ALL) assert.ok(!/\}-/.test(c.text), 'suffix on placeholder: ' + c.text);
// countdownStep(phase, prevMs, ms): midnight must not be missed if the tab slept through the last 10 s
assert.strictEqual(countdownStep('idle', undefined, Infinity), 'idle');   // opened on 1 Jan / any other day
assert.strictEqual(countdownStep('idle', 3600000, Infinity), 'done');     // slept from 23:00 past midnight
assert.strictEqual(countdownStep('idle', 20000, 15000), 'idle');
assert.strictEqual(countdownStep('idle', 20000, 9000), 'counting');
assert.strictEqual(countdownStep('counting', 500, Infinity), 'done');
assert.strictEqual(countdownStep('counting', 500, -200), 'done');         // ?teszt mode
assert.strictEqual(countdownStep('done', 500, Infinity), 'done');
// no suffix-free mimic card that reveals its target
assert.ok(!CARDS.some(c => c.text.includes('célpontod')));
// opt-out: offered only on cards naming the current player; the punishment replaces any built-in forfeit
const g = newGame(['Zorró', 'Xéna']);
for (let i = 0; i < 100; i++) {
  const c = nextCard(g);
  assert.strictEqual(c.optional, c.text.includes(c.player), c.text);
  assert.strictEqual(c.group, !c.optional, 'group = a card for everyone: ' + c.text);
}
assert.ok(BUNTETES.length >= 5);
assert.ok(!ALL.some(c => /vagy igyá|Ha nem mere|Ha nem megy/.test(c.text)), 'inline forfeit left');
// names: also the trust boundary for people joining online
assert.ok(nameError([], '   '));
assert.ok(nameError(['Anna'], ' anna '));
assert.ok(nameError(Array.from({ length: 10 }, (_, i) => 'J' + i), 'Új'));
assert.ok(nameError([], 'x'.repeat(21)));
assert.ok(nameError([], 42));
assert.strictEqual(nameError(['Anna'], 'Bence'), '');
// corner counter: time left until 2026.12.31 23:59:59 is over
assert.strictEqual(countdownText(10 * 86400000 + 3723000), '10 nap 01:02:03');
assert.strictEqual(countdownText(59000), '00:00:59');
assert.strictEqual(countdownText(1500), '00:00:02');   // matches the big 10 s countdown (rounds up)
assert.strictEqual(countdownText(0), 'Boldog új évet!');
assert.strictEqual(countdownText(-5000), 'Boldog új évet!');
// turns follow the players, not a counter: joining or leaving mid-game must not skip or repeat anyone
const draw = (s, k) => Array.from({ length: k }, () => nextCard(s).player);
let t = game(['A', 'B', 'C']);
draw(t, 4);                                   // A B C A
t.players.push('D');                          // D joins
assert.deepStrictEqual(draw(t, 2), ['B', 'C'], 'join must not give A a second turn');
t = game(['A', 'B', 'C']); draw(t, 2);     // A B
t.players.splice(0, 1);                       // A leaves
assert.deepStrictEqual(draw(t, 2), ['C', 'B'], 'someone leaving must not skip C');
t = game(['A', 'B', 'C']); draw(t, 2);     // A B
t.players.splice(1, 1);                       // B (on turn) leaves
assert.deepStrictEqual(draw(t, 2), ['C', 'A']);
t = game(['A', 'B', 'C']); draw(t, 3);     // A B C
t.players.splice(2, 1);                       // C (last in the list, on turn) leaves
assert.deepStrictEqual(draw(t, 2), ['A', 'B']);
// a card for everyone doesn't use up a turn: the player next in line still draws their own card
t = newGame(['A', 'B']); t.deck = [personal[0], forAll, personal[1]]; // pop() deals from the end
const [c1, c2, c3] = [nextCard(t), nextCard(t), nextCard(t)];
assert.deepStrictEqual([c1.player, c2.player, c2.group, c3.player], ['A', 'B', true, 'B']);
// spicy mode mixes the spicy cards in; the normal game never deals one
const plain = newGame(['A', 'B']), hot = newGame(['A', 'B'], true);
const dealt = (g, k) => Array.from({ length: k }, () => nextCard(g));
assert.ok(!dealt(plain, 400).some(c => c.spicy), 'spicy card in a normal game');
const hotCards = dealt(hot, 400);
assert.ok(hotCards.some(c => c.spicy) && hotCards.some(c => !c.spicy), 'spicy mode mixes both decks');
assert.ok(hotCards.filter(c => c.spicy).every(c => c.label.startsWith('🌶️')), 'spicy cards are marked');
for (const c of hotCards) assert.ok(!/undefined|\{/.test(c.text), c.text);
console.log('ok');
