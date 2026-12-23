// Deck and game logic. No DOM here: loaded by index.html and by test.js.
// {p} = current player, {q} = another random player.

const TYPE_LABELS = {
  soha: 'Én még soha…',
  legvaloszinubb: 'Kinél a legvalószínűbb…',
  feladat: 'Feladat',
  szabaly: 'Szabály éjfélig',
  evek: '2026 vs 2027',
  viz: 'Vízszünet',
};
const CATEGORIES = ['soha', 'legvaloszinubb', 'feladat', 'szabaly', 'evek'];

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

// Spicy mode (18+): flirty and cheeky, never explicit. Dares that involve touching someone always say
// "valakivel, aki benne van", because only the player on turn can skip a card, not the other person.
const SPICY_SOHA = [
  'nem csókolóztam két emberrel ugyanazon az estén.',
  'nem küldtem pikáns üzenetet rossz embernek.',
  'nem randiztam két emberrel egyszerre.',
  'nem csókolóztam senkivel ebből a társaságból.',
  'nem flörtöltem senkivel csak azért, hogy ingyen italt kapjak.',
  'nem aludtam senkinél az első randi után.',
  'nem voltam szerelmes a legjobb barátom párjába.',
  'nem csókoltam meg olyasvalakit, akinek a nevét sem tudtam.',
  'nem szólítottam a páromat az exem nevén.',
  'nem küldtem pikáns fotót magamról.',
  'nem randiztam senkivel, akit társkereső appon ismertem meg.',
  'nem ghostoltam senkit egy randi után.',
  'nem hazudtam arról, hány partnerem volt.',
  'nem csókolóztam nyilvános helyen úgy, hogy mindenki minket bámult.',
  'nem tettem úgy, mintha nem venném észre, hogy valaki flörtöl velem.',
  'nem voltam féltékeny a párom egyik barátjára.',
  'nem csókolóztam egy buliban a fürdőszobában.',
  'nem vallottam szerelmet részegen.',
  'nem kezdeményeztem csókot.',
  'nem néztem meg az exem új párjának a profilját.',
  'nem maradtam reggelig olyasvalakinél, akit aznap este ismertem meg.',
  'nem játszottam üvegezést.',
  'nem randiztam a kollégámmal.',
  'nem töröltem ki üzeneteket, hogy a párom ne lássa őket.',
  'nem feküdtem le senkivel az első randin.',
  'nem jöttem össze újra egy exemmel.',
  'nem csábítottam el senkit a táncparketten.',
  'nem mentem haza reggel valaki más ruhájában.',
  'nem írtam szerelmes verset senkinek.',
  'nem szakítottam senkivel üzenetben.',
];

const SPICY_LEGVALOSZINUBB = [
  'ma este csókot csen valakitől',
  'titkos viszonyba kezd',
  'ma este megszerzi valakinek a telefonszámát',
  'az exével tölti az éjfélt',
  'részegen házasodik meg Las Vegasban',
  'ma éjjel egy egyéjszakás kalandba keveredik',
  'flörtöl a taxisofőrrel hazafelé',
  'jövőre neki lesz a legtöbb randija',
  'ma éjjel pikáns üzenetet küld valakinek',
  'beleszeret a legjobb barátjába',
  'társkereső appon találja meg a nagy Őt',
  'egyszerre két emberrel randizik',
  'a buli végén valakinek az ölében köt ki',
  'éjfélkor póló nélkül táncol',
  'ma este csókolózik valakivel ebből a társaságból',
  'ő csókol a legjobban a társaságban',
  'ő a leghangosabb a hálószobában',
  'neki van a legtöbb exe',
  'ma este féltékenységi jelenetet rendez',
  'elsőként talál csókpartnert éjfélre',
  'titokban szerelmes valakibe ebből a társaságból',
  'jövőre visszamegy az exéhez',
  'ma este rossz embernek küld szerelmes üzenetet',
  'most a legmerészebb fehérneműt viseli',
  'jövőre egy hírességgel randizik',
];

const SPICY_FELADAT = [
  '{p}, mondd el, ki a legvonzóbb ember ebben a szobában!',
  '{p}, mesélj el részletesen a legjobb csókodról!',
  '{p}, válassz valakit, aki benne van, és adj neki egy puszit az arcára!',
  '{p}, vesd be a legjobb csábító pillantásodat {q} felé!',
  '{p}, olvasd fel hangosan az utolsó flörtölős üzenetedet!',
  '{p}, mondd el, milyen volt a legkínosabb randid!',
  '{p}, mondj egy bókot {q} számára a legszexibb hangodon!',
  '{p}, táncolj fél percig a lehető legcsábítóbban!',
  '{p} és {q}: ha mindketten benne vagytok, fogjátok egymás kezét a következő kártyáig! Ha nem, mindketten isztok.',
  '{p}, mondd el, mi az első dolog, amit valakin észreveszel!',
  '{p}, mutasd meg, hogyan szólítanál le valakit egy bárban! A célpont: {q}.',
  '{p}, áruld el, ki volt az első szerelmed!',
  '{p}, küldj az exednek egy „Boldog új évet!” üzenetet!',
  '{p}, mondj el egy pikáns titkot magadról!',
  '{p}, rangsorold a jelenlévőket aszerint, ki flörtöl a legjobban!',
  '{p}, mondd el, mi lenne a társkereső profilod első mondata!',
  '{p}, mutasd meg a saját kezeden, hogyan csókolsz!',
  '{p}, mondd el, melyik híresség lenne az egyéjszakás kalandod!',
  '{p}, súgj valami pikánsat a jobb oldali szomszédod fülébe!',
  '{p}, igyál egy kortyot {q} poharából, és közben nézz mélyen a szemébe!',
  '{p}, mondd el, mi a legmerészebb hely, ahol valaha csókolóztál!',
  '{p}, adj elő egy drámai szerelmi vallomást {q} felé!',
  '{p}, áruld el, melyik a kedvenc testrészed magadon!',
  '{p}, vegyél le egy ruhadarabot! Egy zokni is megteszi.',
  '{p}, válassz valakit, aki benne van, és táncoljatok szorosan egy dal erejéig!',
  '{p}, tervezz meg egy percben egy tökéletes randit {q} számára!',
  '{p}, áruld el, kivel csókolóznál szívesen ebből a társaságból!',
  '{p}, mutasd meg a legutóbbi szelfidet, amit senkinek nem küldtél el!',
  '{p}, mondd el egy szóban, mi a legnagyobb fantáziád!',
  '{p} és {q}: kő-papír-olló! A vesztes elmondja, kibe volt utoljára szerelmes.',
];

const SPICY_SZABALY = [
  'Éjfélig aki elpirul, iszik.',
  '{p} lett a Bókkirály: éjfélig akit megdicsér, iszik.',
  'Éjfélig minden koccintásnál bókot kell mondani a másiknak. Aki elfelejti, iszik.',
  'Éjfélig aki kimondja az exe nevét, iszik.',
  'Éjfélig tilos kimondani azt, hogy „szerelem”. Aki mégis, kettőt iszik.',
  '{p} és {q} éjfélig álpár: egymást csak úgy szólíthatják, hogy „drágám”. Aki elfelejti, iszik.',
  'Éjfélig aki társkereső appot nyit meg, hármat iszik.',
  'Éjfélig mindenki csak kacsintva koccinthat. Aki elfelejti, iszik.',
  '{p} lett a Szívtipró: éjfélig aki nem nevet a viccein, iszik.',
  'Éjfélig aki a saját párjáról beszél, iszik.',
  'Éjfélig minden kérdésre flörtölős hangon kell válaszolni. Aki elfelejti, iszik.',
  '{p} lett a Kérdező: éjfélig bárkinek feltehet egy pikáns kérdést. Aki nem válaszol, iszik.',
  'Éjfélig tilos kimondani azt, hogy „szexi”. Aki mégis, iszik.',
  'Éjfélig minden puszi vagy csók után mindkét fél iszik.',
  '{p} lett a Párkereső: most összepárosít két embert, akiknek éjfélig együtt kell inniuk.',
];

const SPICY_EVEK = [
  'Aki 2026-ban első randin volt, iszik.',
  'Aki tavaly szilveszter óta csókolózott valakivel, iszik.',
  'Aki 2026-ban szakított valakivel, iszik.',
  '{p}, ki volt 2026-ban a legnagyobb crushod?',
  'Aki 2026-ban használt társkereső appot, iszik.',
  '{p}, milyen volt a legforróbb randid 2026-ban?',
  'Aki 2026-ban összefutott az exével egy buliban, iszik.',
  '{p}, mondj egy pikáns fogadalmat 2027-re!',
  'Aki 2026-ban virágot kapott valakitől, iszik.',
  'Aki 2026-ban olyasvalakibe szeretett bele, aki nem szerette vissza, iszik.',
  '{p}, kivel csókolóznál szívesen 2027 első perceiben?',
  'Aki 2026-ban ghostolt valakit, iszik.',
  'Aki 2026-ban pikáns üzenetet küldött, iszik.',
  '{p}, kinek a telefonszámát szereznéd meg legszívesebben 2027-ben?',
  'Aki 2026-ban flörtölt valakivel a munkahelyén, iszik.',
  'Aki 2026-ban egy éjszakára hazavitt valakit, iszik.',
  '{p}, jósold meg, kinek lesz a legtöbb randija 2027-ben a társaságból!',
  'Aki 2026-ban Valentin-napon randizott, iszik.',
  '{p}, mi volt a legmerészebb dolog, amit 2026-ban a szerelemért tettél?',
  'Aki most szingli, iszik, és koccint a többi szinglivel!',
];

function buildDeck(soha, legvaloszinubb, feladat, szabaly, evek, prefix) {
  return [
    ...soha.map(t => ({ type: 'soha', text: 'Én még soha ' + t + ' Aki már igen, iszik.' })),
    ...legvaloszinubb.map(t => ({ type: 'legvaloszinubb', text: 'Kinél a legvalószínűbb, hogy ' + t + '? Háromra mindenki mutasson! Akire a legtöbben mutatnak, iszik.' })),
    ...feladat.map(text => ({ type: 'feladat', text })),
    ...szabaly.map(text => ({ type: 'szabaly', text })),
    ...evek.map(text => ({ type: 'evek', text })),
  ].map((c, i) => ({ id: prefix + i, ...c }));
}
const CARDS = buildDeck(SOHA, LEGVALOSZINUBB, FELADAT, SZABALY, EVEK, 'n');
const SPICY_CARDS = buildDeck(SPICY_SOHA, SPICY_LEGVALOSZINUBB, SPICY_FELADAT, SPICY_SZABALY, SPICY_EVEK, 's').map(c => ({ ...c, spicy: true }));

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---- deck settings ----
// share of spicy cards in a deck cycle when spicy mode is on (custom cards count as normal ones)
const MIX_SPICY_SHARE = { normal: 0.25, vegyes: 0.5, extra: 0.8 };
const HYDRATION_EVERY = 25;
const HYDRATION_TEXT = 'Vízszünet! Egy pohár víz senkinek sem árt éjfél előtt 💧';

// Accepts the old boolean (spicy on/off) or a settings object; fills in defaults.
function normSettings(s) {
  if (typeof s === 'boolean') s = { spicy: s };
  if (!s || typeof s !== 'object') s = {};
  const categories = {};
  for (const c of CATEGORIES) categories[c] = !(s.categories && s.categories[c] === false);
  return {
    spicy: s.spicy === true,
    mix: Object.hasOwn(MIX_SPICY_SHARE, s.mix) ? s.mix : 'vegyes',
    categories,
    hydration: s.hydration === true,
  };
}
function settingsError(s) {
  return CATEGORIES.some(c => s.categories[c]) ? '' : 'Legalább egy kategóriát hagyj bekapcsolva.';
}

// A saved custom card ({ id, text, type, personal }) as a deck card; {player}/{other} become {p}/{q}.
function customToCard(c) {
  const text = c.text.replaceAll('{player}', '{p}').replaceAll('{other}', '{q}');
  return { id: c.id, type: c.type, text, personal: c.personal || text.includes('{p}'), custom: true };
}

// One deck cycle: enabled categories, spicy cards in the chosen share, custom cards on top.
function makePool(settings, custom = []) {
  const cats = CATEGORIES.some(c => settings.categories[c]) ? settings.categories : normSettings({}).categories;
  const on = c => cats[c.type];
  const normal = CARDS.filter(on), mine = custom.filter(on).map(customToCard);
  const spicy = settings.spicy ? SPICY_CARDS.filter(on) : [];
  if (!spicy.length || !normal.length) return [...normal, ...spicy, ...mine];
  const share = MIX_SPICY_SHARE[settings.mix];
  let n = normal.length, k = spicy.length;
  if (k / (n + k) > share) k = Math.min(k, Math.round(n * share / (1 - share)));
  else n = Math.min(n, Math.round(k * (1 - share) / share));
  return [...shuffle(normal).slice(0, n), ...shuffle(spicy).slice(0, k), ...mine];
}

function newGame(players, settings = {}, custom = []) {
  settings = normSettings(settings);
  const deck = shuffle(makePool(settings, custom));
  return { players, last: null, slot: 0, settings, custom, deck, deckSize: deck.length, away: [], sinceWater: 0 };
}

// Custom cards added, edited or deleted during a game: change the rest of this cycle to match.
function mergeCustom(state, custom) {
  const want = new Map(custom.filter(c => state.settings.categories[c.type]).map(c => [c.id, customToCard(c)]));
  const before = state.deck.length;
  state.deck = state.deck.map(c => (c.custom ? want.get(c.id) : c)).filter(Boolean);
  const had = new Set(state.custom.map(c => c.id));
  for (const [id, card] of want) if (!had.has(id)) state.deck.splice(Math.floor(Math.random() * (state.deck.length + 1)), 0, card);
  state.deckSize = Math.max(state.deck.length, state.deckSize + state.deck.length - before);
  state.custom = custom;
}

// Who draws next: whoever follows the last player in the current list, so people joining or leaving
// mid-game don't shift the turns. If the last player left, their successor now holds their slot.
// Players who are away (offline) are skipped until they come back.
function peekPlayer(state) {
  const n = state.players.length, i = state.players.indexOf(state.last);
  const start = i === -1 ? state.slot % n : (i + 1) % n;
  for (let k = 0; k < n; k++) {
    const p = state.players[(start + k) % n];
    if (!state.away || !state.away.includes(p)) return p;
  }
  return state.players[start];
}

// Feladat cards with a time in their text get a timer preset: "30 mp", "egy percig", "fél percig"…
function detectTimer(text) {
  const sec = text.match(/(\d+)\s*(?:mp\b|másodperc)/i);
  if (sec) return +sec[1];
  const min = text.match(/(\d+)\s*perc/i);
  if (min) return +min[1] * 60;
  if (/fél\s*perc/i.test(text)) return 30;
  if (/egy\s*perc/i.test(text)) return 60;
  return null;
}

function nextCard(state) {
  const player = peekPlayer(state);
  // the water break is a card for everyone between two cards; it uses up nobody's turn
  if (state.settings && state.settings.hydration && state.sinceWater >= HYDRATION_EVERY) {
    state.sinceWater = 0;
    return { id: 'viz', type: 'viz', label: TYPE_LABELS.viz, spicy: false, custom: false, text: HYDRATION_TEXT, player,
             optional: false, group: true, timerSecs: null, deckLeft: state.deck.length, deckSize: state.deckSize };
  }
  if (!state.deck.length) {
    state.deck = shuffle(state.settings ? makePool(state.settings, state.custom || []) : state.pool || CARDS);
    state.deckSize = state.deck.length;
  }
  const card = state.deck.pop();
  state.sinceWater = (state.sinceWater || 0) + 1;
  const personal = card.personal ?? card.text.includes('{p}');
  // a card for everyone uses up nobody's turn: the player next in line taps on and then draws their own card
  if (personal) { state.last = player; state.slot = state.players.indexOf(player); }
  const away = state.away || [];
  const others = state.players.filter(n => n !== player && !away.includes(n));
  const q = card.text.includes('{q}') ? others[Math.floor(Math.random() * others.length)] ?? 'valaki' : undefined; // 'valaki' if everyone else is gone
  const text = card.text.replaceAll('{p}', player).replaceAll('{q}', q);
  return {
    id: card.id, type: card.type, label: (card.spicy ? '🌶️ ' : '') + TYPE_LABELS[card.type], spicy: !!card.spicy, custom: !!card.custom,
    text, player, q, optional: personal, group: !personal,
    timerSecs: card.type === 'feladat' ? detectTimer(text) : null, deckLeft: state.deck.length, deckSize: state.deckSize,
  };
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

if (typeof module !== 'undefined') module.exports = {
  CARDS, SPICY_CARDS, TYPE_LABELS, CATEGORIES, BUNTETES, YEAR_END, HYDRATION_EVERY, HYDRATION_TEXT, MIX_SPICY_SHARE,
  shuffle, normSettings, settingsError, customToCard, makePool, newGame, mergeCustom, peekPlayer, detectTimer, nextCard,
  msToMidnight, countdownStep, nameError, countdownText,
};
