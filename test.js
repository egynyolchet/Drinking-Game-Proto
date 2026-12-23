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

// ================= v3.0 =================
const G = require('./game.js');
const P = require('./party.js');
const count = list => list.reduce((o, c) => ((o[c.type] = (o[c.type] || 0) + 1), o), {});

// exact card counts: 118 normal in five categories, 120 spicy
assert.strictEqual(CARDS.length, 118);
assert.deepStrictEqual(count(CARDS), { soha: 24, legvaloszinubb: 24, feladat: 28, szabaly: 20, evek: 22 });
assert.strictEqual(SPICY_CARDS.length, 120);
assert.strictEqual(new Set(ALL.map(c => c.id)).size, ALL.length, 'card ids are unique');

// zero repeats until the deck runs out, then a fresh shuffle
{
  const g = G.newGame(['A', 'B'], { spicy: true });
  const size = g.deckSize, ids = [];
  for (let i = 0; i < size; i++) ids.push(G.nextCard(g).id);
  assert.strictEqual(new Set(ids).size, size, 'no card repeats within one deck');
  const after = G.nextCard(g);
  assert.ok(after.id && g.deckSize > 0 && after.deckLeft === g.deckSize - 1, 'reshuffled after the last card');
}

// category filters: only enabled categories are dealt; at least one must stay on
{
  const st = G.normSettings({ categories: { soha: false, legvaloszinubb: false, feladat: true, szabaly: false, evek: false } });
  const g = G.newGame(['A', 'B'], st);
  assert.strictEqual(g.deckSize, 28);
  for (let i = 0; i < 60; i++) assert.strictEqual(G.nextCard(g).type, 'feladat');
  assert.ok(G.settingsError(G.normSettings({ categories: Object.fromEntries(G.CATEGORIES.map(c => [c, false])) })));
  assert.strictEqual(G.settingsError(st), '');
}

// spicy mix: normál ≈ 25 %, vegyes ≈ 50 %, extra ≈ 80 % spicy; spicy off = no spicy cards at all
for (const [mix, share] of Object.entries(G.MIX_SPICY_SHARE)) {
  const pool = G.makePool(G.normSettings({ spicy: true, mix }));
  const got = pool.filter(c => c.spicy).length / pool.length;
  assert.ok(Math.abs(got - share) < 0.02, `${mix}: ${got}`);
}
assert.ok(!G.makePool(G.normSettings({ spicy: false, mix: 'extra' })).some(c => c.spicy));

// custom cards: {player}/{other} placeholders, merged into a running game, edits and deletes follow
{
  const custom = [{ id: 'x1', text: '{player} mondjon egy bókot {other} számára!', type: 'feladat', personal: true }];
  const g = G.newGame(['Anna', 'Bence'], {}, custom);
  assert.strictEqual(g.deckSize, 119);
  g.deck = g.deck.filter(c => !c.custom);                    // pretend it was already dealt this round
  G.mergeCustom(g, [...custom, { id: 'x2', text: 'Mindenki koccintson a házigazdára!', type: 'evek', personal: false }]);
  assert.ok(g.deck.some(c => c.id === 'x2') && !g.deck.some(c => c.id === 'x1'), 'only the new card is added');
  G.mergeCustom(g, [{ id: 'x2', text: 'Mindenki koccintson kétszer!', type: 'evek', personal: false }]);
  assert.strictEqual(g.deck.find(c => c.id === 'x2').text, 'Mindenki koccintson kétszer!', 'edits replace the card');
  G.mergeCustom(g, []);
  assert.ok(!g.deck.some(c => c.custom), 'deleted cards leave the deck');
  const t = G.newGame(['Anna', 'Bence'], {}, custom);
  t.deck = [G.customToCard(custom[0])];
  const c = G.nextCard(t);
  assert.strictEqual(c.text, 'Anna mondjon egy bókot Bence számára!');
  assert.ok(c.custom && c.optional);
}

// custom card validation: length, categories, placeholders, no markup characters
assert.ok(P.cleanCustomCard({ text: 'rövid', type: 'feladat' }).card);
assert.ok(P.cleanCustomCard({ text: 'abc', type: 'feladat' }).error);
assert.ok(P.cleanCustomCard({ text: 'x'.repeat(161), type: 'feladat' }).error);
assert.ok(P.cleanCustomCard({ text: '<img src=x onerror=alert(1)>', type: 'feladat' }).error);
assert.ok(P.cleanCustomCard({ text: 'Szia {valaki} hogy vagy?', type: 'feladat' }).error);
assert.ok(P.cleanCustomCard({ text: 'Jó szöveg itt', type: 'nincs' }).error);
assert.strictEqual(P.cleanCustomCard({ text: '{player} táncol', type: 'feladat' }).card.personal, true);

// water break: after every 25 cards, a card for everyone that uses up nobody's turn
{
  const g = Object.assign(G.newGame(['A', 'B'], { hydration: true }), {});
  g.deck = Array.from({ length: 60 }, () => personal[0]);
  const players = [];
  for (let i = 0; i < 25; i++) players.push(G.nextCard(g).player);
  const water = G.nextCard(g);
  assert.ok(water.type === 'viz' && water.group && water.text === G.HYDRATION_TEXT);
  assert.strictEqual(water.player, 'B', 'the next in line taps on');
  assert.strictEqual(G.nextCard(g).player, 'B', 'the water break used up nobody\'s turn');
  const off = G.newGame(['A', 'B']);
  for (let i = 0; i < 60; i++) assert.notStrictEqual(G.nextCard(off).type, 'viz');
}

// timer presets found in Feladat texts
assert.strictEqual(G.detectTimer('Ha 30 mp alatt nem sikerül, igyál.'), 30);
assert.strictEqual(G.detectTimer('beszélj egy percig rímekben'), 60);
assert.strictEqual(G.detectTimer('tarts egyperces beszédet'), 60);
assert.strictEqual(G.detectTimer('táncolj fél percig'), 30);
assert.strictEqual(G.detectTimer('2 perc alatt'), 120);
assert.strictEqual(G.detectTimer('mondd el a titkod'), null);

// the second player is never the one on turn, nor someone who is away
{
  const g = G.newGame(['A', 'B', 'C', 'D']);
  g.away = ['C'];
  for (let i = 0; i < 300; i++) {
    const c = G.nextCard(g);
    if (c.q !== undefined) { assert.notStrictEqual(c.q, c.player); assert.notStrictEqual(c.q, 'C'); }
    assert.notStrictEqual(c.player, 'C', 'away players are skipped');
  }
}

// ---- the room: host-side checks on every message ----
const T0 = 1000000;
function onlineRoom(names = ['Anna', 'Bence', 'Csilla']) {
  const room = P.createRoom({ mode: 'online', code: 'ABCD', players: [{ id: 'host-anna', name: names[0] }] });
  names.slice(1).forEach((n, i) => assert.ok(!P.apply(room, { type: 'join', id: 'guest-' + i + '-xyz', name: n }, null, T0).error));
  return room;
}
const idOf = (room, name) => room.players.find(p => p.name === name).id;
function startWith(room, deck) {
  assert.ok(!P.apply(room, { type: 'start' }, 'host-anna', T0).error);
  room.game.deck = deck.slice();                               // pop() deals from the end
  room.game.last = null; room.game.slot = 0;
  for (const n of Object.keys(room.stats)) room.stats[n] = P.blankStats(); // forget the random first card…
  room.rules = [];                                                          // …and any rule it pinned
  P.apply(room, { type: 'force' }, 'host-anna', T0 + 1000);
}
const pers = CARDS.filter(c => c.text.includes('{p}') && c.type !== 'feladat');
const legv = CARDS.find(c => c.type === 'legvaloszinubb');
const rule = CARDS.find(c => c.type === 'szabaly' && !c.text.includes('{p}'));

// joining: duplicate names, a full room, kicked players, reconnecting with the same id
{
  const room = onlineRoom();
  assert.strictEqual(P.apply(room, { type: 'join', id: 'guest-dup-123', name: ' anna ' }, null, T0).error, 'Ez a név már szerepel.');
  for (let i = 0; i < 7; i++) P.apply(room, { type: 'join', id: 'guest-more-' + i, name: 'J' + i }, null, T0);
  assert.strictEqual(room.players.length, 10);
  assert.strictEqual(P.apply(room, { type: 'join', id: 'guest-full-123', name: 'Tizenegy' }, null, T0).error, 'Legfeljebb 10 játékos lehet.');
  assert.ok(P.apply(room, { type: 'join', id: 'bad id!', name: 'X' }, null, T0).error, 'ids are checked');
  P.setOnline(room, idOf(room, 'Bence'), false, T0);
  assert.ok(!P.apply(room, { type: 'join', id: idOf(room, 'Bence'), name: 'Bence' }, null, T0).error, 'reconnect with the same id');
  assert.strictEqual(room.players.filter(p => p.name === 'Bence').length, 1);
  assert.ok(!P.apply(room, { type: 'kick', name: 'J0' }, 'host-anna', T0).error);
  assert.strictEqual(P.apply(room, { type: 'join', id: 'guest-more-0', name: 'J0' }, null, T0).error, 'A házigazda kitett a szobából.');
  assert.ok(P.apply(room, { type: 'kick', name: 'Csilla' }, idOf(room, 'Bence'), T0).error, 'only the host kicks');
  assert.ok(P.apply(room, { type: 'kick', name: 'Anna' }, 'host-anna', T0).error, 'the host cannot be kicked');
}

// turns: wrong turn rejected, double tap deals once, rotation across joins, leaves and reconnects
{
  const room = onlineRoom();
  startWith(room, pers.slice(0, 30));
  assert.strictEqual(room.view.player, 'Anna');
  assert.strictEqual(P.apply(room, { type: 'next' }, idOf(room, 'Bence'), T0 + 5000).error, 'Nem te következel.');
  assert.ok(!P.apply(room, { type: 'next' }, 'host-anna', T0 + 5000).error);
  assert.ok(P.apply(room, { type: 'next' }, idOf(room, 'Bence'), T0 + 5100).error, 'a double tap deals only one card');
  assert.strictEqual(room.view.player, 'Bence');
  P.apply(room, { type: 'next' }, idOf(room, 'Bence'), T0 + 6000);
  assert.strictEqual(room.view.player, 'Csilla');
  P.apply(room, { type: 'join', id: 'guest-late-123', name: 'Dani' }, null, T0);   // joins mid-game
  P.apply(room, { type: 'next' }, idOf(room, 'Csilla'), T0 + 7000);
  assert.strictEqual(room.view.player, 'Dani', 'the late joiner gets the next free place');
  P.setOnline(room, idOf(room, 'Dani'), false, T0 + 7100);                         // on-turn player drops
  assert.strictEqual(room.view.player, 'Anna', 'their turn moves on by itself');
  P.setOnline(room, idOf(room, 'Bence'), false, T0 + 7200);                        // Bence is away…
  P.apply(room, { type: 'next' }, 'host-anna', T0 + 8000);
  assert.strictEqual(room.view.player, 'Csilla', '…and is skipped');
  P.apply(room, { type: 'join', id: idOf(room, 'Bence'), name: 'Bence' }, null, T0 + 8100); // and back
  P.apply(room, { type: 'join', id: idOf(room, 'Dani'), name: 'Dani' }, null, T0 + 8100);
  P.apply(room, { type: 'next' }, idOf(room, 'Csilla'), T0 + 9000);
  assert.strictEqual(room.view.player, 'Dani', 'reconnected players keep their seat');
  P.apply(room, { type: 'leave' }, idOf(room, 'Dani'), T0 + 9100);                 // leaves for good
  assert.strictEqual(room.view.player, 'Anna');
  assert.ok(!room.game.players.includes('Dani'));
}

// a card for everyone keeps its turn and passes to the next in line if that person drops
{
  const room = onlineRoom();
  startWith(room, [pers[1], rule]);
  assert.ok(room.view.group && room.view.player === 'Anna');
  assert.deepStrictEqual(room.rules.map(r => r.text), [rule.text], 'rules until midnight are pinned');
  P.setOnline(room, 'host-anna', false, T0 + 2000);
  assert.ok(room.view.group && room.view.player === 'Bence' && room.view.id === rule.id, 'same card, next person taps on');
  P.setOnline(room, 'host-anna', true, T0 + 2100);
  assert.ok(P.apply(room, { type: 'dismissRule', id: room.rules[0].id }, idOf(room, 'Bence'), T0).error, 'only the host takes rules down');
  assert.ok(!P.apply(room, { type: 'dismissRule', id: room.rules[0].id }, 'host-anna', T0).error);
  assert.strictEqual(room.rules.length, 0);
}

// skip: punishment locked for 10 s (host-enforced), undo once, then normal turns
{
  const room = onlineRoom();
  startWith(room, pers.slice(0, 10));
  assert.ok(P.apply(room, { type: 'skip' }, idOf(room, 'Bence'), T0 + 2000).error, 'not their card');
  assert.ok(!P.apply(room, { type: 'skip' }, 'host-anna', T0 + 2000).error);
  assert.ok(room.view.punished && G.BUNTETES.includes(room.view.text));
  assert.strictEqual(P.apply(room, { type: 'next' }, 'host-anna', T0 + 9000).error, 'Előbb olvassuk el a büntetést.');
  assert.strictEqual(P.publicState(room, T0 + 9000, 'host-anna').lockLeft, 3000);
  assert.ok(!P.apply(room, { type: 'undo' }, 'host-anna', T0 + 9000).error);
  assert.ok(room.view.optional && !room.view.punished && room.stats.Anna.skipped === 0, 'undo puts the card back');
  assert.ok(P.apply(room, { type: 'undo' }, 'host-anna', T0 + 9000).error, 'undo works once');
  P.apply(room, { type: 'skip' }, 'host-anna', T0 + 10000);
  assert.ok(!P.apply(room, { type: 'next' }, 'host-anna', T0 + 20001).error, 'after 10 s the game goes on');
  assert.strictEqual(room.view.player, 'Bence');
  assert.ok(P.apply(room, { type: 'undo' }, 'host-anna', T0 + 20002).error, 'no undo after the next card');
}

// pause: nothing moves until the host resumes, and the reading time waits too
{
  const room = onlineRoom();
  startWith(room, pers.slice(0, 10));
  P.apply(room, { type: 'skip' }, 'host-anna', T0 + 2000);
  assert.ok(P.apply(room, { type: 'pause', on: true }, idOf(room, 'Bence'), T0 + 3000).error);
  P.apply(room, { type: 'pause', on: true }, 'host-anna', T0 + 3000);
  assert.strictEqual(P.apply(room, { type: 'next' }, 'host-anna', T0 + 30000).error, 'Szünet van.');
  P.apply(room, { type: 'pause', on: false }, 'host-anna', T0 + 60000);
  assert.strictEqual(P.publicState(room, T0 + 60000, 'host-anna').lockLeft, 9000, 'the lock waited during the break');
}

// votes on "Kinél a legvalószínűbb…": one winner, ties, someone leaving, early reveal
{
  const room = onlineRoom(['Anna', 'Bence', 'Csilla', 'Dani']);
  startWith(room, [legv]);
  assert.ok(room.vote && room.vote.options.length === 4);
  const vote = (name, target) => P.apply(room, { type: 'vote', target }, idOf(room, name), T0 + 3000);
  assert.ok(vote('Anna', 'Nobody').error, 'only players in the room');
  vote('Anna', 'Bence'); vote('Bence', 'Csilla'); vote('Csilla', 'Bence');
  assert.strictEqual(P.publicState(room, T0, idOf(room, 'Bence')).vote.mine, 'Csilla');
  assert.ok(!room.vote.revealed, 'waits for Dani');
  P.apply(room, { type: 'leave' }, idOf(room, 'Dani'), T0 + 4000);
  assert.ok(room.vote.revealed, 'Dani left: everyone still here has voted');
  assert.deepStrictEqual(room.vote.result.winners, ['Bence']);
  assert.strictEqual(room.stats.Bence.mostLikelyWins, 1);
  assert.ok(vote('Anna', 'Csilla').error, 'no votes after the result');
}
{
  const room = onlineRoom(['Anna', 'Bence', 'Csilla', 'Dani']);
  startWith(room, [pers[0], legv]);                            // a fixed next card, not a random one
  const vote = (name, target) => P.apply(room, { type: 'vote', target }, idOf(room, name), T0 + 3000);
  vote('Anna', 'Bence'); vote('Bence', 'Csilla');
  assert.ok(P.apply(room, { type: 'reveal' }, idOf(room, 'Dani'), T0).error, 'guests cannot reveal');
  assert.ok(!P.apply(room, { type: 'reveal' }, 'host-anna', T0).error, 'the host reveals early');
  assert.deepStrictEqual(room.vote.result.winners.sort(), ['Bence', 'Csilla'], 'a tie crowns both');
  assert.ok(!P.apply(room, { type: 'next' }, 'host-anna', T0 + 5000).error, 'the turn goes on after the vote');
  assert.strictEqual(room.vote, null);
}

// reactions: one per 800 ms per player, only the five emoji
{
  const room = onlineRoom();
  const r = (who, t, emoji = '🥂') => P.apply(room, { type: 'reaction', emoji }, idOf(room, who), t);
  assert.strictEqual(r('Bence', T0).effects[0].emoji, '🥂');
  assert.strictEqual(r('Bence', T0 + 500).error, 'Lassabban a reakciókkal!');
  assert.ok(!r('Csilla', T0 + 500).error, 'the limit is per player');
  assert.ok(!r('Bence', T0 + 800).error);
  assert.ok(r('Bence', T0 + 5000, '💩').error);
  assert.strictEqual(room.stats.Bence.reactionsSent, 2);
}

// message shapes: everything a guest sends is checked before anything else
for (const m of [null, 'next', [], { type: 'hack' }, { type: 'vote', target: 5 }, { type: 'timer', action: 'start', secs: 9999 },
                 { type: 'customCards', cards: Array(21).fill({}) }, { type: 'pause', on: 'igen' }, { type: 'dismissRule', id: '1' }]) {
  assert.ok(P.checkMessage(m), JSON.stringify(m));
}

// custom cards sent by a guest are cleaned, tagged with the author and merged into the game
{
  const room = onlineRoom();
  startWith(room, pers.slice(0, 5));
  const bence = idOf(room, 'Bence');
  assert.ok(P.apply(room, { type: 'customCards', cards: [{ text: '<b>x</b> hello', type: 'feladat' }] }, bence, T0).error);
  assert.ok(!P.apply(room, { type: 'customCards', cards: [{ id: 'k1', text: 'Mindenki igyon egy kortyot!', type: 'evek' }] }, bence, T0).error);
  assert.ok(room.game.deck.some(c => c.custom && c.text === 'Mindenki igyon egy kortyot!'));
  assert.strictEqual(P.publicState(room, T0, 'host-anna').customCount, 1);
}

// task timer: only for Feladat cards, run by the player on turn or the host
{
  const room = onlineRoom();
  const task = CARDS.find(c => c.type === 'feladat' && G.detectTimer(c.text) === 30);
  startWith(room, [task]);
  assert.strictEqual(room.view.timerSecs, 30);
  assert.ok(P.apply(room, { type: 'timer', action: 'start' }, idOf(room, 'Bence'), T0).error);
  P.apply(room, { type: 'timer', action: 'start' }, 'host-anna', T0);
  assert.strictEqual(P.publicState(room, T0 + 10000, 'host-anna').timer.left, 20000);
  P.apply(room, { type: 'timer', action: 'pause' }, 'host-anna', T0 + 10000);
  assert.strictEqual(P.publicState(room, T0 + 50000, 'host-anna').timer.left, 20000, 'paused');
  P.apply(room, { type: 'timer', action: 'start' }, 'host-anna', T0 + 50000);
  assert.strictEqual(P.publicState(room, T0 + 55000, 'host-anna').timer.left, 15000, 'resumed');
  P.apply(room, { type: 'timer', action: 'start', secs: 60 }, 'host-anna', T0 + 55000);
  assert.strictEqual(P.publicState(room, T0 + 55000, 'host-anna').timer.duration, 60000, 'a preset restarts it');
}

// public state never leaks the ids that let a guest take back their seat
{
  const room = onlineRoom();
  const json = JSON.stringify(P.publicState(room, T0, idOf(room, 'Bence')));
  for (const p of room.players) assert.ok(!json.includes(p.id), 'id leaked: ' + p.id);
}

// one-phone mode: the same rules, every action comes from the one phone
{
  const room = P.createRoom({ mode: 'local', players: ['Anna', 'Bence'].map((name, i) => ({ id: 'local-' + i, name })) });
  P.apply(room, { type: 'start' }, 'local-0', T0);
  room.game.deck = [legv, pers[0]]; room.game.last = null; room.game.slot = 0;
  P.apply(room, { type: 'force' }, 'local-0', T0 + 1000);
  assert.strictEqual(room.view.player, 'Anna');
  assert.ok(!P.apply(room, { type: 'next' }, 'local-0', T0 + 2000).error);
  assert.ok(room.view.type === 'legvaloszinubb' && !room.vote, 'no phone vote in one-phone mode');
}

// session restore: the host's room comes back with everyone else offline until they reconnect
{
  const room = onlineRoom();
  startWith(room, pers.slice(0, 5));
  const back = P.restoreRoom(JSON.stringify(room), T0 + 5000);
  assert.ok(back.players.filter(p => !p.host).every(p => !p.online));
  assert.strictEqual(back.view.player, 'Anna');
  P.apply(back, { type: 'join', id: idOf(back, 'Bence'), name: 'Bence' }, null, T0 + 6000);
  assert.ok(back.players.find(p => p.name === 'Bence').online);
  assert.throws(() => P.restoreRoom('{"v":2}', T0));
}

// stats and midnight awards
{
  const room = onlineRoom();
  startWith(room, pers.slice(0, 20));
  P.apply(room, { type: 'next' }, 'host-anna', T0 + 2000);                               // Anna accepts
  P.apply(room, { type: 'skip' }, idOf(room, 'Bence'), T0 + 3000);                       // Bence skips
  P.apply(room, { type: 'next' }, idOf(room, 'Bence'), T0 + 14000);
  P.apply(room, { type: 'next' }, idOf(room, 'Csilla'), T0 + 15000);                     // Csilla accepts
  const a = P.awards(room.stats);
  assert.deepStrictEqual(a.map(x => x.title), ['A legbátrabb', 'A legtöbbet büntetett', 'A szavazatok királya']);
  assert.deepStrictEqual(a[0].names.sort(), ['Anna', 'Csilla']);
  assert.deepStrictEqual(a[1].names, ['Bence']);
  assert.deepStrictEqual(a[2].names, [], 'nobody wins with zero');
  assert.strictEqual(room.stats.Anna.cardsDrawn, 2);
}

// midnight: ?teszt sets "midnight" 15 s after load; the countdown starts at 10 s and fires once
{
  const testEnd = T0 + 15000;
  let phase = 'idle', prev;
  const seen = [];
  for (let t = T0; t <= T0 + 20000; t += 250) {
    const ms = testEnd - t;
    const next = countdownStep(phase, prev, ms);
    if (next !== phase) seen.push(next + '@' + (t - T0));
    phase = next; prev = ms;
  }
  assert.deepStrictEqual(seen, ['counting@5000', 'done@15000']);
  assert.strictEqual(countdownText(10 * 86400000 + (7 * 3600 + 40 * 60 + 19) * 1000), '10 nap 07:40:19');
  assert.strictEqual(countdownText((7 * 3600 + 40 * 60 + 19) * 1000), '07:40:19');
}

console.log('ok');
