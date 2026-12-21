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
  'nem ébredtem fel a kanapén újév reggelén.',
  'nem gyújtottam meg csillagszórót a lakásban.',
  'nem ittam pezsgőt egyenesen az üvegből.',
  'nem énekeltem karaokén.',
  'nem mentem haza egy buliból úgy, hogy senkinek nem szóltam.',
  'nem néztem a tűzijátékot egy háztetőről.',
  'nem mondtam valakinek, hogy szeretem, csak mert részeg voltam.',
  'nem hívtam fel a szüleimet éjfél után részegen.',
  'nem fogadtam meg, hogy soha többé nem iszom.',
  'nem ettem kebabot hajnali háromkor.',
  'nem léptem le egy buliból éjfél előtt.',
  'nem ittam pálinkát reggelire.',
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
  'elsőként kiborítja az italát',
  'éjfélkor épp a mosdóban lesz',
  'holnap semmire nem emlékszik',
  'az egész tűzijátékot a telefonján keresztül nézi',
  'elsőként kezd el táncolni',
  'jövőre összeházasodik',
  'jövőre külföldre költözik',
  'jövőre híres lesz',
  'elalszik a taxiban hazafelé',
  'mindenkit meghív magához jövő szilveszterre',
  'jövőre lefut egy maratont',
  'elrontja a visszaszámlálást éjfélkor',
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
  '{p}, adj elő egy reklámot a poharadban lévő italról!',
  '{p}, mutasd meg pantomimmel, mit csináltál tavaly szilveszterkor!',
  '{p} és {q}: nézzetek egymás szemébe! Aki először nevet, iszik.',
  '{p}, mondj három dolgot magadról, amiből az egyik hazugság! Aki rosszul tippel, iszik.',
  '{p} és {q}, cseréljetek italt, és igyatok egy kortyot!',
  '{p}, hívj fel valakit a telefonodból, és kívánj neki boldog új évet!',
  '{p}, tarts egyperces beszédet az elmúlt évről, mintha Oscar-díjat vennél át!',
  '{p}, csinálj 10 guggolást, aztán koccints mindenkivel!',
  '{p}, számolj vissza 50-től hetesével! Ha elrontod, igyál.',
  '{p}, mutasd meg a legutóbbi fotót a telefonodon!',
  '{p} és {q}: táncoljatok egy lassút a következő kártyáig!',
  '{p}, mesélj el egy viccet! Ha senki nem nevet, igyál.',
  '{p}, utánozd egy híres ember újévi beszédét!',
  '{p}, igyál egy kortyot úgy, hogy nem használod a kezed!',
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
  'Éjfélig mindenki csak suttogva beszélhet. Aki hangosan szól, iszik.',
  '{p} lett a Szabályalkotó: most kitalál egy új szabályt, ami éjfélig érvényes.',
  'Éjfélig tilos káromkodni. Aki mégis, iszik.',
  'Éjfélig mindenki csak feltartott kisujjal ihat. Aki elfelejti, iszik.',
  '{p} lett a Pohárnok: éjfélig ő tölt mindenkinek italt.',
  'Éjfélig tilos kimondani azt, hogy „szilveszter”. Aki mégis, iszik.',
  'Éjfélig mindenki angol akcentussal beszél. Aki elfelejti, iszik.',
  'Éjfélig aki azt kérdezi, hogy „mi?”, iszik.',
  'Éjfélig koccintáskor mindenki mond egy kívánságot 2027-re. Aki elfelejti, iszik.',
  '{p} lett a DJ: éjfélig ő választja a zenét. Aki panaszkodik, iszik.',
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
  'Aki 2026-ban új telefont vett, iszik.',
  'Aki 2026-ban új sportba kezdett, iszik.',
  '{p}, melyik volt 2026 legjobb dala? Énekelj el belőle egy sort!',
  'Aki 2026-ban koncerten vagy fesztiválon volt, iszik.',
  '{p}, mi volt 2026 legnagyobb meglepetése számodra?',
  'Aki 2026-ban új háziállatot kapott, iszik.',
  'Aki 2026-ban legalább egyszer elkésett a munkából, iszik.',
  '{p}, kinek köszönnéd meg 2026-ot? Igyatok rá együtt!',
  'Aki már tudja, hol tölti 2027 nyarát, iszik.',
  '{p}, ha 2027 egy film lenne, mi lenne a címe?',
  'Aki 2026-ban vizsgázott vagy diplomát szerzett, iszik.',
  '{p}, mondj egy dolgot, amit 2027-ben először fogsz kipróbálni! Mindenki koccint rá.',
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
  return { players, last: null, slot: 0, deck: shuffle(CARDS) };
}

function nextCard(state) {
  if (!state.deck.length) state.deck = shuffle(CARDS);
  const card = state.deck.pop();
  // the next player is whoever follows the last one in the current list, so people joining or
  // leaving mid-game don't shift the turns; if the last player left, their successor now holds their slot
  const n = state.players.length, i = state.players.indexOf(state.last);
  const player = state.players[i === -1 ? state.slot % n : (i + 1) % n];
  // a card for everyone uses up nobody's turn: the player next in line taps on and then draws their own card
  if (card.text.includes('{p}')) { state.last = player; state.slot = state.players.indexOf(player); }
  const others = state.players.filter(n => n !== player);
  const q = card.text.includes('{q}') ? others[Math.floor(Math.random() * others.length)] ?? 'valaki' : undefined; // 'valaki' if everyone else left an online game
  const text = card.text.replaceAll('{p}', player).replaceAll('{q}', q);
  return { label: TYPE_LABELS[card.type], text, player, q, optional: card.text.includes('{p}'), group: !card.text.includes('{p}') };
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
