// Szilveszteri ivós játék: screens, network and everything on the page.
// Game rules live in game.js and party.js; this file only shows the room and sends actions to it.
// Everything typed by people (names, custom cards, codes) is put on the page with textContent.
'use strict';

const $ = id => document.getElementById(id);

// Small safe DOM builder: text goes in as text nodes, never as HTML.
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'attrs') for (const [a, b] of Object.entries(v)) e.setAttribute(a, b);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e[k] = v;
  }
  for (const kid of kids) if (kid != null && kid !== false) e.append(kid);
  return e;
}

// localStorage / sessionStorage can throw (private mode, blocked storage): never let that break the game.
const store = {
  area(which) { return which === 'session' ? window.sessionStorage : window.localStorage; },
  get(k, fallback, which) { try { const v = this.area(which).getItem(k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
  getRaw(k, which) { try { return this.area(which).getItem(k); } catch (e) { return null; } },
  set(k, v, which) { try { this.area(which).setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* full or blocked */ } },
  del(k, which) { try { this.area(which).removeItem(k); } catch (e) { /* blocked */ } },
};

const JEWELS = ['#B8255A', '#0E7F7C', '#6B3FD0', '#B86E0E', '#2F67C4', '#A33A86', '#1F8A50', '#8F7410', '#8040A8', '#12748A'];
const MIX_LABEL = { normal: 'Normál', vegyes: 'Vegyes', extra: 'Extra Spicy' };
const MIX_HINT = { normal: 'Nagyjából minden negyedik kártya spicy.', vegyes: 'Fele-fele arányban.', extra: 'Öt kártyából négy spicy.' };
const SHORT_LABEL = { soha: 'Én még soha', legvaloszinubb: 'Kinél…', feladat: 'Feladat', szabaly: 'Szabály', evek: '2026 vs 2027' };
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L, O: they are easy to mix up with 1 and 0
const ROOM_PREFIX = 'szilveszteri-ivos-jatek-2027-';
const params = new URLSearchParams(location.search);
const peerArg = params.get('peer');
// shortcut: ?peer=host:port points at a self-run PeerServer (used for testing); default is the free public PeerJS server
const PEER_OPTS = peerArg ? { host: peerArg.split(':')[0], port: +peerArg.split(':')[1], path: '/', secure: false } : {};
// losing the PeerJS server only stops new people joining; phones already connected keep talking directly
const SERVER_LOST = ['network', 'disconnected', 'server-error', 'socket-error', 'socket-closed'];

function monogram(name) {
  const parts = String(name || '').trim().split(/[\s-]+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}
function nameColor(name) {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return JEWELS[h % JEWELS.length];
}
// in a room every player gets their own colour by seat; elsewhere the colour follows the name
function monoDot(name, list, cls = 'mono-dot sm') {
  const i = list ? list.indexOf(name) : -1;
  const d = el('span', { class: cls, text: monogram(name), attrs: { 'aria-hidden': 'true' } });
  d.style.background = i >= 0 ? JEWELS[i % JEWELS.length] : nameColor(name);
  return d;
}
function joinNames(list) {
  return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' és ' + list[list.length - 1];
}

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2800);
}
function banner(msg) { $('banner').textContent = msg || ''; $('banner').hidden = !msg; }
function announce(msg) { const a = $('announcer'); a.textContent = ''; setTimeout(() => { a.textContent = msg; }, 60); }
function newId() {
  const raw = window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 14);
  return raw.replace(/[^A-Za-z0-9_-]/g, '');
}

// ---------- state of this phone ----------
const app = {
  screen: 'landing',
  mode: null,          // null (no room) | 'online' | 'local'
  room: null,          // the real room: on the host and in one-phone mode only
  snap: null,          // what is on screen (publicState)
  myId: null, myName: null, isHost: false,
  net: null,           // { peer, conns } on the host, { peer, conn, code } on a guest
  settings: normSettings(store.get('szilveszter-pakli', {})),
  custom: [],
  localNames: store.get('szilveszter-nevek', ['', '']),
  accordionOpen: false,
  shownSeq: 0, lastPunish: null, lastReveal: null,
  lockEnd: 0, timer: null, timerDoneKey: null, lastReact: 0, suppressClick: 0,
};
app.custom = (store.get('szilveszter-sajat', []) || []).map(c => cleanCustomCard(c).card).filter(Boolean).slice(0, MAX_CUSTOM_PER_PLAYER);
if (!Array.isArray(app.localNames) || app.localNames.length < 2) app.localNames = ['', ''];
app.localNames = app.localNames.slice(0, 10).map(n => String(n || '').slice(0, 20));

// ---------- actions ----------
// Every action by this phone. On the host and on the one phone it runs here; a guest sends it to the host.
function act(msg) {
  Sound.unlock();
  if (!app.mode) return false;
  if (app.mode === 'online' && !app.isHost) {
    const c = app.net && app.net.conn;
    if (c && c.open) { c.send(msg); return true; }
    toast('Most nincs kapcsolat a házigazdával.');
    return false;
  }
  const r = apply(app.room, msg, app.myId, Date.now());
  if (r.error) { if (r.error !== 'Egyszerre csak egy kártya.') toast(r.error); return false; }
  commit(r.effects);
  return true;
}
// After the room changed: save it, run side effects, send it out, show it.
function commit(effects = []) {
  persistRoom();
  for (const e of effects) {
    if (e.type === 'reaction') { showReaction(e.name, e.emoji); sendAll({ type: 'reaction', name: e.name, emoji: e.emoji }); }
    if (e.type === 'kick') kickConn(e.id);
  }
  if (app.mode === 'online') broadcast();
  render(publicState(app.room, Date.now(), app.myId));
}

// ---------- session restore ----------
function saveSession() {
  if (!app.mode) return;
  const roomCode = app.mode === 'online' ? (app.isHost ? app.room && app.room.code : app.net && app.net.code) : null;
  store.set('szilveszter-session', { roomCode, playerId: app.myId, playerName: app.myName, isHost: app.isHost, mode: app.mode }, 'session');
}
function persistRoom() { if (app.room) store.set('szilveszter-room', JSON.stringify(app.room), 'session'); saveSession(); }
function clearSession() { store.del('szilveszter-session', 'session'); store.del('szilveszter-room', 'session'); }
function restoreSession() {
  const s = store.get('szilveszter-session', null, 'session');
  if (!s || typeof s !== 'object' || !s.mode || typeof s.playerId !== 'string') return false;
  app.myId = s.playerId; app.myName = String(s.playerName || '');
  if (s.mode === 'local' || s.isHost) {
    let room;
    try { room = restoreRoom(store.getRaw('szilveszter-room', 'session'), Date.now()); } catch (e) { clearSession(); return false; }
    if (s.mode === 'local') { app.mode = 'local'; app.isHost = true; app.room = room; commit(); return true; }
    banner('A szoba visszaállítása…');
    hostRoom(app.myName, room);
    return true;
  }
  if (typeof s.roomCode !== 'string' || !/^[A-Z]{4}$/.test(s.roomCode)) { clearSession(); return false; }
  banner('Visszacsatlakozás a szobához…');
  joinRoom(s.roomCode, app.myName, true);
  return true;
}

// ---------- network ----------
function randomCode() { return Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join(''); }
function safeSend(conn, m) { try { if (conn && conn.open) conn.send(m); } catch (e) { /* connection already gone */ } }
function closeNet() {
  const n = app.net;
  app.net = null;
  if (!n) return;
  clearTimeout(n.timer);
  try { n.peer.destroy(); } catch (e) { /* already closed */ }
}
function keepServer(peer) {
  peer.on('disconnected', () => setTimeout(() => {
    if (app.net && app.net.peer === peer && !peer.destroyed && peer.disconnected) peer.reconnect();
  }, 3000));
}
function noPeer(tab) {
  if (typeof Peer === 'function') return false;
  goHome('Az online játékhoz internet kell. Egy telefonon így is játszhattok.', tab);
  return true;
}
function setBusy(id, on) {
  const b = $(id);
  if (!b.dataset.label) b.dataset.label = b.textContent;
  b.disabled = on;
  b.textContent = on ? 'Kapcsolódás…' : b.dataset.label;
}

// Host: the room lives in this browser. `restored` is the room saved before a reload.
function hostRoom(name, restored, tries = 0) {
  if (noPeer('create')) return;
  closeNet();
  const code = restored ? restored.code : randomCode();
  const peer = new Peer(ROOM_PREFIX + code, PEER_OPTS);
  const net = app.net = { peer, conns: new Map(), connected: false };
  setBusy('create-btn', true);
  peer.on('open', () => {
    if (app.net !== net) return;
    net.connected = true;
    banner(''); setBusy('create-btn', false);
    app.mode = 'online'; app.isHost = true;
    if (restored) app.room = restored;
    else {
      app.room = createRoom({ mode: 'online', code, players: [{ id: app.myId, name }], settings: app.settings });
      apply(app.room, { type: 'customCards', cards: app.custom }, app.myId, Date.now());
    }
    commit();
  });
  peer.on('connection', conn => {
    conn.on('data', m => onGuestData(net, conn, m));
    conn.on('close', () => onGuestClose(net, conn));
    conn.on('error', () => {});
  });
  keepServer(peer);
  peer.on('error', e => {
    if (app.net !== net) return;
    if (net.connected && SERVER_LOST.includes(e.type)) return;
    if (e.type === 'unavailable-id') {
      // after a reload the server remembers the old page for a few seconds; a new room just tries another code
      if (restored && tries < 12) { setTimeout(() => { if (app.net === net) hostRoom(name, restored, tries + 1); }, 2500); return; }
      if (!restored && tries < 4) { hostRoom(name, null, tries + 1); return; }
      goHome(restored ? 'Nem sikerült visszaállítani a szobát. Hozz létre újat!' : 'Ez a kód foglalt, próbáld újra!', 'create');
      return;
    }
    goHome('Nem sikerült kapcsolódni (' + e.type + '). Egy telefonon így is játszhattok.', 'create');
  });
}
// Messages from guests are untrusted: apply() checks the shape, the sender and the game state.
function onGuestData(net, conn, msg) {
  if (app.net !== net || !app.room) return;
  if (msg && msg.type === 'join') {
    const r = apply(app.room, msg, null, Date.now());
    if (r.error) { safeSend(conn, { type: 'error', msg: r.error }); setTimeout(() => conn.close(), 400); return; }
    for (const [c, id] of net.conns) if (id === msg.id && c !== conn) { net.conns.delete(c); c.close(); } // same person, new connection
    net.conns.set(conn, msg.id);
    commit(r.effects);
    return;
  }
  const id = net.conns.get(conn);
  if (!id) return; // has to join first
  const r = apply(app.room, msg, id, Date.now());
  if (r.error) { if (r.error !== 'Egyszerre csak egy kártya.') safeSend(conn, { type: 'notice', msg: r.error }); return; }
  commit(r.effects);
}
function onGuestClose(net, conn) {
  if (app.net !== net) return;
  const id = net.conns.get(conn);
  if (!id) return;
  net.conns.delete(conn);
  if (app.room && app.room.players.some(p => p.id === id)) { setOnline(app.room, id, false, Date.now()); commit(); }
}
function broadcast() {
  if (!app.net || !app.net.conns) return;
  const now = Date.now();
  for (const [c, id] of app.net.conns) safeSend(c, publicState(app.room, now, id));
}
function sendAll(m) { if (app.net && app.net.conns) for (const c of app.net.conns.keys()) safeSend(c, m); }
function kickConn(id) {
  for (const [c, cid] of app.net.conns) {
    if (cid !== id) continue;
    safeSend(c, { type: 'kicked' });
    app.net.conns.delete(c);
    setTimeout(() => c.close(), 400);
  }
}

// Guest: connect to the host's page. `restoring` = this phone was in the room before a reload.
function joinRoom(code, name, restoring) {
  if (noPeer('join')) return;
  closeNet();
  const peer = new Peer(PEER_OPTS);
  const net = app.net = { peer, code, conn: null, connected: false, gotState: false, restoring, since: 0, timer: 0 };
  app.mode = 'online'; app.isHost = false; app.myName = name;
  saveSession();
  setBusy('join-btn', true);
  peer.on('open', () => { if (app.net === net) connectHost(net); });
  keepServer(peer);
  peer.on('error', e => {
    if (app.net !== net) return;
    if (e.type === 'peer-unavailable') {
      if (net.gotState || restoring) retryHost(net); // the host may be reloading
      else goHome('Nincs ilyen szoba.', 'join');
      return;
    }
    if (SERVER_LOST.includes(e.type) && (net.connected || net.since)) return;
    goHome('Nem sikerült kapcsolódni (' + e.type + '). Egy telefonon így is játszhattok.', 'join');
  });
}
function connectHost(net) {
  const conn = net.peer.connect(ROOM_PREFIX + net.code, { reliable: true });
  net.conn = conn;
  conn.on('open', () => {
    if (app.net !== net || net.conn !== conn) return;
    net.connected = true; net.since = 0;
    conn.send({ type: 'join', id: app.myId, name: app.myName });
    if (app.custom.length) conn.send({ type: 'customCards', cards: app.custom });
  });
  conn.on('data', m => { if (app.net === net) onHostData(net, m); });
  conn.on('close', () => { if (app.net === net && net.conn === conn) { net.connected = false; retryHost(net); } });
  conn.on('error', () => {});
}
// The connection to the host dropped (the host's phone slept or reloaded): keep trying for 45 seconds.
function retryHost(net) {
  if (!net.since) net.since = Date.now();
  banner(net.gotState ? 'Újrakapcsolódás a házigazdához…' : 'Kapcsolódás a szobához…');
  if (Date.now() - net.since > 45000) {
    goHome(net.gotState ? 'Megszakadt a kapcsolat a házigazdával.' : 'A szoba már nem elérhető.', 'join');
    return;
  }
  clearTimeout(net.timer);
  net.timer = setTimeout(() => {
    if (app.net !== net) return;
    if (net.peer.disconnected && !net.peer.destroyed) net.peer.reconnect();
    if (net.peer.open) connectHost(net); else retryHost(net);
  }, 2500);
}
function onHostData(net, m) {
  if (!m || typeof m !== 'object') return;
  switch (m.type) {
    case 'state':
      if (!Array.isArray(m.players) || !m.settings) return;
      net.gotState = true;
      setBusy('join-btn', false); banner('');
      saveSession();
      render(m);
      break;
    case 'reaction':
      if (typeof m.name === 'string' && REACTIONS.includes(m.emoji)) showReaction(m.name.slice(0, 20), m.emoji);
      break;
    case 'notice': if (typeof m.msg === 'string') toast(m.msg.slice(0, 140)); break;
    case 'error': goHome(typeof m.msg === 'string' ? m.msg.slice(0, 140) : 'Hiba történt.', 'join'); break;
    case 'kicked': goHome('A házigazda kitett a szobából.', 'join'); break;
    case 'closed': goHome('A házigazda bezárta a szobát.', 'join'); break;
  }
}

// Back to the start page, optionally with a message in the create or join tab.
function goHome(msg, tab = 'create') {
  closeNet();
  clearSession();
  closeDrawer();
  Object.assign(app, { mode: null, room: null, snap: null, isHost: false, shownSeq: 0, timer: null });
  banner('');
  setBusy('create-btn', false); setBusy('join-btn', false);
  showScreen('landing');
  selectTab(tab);
  $(tab + '-err').textContent = msg || '';
}
function leaveRoom() {
  if (app.mode === 'online' && !app.isHost) {
    act({ type: 'leave' });
    setTimeout(() => goHome('', 'join'), 250);
  } else goHome('');
}
function closeRoom() {
  if (!confirm('Biztosan bezárod a szobát? Mindenki kiesik.')) return;
  sendAll({ type: 'closed' });
  setTimeout(() => goHome(''), 300);
}

// ---------- rendering ----------
function showScreen(id) {
  app.screen = id;
  for (const s of ['landing', 'local', 'lobby', 'game']) $(s).hidden = s !== id;
  $('hud-left').hidden = !(id === 'lobby' || id === 'game');
  document.body.dataset.screen = id;
  syncWake();
}
function render(s) {
  app.snap = s;
  const id = !app.mode ? app.screen : s.started ? 'game' : app.mode === 'local' ? 'local' : 'lobby';
  if (id !== app.screen || $(id).hidden) { showScreen(id); window.scrollTo(0, 0); }
  const rules = s.rules || [];
  $('btn-rules').hidden = !rules.length;
  $('rules-count').textContent = rules.length;
  $('btn-rules').setAttribute('aria-label', 'Szabályok éjfélig: ' + rules.length);
  if (id === 'lobby') renderLobby(s);
  if (id === 'game') renderGame(s);
  refreshDrawer();
}

function deckPills(settings, customCount) {
  const items = [{ text: settings.spicy ? '🌶️ Spicy mód: BE' : 'Spicy mód: KI', hot: settings.spicy }];
  if (settings.spicy) items.push({ text: MIX_LABEL[settings.mix] + ' keverés' });
  const cats = CATEGORIES.filter(c => settings.categories[c]);
  items.push({ text: cats.length === CATEGORIES.length ? 'Mind az 5 kategória' : cats.map(c => SHORT_LABEL[c]).join(', ') });
  items.push({ text: makePool(settings, []).length + customCount + ' kártya' });
  if (settings.hydration) items.push({ text: '💧 Vízszünet' });
  if (customCount) items.push({ text: '✍️ ' + customCount + ' saját' });
  return items.map(i => el('li', { class: i.hot ? 'hot' : null, text: i.text }));
}
const STATUS_TEXT = { online: 'online', away: 'kapcsolódik…', offline: 'nincs itt' };
function renderLobby(s) {
  $('room-code').textContent = s.code || '';
  $('room-code').setAttribute('aria-label', 'Szobakód: ' + String(s.code || '').split('').join(' '));
  $('deck-pills').replaceChildren(...deckPills(s.settings, s.customCount || 0));
  const names = s.players.map(p => p.name);
  $('lobby-count').textContent = '(' + s.players.length + '/10)';
  $('lobby-players').replaceChildren(...s.players.map(p => el('li', {},
    monoDot(p.name, names),
    el('span', { class: 'pname', text: p.name + (p.name === s.me ? ' (te)' : '') }),
    p.host ? el('span', { text: '👑', attrs: { title: 'Házigazda', 'aria-label': 'házigazda' } }) : null,
    el('span', { class: 'status-dot ' + p.status, attrs: { role: 'img', 'aria-label': STATUS_TEXT[p.status] || p.status } }),
    s.amHost && !p.host ? el('button', { class: 'kick-btn', type: 'button', text: '✕', attrs: { 'aria-label': p.name + ' kitétele' }, onclick: () => kick(p.name) }) : null,
  )));
  const ready = s.players.filter(p => p.status === 'online').length;
  $('lobby-start').hidden = !s.amHost;
  $('lobby-wait').hidden = s.amHost;
  $('lobby-start').textContent = 'Játék indítása (' + ready + ' játékos)';
  $('lobby-start').disabled = ready < 2;
  $('lobby-hint').textContent = s.amHost && ready < 2 ? 'Legalább 2 játékos kell. Küldd el nekik a kódot!' : '';
}
function kick(name) { if (confirm(name + ' kikerül a szobából. Biztos?')) act({ type: 'kick', name }); }

function renderGame(s) {
  const v = s.view;
  if (!v) return;
  const online = app.mode === 'online';
  const mine = !online || v.player === s.me;
  const names = s.players.map(p => p.name);
  const punished = !!v.punished;
  const voteOpen = !!(s.vote && !s.vote.revealed);

  // top bar: whose turn, or a card for everyone
  const badge = $('turn-badge');
  badge.classList.toggle('group', !!v.group);
  if (v.group) badge.replaceChildren('KÖZÖS KÁRTYA');
  else badge.replaceChildren(monoDot(v.player, names), el('span', { text: v.player + ' köre' }));
  $('deck-count').textContent = s.deckLeft + '/' + s.deckSize;
  $('deck-count').title = 'Ennyi kártya van még a pakliban';

  // the card
  const cat = punished ? 'Büntetés' : TYPE_LABELS[v.type] || v.label;
  $('card').classList.toggle('group', !!v.group);
  $('chips').replaceChildren(...[
    el('span', { class: 'chip chip-cat', text: cat }),
    v.spicy ? el('span', { class: 'chip chip-spicy', text: '🌶️ Spicy' }) : null,
    v.custom ? el('span', { class: 'chip chip-custom', text: '✍️ Saját' }) : null,
  ].filter(Boolean)); // replaceChildren would print null as text
  $('text').textContent = v.text;
  $('card-sr').textContent = (v.group ? 'Közös kártya. ' : v.player + ' köre. ') + cat + (v.spicy ? ', spicy.' : '.');
  if (v.seq !== app.shownSeq) {
    app.shownSeq = v.seq;
    dealAnim();
    Sound.play(v.group ? 'clink' : 'flip');
    if (v.group) haptic([20, 40, 20]); else if (mine && online) haptic(30);
  }

  // punishment overlay: 10 seconds to read, the host keeps the time
  $('punish').hidden = !punished;
  if (punished) {
    app.lockEnd = Date.now() + (s.lockLeft || 0);
    if (app.lastPunish !== v.seq) {
      app.lastPunish = v.seq;
      Sound.play('buzz'); haptic([60, 40, 60]);
      announce(v.player + ' büntetést kapott: ' + v.text);
    }
    $('punish-who').textContent = mine && online ? 'A te büntetésed' : v.player + ' büntetése';
    $('punish-text').textContent = v.text;
    $('punish-next').hidden = !mine;
    $('punish-wait').hidden = mine;
    $('punish-wait').textContent = v.player + ' lép tovább…';
    updateLock();
  } else app.lastPunish = null;

  renderVote(s, v, mine);
  renderTimer(s, v, mine);

  // buttons at the bottom
  const busy = s.paused || punished;
  $('actions').hidden = busy;
  $('skip').hidden = $('accept').hidden = !(mine && v.optional);
  $('next').hidden = !(mine && !v.optional);
  $('next').textContent = voteOpen ? 'Eredmény mutatása' : 'Következő kártya';
  $('wait').hidden = mine;
  $('wait').textContent = v.player + ' lép tovább…';
  $('reactions').hidden = !online;
  $('pause').hidden = !s.paused;
  $('pause-resume').hidden = !(s.amHost || !online);
  fitText(); // last: the timer, vote and buttons above may have changed the card's size
}

// "Kinél a legvalószínűbb…" online: everyone taps a name, the host counts and shows the result
function renderVote(s, v, mine) {
  const box = $('vote'), vote = s.vote;
  if (!vote || app.mode !== 'online' || v.punished) { box.hidden = true; return; }
  box.hidden = false;
  const names = s.players.map(p => p.name);
  const head = el('div', { class: 'vote-head' },
    el('span', { text: vote.revealed ? 'Eredmény' : 'Kire szavazol?' }),
    el('span', { class: 'muted', text: vote.voted.length + '/' + vote.total + ' szavazott' }));
  if (!vote.revealed && s.amHost && !mine) head.append(el('button', { class: 'btn-chip', type: 'button', text: 'Eredmény', onclick: () => act({ type: 'reveal' }) }));
  const kids = [head];
  if (!vote.revealed) {
    kids.push(el('div', { class: 'vote-grid', attrs: { role: 'group', 'aria-label': 'Szavazás' } },
      ...vote.options.map(n => el('button', { type: 'button', attrs: { 'aria-pressed': String(vote.mine === n) }, onclick: () => act({ type: 'vote', target: n }) },
        monoDot(n, names), el('span', { text: n })))));
  } else {
    const r = vote.result;
    const bars = vote.options.slice().sort((a, b) => (r.tally[b] || 0) - (r.tally[a] || 0)).map(n => {
      const fill = el('i');
      fill.style.width = (r.max ? (r.tally[n] || 0) / r.max * 100 : 0) + '%';
      return el('li', { class: r.winners.includes(n) ? 'win' : null },
        el('span', { class: 'bname', text: (r.winners.includes(n) ? '👑 ' : '') + n }), el('span', { class: 'bar' }, fill), el('span', { text: String(r.tally[n] || 0) }));
    });
    const verdict = r.winners.length ? joinNames(r.winners) + (r.winners.length > 1 ? ' isznak.' : ' iszik.') : 'Senki nem szavazott.';
    kids.push(el('ul', { class: 'bars' }, ...bars), el('p', { class: 'hint', text: verdict }));
    if (app.lastReveal !== vote.seq) { app.lastReveal = vote.seq; announce('Szavazás eredménye: ' + verdict); }
  }
  box.replaceChildren(...kids);
}

// Task timer on Feladat cards: 15 / 30 / 60 mp, or the time written on the card
function renderTimer(s, v, mine) {
  const row = $('timer-row');
  const shown = v.type === 'feladat' && !v.punished;
  row.hidden = !shown;
  if (!shown) { app.timer = null; return; }
  const t = s.timer && s.timer.seq === v.seq ? s.timer : null;
  const preset = (v.timerSecs || 30) * 1000;
  app.timer = t ? { duration: t.duration, running: t.running, left: t.left, end: Date.now() + t.left, key: v.seq + ':' + t.duration }
                : { duration: preset, running: false, left: preset, end: 0, key: null };
  if (!t || t.left > 0) row.classList.remove('done');
  const can = app.mode === 'local' || mine || s.amHost;
  const secs = [...new Set([...TIMER_PRESETS, v.timerSecs].filter(Boolean))].sort((a, b) => a - b);
  $('timer-presets').replaceChildren(...secs.map(n => el('button', {
    class: 'btn-chip', type: 'button', text: n + ' mp', disabled: !can,
    attrs: { 'aria-pressed': String(app.timer.duration === n * 1000) },
    onclick: () => act({ type: 'timer', action: 'start', secs: n }),
  })));
  const toggle = $('timer-toggle');
  const label = !t ? 'Indítás' : t.running ? 'Szünet' : t.left > 0 ? 'Folytatás' : 'Újra';
  toggle.textContent = t && t.running ? '⏸' : '▶';
  toggle.setAttribute('aria-label', 'Időzítő: ' + label);
  toggle.title = label;
  toggle.disabled = !can;
  $('timer-reset').disabled = !can || !t;
  updateTimer();
}
function timerToggle() {
  const t = app.snap && app.snap.timer && app.snap.view && app.snap.timer.seq === app.snap.view.seq ? app.snap.timer : null;
  if (!t) act({ type: 'timer', action: 'start', secs: app.timer.duration / 1000 });
  else if (t.running) act({ type: 'timer', action: 'pause' });
  else if (t.left > 0) act({ type: 'timer', action: 'start' });
  else act({ type: 'timer', action: 'start', secs: t.duration / 1000 });
}
function updateTimer() {
  const t = app.timer;
  if (!t) return;
  const left = t.running ? Math.max(0, t.end - Date.now()) : t.left;
  $('timer-ring').style.strokeDasharray = (t.duration ? left / t.duration * 100 : 0) + ' 100';
  $('timer-left').textContent = String(Math.ceil(left / 1000));
  if (t.running && left <= 0 && t.key && app.timerDoneKey !== t.key) {
    app.timerDoneKey = t.key;
    $('timer-row').classList.add('done');
    Sound.play('done'); haptic([80, 60, 80]);
    toast('Lejárt az idő!');
  }
}
function updateLock() {
  if ($('punish').hidden) return;
  const left = Math.max(0, app.lockEnd - Date.now());
  const secs = Math.ceil(left / 1000);
  $('punish-next').disabled = secs > 0;
  $('punish-label').textContent = secs > 0 ? 'Következő (' + secs + ')' : 'Következő';
  $('punish-ring').style.strokeDasharray = ((1 - left / READ_MS) * 100) + ' 100';
}

// the card flies out of the deck (the fan behind it, or the small deck on a sideways phone)
function dealAnim() {
  const card = $('card');
  const mini = getComputedStyle($('deck-mini')).display !== 'none';
  const deck = mini ? $('deck-mini') : $('fan');
  card.classList.remove('deal');
  const d = deck.getBoundingClientRect(), r = card.getBoundingClientRect();
  card.style.setProperty('--dx', (mini ? d.left + d.width / 2 - (r.left + r.width / 2) : 0) + 'px');
  card.style.setProperty('--dy', (mini ? d.top + d.height / 2 - (r.top + r.height / 2) : r.height * 0.16) + 'px');
  card.style.setProperty('--s', mini ? Math.min(0.5, d.width / Math.max(1, r.width)) : 0.3);
  void card.offsetWidth;
  card.classList.add('deal');
}
// The text box on the card art is small: shrink the card text until everything fits inside it,
// never below 11 px and never by breaking a word in the middle.
function fitText() {
  const box = $('content'), t = $('text');
  t.style.fontSize = ''; t.style.overflowWrap = ''; box.scrollTop = 0;
  const tooBig = () => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1 || t.scrollWidth > t.clientWidth + 1;
  let size = parseFloat(getComputedStyle(t).fontSize);
  while (size - 1 >= 11 && tooBig()) t.style.fontSize = --size + 'px';
  if (t.scrollWidth > t.clientWidth + 1) t.style.overflowWrap = 'anywhere'; // last resort for a word too long even at 11px
}
const refit = () => { if (app.snap && app.snap.view && !$('game').hidden) fitText(); };
addEventListener('resize', refit);
// the card changes size when the timer, a vote or the buttons below it appear: fit the text again
if (window.ResizeObserver) {
  let lastSize = '';
  new ResizeObserver(entries => {
    const r = entries[0].contentRect, size = Math.round(r.width) + 'x' + Math.round(r.height);
    if (size !== lastSize) { lastSize = size; requestAnimationFrame(refit); }
  }).observe($('card'));
}
// the web font arrives after the first layout and is wider than the fallback: measure again when it lands
if (document.fonts) {
  document.fonts.ready.then(refit);
  if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refit);
}

function showReaction(name, emoji) {
  if ($('game').hidden) return;
  const layer = $('floats');
  const f = el('span', { class: 'float' }, el('span', { class: 'emo', text: emoji }), el('span', { class: 'who', text: name }));
  f.style.left = (8 + Math.random() * 74) + '%';
  layer.append(f);
  setTimeout(() => f.remove(), 2100);
  while (layer.children.length > 12) layer.firstChild.remove();
}

// ---------- drawers and dialogs ----------
let openId = null, lastFocus = null;
function openDrawer(id) {
  closeDrawer();
  lastFocus = document.activeElement;
  openId = id;
  $('scrim').hidden = false;
  $(id).hidden = false;
  refreshDrawer();
  const first = $(id).querySelector('button, input, textarea, select');
  if (first) first.focus();
}
function closeDrawer() {
  if (!openId) return;
  $(openId).hidden = true;
  $('scrim').hidden = true;
  openId = null;
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}
function refreshDrawer() {
  if (openId === 'rules-drawer') renderRules();
  if (openId === 'menu-drawer') renderMenu();
  if (openId === 'custom-drawer') renderCustomList();
}
function focusables(root) {
  return [...root.querySelectorAll('button, input, textarea, select, summary, [href], [tabindex]:not([tabindex="-1"])')]
    .filter(x => !x.disabled && x.offsetParent !== null);
}
function trapTab(root, e) {
  const list = focusables(root);
  if (!list.length) { e.preventDefault(); root.focus(); return; }
  const i = list.indexOf(document.activeElement);
  if (e.shiftKey && (i <= 0)) { e.preventDefault(); list[list.length - 1].focus(); }
  else if (!e.shiftKey && (i === -1 || i === list.length - 1)) { e.preventDefault(); list[0].focus(); }
}

function renderRules() {
  const s = app.snap, rules = (s && s.rules) || [];
  const canDismiss = !!s && (app.mode === 'local' || s.amHost);
  $('rule-list').replaceChildren(...(rules.length ? rules.map(r => el('li', {},
    el('p', { text: r.text }),
    canDismiss ? el('button', { class: 'btn-chip', type: 'button', text: 'Levétel', attrs: { 'aria-label': 'Szabály levétele' }, onclick: () => act({ type: 'dismissRule', id: r.id }) }) : null,
  )) : [el('li', { class: 'empty', text: 'Most nincs érvényben szabály.' })]));
}

// short emoji headers so the table fits a phone; the words are in the legend and for screen readers
const STAT_COLS = [['cardsDrawn', '🃏', 'húzott'], ['accepted', '✅', 'vállalt'], ['skipped', '⏭️', 'kihagyott'], ['punishments', '🍺', 'büntetés'], ['mostLikelyWins', '👑', 'nyert szavazás'], ['reactionsSent', '🥂', 'reakció']];
function statsTable(stats) {
  const names = Object.keys(stats || {});
  if (!names.length) return el('p', { class: 'empty', text: 'Még nincs statisztika.' });
  return el('div', { class: 'stats-wrap' }, el('table', { class: 'stats-table' },
    el('thead', {}, el('tr', {}, el('th', { text: 'Játékos', attrs: { scope: 'col' } }),
      ...STAT_COLS.map(([, icon, word]) => el('th', { attrs: { scope: 'col', title: word } }, el('span', { text: icon, attrs: { 'aria-hidden': 'true' } }), el('span', { class: 'sr-only', text: word }))))),
    el('tbody', {}, ...names.map(n => el('tr', {}, el('td', { text: n }), ...STAT_COLS.map(([k]) => el('td', { text: String(stats[n][k] || 0) })))))),
  el('p', { class: 'stats-legend', text: STAT_COLS.map(([, icon, word]) => icon + ' ' + word).join(' · ') }));
}
function menuButton(text, onclick, opts = {}) {
  return el('button', { class: 'btn-chip' + (opts.danger ? ' danger' : ''), type: 'button', text, disabled: !!opts.disabled, onclick });
}
function renderMenu() {
  const s = app.snap, body = $('menu-body');
  const kids = [];
  const online = app.mode === 'online';
  if (s && s.started && (online ? s.amHost : true)) {
    const mod = [];
    if (online) mod.push(menuButton(s.paused ? 'Folytatás' : 'Szünet', () => act({ type: 'pause', on: !s.paused })));
    if (online) mod.push(menuButton('Kör továbbléptetése', () => act({ type: 'force' })));
    mod.push(menuButton('Kihagyás visszavonása', () => act({ type: 'undo' }), { disabled: !s.canUndo }));
    if (online) mod.push(menuButton('Új játék (vissza a lobbiba)', () => { if (confirm('Új játékot kezdtek? A mostani kör és a statisztika törlődik.')) act({ type: 'reset' }); }));
    kids.push(el('section', {}, el('h3', { text: online ? 'Moderálás' : 'Játék' }), el('div', { class: 'menu-actions' }, ...mod)));
  }
  if (online && s && s.amHost) {
    const names = s.players.map(p => p.name);
    kids.push(el('section', {}, el('h3', { text: 'Játékosok' }), el('ul', { class: 'kick-list' }, ...s.players.map(p => el('li', {},
      monoDot(p.name, names), el('span', { class: 'pname', text: p.name + (p.host ? ' 👑' : '') }),
      el('span', { class: 'status-dot ' + p.status, attrs: { role: 'img', 'aria-label': STATUS_TEXT[p.status] || p.status } }),
      p.host ? null : el('button', { class: 'btn-chip danger', type: 'button', text: 'Kitesz', attrs: { 'aria-label': p.name + ' kitétele' }, onclick: () => kick(p.name) }),
    )))));
  }
  kids.push(el('section', {}, el('h3', { text: 'Statisztika' }), statsTable(s && s.stats)));
  if (s) kids.push(el('section', {}, el('h3', { text: 'Pakli' }), el('ul', { class: 'pills' }, ...deckPills(s.settings, s.customCount || 0)),
    el('div', { class: 'menu-actions', style: 'margin-top:10px' }, menuButton('✍️ Saját kártyák', () => openDrawer('custom-drawer')))));
  const exit = [];
  if (online && s && s.amHost) exit.push(menuButton('Szoba bezárása', closeRoom, { danger: true }));
  else if (online) exit.push(menuButton('Kilépés a szobából', leaveRoom, { danger: true }));
  else if (app.mode === 'local') {
    exit.push(menuButton('Új játék', () => { if (confirm('Új játékot kezdtek? A mostani kör törlődik.')) backToLocalSetup(); }));
    exit.push(menuButton('Vissza a kezdőlapra', () => { if (confirm('Kilépsz a játékból?')) goHome(''); }, { danger: true }));
  }
  if (exit.length) kids.push(el('section', {}, el('div', { class: 'menu-actions' }, ...exit)));
  body.replaceChildren(...kids);
}

// ---------- custom cards (saved on this phone) ----------
let editingId = null;
function saveCustom() { store.set('szilveszter-sajat', app.custom); }
function syncCustom() {
  if (app.mode) act({ type: 'customCards', cards: app.custom });
  renderAllSettings();
  refreshDrawer();
}
function resetCustomForm() {
  editingId = null;
  $('custom-text').value = '';
  $('custom-count').textContent = '0/160';
  $('custom-personal').setAttribute('aria-checked', 'true');
  $('custom-cancel').hidden = true;
  $('custom-save').textContent = 'Mentés';
  $('custom-err').textContent = '';
}
function renderCustomList() {
  $('custom-list').replaceChildren(...(app.custom.length ? app.custom.map(c => el('li', {},
    el('p', { text: c.text }),
    el('div', { class: 'meta' },
      el('span', { text: TYPE_LABELS[c.type] + ' · ' + (c.personal ? 'személyes' : 'közös') }),
      el('button', { class: 'btn-chip', type: 'button', text: 'Szerkesztés', onclick: () => {
        editingId = c.id;
        $('custom-text').value = c.text; $('custom-type').value = c.type;
        $('custom-count').textContent = c.text.length + '/160';
        $('custom-personal').setAttribute('aria-checked', String(c.personal));
        $('custom-cancel').hidden = false; $('custom-save').textContent = 'Módosítás mentése';
        $('custom-text').focus();
      } }),
      el('button', { class: 'btn-chip danger', type: 'button', text: 'Törlés', onclick: () => {
        app.custom = app.custom.filter(x => x.id !== c.id);
        saveCustom(); if (editingId === c.id) resetCustomForm(); syncCustom();
      } }),
    ),
  )) : [el('li', { class: 'empty', text: 'Még nincs saját kártyád.' })]));
}

// ---------- deck settings (create tab and one-phone setup share them) ----------
function setSettings(patch) {
  app.settings = normSettings({ ...app.settings, ...patch });
  store.set('szilveszter-pakli', app.settings);
  renderAllSettings();
}
function toggleCategory(c) {
  const categories = { ...app.settings.categories, [c]: !app.settings.categories[c] };
  if (!CATEGORIES.some(k => categories[k])) { toast('Legalább egy kategóriát hagyj bekapcsolva.'); return; }
  setSettings({ categories });
}
function renderSettings(box) {
  const st = app.settings;
  const knob = () => el('span', { class: 'knob' });
  const spicySwitch = el('button', { class: 'switch', type: 'button', attrs: { role: 'switch', 'aria-checked': String(st.spicy), 'aria-label': 'Spicy mód, 18 év felett', 'data-key': 'spicy' } }, knob());
  const spicy = el('div', { class: 'spicy-card' + (st.spicy ? ' on' : ''), onclick: () => setSettings({ spicy: !st.spicy }) },
    el('div', {}, el('strong', { text: '🌶️ Spicy mód (18+)' }), el('small', { text: '+120 bevállalós kártya' })), spicySwitch);
  const acc = el('details', { class: 'accordion', open: app.accordionOpen });
  acc.addEventListener('toggle', () => { app.accordionOpen = acc.open; });
  const body = el('div', { class: 'accordion-body' },
    el('p', { class: 'field-label', text: 'Kategóriák' }),
    el('div', { class: 'chip-row' }, ...CATEGORIES.map(c => el('button', {
      class: 'btn-chip', type: 'button', text: TYPE_LABELS[c], attrs: { 'aria-pressed': String(st.categories[c]), 'data-key': 'cat-' + c }, onclick: () => toggleCategory(c),
    }))));
  if (st.spicy) {
    body.append(el('p', { class: 'field-label', text: 'Spicy keverés' }),
      el('div', { class: 'segmented', attrs: { role: 'radiogroup', 'aria-label': 'Spicy keverés' } }, ...Object.keys(MIX_LABEL).map(k => el('button', {
        type: 'button', text: MIX_LABEL[k], attrs: { role: 'radio', 'aria-checked': String(st.mix === k), 'data-key': 'mix-' + k }, onclick: () => setSettings({ mix: k }),
      }))),
      el('p', { class: 'hint', text: MIX_HINT[st.mix] }));
  }
  body.append(
    el('div', { class: 'row-toggle' },
      el('span', {}, el('strong', { text: 'Vízszünet 💧' }), el('small', { text: 'Minden 25. kártya után egy pohár víz' })),
      el('button', { class: 'switch', type: 'button', attrs: { role: 'switch', 'aria-checked': String(st.hydration), 'aria-label': 'Vízszünet', 'data-key': 'water' }, onclick: () => setSettings({ hydration: !st.hydration }) }, knob())),
    el('div', { class: 'row-toggle' },
      el('span', {}, el('strong', { text: 'Saját kártyák' }), el('small', { text: app.custom.length ? app.custom.length + ' kártya ezen a telefonon' : 'Írjatok saját feladatokat' })),
      el('button', { class: 'btn-chip', type: 'button', text: '✍️ Szerkesztés', attrs: { 'data-key': 'custom' }, onclick: () => openDrawer('custom-drawer') })),
    el('p', { class: 'hint', text: makePool(st, app.custom).length + ' kártya lesz a pakliban.' }),
  );
  acc.append(el('summary', { text: 'Pakli testreszabása' }), body);
  box.replaceChildren(spicy, acc);
}
function renderAllSettings() {
  const a = document.activeElement;
  const key = a && a.dataset ? a.dataset.key : null, where = a && a.closest ? a.closest('.settings') : null;
  renderSettings($('create-settings'));
  renderSettings($('local-settings'));
  if (key && where) { const again = where.querySelector('[data-key="' + key + '"]'); if (again) again.focus(); }
}

// ---------- start page ----------
const otpBoxes = [...document.querySelectorAll('.otp-box')];
function selectTab(which) {
  for (const t of ['create', 'join']) {
    const on = t === which;
    $('tab-' + t).setAttribute('aria-selected', String(on));
    $('tab-' + t).tabIndex = on ? 0 : -1;
    $('panel-' + t).hidden = !on;
  }
}
function fillCode(chars, from = 0) {
  chars.slice(0, 4 - from).forEach((ch, i) => { otpBoxes[from + i].value = ch; });
  const next = otpBoxes.find(b => !b.value);
  (next || otpBoxes[3]).focus();
}
function cleanCode(text) { return [...String(text).toUpperCase()].filter(ch => CODE_LETTERS.includes(ch)); }
function codeFromText(text) {
  const m = String(text).match(/szoba=([A-Za-z]{4})/);
  return cleanCode(m ? m[1] : text);
}
function updateAvatar(input, dot) {
  dot.textContent = monogram(input.value);
  dot.style.background = input.value.trim() ? nameColor(input.value.trim()) : '';
}
function startCreate() {
  const name = $('create-name').value.trim();
  const err = nameError([], name) || settingsError(app.settings);
  $('create-err').textContent = err;
  if (err) return;
  store.set('szilveszter-nev', name);
  app.myId = newId(); app.myName = name;
  hostRoom(name, null);
}
function startJoin() {
  const name = $('join-name').value.trim();
  const code = otpBoxes.map(b => b.value).join('');
  const err = nameError([], name) || (/^[A-Z]{4}$/.test(code) ? '' : 'A szobakód 4 betű.');
  $('join-err').textContent = err;
  if (err) return;
  store.set('szilveszter-nev', name);
  app.myId = newId();
  joinRoom(code, name, false);
}

// ---------- one phone ----------
function renderLocalList() {
  const ol = $('local-list');
  ol.replaceChildren(...app.localNames.map((n, i) => {
    const dot = el('span', { class: 'mono-dot', text: monogram(n), attrs: { 'aria-hidden': 'true' } });
    dot.style.background = JEWELS[i % JEWELS.length];
    const input = el('input', { class: 'input', value: n, maxLength: 20, placeholder: (i + 1) + '. játékos', attrs: { 'aria-label': (i + 1) + '. játékos neve', autocomplete: 'off' } });
    input.addEventListener('input', () => { app.localNames[i] = input.value; dot.textContent = monogram(input.value); store.set('szilveszter-nevek', app.localNames); });
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (i === app.localNames.length - 1 && app.localNames.length < 10) addLocalPlayer();
      else { const all = ol.querySelectorAll('input'); if (all[i + 1]) all[i + 1].focus(); }
    });
    const del = el('button', { class: 'del-btn', type: 'button', text: '✕', disabled: app.localNames.length <= 2,
      attrs: { 'aria-label': (n.trim() || (i + 1) + '. játékos') + ' törlése' },
      onclick: () => { app.localNames.splice(i, 1); store.set('szilveszter-nevek', app.localNames); renderLocalList(); } });
    return el('li', {}, dot, input, del);
  }));
  $('local-add').disabled = app.localNames.length >= 10;
}
function addLocalPlayer() {
  if (app.localNames.length >= 10) return;
  app.localNames.push('');
  renderLocalList();
  const all = $('local-list').querySelectorAll('input');
  all[all.length - 1].focus();
}
function startLocal() {
  const names = [];
  for (const raw of app.localNames) {
    if (!raw.trim()) continue;
    const err = nameError(names, raw);
    if (err) { $('local-err').textContent = err + ' (' + raw.trim() + ')'; return; }
    names.push(raw.trim());
  }
  const err = names.length < 2 ? 'Legalább 2 játékos kell.' : settingsError(app.settings);
  $('local-err').textContent = err;
  if (err) return;
  app.mode = 'local'; app.isHost = true; app.myId = 'local-0'; app.myName = names[0];
  app.room = createRoom({ mode: 'local', players: names.map((name, i) => ({ id: 'local-' + i, name })), settings: app.settings });
  apply(app.room, { type: 'customCards', cards: app.custom }, app.myId, Date.now());
  apply(app.room, { type: 'start' }, app.myId, Date.now());
  commit();
}
function backToLocalSetup() {
  const names = app.room ? app.room.players.map(p => p.name) : app.localNames;
  goHome('');
  app.localNames = names.length >= 2 ? names : ['', ''];
  renderLocalList();
  showScreen('local');
}

// ---------- swipe on your own card ----------
const swipe = { on: false, x: 0, y: 0, dx: 0, id: null, active: false };
function canSwipe() {
  const s = app.snap;
  if (!s || !s.view || $('game').hidden || s.paused || s.view.punished || (s.vote && !s.vote.revealed)) return false;
  return app.mode !== 'online' || s.view.player === s.me;
}
function endSwipe(commitIt) {
  const card = $('card');
  if (swipe.active && commitIt) {
    const v = app.snap.view;
    if (swipe.dx > 90) act({ type: 'next' });
    else if (swipe.dx < -90 && v.optional) act({ type: 'skip' });
    app.suppressClick = Date.now();
  }
  swipe.on = false; swipe.active = false;
  card.classList.remove('dragging');
  card.style.translate = ''; card.style.rotate = '';
  delete card.dataset.swipe;
}

// ---------- screen wake lock ----------
const wake = { want: store.get('szilveszter-ebren', true) !== false, lock: null, busy: false };
async function syncWake() {
  const should = wake.want && document.visibilityState === 'visible' && (app.screen === 'game' || app.screen === 'lobby');
  if (!wake.busy) {
    wake.busy = true;
    try {
      if (should && !wake.lock && navigator.wakeLock) {
        wake.lock = await navigator.wakeLock.request('screen');
        wake.lock.addEventListener('release', () => { wake.lock = null; });
      } else if (!should && wake.lock) { await wake.lock.release(); wake.lock = null; }
    } catch (e) { wake.lock = null; } // not allowed or not supported: nothing to do
    wake.busy = false;
  }
  const b = $('btn-wake');
  b.textContent = wake.want ? '🔆' : '💤';
  b.setAttribute('aria-pressed', String(wake.want));
  b.setAttribute('aria-label', 'Kijelző ébren tartása: ' + (wake.want ? 'be' : 'ki'));
  b.title = navigator.wakeLock ? 'Kijelző ébren tartása' : 'Ez a böngésző nem tudja ébren tartani a kijelzőt';
}
function updateSoundBtn() {
  const b = $('btn-sound');
  b.textContent = Sound.muted ? '🔇' : '🔊';
  b.setAttribute('aria-pressed', String(!Sound.muted));
  b.setAttribute('aria-label', 'Hang: ' + (Sound.muted ? 'ki' : 'be'));
}

// ---------- clock, midnight, confetti ----------
const testEnd = params.has('teszt') ? Date.now() + 15000 : null; // ?teszt: "midnight" 15 s after loading
let phase = 'idle', prevMs, lastShown;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
function tick() {
  const now = Date.now(), left = YEAR_END - now;
  $('clock-digits').textContent = countdownText(left);
  $('clock').classList.toggle('warm', left > 0 && left < 86400000);
  $('clock').classList.toggle('final', left > 0 && left <= 60000);
  updateLock();
  updateTimer();
  const ms = testEnd ? testEnd - now : msToMidnight(new Date(now)); // Infinity once it's 1 Jan
  const was = phase;
  phase = countdownStep(phase, prevMs, ms);
  prevMs = ms;
  if (phase !== was) openMidnight();
  if (phase === 'counting') {
    const s = Math.ceil(ms / 1000);
    if (s !== lastShown && s > 0) {
      lastShown = s;
      const c = $('count');
      c.textContent = s;
      c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse');
      Sound.play('tick'); haptic(15);
    }
  } else if (phase === 'done' && was !== 'done') celebrate();
}
function behindMidnight(on) {
  for (const id of ['main', 'hud-left', 'clock', 'version']) $(id).inert = on;
  for (const d of document.querySelectorAll('.drawer, .modal, .scrim')) d.inert = on;
}
function openMidnight() {
  closeDrawer();
  $('overlay').hidden = false;
  behindMidnight(true);
  $('overlay').focus();
}
function celebrate() {
  $('count').hidden = true;
  $('cheers').hidden = false;
  $('overlay').setAttribute('aria-label', 'Boldog új évet!');
  Sound.play('chord'); haptic([100, 50, 100, 50, 200]);
  confetti();
  $('close').focus();
}
function renderAwards() {
  const stats = (app.snap && app.snap.stats) || {};
  const box = $('awards');
  if (!Object.keys(stats).length) { box.replaceChildren(el('p', { class: 'empty', text: 'Még nincs statisztika. Játsszatok egy kört!' })); return; }
  box.replaceChildren(...awards(stats).map(a => el('div', { class: 'award' },
    el('h3', { text: a.title }),
    el('p', { text: a.names.length ? joinNames(a.names) : 'Senki' }),
    el('small', { text: a.names.length ? a.value + ' ' + a.unit : 'Ebben nem volt nyertes.' }))));
}
function confetti() {
  if (reduceMotion.matches) return;
  const cv = $('confetti'), ctx = cv.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.hidden = false; cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const colors = ['#F5D78E', '#D9A441', '#FFF1C9', '#E8B860', '#FFFFFF', '#F5D78E', '#E11D48'];
  const bits = Array.from({ length: 240 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120, y: innerHeight * 0.38,
    vx: (Math.random() - 0.5) * 14, vy: -4 - Math.random() * 10, g: 0.18 + Math.random() * 0.1,
    w: 5 + Math.random() * 6, h: 8 + Math.random() * 9, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
    c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const end = Date.now() + 7000;
  (function frame() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vy += b.g; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
    }
    if (Date.now() < end && !cv.hidden && bits.some(b => b.y < innerHeight + 20)) requestAnimationFrame(frame);
    else cv.hidden = true;
  })();
}

// slow champagne bokeh in the background (off with reduced motion and when the tab is hidden)
(function bokeh() {
  const cv = $('bokeh'), ctx = cv.getContext('2d');
  let parts = [], w = 0, h = 0, raf = 0;
  function size() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    parts = Array.from({ length: Math.round(Math.min(24, Math.max(10, w * h / 45000))) }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: 10 + Math.random() * 30,
      vx: (Math.random() - 0.5) * 0.12, vy: -0.05 - Math.random() * 0.14, a: 0.04 + Math.random() * 0.09, p: Math.random() * 6.28,
    }));
  }
  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const b of parts) {
      b.x += b.vx; b.y += b.vy; b.p += 0.01;
      if (b.y < -50) { b.y = h + 50; b.x = Math.random() * w; }
      const a = b.a * (0.75 + 0.25 * Math.sin(b.p));
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, 'rgba(245, 215, 142, ' + a + ')');
      g.addColorStop(1, 'rgba(245, 215, 142, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.2832); ctx.fill();
    }
    raf = requestAnimationFrame(draw);
  }
  function run() {
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, w, h);
    if (!reduceMotion.matches && !document.hidden) draw();
  }
  size(); run();
  addEventListener('resize', () => { size(); run(); });
  document.addEventListener('visibilitychange', run);
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', run);
})();

// ---------- wiring ----------
document.addEventListener('pointerdown', () => Sound.unlock(), true);
document.addEventListener('keydown', e => {
  if (!$('overlay').hidden && e.key === 'Tab') { trapTab($('overlay'), e); return; }
  if (openId && e.key === 'Escape') { closeDrawer(); return; }
  if (openId && e.key === 'Tab') trapTab($(openId), e);
});
document.addEventListener('visibilitychange', () => { syncWake(); if (!document.hidden) tick(); });
$('scrim').addEventListener('click', closeDrawer);
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', closeDrawer);

// start page
for (const t of ['create', 'join']) $('tab-' + t).addEventListener('click', () => selectTab(t));
$('tab-create').addEventListener('keydown', e => { if (e.key === 'ArrowRight') { selectTab('join'); $('tab-join').focus(); } });
$('tab-join').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { selectTab('create'); $('tab-create').focus(); } });
$('create-name').addEventListener('input', () => updateAvatar($('create-name'), $('create-avatar')));
$('join-name').addEventListener('input', () => updateAvatar($('join-name'), $('join-avatar')));
$('create-name').addEventListener('keydown', e => { if (e.key === 'Enter') startCreate(); });
$('join-name').addEventListener('keydown', e => { if (e.key === 'Enter') otpBoxes[0].focus(); });
$('create-btn').addEventListener('click', startCreate);
$('join-btn').addEventListener('click', startJoin);
otpBoxes.forEach((box, i) => {
  box.addEventListener('input', () => {
    const chars = cleanCode(box.value);
    if (chars.length > 1) { fillCode(chars, i); return; }
    box.value = chars[0] || '';
    if (box.value && i < 3) otpBoxes[i + 1].focus();
  });
  box.addEventListener('keydown', e => {
    if (e.key === 'Backspace' && !box.value && i > 0) { e.preventDefault(); otpBoxes[i - 1].value = ''; otpBoxes[i - 1].focus(); }
    else if (e.key === 'ArrowLeft' && i > 0) otpBoxes[i - 1].focus();
    else if (e.key === 'ArrowRight' && i < 3) otpBoxes[i + 1].focus();
    else if (e.key === 'Enter') startJoin();
  });
  box.addEventListener('paste', e => {
    const chars = codeFromText(e.clipboardData ? e.clipboardData.getData('text') : '');
    if (!chars.length) return;
    e.preventDefault();
    fillCode(chars, chars.length >= 4 ? 0 : i);
  });
  box.addEventListener('focus', () => box.select());
});
$('local-btn').addEventListener('click', () => { renderLocalList(); showScreen('local'); window.scrollTo(0, 0); });

// one phone
$('local-back').addEventListener('click', () => showScreen('landing'));
$('local-add').addEventListener('click', addLocalPlayer);
$('local-start').addEventListener('click', startLocal);

// lobby
$('copy-code').addEventListener('click', () => app.snap && copyText(app.snap.code));
$('copy-link').addEventListener('click', () => app.snap && copyText(inviteLink(app.snap.code)));
$('show-qr').addEventListener('click', showQr);
$('qr-copy').addEventListener('click', () => app.snap && copyText(inviteLink(app.snap.code)));
$('lobby-custom').addEventListener('click', () => openDrawer('custom-drawer'));
$('lobby-start').addEventListener('click', () => act({ type: 'start' }));

// game
$('skip').addEventListener('click', () => act({ type: 'skip' }));
$('accept').addEventListener('click', () => act({ type: 'next' }));
$('next').addEventListener('click', () => act({ type: 'next' }));
$('punish-next').addEventListener('click', () => act({ type: 'next' }));
$('pause-resume').addEventListener('click', () => act({ type: 'pause', on: false }));
$('timer-toggle').addEventListener('click', timerToggle);
$('timer-reset').addEventListener('click', () => act({ type: 'timer', action: 'reset' }));
$('reactions').replaceChildren(...REACTIONS.map(emoji => el('button', {
  type: 'button', text: emoji, attrs: { 'aria-label': 'Reakció: ' + emoji },
  onclick: () => {
    const now = Date.now();
    if (now - app.lastReact < REACTION_MS) return;
    app.lastReact = now;
    act({ type: 'reaction', emoji });
  },
})));
const cardEl = $('card');
cardEl.addEventListener('click', () => {
  if (Date.now() - app.suppressClick < 400) return;
  if (!$('next').hidden && !$('actions').hidden) act({ type: 'next' });
});
cardEl.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' || !canSwipe()) return;
  Object.assign(swipe, { on: true, x: e.clientX, y: e.clientY, dx: 0, id: e.pointerId, active: false });
});
cardEl.addEventListener('pointermove', e => {
  if (!swipe.on || e.pointerId !== swipe.id) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (!swipe.active) {
    if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      swipe.active = true;
      cardEl.setPointerCapture(e.pointerId);
      cardEl.classList.add('dragging');
    } else if (Math.abs(dy) > 14) { swipe.on = false; return; } // vertical: let the page scroll
    else return;
  }
  const v = app.snap.view;
  swipe.dx = v.optional ? dx : Math.max(0, dx); // only cards you can skip go left
  cardEl.style.translate = swipe.dx + 'px 0';
  cardEl.style.rotate = swipe.dx / 18 + 'deg';
  if (swipe.dx > 90) cardEl.dataset.swipe = 'yes'; else if (swipe.dx < -90) cardEl.dataset.swipe = 'no'; else delete cardEl.dataset.swipe;
});
cardEl.addEventListener('pointerup', () => endSwipe(true));
cardEl.addEventListener('pointercancel', () => endSwipe(false));

// heads-up display
$('btn-sound').addEventListener('click', () => { Sound.unlock(); Sound.setMuted(!Sound.muted); updateSoundBtn(); if (!Sound.muted) Sound.play('clink'); });
$('btn-wake').addEventListener('click', () => { wake.want = !wake.want; store.set('szilveszter-ebren', wake.want); syncWake(); toast(wake.want ? 'A kijelző ébren marad játék közben.' : 'A kijelző elsötétülhet.'); });
$('btn-rules').addEventListener('click', () => openDrawer('rules-drawer'));
$('btn-menu').addEventListener('click', () => openDrawer('menu-drawer'));

// custom cards form
$('custom-type').replaceChildren(...CATEGORIES.map(c => el('option', { value: c, text: TYPE_LABELS[c] })));
$('custom-type').value = 'feladat';
$('custom-text').addEventListener('input', () => { $('custom-count').textContent = $('custom-text').value.length + '/160'; });
$('custom-personal').addEventListener('click', e => {
  const b = e.currentTarget;
  b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true'));
});
$('custom-cancel').addEventListener('click', resetCustomForm);
$('custom-form').addEventListener('submit', e => {
  e.preventDefault();
  const r = cleanCustomCard({ id: editingId || undefined, text: $('custom-text').value, type: $('custom-type').value,
    personal: $('custom-personal').getAttribute('aria-checked') === 'true' });
  if (r.error) { $('custom-err').textContent = r.error; return; }
  if (!editingId && app.custom.length >= MAX_CUSTOM_PER_PLAYER) { $('custom-err').textContent = 'Legfeljebb ' + MAX_CUSTOM_PER_PLAYER + ' saját kártyád lehet.'; return; }
  if (editingId) app.custom = app.custom.map(c => (c.id === editingId ? r.card : c));
  else app.custom.push(r.card);
  saveCustom();
  resetCustomForm();
  syncCustom();
  toast('Elmentve.');
});

// midnight dialog
$('close').addEventListener('click', () => {
  $('overlay').hidden = true;
  $('confetti').hidden = true;
  behindMidnight(false);
});
$('toggle-awards').addEventListener('click', e => {
  const open = $('awards').hidden;
  if (open) renderAwards();
  $('awards').hidden = !open;
  e.currentTarget.setAttribute('aria-expanded', String(open));
});

// invite link, copy, QR
function inviteLink(code) {
  const u = new URL(location.href);
  u.search = ''; u.hash = '';
  u.searchParams.set('szoba', code);
  if (peerArg) u.searchParams.set('peer', peerArg);
  return u.toString();
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Kimásolva.');
  } catch (e) {
    const ta = el('textarea', { value: text });
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e2) { /* not allowed */ }
    ta.remove();
    toast(ok ? 'Kimásolva.' : 'Nem sikerült másolni: ' + text);
  }
}
// QR from the vendored generator, drawn as one SVG path; without it the link still works
function qrSvg(text) {
  if (typeof qrcode !== 'function') return null;
  try {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    const n = q.getModuleCount(), NS = 'http://www.w3.org/2000/svg';
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + n + ' ' + n);
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR-kód a meghívó linkhez');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', '#0B0614');
    svg.append(path);
    return svg;
  } catch (e) { return null; }
}
function showQr() {
  if (!app.snap || !app.snap.code) return;
  const link = inviteLink(app.snap.code);
  $('qr-link').textContent = link;
  const svg = qrSvg(link);
  $('qr-box').replaceChildren(...(svg ? [svg] : []));
  $('qr-box').hidden = !svg;
  $('qr-note').textContent = svg ? 'Olvassátok be a telefon kamerájával.' : 'A QR-kód most nem érhető el. Másold ki a linket, és küldd el.';
  openDrawer('qr-modal');
}

// the host refreshes everyone's status dots (reconnecting turns into offline after a minute)
setInterval(() => {
  if (app.mode === 'online' && app.isHost && app.room && app.room.players.some(p => !p.online)) {
    broadcast();
    render(publicState(app.room, Date.now(), app.myId));
  }
}, 15000);

// ---------- start ----------
renderAllSettings();
renderCustomList();
resetCustomForm();
updateSoundBtn();
syncWake();
const lastName = store.get('szilveszter-nev', '');
if (typeof lastName === 'string') {
  $('create-name').value = $('join-name').value = lastName.slice(0, 20);
  updateAvatar($('create-name'), $('create-avatar'));
  updateAvatar($('join-name'), $('join-avatar'));
}
if (!restoreSession()) {
  const invited = codeFromText(params.get('szoba') || '');
  if (invited.length === 4) {
    selectTab('join');
    fillCode(invited);
    if (!$('join-name').value) $('join-name').focus();
  }
}
setInterval(tick, 250);
tick();
