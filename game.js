// Deck and game logic. No DOM here: loaded by index.html and by test.js.
// {p} = current player, {q} = another random player.

const TYPE_LABELS = {
  soha: 'Én még soha…',
  legvaloszinubb: 'Kinél a legvalószínűbb…',
  feladat: 'Feladat',
  szabaly: 'Szabály éjfélig',
  evek: '2026 vs 2027',
};

const SOHA = [
  'nem csókoltam meg senkit éjfélkor.',
  'nem aludtam el szilveszterkor éjfél előtt.',
  'nem tartottam be egy újévi fogadalmat sem.',
  'nem kértem meg senki kezét.',
  'nem írtam részegen az exemnek.',
  'nem hánytam szilveszter éjjelén.',
  'nem tévedtem el egy buliban.',
  'nem buliztam reggelig.',
  'nem tettem fel olyan posztot, amit másnap töröltem.',
  'nem hazudtam a koromról.',
  'nem táncoltam az asztalon.',
  'nem csúsztam el a jégen részegen.',
];

const LEGVALOSZINUBB = [
  'elalszik éjfél előtt',
  'először szegi meg az újévi fogadalmát',
  'holnap délig nem kel fel',
  'jövőre szerelmes lesz',
  'elsőként sír ma este',
  'éjfélkor egy idegent csókol meg',
  'elfelejti a saját születésnapját',
  'hirtelen felmond és világ körüli útra indul',
  'jövőre milliomos lesz',
  'éjfél után az exének ír',
  'elveszíti a telefonját ma éjjel',
  'a konyhában köt ki a buli végén',
];

const FELADAT = [
  '{p}, mondj egy pohárköszöntőt {q} tiszteletére, aztán igyatok mindketten!',
  '{p}, mutasd meg a táncot, amivel az új évet nyitod!',
  '{p}, utánozz valakit a társaságból, amíg ki nem találják, ki az! Ha 30 mp alatt nem sikerül, igyál.',
  '{p} és {q}: szkander! A vesztes iszik.',
  '{p}, mondd el az idei legkínosabb pillanatodat!',
  '{p}, olvasd fel hangosan az utolsó üzenetedet!',
  '{p} és {q}, fogadjatok: ki marad tovább ébren? A vesztes holnap reggelit hoz.',
  '{p}, énekeld el a kedvenc slágered refrénjét!',
  '{p}, mondj egy bókot mindenkinek a társaságban!',
  '{p}, {q} választ neked egy italt. Idd meg!',
  '{p}, mondd el, mi volt az idei legjobb döntésed. Mindenki koccint rá!',
  '{p} és {q}: kő-papír-olló, három nyert körig. A vesztes iszik.',
  '{p}, beszélj egy percig kizárólag rímekben. Ha elrontod, igyál.',
  '{p}, mondj egy titkot, amit még senki nem tud erről az emberről: {q}.',
];

const SZABALY = [
  '{p} kitalál egy szót. Éjfélig aki kimondja, iszik.',
  'Éjfélig mindenki csak a bal kezével ihat. Aki elrontja, iszik.',
  '{p} lett a Kérdésmester: éjfélig aki válaszol a kérdésére, iszik.',
  'Éjfélig tilos kimondani azt, hogy „igen” vagy „nem”. Aki mégis, iszik.',
  'Éjfélig mindenki koccintás előtt a szemébe néz a másiknak. Aki nem, iszik.',
  '{p} és {q} ivócimborák lettek: éjfélig ha az egyik iszik, a másik is.',
  'Éjfélig aki a telefonját nézi, iszik.',
  'Éjfélig tilos bárkit a nevén szólítani. Aki mégis, iszik.',
  '{p} lett a Hüvelykujj Királya: ha az asztalra teszi a hüvelykujját, mindenki követi. Az utolsó iszik.',
  'Éjfélig minden mondatot úgy kell kezdeni, hogy „Boldog új évet”. Aki elfelejti, iszik.',
];

const EVEK = [
  '{p}, mi volt 2026 legjobb pillanata? Mindenki igyon, aki ott volt!',
  '{p}, mondj valamit, amit 2026-ban hagysz. Igyál rá!',
  '{p}, mi az, amit 2027-ben biztosan megcsinálsz? Ha nem teszed, jövőre kétszer iszol.',
  'Aki 2026-ban költözött, iszik.',
  'Aki 2026-ban új munkahelyet kezdett, iszik.',
  'Aki 2026-ban külföldön nyaralt, iszik.',
  '{q} a célpont: {p}, jósolj neki valamit 2027-re! Ha {q} nem ért egyet, ő iszik.',
  'Aki 2026-ban beleszeretett valakibe, iszik.',
  'Mindenki mondja el egy szóban, milyen volt 2026. Aki a leglassabb, iszik.',
  '{p}, mi lesz a 2027-es fogadalmad? Mindenki, aki szerint nem fogod betartani, iszik.',
];

// Drawn when the player opts out of a card that names them.
const BUNTETES = [
  'Igyál két kortyot!',
  'Húzd le az italod!',
  'Igyál egy felest!',
  'A bal oldali szomszédod választ neked egy italt. Idd meg!',
  'Igyál hármat, és mondd hangosan: „Gyáva vagyok!”',
  'Igyál kettőt, és a következő körödig csak suttogva beszélhetsz.',
  'Koccints mindenkivel, és mindegyikükkel igyál egy kortyot!',
  'Igyál kettőt, és a következő körödig mindenkit Felségnek szólítasz.',
];

const CARDS = [
  ...SOHA.map(t => ({ type: 'soha', text: 'Én még soha ' + t + ' Aki már igen, iszik.' })),
  ...LEGVALOSZINUBB.map(t => ({ type: 'legvaloszinubb', text: 'Kinél a legvalószínűbb, hogy ' + t + '? Háromra mindenki mutasson! Akire a legtöbben mutatnak, iszik.' })),
  ...FELADAT.map(text => ({ type: 'feladat', text })),
  ...SZABALY.map(text => ({ type: 'szabaly', text })),
  ...EVEK.map(text => ({ type: 'evek', text })),
];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function newGame(players) {
  return { players, turn: 0, deck: shuffle(CARDS) };
}

function nextCard(state) {
  if (!state.deck.length) state.deck = shuffle(CARDS);
  const card = state.deck.pop();
  const player = state.players[state.turn % state.players.length];
  state.turn++;
  const others = state.players.filter(n => n !== player);
  const q = card.text.includes('{q}') ? others[Math.floor(Math.random() * others.length)] ?? 'valaki' : undefined; // 'valaki' if everyone else left an online game
  const text = card.text.replaceAll('{p}', player).replaceAll('{q}', q);
  return { label: TYPE_LABELS[card.type], text, player, q, optional: card.text.includes('{p}') };
}

// Only counts down on 31 Dec; any other day there is no midnight to show.
function msToMidnight(now) {
  if (now.getMonth() !== 11 || now.getDate() !== 31) return Infinity;
  return new Date(now.getFullYear() + 1, 0, 1) - now;
}

// Corner counter until the end of 2026 (YEAR_END). ms left → "10 nap 07:59:59", "07:59:59", then the greeting.
const YEAR_END = new Date(2026, 11, 31, 23, 59, 59);
function countdownText(ms) {
  if (ms <= 0) return 'Boldog új évet!';
  const left = Math.ceil(ms / 1000);
  const days = Math.floor(left / 86400);
  const hms = [left / 3600 % 24, left / 60 % 60, left % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
  return days ? days + ' nap ' + hms : hms;
}

// '' when the name may join; else the Hungarian error. Also checks names sent by other phones.
function nameError(players, name) {
  if (typeof name !== 'string' || !name.trim()) return 'Írj be egy nevet!';
  name = name.trim();
  if (name.length > 20) return 'Legfeljebb 20 karakter lehet.';
  if (players.some(p => p.toLowerCase() === name.toLowerCase())) return 'Ez a név már szerepel.';
  if (players.length >= 10) return 'Legfeljebb 10 játékos lehet.';
  return '';
}

// Phases: idle → counting (last 10 s) → done (celebrate once).
// prevMs finite and ms no longer positive-finite means midnight passed, even if a sleeping tab skipped the countdown.
function countdownStep(phase, prevMs, ms) {
  if (phase === 'done') return 'done';
  if (prevMs < Infinity && !(ms > 0 && ms < Infinity)) return 'done';
  return ms <= 10000 ? 'counting' : phase;
}

if (typeof module !== 'undefined') module.exports = { CARDS, TYPE_LABELS, shuffle, newGame, nextCard, msToMidnight, countdownStep, BUNTETES, nameError, countdownText, YEAR_END };
