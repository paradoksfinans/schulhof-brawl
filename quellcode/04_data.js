/* ═══════════════════════════════════════════════════════════════
   04 DATA: leagues, opponents, items, specials, cosmetics,
   achievements, quests, titles, balancing formulas
   ═══════════════════════════════════════════════════════════════ */
const LEAGUES = [
  { name: 'SCHULHOF', sub: 'Deine Schule', cup: 'PAUSENHOF-POKAL', col: '#5be36a', arena: 0 },
  { name: 'STADTLIGA', sub: 'Die Schulen der Stadt', cup: 'STADTMEISTERSCHAFT', col: '#3fa9ff', arena: 1 },
  { name: 'LANDESLIGA', sub: 'Das ganze Bundesland', cup: 'LANDESPOKAL', col: '#b56cff', arena: 2 },
  { name: 'BUNDESLIGA', sub: 'Ganz Deutschland', cup: 'BUNDESPOKAL', col: '#ff9a1f', arena: 3 },
  { name: 'WELTLIGA', sub: 'Die Besten der Welt', cup: 'WELTPOKAL', col: '#ffcf3a', arena: 4 },
];
const TRAITS = {
  standard: { label: 'AUSGEGLICHEN', desc: 'Kein besonderer Stil.' },
  aggressiv: { label: 'AGGRESSIV', desc: 'Greift ständig an. Weich aus und konter!' },
  blitz: { label: 'BLITZSCHNELL', desc: 'Sehr schnell. Halte Abstand mit Kicks.' },
  ausweicher: { label: 'AUSWEICHER', desc: 'Weicht oft aus. Locke ihn mit Finten.' },
  panzer: { label: 'PANZER', desc: 'Viel HP, kaum Rückstoß, aber langsam.' },
  konter: { label: 'KONTER-PROFI', desc: 'Bestraft verfehlte Schläge sofort!' },
  techniker: { label: 'TECHNIKER', desc: 'Nutzt oft Spezialangriffe.' },
};
const L = (skin, hair, hairStyle, top, topStyle, pants, acc, accCol, shoes) => ({ skin, hair, hairStyle, top, topStyle, pants, acc: acc || 'none', accCol, shoes: shoes || '#4a2c16' });
const OPP_DEF = [
  [ // SCHULHOF
    ['JONAS', 'standard', L('#f0dab0', '#c8a050', 'kurz', '#5a8ac0', 'shirt', '#3a4a6a'), 'Äh... muss das echt sein?'],
    ['MIA', 'blitz', L('#f0b98a', '#8a3a18', 'zopf', '#e05a8a', 'hoodie', '#2a2a40'), 'Ich bin schneller als die Pausenklingel!'],
    ['MERT', 'aggressiv', L('#c98a58', '#1a1410', 'stachel', '#c03030', 'jacke', '#2a2a2a'), 'Mein Pausenbrot gehört MIR!'],
    ['LUCA', 'ausweicher', L('#f5c58a', '#5a3a10', 'locken', '#2e8a40', 'trikot', '#1e2440'), 'Fang mich doch, wenn du kannst!'],
    ['FINN', 'konter', L('#f0b98a', '#d0c080', 'kurz', '#3a3a44', 'jacke', '#4a3a2a', 'brille'), 'Mach du ruhig den ersten Fehler...'],
    ['KEVIN', 'panzer', L('#e8a878', '#3a2808', 'kurz', '#202028', 'hoodie', '#2a2a2a', 'cap', '#d8382c', '#e8e8e8'), 'Auf DIESEM Hof bin ICH der Chef!', 'DER SCHRANK'],
  ],
  [ // STADTLIGA
    ['DENIZ', 'aggressiv', L('#c07038', '#0e0e0e', 'stachel', '#e07a20', 'trikot', '#202020'), 'Bolzplatz-Regeln: keine Regeln!'],
    ['LENA', 'techniker', L('#f0dab0', '#e0c070', 'lang', '#f0f0f0', 'jacke', '#2a2a2a', 'stirnband', '#d8382c'), 'Ich hab den gelben Gürtel. Du nicht.'],
    ['EMIR', 'blitz', L('#b87850', '#1a0f00', 'kurz', '#20a0a0', 'shirt', '#1a1a3a', 'kopfhoerer', '#2e5ea8'), 'Warst du schon dran? Zu langsam!'],
    ['NOAH', 'ausweicher', L('#8a4820', '#0e0e0e', 'locken', '#6a3aa0', 'hoodie', '#2a2a2a'), 'Daneben! Und nochmal daneben!'],
    ['TIMO', 'panzer', L('#f5c58a', '#8a3a18', 'glatze', '#3a6a3a', 'shirt', '#3a2a1a'), 'Ich spür gar nix.'],
    ['MURAT', 'aggressiv', L('#c98a58', '#0e0e0e', 'kurz', '#5a3418', 'jacke', '#1a1a1a', 'stirnband', '#f0f0f0'), 'Die ganze Stadt kennt meinen Namen.', 'EISENFAUST'],
  ],
  [ // LANDESLIGA
    ['LEON', 'konter', L('#f0b98a', '#2a1800', 'kurz', '#2a3a6a', 'jacke', '#2a2a2a', 'brille'), 'Ich lese dich wie ein Schulbuch.'],
    ['SOFIA', 'blitz', L('#d4915a', '#1a0f00', 'zopf', '#e0303a', 'trikot', '#1a1a1a'), 'Die Turnhalle ist mein Wohnzimmer.'],
    ['ELIAS', 'panzer', L('#f0dab0', '#d0c080', 'kurz', '#4a4a58', 'hoodie', '#2a2a3a'), 'Medizinball? Mein Kopfkissen.'],
    ['SAMI', 'aggressiv', L('#c07038', '#0e0e0e', 'irokese', '#c0a020', 'shirt', '#202020'), 'Pfeif endlich an, Schiri!'],
    ['HANNA', 'techniker', L('#f5c58a', '#8a3a18', 'lang', '#2e8a40', 'jacke', '#1e2440', 'stirnband', '#ffcf3a'), 'Präzision schlägt rohe Kraft.'],
    ['VIKTOR', 'blitz', L('#f0b98a', '#d8382c', 'irokese', '#a01818', 'trikot', '#101010', 'none', null, '#101010'), 'Landesmeister. Dreimal in Folge.', 'DER HAMMER'],
  ],
  [ // BUNDESLIGA
    ['JAN', 'panzer', L('#f0dab0', '#5a3a10', 'glatze', '#3a3a44', 'shirt', '#3a2a1a', 'kette'), 'Ich bin wie eine Wand.'],
    ['KARIM', 'konter', L('#b87850', '#0e0e0e', 'kurz', '#205a8a', 'jacke', '#101820', 'sonnenbrille'), 'Ein Fehler – und es ist vorbei.'],
    ['NELE', 'techniker', L('#f0dab0', '#e8e0d0', 'zopf', '#7a3ac0', 'hoodie', '#2a2a3a', 'kopfhoerer', '#ff5ac8'), 'Meine Technik ist mein Beat.'],
    ['NICO', 'aggressiv', L('#d4915a', '#3a2808', 'stachel', '#e05020', 'jacke', '#202020', 'bandana', '#202020'), 'Über den Dächern wird nicht geredet!'],
    ['BEN', 'blitz', L('#f5c58a', '#c8a050', 'kurz', '#30c0e0', 'trikot', '#1a1a3a', 'cap', '#202020'), 'Siehst du mich? Nein? Gut.'],
    ['TORNADO-TOM', 'konter', L('#f0b98a', '#e8e8f0', 'stachel', '#2050c0', 'hoodie', '#101020', 'sonnenbrille'), 'Hier oben bin ICH der Sturm.', 'STURMKÖNIG'],
  ],
  [ // WELTLIGA
    ['DIEGO', 'aggressiv', L('#c98a58', '#1a0f00', 'locken', '#f0c020', 'trikot', '#2050c0'), '¡Vamos! Jetzt wird es heiß!'],
    ['YUKI', 'blitz', L('#f0dab0', '#0e0e0e', 'lang', '#f0f0f0', 'jacke', '#c02030', 'stirnband', '#d8382c'), 'Schneller als dein Schatten.'],
    ['IVAN', 'panzer', L('#f5d0b0', '#e0d0a0', 'kurz', '#4a6a3a', 'shirt', '#2a2a2a'), 'In meiner Heimat ist Winter. Immer.'],
    ['AMARA', 'techniker', L('#7a4020', '#0e0e0e', 'locken', '#e07020', 'hoodie', '#2a1a10', 'kette'), 'Jede Bewegung ist Kunst.'],
    ['MALIK', 'konter', L('#8a4820', '#0e0e0e', 'glatze', '#202020', 'jacke', '#101010', 'sonnenbrille'), 'Ich warte. Du machst den Fehler.'],
    ['GOLIATH', 'panzer', L('#d4a070', '#2a1a10', 'glatze', '#141418', 'shirt', '#141418', 'kette', null, '#141418'), 'Noch nie hat mich jemand umgehauen.', 'DER UNBESIEGBARE'],
  ],
];

/* opponent factory */
function makeOpp(tier, rank, extraScale = 0) {
  const d = OPP_DEF[tier][rank];
  const boss = rank === 5;
  const trait = d[1];
  const sk = clamp(0.18 + tier * 0.15 + rank * 0.03 + (boss ? 0.1 : 0) + extraScale * 0.05, 0.1, 0.97);
  const o = {
    id: tier + '_' + rank, tier, rank, boss, name: d[0], nick: d[4] || '', trait, look: d[2], line: d[3],
    hp: Math.round((95 + tier * 48 + rank * 9 + (boss ? 75 : 0)) * (trait === 'panzer' ? 1.25 : 1) * (1 + extraScale * 0.12)),
    dmg: (0.85 + tier * 0.24 + rank * 0.035 + (boss ? 0.18 : 0)) * (1 + extraScale * 0.06),
    spd: (1 + tier * 0.09 + rank * 0.02) * (trait === 'blitz' ? 1.22 : trait === 'panzer' ? 0.86 : 1),
    tech: clamp(1 - tier * 0.05 - (trait === 'blitz' ? 0.1 : 0), 0.7, 1),
    kbRes: trait === 'panzer' ? 0.45 : boss ? 0.7 : 1,
    skill: sk,
    special: trait === 'techniker' ? 'wirbel' : boss ? ['donner', 'donner', 'wirbel', 'rempler', 'donner'][tier] : (tier >= 2 ? ['wirbel', 'donner', 'rempler'][(tier + rank) % 3] : 'wirbel'),
    scale: boss ? 2.95 : 2.6,
  };
  o.rating = oppRating(o);
  return o;
}
function oppRating(o) { return Math.round(o.hp * 0.25 + o.dmg * 40 + o.spd * 20 + o.skill * 60); }
function playerRating() { const s = save.stats; return Math.round(pMaxHp() * 0.25 + pDmgM() * 40 + pSpd() * 20 + 30 + (s.technik - 1) * 1.6); }

/* player derived stats (levels 1..50) */
const STAT_MAX = 50;
function pMaxHp() { return 100 + (save.stats.ausdauer - 1) * 7; }
function pDmgM() { return 1 + (save.stats.kraft - 1) * 0.045; }
function pSpd() { return 1 + (save.stats.tempo - 1) * 0.012; }
function pTech() { return Math.max(0.68, 1 - (save.stats.technik - 1) * 0.0068); }
function pStaRegen() { return 0.42 + (save.stats.ausdauer - 1) * 0.008; }
function trainCost(stat) { const l = save.stats[stat]; return Math.round(18 + l * 9 + l * l * 0.9); }

/* ═══ ITEMS ═══ */
const ITEMS = {
  riegel: { icon: 'riegel', name: 'ENERGIERIEGEL', desc: 'Heilt sofort 30% deiner HP.', price: 40, tier: 0 },
  cola: { icon: 'cola', name: 'COLA', desc: '6 Sek. schneller + doppelte Ausdauer.', price: 55, tier: 0 },
  chili: { icon: 'chili', name: 'FEUER-CHILI', desc: 'Dein nächster Treffer macht x2 Schaden.', price: 65, tier: 0 },
  schoner: { icon: 'schoner', name: 'SCHONER', desc: '8 Sek. nur halber Schaden.', price: 80, tier: 1 },
  pfeife: { icon: 'pfeife', name: 'LEHRER-PFEIFE', desc: '"Lehrer guckt!" Gegner erstarrt 1,5 Sek.', price: 110, tier: 2 },
};
const ITEM_IDS = Object.keys(ITEMS);
const SPECIALS = {
  wirbel: { icon: 'wirbel', name: 'WIRBELTRITT', desc: '360°-Kick. Trifft rundherum.', price: 0, tier: 0 },
  donner: { icon: 'donner', name: 'DONNERFAUST', desc: 'Aufgeladener Mega-Schlag. Macht schwindelig.', price: 900, tier: 1 },
  rempler: { icon: 'rempler', name: 'TURBO-REMPLER', desc: 'Sprint-Attacke quer durch die Arena.', price: 1500, tier: 2 },
};
const UPGRADES = {
  rucksack: { icon: 'backpack', name: 'GROSSER RUCKSACK', desc: '3 Items pro Kampf statt 2.', price: 1400 },
  kleeblatt: { icon: 'clover', name: 'GLÜCKSKLEE', desc: '+20% Münzen aus allen Kämpfen.', price: 2400 },
  zweiteluft: { icon: 'bolt', name: 'ZWEITE LUFT', desc: 'Starte jeden Kampf mit 35% Power.', price: 1800 },
};

/* ═══ COSMETICS ═══ */
const COSM = {
  hairStyle: [['kurz', 'KURZ', 0], ['stachel', 'STACHEL', 0], ['locken', 'LOCKEN', 0], ['lang', 'LANG', 200], ['zopf', 'ZOPF', 200], ['glatze', 'BUZZ', 150], ['irokese', 'IROKESE', 450]],
  hair: [['#5a2c12', 'BRAUN', 0], ['#1a1410', 'SCHWARZ', 0], ['#c8a050', 'BLOND', 0], ['#8a3a18', 'ROT', 0], ['#e8e8f0', 'WEISS', 600, 'flawless'], ['#3fa9ff', 'BLAU', 400], ['#ff5ac8', 'PINK', 400], ['#5be36a', 'GRÜN', 400], ['#b56cff', 'LILA', 500]],
  topStyle: [['jacke', 'JACKE', 0], ['shirt', 'T-SHIRT', 0], ['hoodie', 'HOODIE', 250], ['trikot', 'TRIKOT', 350]],
  top: [['#5f7a2e', 'OLIV', 0], ['#2e5ea8', 'BLAU', 0], ['#a83030', 'ROT', 0], ['#3a3a44', 'GRAPHIT', 0], ['#e8e8e8', 'WEISS', 150], ['#e07a20', 'ORANGE', 150], ['#6a3aa0', 'LILA', 200], ['#208a8a', 'PETROL', 200], ['#ff5ac8', 'PINK', 300], ['#141418', 'SCHWARZ', 300], ['#d8a830', 'GOLD', 3000, 'champ']],
  pants: [['#2a2f45', 'DUNKELBLAU', 0], ['#2e2e2e', 'SCHWARZ', 0], ['#4a3a2a', 'BRAUN', 0], ['#4a6aa0', 'JEANS', 120], ['#3a4a2a', 'KHAKI', 120], ['#a83030', 'ROT', 200], ['#d8d8d8', 'WEISS', 250]],
  skin: [['#f5d0b0', '1', 0], ['#f0b98a', '2', 0], ['#e0a070', '3', 0], ['#c98a58', '4', 0], ['#a86a3a', '5', 0], ['#7a4020', '6', 0]],
  acc: [['none', 'OHNE', 0], ['stirnband', 'STIRNBAND', 150], ['cap', 'CAP', 300], ['brille', 'BRILLE', 200], ['bandana', 'BANDANA', 250], ['sonnenbrille', 'SONNENBRILLE', 600], ['kopfhoerer', 'KOPFHÖRER', 700], ['pflaster', 'PFLASTER', 0, 'perfect10'], ['kette', 'GOLDKETTE', 1200, 'cups5'], ['krone', 'KRONE', 0, 'champ']],
};
const COSM_LABEL = { hairStyle: 'FRISUR', hair: 'HAARFARBE', topStyle: 'OBERTEIL', top: 'FARBE', pants: 'HOSE', skin: 'HAUT', acc: 'EXTRA' };
function cosmOwned(cat, id) { if (cat === 'skin') return true; const def = COSM[cat].find(c => c[0] === id); if (def && def[2] === 0 && !def[3]) return true; return (save.owned[cat] || []).includes(id); }
function cosmLocked(cat, id) { const def = COSM[cat].find(c => c[0] === id); if (!def || !def[3]) return false; return !save.ach[def[3]]; }

/* ═══ TITLES ═══ */
const TITLES = [[1, 'PAUSENHOF-NEULING'], [3, 'KLASSEN-RABAUKE'], [6, 'PAUSENBROT-RETTER'], [10, 'HOFKÖNIG'], [15, 'STADTGESPRÄCH'], [20, 'LANDES-LEGENDE'], [28, 'BUNDES-ASS'], [36, 'WELTKLASSE'], [45, 'SCHULHOF-GOTT']];
function titleFor(lvl) { let t = TITLES[0][1]; for (const [l, n] of TITLES) if (lvl >= l) t = n; return t; }
function xpForLevel(l) { return Math.round(80 * Math.pow(l, 1.45)); }

/* ═══ ACHIEVEMENTS ═══ */
const ACH = [
  ['first', 'ERSTER SIEG', 'Gewinne deinen ersten Kampf.', 60, s => s.rec.wins >= 1],
  ['w10', 'HOF-HELD', 'Gewinne 10 Kämpfe.', 150, s => s.rec.wins >= 10],
  ['w50', 'UNAUFHALTSAM', 'Gewinne 50 Kämpfe.', 600, s => s.rec.wins >= 50],
  ['w150', 'LEGENDE', 'Gewinne 150 Kämpfe.', 1500, s => s.rec.wins >= 150],
  ['ko25', 'K.O.-KÜNSTLER', 'Schaffe 25 K.O.-Siege.', 400, s => s.rec.ko >= 25],
  ['c5', 'KOMBO-STARTER', 'Lande eine 5er-Kombo.', 100, s => s.rec.bestCombo >= 5],
  ['c10', 'KOMBO-KÖNIG', 'Lande eine 10er-Kombo.', 500, s => s.rec.bestCombo >= 10],
  ['perfect10', 'WIE EIN SCHATTEN', '10x perfekt ausgewichen. Belohnung: Pflaster', 250, s => s.rec.perfects >= 10],
  ['counter25', 'KONTER-PROFI', 'Lande 25 Konter.', 300, s => s.rec.counters >= 25],
  ['sp10', 'SPEZIALIST', 'Treffe 10x mit Spezialangriffen.', 250, s => s.rec.specialHits >= 10],
  ['spko', 'SHOWMASTER', 'Gewinne mit einem Spezial-Finisher.', 200, s => s.rec.specialKO >= 1],
  ['flawless', 'UNBERÜHRBAR', 'Gewinne ohne Schaden. Belohnung: weiße Haare', 400, s => s.rec.flawless >= 1],
  ['l1', 'AUFSTEIGER', 'Steige in die Stadtliga auf.', 250, s => s.tier >= 1],
  ['l2', 'LANDESWEIT', 'Steige in die Landesliga auf.', 450, s => s.tier >= 2],
  ['l3', 'BUNDESWEIT', 'Steige in die Bundesliga auf.', 800, s => s.tier >= 3],
  ['l4', 'WELTBÜHNE', 'Steige in die Weltliga auf.', 1200, s => s.tier >= 4],
  ['champ', 'WELTMEISTER', 'Besiege Goliath. Belohnung: Krone + Gold', 3000, s => s.champion],
  ['cup1', 'POKALSIEGER', 'Gewinne ein Turnier.', 300, s => s.rec.cups >= 1],
  ['cups5', 'POKALSAMMLER', 'Gewinne 5 Turniere. Belohnung: Goldkette', 900, s => s.rec.cups >= 5],
  ['m10', 'MARATHON-LÄUFER', 'Besiege 10 Gegner im Pausen-Marathon.', 350, s => s.rec.marathonBest >= 10],
  ['m25', 'EISERNE LUNGE', 'Besiege 25 Gegner im Pausen-Marathon.', 1000, s => s.rec.marathonBest >= 25],
  ['t10', 'FLEISSIG', 'Trainiere 10 Mal.', 150, s => s.rec.trainings >= 10],
  ['athlet', 'ATHLET', 'Bringe alle Werte auf 15.', 700, s => Object.values(s.stats).every(v => v >= 15)],
  ['style5', 'STYLE-IKONE', 'Kaufe 5 Style-Teile.', 250, s => s.rec.styleBuys >= 5],
  ['daily7', 'TREUE SEELE', 'Hole dir 7 Tage in Folge den Tagesbonus.', 500, s => s.daily.best >= 7],
  ['q20', 'PFLICHTBEWUSST', 'Erledige 20 Tagesaufgaben.', 450, s => s.rec.questsDone >= 20],
  ['streak5', 'IN FAHRT', 'Gewinne 5 Kämpfe in Folge.', 300, s => s.rec.bestStreak >= 5],
  ['rich', 'TASCHENGELD-MILLIONÄR', 'Verdiene insgesamt 10.000 Münzen.', 500, s => s.earned >= 10000],
];

/* ═══ DAILY QUESTS ═══ */
const QUEST_POOL = [
  ['win3', 'Gewinne 3 Kämpfe', 3, 90], ['hits30', 'Lande 30 Treffer', 30, 70], ['combo5', 'Schaffe eine 5er-Kombo', 1, 80],
  ['perfect3', 'Weiche 3x perfekt aus', 3, 90], ['special3', 'Treffe 3x mit Spezial', 3, 80], ['counter5', 'Lande 5 Konter', 5, 80],
  ['train2', 'Trainiere 2x', 2, 60], ['marathon5', 'Schaffe 5 Gegner im Marathon', 5, 120], ['ko2', 'Gewinne 2x per K.O.', 2, 90],
  ['item3', 'Benutze 3 Items im Kampf', 3, 60], ['hp70', 'Gewinne mit über 70% HP', 1, 100], ['kick15', 'Lande 15 Kicks', 15, 70],
];
const DAILY_REWARDS = [[60, null], [0, 'riegel'], [120, null], [0, 'cola'], [180, null], [0, 'pfeife'], [400, 'chili']];

