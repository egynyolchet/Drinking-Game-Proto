// Room state for one party. No DOM here: loaded by index.html and by test.js.
//
// The host's browser keeps the only real copy of the room. Every action, the host's own included,
// goes through apply(): it checks the message, who sent it and whether the game allows it right now,
// then changes the room. Guests only ever see publicState(). The one-phone mode uses the same code,
// with every action coming from that one phone.

// game.js's top-level consts are globals in the browser but not properties of window, so name them directly
const G = typeof module !== 'undefined' ? require('./game.js')
  : { CATEGORIES, BUNTETES, normSettings, settingsError, newGame, nextCard, peekPlayer, mergeCustom, nameError };

const REACTIONS = ['🥂', '😂', '🔥', '💀', '👏'];
const READ_MS = 10000;       // a punishment stays up this long before "Következő" works
const DOUBLE_TAP_MS = 800;   // a second "next" within this time is a double tap, not a new card
const REACTION_MS = 800;     // one reaction per player per this time
const AWAY_MS = 60000;       // shown as "reconnecting" (amber) for this long, then "offline" (red)
const MAX_CUSTOM_PER_PLAYER = 20;
const MAX_RULES = 20;
const TIMER_PRESETS = [15, 30, 60];

function blankStats() {
  return { cardsDrawn: 0, accepted: 0, skipped: 0, punishments: 0, mostLikelyWins: 0, reactionsSent: 0 };
}

function createRoom({ mode = 'online', code = null, players, settings = {}, custom = [] }) {
  const room = {
    v: 3, mode, code, settings: G.normSettings(settings),
    players: players.map((p, i) => ({ id: p.id, name: p.name, host: i === 0, online: true, offlineSince: 0 })),
    kicked: [], custom: {}, game: null, view: null, prevView: null, seq: 0,
    rules: [], vote: null, timer: null, paused: false, pausedAt: 0, lockUntil: 0, dealtAt: 0,
    stats: {}, lastReaction: {},
  };
  room.custom[room.players[0].id] = custom;
  for (const p of room.players) room.stats[p.name] = blankStats();
  return room;
}

const isStr = (v, max) => typeof v === 'string' && v.length <= max;

// Shape check for every message type. What the sender may do is checked later, in apply().
function checkMessage(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.type !== 'string') return 'Hibás üzenet.';
  switch (m.type) {
    case 'join': return isStr(m.id, 40) && /^[A-Za-z0-9_-]{6,40}$/.test(m.id) && isStr(m.name, 40) ? '' : 'Hibás csatlakozás.';
    case 'leave': case 'next': case 'skip': case 'reveal': case 'start': case 'force': case 'undo': case 'reset': return '';
    case 'vote': return isStr(m.target, 40) ? '' : 'Hibás szavazat.';
    case 'reaction': return REACTIONS.includes(m.emoji) ? '' : 'Ilyen reakció nincs.';
    case 'dismissRule': return Number.isInteger(m.id) ? '' : 'Hibás szabály.';
    case 'kick': return isStr(m.name, 40) ? '' : 'Hibás név.';
    case 'pause': return typeof m.on === 'boolean' ? '' : 'Hibás szünet.';
    case 'settings': return m.settings && typeof m.settings === 'object' ? '' : 'Hibás beállítás.';
    case 'customCards':
      return Array.isArray(m.cards) && m.cards.length <= MAX_CUSTOM_PER_PLAYER ? '' : `Legfeljebb ${MAX_CUSTOM_PER_PLAYER} saját kártyád lehet.`;
    case 'timer':
      return ['start', 'pause', 'reset'].includes(m.action) &&
        (m.secs === undefined || (Number.isInteger(m.secs) && m.secs >= 5 && m.secs <= 600)) ? '' : 'Hibás időzítő.';
    default: return 'Ismeretlen üzenet.';
  }
}

// A custom card typed by someone: returns { card } or { error }. Text is shown with textContent only.
function cleanCustomCard(c) {
  if (!c || typeof c !== 'object') return { error: 'Hibás kártya.' };
  const text = typeof c.text === 'string' ? c.text.trim().replace(/\s+/g, ' ') : '';
  if (text.length < 5) return { error: 'A kártya szövege legalább 5 karakter legyen.' };
  if (text.length > 160) return { error: 'A kártya szövege legfeljebb 160 karakter lehet.' };
  if (/[\u0000-\u001f\u007f<>]/.test(text)) return { error: 'A szövegben nem lehet < vagy > jel.' };
  if (/[{}]/.test(text.replaceAll('{player}', '').replaceAll('{other}', ''))) return { error: 'Csak a {player} és az {other} jelölő használható.' };
  if (!G.CATEGORIES.includes(c.type)) return { error: 'Válassz kategóriát.' };
  const id = isStr(c.id, 40) && /^[A-Za-z0-9_:-]+$/.test(c.id) ? c.id : 'c' + Math.random().toString(36).slice(2, 10);
  return { card: { id, text, type: c.type, personal: c.personal === true || text.includes('{player}') } };
}

function allCustom(room) { return Object.values(room.custom).flat(); }
function onlineNames(room) { return room.players.filter(p => p.online).map(p => p.name); }
function stat(room, name) { return room.stats[name] || (room.stats[name] = blankStats()); }

function deal(room, now) {
  const c = G.nextCard(room.game);
  room.view = { ...c, seq: ++room.seq };
  room.dealtAt = now; room.lockUntil = 0; room.prevView = null; room.timer = null; room.vote = null;
  if (c.optional) stat(room, c.player).cardsDrawn++;
  if (c.type === 'szabaly') {
    room.rules.push({ id: room.seq, text: c.text });
    if (room.rules.length > MAX_RULES) room.rules.shift();
  }
  const voters = onlineNames(room);
  if (c.type === 'legvaloszinubb' && room.mode === 'online' && voters.length >= 2) {
    room.vote = { seq: room.seq, options: voters, votes: {}, revealed: false, result: null };
  }
}

function reveal(room) {
  const v = room.vote;
  const tally = Object.fromEntries(v.options.map(n => [n, 0]));
  for (const t of Object.values(v.votes)) if (t in tally) tally[t]++;
  const max = Math.max(0, ...Object.values(tally));
  const winners = max ? v.options.filter(n => tally[n] === max) : [];
  for (const w of winners) stat(room, w).mostLikelyWins++;
  v.revealed = true;
  v.result = { tally, winners, max };
}

// Everyone still here has voted: show the result without waiting for the host.
function voteCheck(room) {
  const v = room.vote;
  if (!v || v.revealed) return;
  const voters = onlineNames(room);
  if (voters.length && voters.every(n => n in v.votes)) reveal(room);
}

// The player whose card is up has gone: a card for everyone moves to the next person in line,
// anything else (their own card, their punishment) is replaced by the next card.
function afterDeparture(room, name, now) {
  voteCheck(room);
  if (!room.game || !room.view || room.view.player !== name) return;
  if (room.view.group && !room.view.punished) room.view = { ...room.view, player: G.peekPlayer(room.game) };
  else deal(room, now);
}

function removePlayer(room, p, now) {
  room.players = room.players.filter(x => x !== p);
  if (room.game) {
    room.game.players = room.game.players.filter(n => n !== p.name);
    room.game.away = room.game.away.filter(n => n !== p.name);
  }
  if (room.vote && !room.vote.revealed) {
    delete room.vote.votes[p.name];
    room.vote.options = room.vote.options.filter(n => n !== p.name);
  }
  afterDeparture(room, p.name, now);
}

// Called by the host's network code when a guest's connection opens or drops.
function setOnline(room, id, online, now) {
  const p = room.players.find(x => x.id === id);
  if (!p || p.online === online) return;
  p.online = online;
  p.offlineSince = online ? 0 : now;
  if (room.game) {
    room.game.away = room.game.away.filter(n => n !== p.name);
    if (!online) room.game.away.push(p.name);
  }
  if (!online) afterDeparture(room, p.name, now);
}

function apply(room, msg, from, now = Date.now()) {
  const bad = checkMessage(msg);
  if (bad) return { error: bad };
  const me = room.players.find(p => p.id === from);
  if (msg.type !== 'join' && !me) return { error: 'Nem vagy a szobában.' };
  const host = !!me && (me.host || room.mode === 'local');
  const view = room.view;
  const onTurn = !!(me && view && (room.mode === 'local' || view.player === me.name));
  const effects = [];
  const fail = error => ({ error });

  switch (msg.type) {
    case 'join': {
      if (room.kicked.includes(msg.id)) return fail('A házigazda kitett a szobából.');
      const known = room.players.find(p => p.id === msg.id);
      if (known) { setOnline(room, known.id, true, now); break; } // back after a refresh or a lost connection
      const err = G.nameError(room.players.map(p => p.name), msg.name);
      if (err) return fail(err);
      const name = msg.name.trim();
      room.players.push({ id: msg.id, name, host: false, online: true, offlineSince: 0 });
      stat(room, name);
      if (room.game) room.game.players.push(name); // late joiners get the next free place in the order
      break;
    }
    case 'leave':
      if (me.host) return fail('A házigazda a menüből tudja bezárni a szobát.');
      removePlayer(room, me, now);
      break;
    case 'kick': {
      if (!host) return fail('Csak a házigazda tehet ki valakit.');
      const p = room.players.find(x => x.name === msg.name);
      if (!p || p.host) return fail('Őt nem lehet kitenni.');
      room.kicked.push(p.id);
      effects.push({ type: 'kick', id: p.id });
      removePlayer(room, p, now);
      break;
    }
    case 'settings': {
      if (!host) return fail('Csak a házigazda állíthatja a paklit.');
      if (room.game) return fail('Játék közben nem lehet a paklit állítani.');
      const s = G.normSettings(msg.settings);
      const err = G.settingsError(s);
      if (err) return fail(err);
      room.settings = s;
      break;
    }
    case 'start': {
      if (!host) return fail('Csak a házigazda indíthatja a játékot.');
      if (room.game) return fail('A játék már megy.');
      const names = room.players.map(p => p.name);
      if (onlineNames(room).length < 2) return fail('Legalább 2 játékos kell.');
      room.game = G.newGame(names, room.settings, allCustom(room));
      room.game.away = room.players.filter(p => !p.online).map(p => p.name);
      deal(room, now);
      break;
    }
    case 'next': {
      if (!room.game || !view) return fail('Még nem indult el a játék.');
      if (room.paused) return fail('Szünet van.');
      if (!onTurn) return fail('Nem te következel.');
      if (room.vote && !room.vote.revealed) { reveal(room); break; } // first tap shows the vote result
      if (view.punished && now < room.lockUntil) return fail('Előbb olvassuk el a büntetést.');
      if (now - room.dealtAt < DOUBLE_TAP_MS) return fail('Egyszerre csak egy kártya.');
      if (view.optional && !view.punished) stat(room, view.player).accepted++;
      deal(room, now);
      break;
    }
    case 'skip': {
      if (!room.game || !view) return fail('Még nem indult el a játék.');
      if (room.paused) return fail('Szünet van.');
      if (!onTurn) return fail('Nem te következel.');
      if (!view.optional || view.punished) return fail('Ezt a kártyát nem lehet kihagyni.');
      const st = stat(room, view.player);
      st.skipped++; st.punishments++;
      room.prevView = view;
      room.view = { ...view, label: 'Büntetés', text: G.BUNTETES[Math.floor(Math.random() * G.BUNTETES.length)], optional: false, punished: true };
      room.lockUntil = now + READ_MS;
      room.timer = null;
      break;
    }
    case 'undo': {
      if (!host) return fail('Csak a házigazda vonhat vissza.');
      if (!room.prevView || !view || !view.punished) return fail('Nincs mit visszavonni.');
      const st = stat(room, view.player);
      st.skipped--; st.punishments--;
      room.view = room.prevView; room.prevView = null; room.lockUntil = 0;
      break;
    }
    case 'force':
      if (!host) return fail('Csak a házigazda léptethet tovább.');
      if (!room.game) return fail('Még nem indult el a játék.');
      if (room.paused) return fail('Szünet van.');
      deal(room, now);
      break;
    case 'vote': {
      const v = room.vote;
      if (!v || v.revealed) return fail('Most nincs szavazás.');
      if (!me.online) return fail('Nem vagy online.');
      if (!v.options.includes(msg.target)) return fail('Rá nem lehet szavazni.');
      v.votes[me.name] = msg.target;
      voteCheck(room);
      break;
    }
    case 'reveal':
      if (!room.vote || room.vote.revealed) return fail('Most nincs szavazás.');
      if (!host && !onTurn) return fail('Az eredményt a házigazda vagy a soron lévő mutatja meg.');
      reveal(room);
      break;
    case 'reaction': {
      if (now - (room.lastReaction[me.name] || 0) < REACTION_MS) return fail('Lassabban a reakciókkal!');
      room.lastReaction[me.name] = now;
      stat(room, me.name).reactionsSent++;
      effects.push({ type: 'reaction', name: me.name, emoji: msg.emoji });
      break;
    }
    case 'dismissRule':
      if (!host) return fail('Szabályt csak a házigazda vehet le.');
      if (!room.rules.some(r => r.id === msg.id)) return fail('Ez a szabály már nincs érvényben.');
      room.rules = room.rules.filter(r => r.id !== msg.id);
      break;
    case 'customCards': {
      const cards = [];
      for (const c of msg.cards) {
        const r = cleanCustomCard(c);
        if (r.error) return fail(r.error);
        // ids carry their author, so two phones can't overwrite each other's cards
        cards.push({ ...r.card, id: from.slice(0, 8) + ':' + r.card.id.split(':').pop() });
      }
      room.custom[from] = cards;
      if (room.game) G.mergeCustom(room.game, allCustom(room));
      break;
    }
    case 'timer': {
      if (!room.game || !view || view.type !== 'feladat' || view.punished) return fail('Ehhez a kártyához nincs időzítő.');
      if (!onTurn && !host) return fail('Az időzítőt az indítja, aki épp soron van.');
      if (room.paused) return fail('Szünet van.');
      const t = room.timer;
      if (msg.action === 'reset') room.timer = null;
      else if (msg.action === 'pause') { if (t && t.running) { t.left = Math.max(0, t.endsAt - now); t.running = false; } }
      else if (t && !t.running && t.left > 0 && msg.secs === undefined) { t.running = true; t.endsAt = now + t.left; }
      else {
        const ms = (msg.secs || view.timerSecs || 30) * 1000;
        room.timer = { seq: view.seq, duration: ms, left: ms, endsAt: now + ms, running: true };
      }
      break;
    }
    case 'pause': {
      if (!host) return fail('Szünetet csak a házigazda tarthat.');
      if (msg.on === room.paused) break;
      room.paused = msg.on;
      const t = room.timer;
      if (msg.on) {
        room.pausedAt = now;
        if (t && t.running) { t.left = Math.max(0, t.endsAt - now); t.running = false; }
      } else if (room.lockUntil) room.lockUntil += now - room.pausedAt; // the reading time doesn't run during a break
      break;
    }
    case 'reset':
      if (!host) return fail('Új játékot csak a házigazda indíthat.');
      Object.assign(room, { game: null, view: null, prevView: null, rules: [], vote: null, timer: null, paused: false, lockUntil: 0 });
      for (const p of room.players) room.stats[p.name] = blankStats();
      break;
  }
  return { effects };
}

// What every phone sees. Player ids stay on the host: they are what proves a returning guest is the same person.
function publicState(room, now, forId) {
  const me = room.players.find(p => p.id === forId);
  const v = room.vote, t = room.timer;
  return {
    type: 'state', code: room.code, mode: room.mode, settings: room.settings,
    players: room.players.map(p => ({
      name: p.name, host: p.host,
      status: p.online ? 'online' : now - p.offlineSince < AWAY_MS ? 'away' : 'offline',
    })),
    me: me ? me.name : null, amHost: !!(me && me.host),
    started: !!room.game,
    deckLeft: room.game ? room.game.deck.length : 0, deckSize: room.game ? room.game.deckSize : 0,
    view: room.view, rules: room.rules,
    vote: v && { seq: v.seq, options: v.options, voted: Object.keys(v.votes), mine: (me && v.votes[me.name]) || null,
                 total: onlineNames(room).length, revealed: v.revealed, result: v.result },
    timer: t && { seq: t.seq, duration: t.duration, running: t.running, left: t.running ? Math.max(0, t.endsAt - now) : t.left },
    lockLeft: Math.max(0, room.lockUntil - (room.paused ? room.pausedAt : now)),
    paused: room.paused, canUndo: !!room.prevView,
    stats: room.stats, customCount: allCustom(room).length,
  };
}

// The awards after midnight; a tie names everyone who shares first place, nobody wins with 0.
const AWARDS = [
  { key: 'accepted', title: 'A legbátrabb', unit: 'vállalt kártya' },
  { key: 'punishments', title: 'A legtöbbet büntetett', unit: 'büntetés' },
  { key: 'mostLikelyWins', title: 'A szavazatok királya', unit: 'megnyert szavazás' },
];
function awards(stats) {
  return AWARDS.map(a => {
    const max = Math.max(0, ...Object.values(stats).map(s => s[a.key]));
    const names = max ? Object.keys(stats).filter(n => stats[n][a.key] === max) : [];
    return { ...a, value: max, names };
  });
}

// Session restore: the host keeps the whole room; after a reload everyone else counts as offline until they reconnect.
function restoreRoom(json, now) {
  const room = JSON.parse(json);
  if (!room || room.v !== 3 || !Array.isArray(room.players)) throw new Error('old room');
  if (room.mode === 'online') for (const p of room.players) if (!p.host) setOnline(room, p.id, false, now);
  return room;
}

if (typeof module !== 'undefined') module.exports = {
  REACTIONS, READ_MS, DOUBLE_TAP_MS, REACTION_MS, MAX_CUSTOM_PER_PLAYER, TIMER_PRESETS,
  blankStats, createRoom, checkMessage, cleanCustomCard, apply, setOnline, publicState, awards, restoreRoom, allCustom,
};
