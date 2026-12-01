
/* Heirs of Aldermere: tables and small helpers. Every balance number lives here or at the top of core.js. */
(function (root) {
  'use strict';
  var H = root.Heirs = root.Heirs || {};

  /* ---------- random helpers (seedable for tests) ---------- */
  var rng = Math.random;
  H.setRng = function (f) { rng = f || Math.random; };
  H.r = function () { return rng(); };
  H.rint = function (a, b) { return a + Math.floor(rng() * (b - a + 1)); };
  H.pick = function (arr) { return arr[Math.floor(rng() * arr.length)]; };
  H.chance = function (p) { return rng() < p; };
  H.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  H.seeded = function (a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  H.hash = function (str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  H.weighted = function (items, weightFn) {
    var total = 0, w = items.map(function (it) { var x = Math.max(0, weightFn(it)); total += x; return x; });
    if (total <= 0) return null;
    var x = rng() * total;
    for (var i = 0; i < items.length; i++) { x -= w[i]; if (x < 0) return items[i]; }
    return items[items.length - 1];
  };

  H.hooks = { actions: [], year: [], succeed: [], ach: [], events: [] };
  H.VERSION = 6;
  H.START_YEAR = 1000;
  H.LEGACY_START_YEAR = 1250;
  H.END_YEAR = 2100; // dynasty milestone, not a hard end
  /* 0.7: development year. The year of recorded history that the dynasty's country is living through: it decides which trades, goods,
     prices, vehicles, events and ages exist. It equals the calendar year unless the save has a world of its own (world-epoch.js).
     Calendar years (s.year) are still used for ages, dates, durations and the chronicle. */
  H.dy = function (s) { return s && s.epoch && H.epoch ? H.epoch.dev(s) : s.year; };
  /* Text for a development-year requirement ("the year 1580"): unchanged in recorded history, this world's own year otherwise. */
  H.whenText = function (s, devYear) { return s && s.epoch && H.epoch ? H.epoch.label(s, devYear) : String(devYear); };
  H.ACTS_PER_YEAR = 2;
  H.ADULT_AGE = 16;
  H.HERIOT = 0.20;        // share of the estate taken by the lord at death, lowered by a better house
  H.EVENT_PROB = 0.6;

  /* ---------- eras ---------- */
  H.ERAS = [
    { id: 'landed', name: 'The Landed Age', short: 'Landed', from: 1000, prices: 1.0,
      mult: { farmer: 1.0, smith: 1.0, merchant: 0.8, innkeeper: 1.0, soldier: 1.0, cleric: 1.0, scribe: 0.9, physician: 1.0 },
      text: 'The old wars are over and the realm has settled. Land is power, and those who work it pay dues to those who hold it.' },
    { id: 'fairs', name: 'The Age of Fairs', short: 'Fairs', from: 1300, prices: 1.15,
      mult: { farmer: 1.0, smith: 1.1, merchant: 1.4, mason: 1.1, innkeeper: 1.2, soldier: 0.9, cleric: 1.0, scribe: 1.1, physician: 1.0 },
      text: 'King Aldric opens free fairs in every market town. Traders prosper, and the new cathedrals need masons.' },
    { id: 'grey', name: 'The Grey Death', short: 'Grey Death', from: 1348, prices: 1.3,
      mult: { farmer: 1.5, smith: 1.3, merchant: 1.0, mason: 1.0, innkeeper: 0.9, soldier: 1.0, cleric: 1.1, scribe: 1.0, physician: 1.8 },
      text: 'A sickness the people call the Grey Death comes in on the harbour ships. So many die that hands are scarce and the survivors can ask more. Trade shrinks.' },
    { id: 'sail', name: 'The Age of Sail', short: 'Sail', from: 1415, prices: 1.5,
      mult: { farmer: 1.2, smith: 1.3, merchant: 1.8, mason: 1.2, navigator: 1.0, innkeeper: 1.2, soldier: 1.0, cleric: 1.0, scribe: 1.2, physician: 1.2 },
      text: 'The first deep-sea ships leave Merrowport and return with news of far coasts. The sea pays better than the land, to those who come back.' },
    { id: 'empire', name: 'The Age of Empire', short: 'Empire', from: 1500, prices: 1.75,
      mult: { farmer: 1.1, smith: 1.4, merchant: 2.0, mason: 1.3, navigator: 1.3, innkeeper: 1.3, soldier: 1.3, cleric: 0.9, scribe: 1.4, physician: 1.3 },
      text: 'Colonies and trading posts make the crown rich. Spice, silver and sugar flood the ports, and prices follow them up.' },
    { id: 'crowns', name: 'The Age of Crowns', short: 'Crowns', from: 1580, prices: 2.0,
      mult: { farmer: 1.0, smith: 1.4, merchant: 1.7, mason: 1.2, navigator: 1.1, innkeeper: 1.4, soldier: 1.5, cleric: 0.9, scribe: 1.5, physician: 1.4 },
      text: 'The crown of Aldermere is joined to a neighbour\'s by marriage. Expect new taxes and new wars, and a court that wants soldiers and clerks.' },
    { id: 'reason', name: 'The Age of Reason', short: 'Reason', from: 1700, prices: 2.2,
      mult: { farmer: 1.1, smith: 1.6, merchant: 1.9, mason: 1.4, navigator: 1.2, innkeeper: 1.5, soldier: 1.1, cleric: 0.9, scribe: 1.7, physician: 1.8 },
      text: 'Scholars, surgeons and engineers are the fashion. Learning pays, and the old guilds are losing their grip.' },
    { id: 'industrial', name: 'The Industrial Age', short: 'Industry', from: 1800, prices: 2.7,
      mult: { farmer: 1.0, smith: 1.8, merchant: 2.0, mason: 1.6, navigator: 1.5, innkeeper: 1.5, soldier: 1.2, cleric: 0.9, scribe: 1.7, physician: 1.9 },
      text: 'Industry and urban growth shape the economy. Industrial careers are available; political systems still follow the classic simulation.' },
    { id: 'modern', name: 'The Modern Age', short: 'Modern', from: 1900, prices: 3.2,
      mult: { farmer: 0.95, smith: 1.9, merchant: 2.1, mason: 1.7, navigator: 1.5, innkeeper: 1.6, soldier: 1.4, cleric: 0.9, scribe: 1.9, physician: 2.1 },
      text: 'Mass production and international trade define a changing world. Modern institutions and events are still in development.' },
    { id: 'postwar', name: 'The Post-war Age', short: 'Post-war', from: 1950, prices: 3.7,
      mult: { farmer: 0.95, smith: 1.9, merchant: 2.2, mason: 1.8, navigator: 1.6, innkeeper: 1.7, soldier: 1.3, cleric: 0.9, scribe: 2.0, physician: 2.3 },
      text: 'Reconstruction and global trade offer new opportunities. Modern institutions and events are still in development.' },
    { id: 'global', name: 'The Global Age', short: 'Global', from: 2000, prices: 4.2,
      mult: { farmer: 0.95, smith: 1.9, merchant: 2.4, mason: 1.8, navigator: 1.7, innkeeper: 1.8, soldier: 1.3, cleric: 0.9, scribe: 2.2, physician: 2.5 },
      text: 'A connected world and a new millennium. Digital careers, international government and research shape the future.',
      own: 'A connected world. Digital careers, international government and research shape the future.' },
    { id:'automation', name:'The Age of Automation', short:'Automation', from:2050, prices:4.7,
      mult:{farmer:1.0,smith:1.7,merchant:2.4,engineer:1.4,programmer:1.4,robotics_engineer:1.6,ai_specialist:1.6,astronaut:1.2},text:'Advanced automation and space research reshape the economy. Discoveries depend on scientific progress.' },
    { id:'spaceage', name:'The Interplanetary Age', short:'Space', from:2100, prices:5.2,
      mult:{farmer:1.1,merchant:2.4,engineer:1.5,programmer:1.5,robotics_engineer:1.7,ai_specialist:1.7,astronaut:1.6,aerospace_engineer:1.6},text:'Humanity may establish settlements beyond Earth if research and missions succeed. The dynasty continues beyond the milestone.' }
  ];

  /* ---------- places ---------- */
  H.PLACES = {
    hollowford: { id: 'hollowford', name: 'Hollowford', kind: 'Village', prices: 0.85, x: 18, y: 70,
      make: ['grain', 'wool'], want: ['iron', 'cloth'],
      mult: { farmer: 1.2, smith: 0.95, merchant: 0.8, innkeeper: 0.9, soldier: 0.9, cleric: 1.0 },
      text: 'A farming village by a slow river. Cheap to live in, but only the plain trades are worth anything here.' },
    stonebridge: { id: 'stonebridge', name: 'Stonebridge', kind: 'Market town', prices: 1.0, x: 46, y: 42,
      make: ['iron', 'cloth'], want: ['grain', 'wine'],
      mult: { farmer: 0.9, smith: 1.15, merchant: 1.2, mason: 1.2, innkeeper: 1.15, physician: 1.0, scribe: 1.0, soldier: 1.0, cleric: 1.0 },
      text: 'A walled market town with a guildhall and a weekly fair. A good place for craftsmen.' },
    merrowport: { id: 'merrowport', name: 'Merrowport', kind: 'Harbour city', prices: 1.1, x: 84, y: 74,
      make: ['wine', 'spice'], want: ['wool', 'iron'],
      mult: { farmer: 0.8, smith: 1.0, merchant: 1.5, mason: 1.0, navigator: 1.3, innkeeper: 1.25, physician: 1.0, scribe: 1.1, soldier: 1.0, cleric: 0.9 },
      text: 'The kingdom\'s great harbour. Ships, cargo and quick money, and the only place where a navigator can find a berth.' },
    highcrest: { id: 'highcrest', name: 'Highcrest', kind: 'Capital', prices: 1.3, x: 74, y: 18,
      make: ['cloth', 'wine'], want: ['grain', 'spice', 'wool'],
      mult: { farmer: 0.7, smith: 1.1, merchant: 1.3, mason: 1.3, innkeeper: 1.3, physician: 1.4, scribe: 1.5, soldier: 1.4, cleric: 1.2 },
      text: 'The royal city. Everything costs more, but clerks, surgeons and soldiers are paid well, and the court notices success.' }
  };
  H.PLACE_ORDER = ['hollowford', 'stonebridge', 'merrowport', 'highcrest'];
  H.MOVE_COST = 35;
  H.GOODS = {
    grain: { name: 'grain', from: 1000 }, wool: { name: 'wool', from: 1000 }, iron: { name: 'iron', from: 1000 },
    cloth: { name: 'cloth', from: 1000 }, wine: { name: 'wine', from: 1000 }, spice: { name: 'spice', from: 1415 }
  };
  H.SEASONS = [
    { id: 'summer', name: 'Spring and summer', short: 'Summer', mult: { farmer: 1.3, mason: 1.15, navigator: 1.2, soldier: 1.0 }, lesson: 1 },
    { id: 'winter', name: 'Autumn and winter', short: 'Winter', mult: { farmer: 0.7, mason: 0.85, navigator: 0.8, innkeeper: 1.15, scribe: 1.05, physician: 1.1, smith: 1.05 }, lesson: 0.85 }
  ];
  /* Where you begin. */
  H.ORIGINS = {
    serf:      { name: 'Serf', text: 'Bound to the land of Hollowford with 15 gold. The hardest start and the longest climb.', gold: 15, rank: 0, place: 'hollowford', trade: null, pres: 0 },
    craftsman: { name: 'Craftsman\'s child', text: 'A freeman of Hollowford who learned the forge from a parent. 25 gold and a level in smithing.', gold: 25, rank: 1, place: 'hollowford', trade: 'smith', pres: 0 },
    gentleman: { name: 'Gentleman\'s younger child', text: 'No land to inherit, but you read and write. Starts in Stonebridge as a freeman scribe with 50 gold and a little standing.', gold: 50, rank: 1, place: 'stonebridge', trade: 'scribe', pres: 8 }
  };
  H.ORIGIN_ORDER = ['serf', 'craftsman', 'gentleman'];
  H.DIFF = {
    easy:   { name: 'Gentle', text: 'Lower costs, slower rivals and longer lives.', upkeep: 0.85, rival: 0.85, death: 0.85, gold: 20 },
    normal: { name: 'Standard', text: 'The intended game.', upkeep: 1, rival: 1, death: 1, gold: 0 },
    hard:   { name: 'Harsh', text: 'Dearer living, ambitious rivals and shorter lives.', upkeep: 1.2, rival: 1.25, death: 1.12, gold: -5 }
  };
  H.DIFF_ORDER = ['easy', 'normal', 'hard'];
  /* Household staff */
  H.STAFF = {
    steward: { name: 'Steward', cost: 60, wage: 8, rank: 2, text: 'Runs the estate while you work: one more action every year.' },
    nanny:   { name: 'Nanny', cost: 30, wage: 4, rank: 1, text: 'Infants in the house are much safer from hard winters.' }
  };
  H.STAFF_ORDER = ['steward', 'nanny'];
  /* Founder perks: one for each achievement earned in any earlier run. */
  H.SCENARIOS = {
    foundation: { year: 1000, name: 'The Age of Foundations, 1000', text: 'Begin amid emerging kingdoms and rival noble houses. Build your own legacy in an alternate history.' },
    highmedieval: { year: 1150, name: 'The Age of Kingdoms, 1150', text: 'A world of growing towns, royal courts and territorial ambition.' },
    standard: { year: 1250, name: 'The Landed Age, 1250', text: 'Build a dynasty from medieval fields and established kingdoms.' },
    plague:   { year: 1348, name: 'The Grey Death, 1348', text: 'The plague is at the harbour gates. Survive it, then rebuild a house in a changed world.' },
    sail:     { year: 1415, name: 'The Age of Sail, 1415', text: 'Ships leave Merrowport for far coasts. Trade, navigators and colonies reward the bold.' },
    crowns:   { year: 1580, name: 'The Age of Crowns, 1580', text: 'Begin among courts and wars, with the oldest houses already well established.' },
    empire:   { year: 1500, name: 'The Age of Discovery, 1500', text: 'Ocean voyages, maritime trade and overseas expansion open new paths to wealth.' },
    reason:   { year: 1700, name: 'The Age of Reason, 1700', text: 'Learning, medicine and commerce grow in importance.' },
    industrial: { year: 1800, name: 'The Industrial Age, 1800', text: 'An industrial-era start (experimental simulation).' },
    midindustrial: { year: 1850, name: 'Industrial Expansion, 1850', text: 'Begin midway through the Industrial Age (experimental).' },
    modern:   { year: 1900, name: 'The Modern Age, 1900', text: 'Begin in the twentieth century (experimental).', own: 'Begin in an age of mass production and world trade (experimental).' },
    greatwar: { year: 1914, name: 'The Age of Global Conflict, 1914', text: 'Begin in an age of international tension and industrial change. Historical wars are not yet simulated.' },
    reconstruction: { year: 1945, name: 'The Age of Reconstruction, 1945', text: 'Rebuild a family fortune at the dawn of a new international order.' },
    postwar:  { year: 1950, name: 'The Post-war Age, 1950', text: 'Begin in the mid-twentieth century (experimental).', own: 'Begin in an age of rebuilding and growing prosperity (experimental).' },
    digital: { year: 1980, name: 'The Digital Revolution, 1980', text: 'Personal computing and emerging technology businesses offer new career and investment opportunities.' },
    global:   { year: 2000, name: 'The Global Age, 2000', text: 'Begin in the new millennium (experimental).', own: 'Begin in a connected, digital world (experimental).' }
  };
  H.SCENARIO_ORDER = ['foundation', 'highmedieval', 'standard', 'plague', 'sail', 'empire', 'crowns', 'reason', 'industrial', 'midindustrial', 'modern', 'greatwar', 'reconstruction', 'postwar', 'digital', 'global'];
  H.ARMS_COLORS = {
    red: { name: 'Red', hex: '#8c2f26' }, blue: { name: 'Blue', hex: '#2f5d9c' }, green: { name: 'Green', hex: '#3f6b34' },
    black: { name: 'Black', hex: '#2b2b30' }, purple: { name: 'Purple', hex: '#5b3f8c' }, gold: { name: 'Gold', hex: '#c9962b' }, white: { name: 'Silver', hex: '#e8e4d8' }
  };
  H.ARMS_COLOR_ORDER = ['red', 'blue', 'green', 'black', 'purple', 'gold', 'white'];
  H.ARMS_SYMBOLS = { star: 'Star', tower: 'Tower', tree: 'Oak', sword: 'Sword', wheat: 'Wheat', ship: 'Ship', moon: 'Crescent', cross: 'Cross' };
  H.ARMS_SYMBOL_ORDER = ['star', 'tower', 'tree', 'sword', 'wheat', 'ship', 'moon', 'cross'];
  H.BUILDINGS = {
    chapel:    { name: 'Chapel', cost: 180, rank: 2, text: 'Two prestige every year, and gifts to the Church earn a fifth more.' },
    library:   { name: 'Library', cost: 220, rank: 2, text: 'Lessons cost an eighth less.' },
    stable:    { name: 'Stable', cost: 160, rank: 1, text: 'Cargo is safer on the road and sells a little better.' },
    granary:   { name: 'Granary', cost: 140, rank: 1, text: 'Rents bring a tenth more, and famine years hurt less.' },
    infirmary: { name: 'Infirmary', cost: 260, rank: 2, text: 'Two health every year, and fewer infants are lost.' }
  };
  H.BUILDING_ORDER = ['chapel', 'library', 'stable', 'granary', 'infirmary'];
  H.PERKS = {
    gen3:    { name: 'Family savings', text: 'Start with +20 gold.' },
    gen8:    { name: 'Old blood', text: 'Start with +8 prestige.' },
    noble:   { name: 'Free born', text: 'Start as a freeman at least.' },
    keep:    { name: 'Mason\'s friend', text: 'Houses cost 10% less.' },
    master:  { name: 'Gifted hands', text: 'Start with a gift for a random trade.' },
    rich:    { name: 'A nest egg', text: 'Start with +40 gold.' },
    relics:  { name: 'Family ledger', text: 'Start with the Ledger heirloom.' },
    first:   { name: 'A known name', text: 'Suitors accept more readily.' },
    plague:  { name: 'Hardy stock', text: 'Start with the robust trait.' },
    mayor:   { name: 'Friends at court', text: 'Every rival house starts friendlier.' },
    gmaster: { name: 'Guild connections', text: 'Lessons cost 15% less.' },
    long:    { name: 'Long-lived blood', text: 'Age tells on you more slowly after 45.' },
    end:     { name: 'Founders\' fame', text: 'Start with +15 prestige.' },
    landed:  { name: 'A family field', text: 'Start owning one field.' }
  };


  /* ---------- trades ---------- */
  H.TRADES = {
    farmer:    { name: 'Farmer',    base: 9,  vari: 0.15, wear: 1, entry: 0,   lesson: 4,  from: 1000, minRank: 0, note: 'Anyone can work a field. Poor pay, but steady.' },
    smith:     { name: 'Smith',     base: 13, vari: 0.15, wear: 2, entry: 40,  lesson: 9,  from: 1000, minRank: 0, note: 'Safe, well paid, hard on the body.' },
    merchant:  { name: 'Merchant',  base: 12, vari: 0.5,  wear: 1, entry: 50,  lesson: 10, from: 1000, minRank: 0, note: 'Uncertain pay. The richer you are, the more you earn.' },
    innkeeper: { name: 'Innkeeper', base: 12, vari: 0.3,  wear: 1, entry: 60,  lesson: 10, from: 1000, minRank: 0, note: 'Good money and good gossip. Taverns attract trouble.' },
    soldier:   { name: 'Soldier',   base: 13, vari: 0.3,  wear: 2, entry: 30,  lesson: 7,  from: 1000, minRank: 0, risk: 0.05, riskHit: 15, note: 'Paid in coin and scars. Never conscripted for free.' },
    cleric:    { name: 'Cleric',    base: 8,  vari: 0.1,  wear: 0, entry: 20,  lesson: 5,  from: 1000, minRank: 0, pres: 1, note: 'Poor pay, but every year of service earns standing.' },
    scribe:    { name: 'Scribe',    base: 14, vari: 0.2,  wear: 0, entry: 80,  lesson: 12, from: 1000, minRank: 1, note: 'Clerks read and write. Cheaper petitions to the crown.' },
    physician: { name: 'Physician', base: 17, vari: 0.2,  wear: 1, entry: 130, lesson: 16, from: 1000, minRank: 1, note: 'Treats your own family for free. Needed most in plague years.' },
    mason:     { name: 'Mason',     base: 15, vari: 0.2,  wear: 2, entry: 45,  lesson: 10, from: 1300, minRank: 0, note: 'Churches and city walls pay well for good stone.' },
    navigator: { name: 'Navigator', base: 22, vari: 0.5,  wear: 3, entry: 90,  lesson: 16, from: 1415, minRank: 1, risk: 0.08, riskHit: 18, note: 'The richest trade and the most dangerous.' }
  };
  H.TRADE_ORDER = ['farmer', 'smith', 'merchant', 'innkeeper', 'soldier', 'cleric', 'scribe', 'physician', 'mason', 'navigator'];

  /* World careers: numeric values are game balance, not real salaries. */
  var careerRows=[["banker","Banker",1700,23,105,14,0,0.35,1,1,"Manage loans and capital; earnings vary with business conditions.",[0.65,1.15,1.2,1.35]],["researcher","Researcher",1700,21,100,15,0,0.18,1,1,"Research and scholarship reward sustained education.",[0.8,1,1.05,1.4]],["laborer","Factory worker",1800,13,22,6,2,0.12,0,0,"Accessible industrial employment with modest pay.",[1,1.25,1.2,1.05]],["industrialist","Industrialist",1800,28,150,20,1,0.4,1,1,"Manage industrial production and accept variable profits.",[0.8,1.25,1.35,1.2]],["engineer","Engineer",1800,25,120,18,1,0.15,1,1,"Design machinery and infrastructure.",[0.9,1.2,1.15,1.25]],["train_driver","Train driver",1850,21,75,12,2,0.15,1,0,"Operate rail services; the work is physically demanding.",[0.85,1.15,1.1,1.2]],["journalist","Journalist",1850,20,65,11,0,0.3,1,1,"Report on trade, society and politics.",[0.8,1.05,1.1,1.3]],["entrepreneur","Entrepreneur",1850,27,120,18,1,0.45,1,1,"Build commercial ventures; returns are uncertain.",[0.9,1.2,1.25,1.3]],["mechanic","Mechanic",1900,23,65,12,1,0.14,0,0,"Maintain and repair machinery and motor vehicles.",[1.05,1.2,1.2,1.15]],["electrician","Electrician",1900,24,80,13,1,0.15,0,0,"Install and maintain electrical systems.",[1,1.15,1.15,1.25]],["pilot","Pilot",1903,30,160,20,1,0.25,1,0,"Train to fly aircraft; this profession unlocks after 1900.",[0.8,1.05,1.2,1.35]],["aircraft_mechanic","Aircraft mechanic",1950,28,100,16,1,0.15,1,0,"Inspect and maintain aircraft and their systems.",[0.85,1.05,1.2,1.25]],["aerospace_engineer","Aerospace engineer",1950,34,170,23,1,0.16,1,1,"Design and develop aircraft and aerospace systems.",[0.8,1.1,1.2,1.35]],["scientist","Scientist",1950,30,135,19,0,0.18,1,1,"Investigate new materials, medicine and technology.",[0.85,1.05,1.1,1.35]],["lawyer","Lawyer",1950,29,130,18,0,0.22,1,1,"Provide legal advice and representation.",[0.8,1.1,1.15,1.35]],["programmer","Software developer",1980,34,110,16,0,0.18,1,0,"Build software and digital services.",[1.05,1.15,1.2,1.3]],["investor","Investor",2000,32,170,22,0,0.5,1,0,"Invest capital; earnings fluctuate substantially.",[0.9,1.05,1.2,1.35]],["tech_entrepreneur","Tech entrepreneur",2000,38,190,24,1,0.45,1,1,"Develop technology businesses with uncertain returns.",[0.9,1.15,1.2,1.35]],["robotics_engineer","Robotics engineer",2050,41,180,25,1,0.15,1,1,"Speculative future career designing automated systems.",[1,1.15,1.2,1.35]],["ai_specialist","AI specialist",2050,43,185,26,0,0.2,1,1,"Speculative future career building intelligent systems.",[1.05,1.15,1.2,1.35]],["astronaut","Astronaut",2050,45,230,30,2,0.25,1,1,"Speculative future career in space operations; travel systems pending.",[0.8,1.05,1.2,1.4]]];
  careerRows.forEach(function(a){
    var id=a[0]; H.TRADES[id]={name:a[1],from:a[2],base:a[3],entry:a[4],lesson:a[5],wear:a[6],vari:a[7],minRank:a[8],pres:a[9],note:a[10],modern:true};
    H.TRADE_ORDER.push(id);
    H.PLACE_ORDER.forEach(function(k,i){H.PLACES[k].mult[id]=a[11][i];});
    H.ERAS.forEach(function(e){if(e.from>=a[2])e.mult[id]=1+Math.min(.25,(e.from-a[2])/1000);});
  });
  H.startCareers=function(scenario,slot){
    var sc=H.SCENARIOS[scenario]||H.SCENARIOS.standard;
    return sc.year>=1800?H.TRADE_ORDER.filter(function(id){var t=H.TRADES[id];return t.modern&&t.from<=sc.year&&H.PLACES[slot||'hollowford'].mult[id]!==undefined;}):[];
  };

  /* ---------- houses (index = level) ---------- */
  H.HOUSES = [
    { id: 'hovel', name: 'Rented hovel',   short: 'hovel',        price: 0,    rent: 4, upkeep: 0,  health: 0, kids: 2,  wooing: 0,    pres: 0,   nursery: 0.025, rank: 0 },
    { id: 'cabin', name: 'Cabin',          short: 'cabin',        price: 60,   rent: 0, upkeep: 1,  health: 1, kids: 3,  wooing: 0.10, pres: 10,  nursery: 0.02,  rank: 0 },
    { id: 'stone', name: 'Stone house',    short: 'stone house',  price: 220,  rent: 0, upkeep: 3,  health: 2, kids: 4,  wooing: 0.20, pres: 25,  nursery: 0.015, rank: 1 },
    { id: 'manor', name: 'Manor house',    short: 'manor',        price: 650,  rent: 0, upkeep: 7,  health: 3, kids: 6,  wooing: 0.30, pres: 60,  nursery: 0.01,  rank: 2 },
    { id: 'hall',  name: 'Great hall',     short: 'great hall',   price: 1700, rent: 0, upkeep: 14, health: 4, kids: 8,  wooing: 0.40, pres: 150, nursery: 0.006, rank: 3 },
    { id: 'keep',  name: 'Fortified keep', short: 'keep',         price: 4200, rent: 0, upkeep: 26, health: 5, kids: 10, wooing: 0.50, pres: 350, nursery: 0.004, rank: 4 }
  ];

  /* ---------- holdings that pay rent ---------- */
  H.PROPS = [
    { id: 'field',  name: 'Field',                 plural: 'fields',  price: 80,   rent: 6,   max: 4, pres: 2,  rank: 1 },
    { id: 'mill',   name: 'Water mill',            plural: 'mills',   price: 260,  rent: 21,  max: 3, pres: 5,  rank: 1 },
    { id: 'rows',   name: 'Row of rented houses',  plural: 'house rows', price: 520, rent: 45, max: 3, pres: 8,  rank: 2 },
    { id: 'estate', name: 'Manor estate',          plural: 'estates', price: 1500, rent: 140, max: 2, pres: 30, rank: 3 }
  ];

  /* Era-specific residences retain the existing upgrade tiers and saved indices. */
  H.RESIDENCE_STYLES={
    industrial:['Rented workers’ room','Workers’ cottage','Brick townhouse','Industrial villa','Grand mansion','Country palace'],
    modern:['Rented apartment','Modest house','Townhouse','Detached villa','Luxury mansion','Grand estate'],
    postwar:['Rented apartment','Family bungalow','Suburban house','Detached villa','Luxury mansion','Private estate'],
    global:['Rented apartment','Starter home','Modern townhouse','Luxury villa','Penthouse','Private estate']
  };
  H.houseAt=function(s,i){var h=H.HOUSES[i];if(!h)return null;var era=H.eraOf(s).id,names=H.RESIDENCE_STYLES[era]||((era==='automation'||era==='spaceage')?H.RESIDENCE_STYLES.global:null);if(!names)return h;return Object.assign({},h,{name:names[i],short:names[i].toLowerCase(),art:'modernhome'+i});};
  var investments=[
    ['factory','Factory','factories',1800,680,68,3,12,1],
    ['rail_depot','Rail depot','rail depots',1850,1100,108,2,20,2],
    ['commercial_block','Commercial building','commercial buildings',1900,900,85,4,15,1],
    ['hotel','Hotel','hotels',1900,1450,135,2,24,2],
    ['office_block','Office building','office buildings',1950,1700,160,3,30,2],
    ['logistics_center','Logistics center','logistics centers',1950,1250,115,3,22,1],
    ['tech_company','Technology company','technology companies',1980,2100,210,3,40,2],
    ['skyscraper','Skyscraper','skyscrapers',2000,4000,380,2,60,3],
    ['robotics_lab','Robotics laboratory','robotics laboratories',2050,4800,445,2,75,3]
  ];
  investments.forEach(function(a){H.PROPS.push({id:a[0],name:a[1],plural:a[2],from:a[3],price:a[4],rent:a[5],max:a[6],pres:a[7],rank:a[8]});});
  H.propertyAvailable=function(s,p){return !p.from||H.dy(s)>=p.from;};
  H.VEHICLES=[
    {id:'horse',name:'Riding horse',from:1000,price:45,maintenance:3,discount:.12},
    {id:'carriage',name:'Carriage',from:1500,price:100,maintenance:5,discount:.20},
    {id:'bicycle',name:'Bicycle',from:1850,price:55,maintenance:1,discount:.15},
    {id:'motorcar',name:'Early motorcar',from:1900,price:210,maintenance:9,discount:.30},
    {id:'family_car',name:'Family car',from:1950,price:155,maintenance:6,discount:.38},
    {id:'electric_car',name:'Electric car',from:2000,price:220,maintenance:4,discount:.45},
    {id:'autonomous_car',name:'Autonomous vehicle',from:2050,price:310,maintenance:5,discount:.52}
  ];
  H.vehicleOf=function(s){var d=H.dy(s);return H.VEHICLES.find(function(v){return v.id===s.vehicle&&v.from<=d;})||null;};
  H.vehicleCost=function(s,v){return H.esc(s,v.price);};
  H.vehicleResale=function(s){var v=H.vehicleOf(s);return v?Math.floor(H.vehicleCost(s,v)*.5):0;};

  /* ---------- social rank ---------- */
  H.RANKS = [
    { id: 'serf',    name: 'Serf',     upkeep: 3,  pres: 0, text: 'Bound to the land. Pays tallage, cannot leave the village.' },
    { id: 'free',    name: 'Freeman',  upkeep: 0,  pres: 0, text: 'Free to move, own land and learn clerical trades.' },
    { id: 'burgher', name: 'Burgher',  upkeep: 2,  pres: 0, text: 'A respected townsman. May run a workshop and hold a manor.' },
    { id: 'gentry',  name: 'Gentry',   upkeep: 8,  pres: 1, text: 'A knight or squire. May hold manor estates and a great hall.' },
    { id: 'noble',   name: 'Noble',    upkeep: 20, pres: 2, text: 'A lord of the realm. May hold a fortified keep and marry into any house.' }
  ];
  H.modernSociety=function(s){return !!(s&&s.geography&&H.dy(s)>=1800&&H.geo&&H.geo.normalize(s.geography));};
  H.rankAt=function(s,i){var r=H.RANKS[i];if(!r||!H.modernSociety(s))return r;
    var labels=['Dependent household','Citizen','Established citizen','Community leader','National elite'],descs=['Limited means and opportunities.','Free to work, relocate and own property.','Established reputation and commercial opportunities.','Influential household with expanded opportunities.','Nationally prominent household; political office remains separate.'];
    return Object.assign({},r,{name:labels[i],text:descs[i]});};
  /* To reach rank i: */
  H.PROMOTE = [
    null,
    { cost: 70,   house: 0, pres: 0,   gain: 10,  verb: 'Buy your freedom',            done: 'bought your family\'s freedom from the lord' },
    { cost: 150,  house: 1, pres: 60,  gain: 25,  verb: 'Join the burgesses',          done: 'were admitted to the burgesses' },
    { cost: 500,  house: 2, pres: 200, gain: 60,  verb: 'Be dubbed a knight',          done: 'were dubbed a knight of the realm' },
    { cost: 1400, house: 3, pres: 500, gain: 120, verb: 'Be raised to the peerage',    done: 'were raised to the peerage', estate: 1 }
  ];

  /* ---------- suitors ---------- */
  H.STAND = {
    yeoman: { label: 'Yeoman family', pen: 0,    dowry: [6, 20],   pres: 3,  w: 5 },
    burgher: { label: 'Burgher family', pen: 0.2, dowry: [20, 45],  pres: 6,  w: 3 },
    gentry: { label: 'Gentry family',  pen: 0.35, dowry: [40, 90],  pres: 12, w: 1.5 },
    noble:  { label: 'Noble house',    pen: 0.5,  dowry: [90, 170], pres: 25, w: 0.5 }
  };
  H.STAND_ORDER = ['yeoman', 'burgher', 'gentry', 'noble'];

  /* ---------- heirlooms ---------- */
  H.RELICS = {
    sword:   { name: 'Family Sword',   cost: 140, text: 'Soldiers and smiths earn 10% more per tier. A steady hand in war.' },
    ring:    { name: 'Signet Ring',    cost: 90,  text: 'Suitors say yes more often (+4% per tier) and dowries are 8% larger.' },
    ledger:  { name: 'Family Ledger',  cost: 120, text: 'Every trade, rent and workshop earns 5% more per tier.' },
    chalice: { name: 'Silver Chalice', cost: 110, text: 'Resting heals 2 more per tier, and small children are 10% less likely to die.' }
  };
  H.RELIC_ORDER = ['sword', 'ring', 'ledger', 'chalice'];

  /* ---------- traits ---------- */
  H.TRAITS = {
    robust:    { name: 'Robust',    text: 'Ages slowly and is hard to kill.' },
    sickly:    { name: 'Sickly',    text: 'Ages faster and falls ill more.' },
    ambitious: { name: 'Ambitious', text: 'Prestige gains are 25% larger.' },
    clever:    { name: 'Clever',    text: 'Earns 12% more and lessons cost 15% less.' }
  };
  H.TRAIT_ORDER = ['robust', 'sickly', 'ambitious', 'clever'];

  /* ---------- what you can do with a child ---------- */
  H.DESTINIES = {
    abbey:   { name: 'Send to the abbey', age: 10, cost: 20,
      text: 'A life of prayer. Gains standing now and the monks heal you a little each year. Leaves the line of heirs.' },
    army:    { name: 'Send to the army',  age: 14, cost: 25,
      text: 'Sends pay home most years, but may fall in battle. Leaves the line of heirs.' },
    studium: { name: 'Send to the Studium', age: 12, cost: 70,
      text: 'Studies until 17, then comes home a scribe or physician, often with a sharper mind. Can still inherit.' }
  };

  /* ---------- wills ---------- */
  H.WILLS = {
    standard:      { name: 'Fair share',        text: 'The heir takes the house and half the estate. The rest is split evenly between all children.' },
    primogeniture: { name: 'All to the heir',   text: 'The heir takes 85% of the estate. Siblings may take the matter to court.' },
    equal:         { name: 'Equal shares',      text: 'Every child gets the same gold, the heir included. The heir still gets the house.' },
    church:        { name: 'Gift to the Church', text: 'A quarter of the estate goes to the Church, for prestige. The rest follows the fair share rule.' }
  };
  H.WILL_ORDER = ['standard', 'primogeniture', 'equal', 'church'];

  /* ---------- guilds, council, talents ---------- */
  H.GUILD_TRADES = ['smith', 'merchant', 'innkeeper', 'scribe', 'physician', 'mason', 'navigator'];
  H.GUILD_RANKS = [null,
    { name: 'Member',      cost: 55,  lv: 2, pres: 5,  inc: 0.10, dues: 2 },
    { name: 'Warden',      cost: 130, lv: 3, pres: 12, inc: 0.18, dues: 4 },
    { name: 'Guildmaster', cost: 300, lv: 5, pres: 30, inc: 0.28, dues: 8 }];
  H.COUNCIL = [null,
    { name: 'Alderman', cost: 50,  pres: 10, need: 40,  rank: 2, house: 1, stipend: 4,  yearly: 1, text: 'sits on the town council' },
    { name: 'Mayor',    cost: 150, pres: 25, need: 250, rank: 2, house: 2, stipend: 14, yearly: 2, text: 'is mayor of the town' }];
  H.TALENT_TIERS = [
    { lv: 3, opts: [
      { id: 'diligent', name: 'Diligent', text: 'Earns 12% more in this trade.' },
      { id: 'renowned', name: 'Renowned', text: 'Every day of work in this trade earns +1 prestige.' },
      { id: 'hardy',    name: 'Hardy',    text: 'Work in this trade costs 1 less health.' }] },
    { lv: 5, opts: [
      { id: 'masterhand', name: 'Master\'s hand', text: 'Earns another 20% in this trade.' },
      { id: 'patron',     name: 'Patron',        text: '+3 prestige every year you work in this trade.' },
      { id: 'dynasty',    name: 'Dynasty',       text: 'Your heir starts one level higher in this trade.' }] }];

  H.ACHIEVEMENTS = [
    { id: 'gen3',    name: 'Three generations',   text: 'See the house through to a third generation.' },
    { id: 'gen8',    name: 'Eight generations',   text: 'A house that outlives its founders many times over.' },
    { id: 'noble',   name: 'Raised to the peerage', text: 'Reach the rank of noble.' },
    { id: 'keep',    name: 'Lord of a keep',      text: 'Own a fortified keep.' },
    { id: 'master',  name: 'A master of the craft', text: 'Reach level 5 in any trade.' },
    { id: 'rich',    name: 'A thousand gold',     text: 'Hold 1,000 gold, or leave that much at death.' },
    { id: 'relics',  name: 'Keeper of heirlooms', text: 'Own all four heirlooms.' },
    { id: 'first',   name: 'First among the houses', text: 'Stand first in the region.' },
    { id: 'plague',  name: 'Survived the Grey Death', text: 'See your house through the plague.' },
    { id: 'mayor',   name: 'Mayor',               text: 'Be elected mayor of a town.' },
    { id: 'gmaster', name: 'Guildmaster',         text: 'Become the master of a guild.' },
    { id: 'long',    name: 'A long life',         text: 'Have an ancestor who lived to 75.' },
    { id: 'end',     name: 'Through the centuries', text: 'Reach the year 2100 (legacy awards retained).' },
    { id: 'landed',  name: 'Landlord',            text: 'Own a manor estate.' }
  ];
  H.VERDICTS = [
    [0,    'A name in a parish register'],
    [400,  'Known across the county'],
    [1500, 'A house of the realm'],
    [3500, 'A great house'],
    [6000, 'A dynasty remembered for centuries']
  ];

  /* ---------- names ---------- */
  H.NAMES_M = ['Alden', 'Brannoc', 'Cedric', 'Dunstan', 'Edric', 'Fenwick', 'Godwin', 'Hale', 'Ivor', 'Jory', 'Kellan', 'Leofric',
    'Osric', 'Perrin', 'Roderic', 'Silas', 'Tobin', 'Ulric', 'Wystan', 'Aldous', 'Bram', 'Corwin', 'Hob', 'Edmund', 'Garrick', 'Hugh', 'Piers', 'Wat'];
  H.NAMES_F = ['Aelwen', 'Beatrix', 'Cecily', 'Dilys', 'Edda', 'Fenella', 'Gwenna', 'Hilde', 'Isolde', 'Joan', 'Kenna', 'Lettice',
    'Maud', 'Nesta', 'Orla', 'Petra', 'Rosalind', 'Sibyl', 'Thea', 'Una', 'Wynne', 'Agnes', 'Alys', 'Mabel', 'Tamsin', 'Elspeth', 'Blanche', 'Rowena'];
  H.HOUSE_NAMES = ['Ashby', 'Brightwater', 'Crowhurst', 'Dunmere', 'Elderwick', 'Fairholt', 'Greenhollow', 'Harrowgate', 'Ironbridge',
    'Kestrel', 'Marlowe', 'Oakhaven', 'Thornfield', 'Wyvern', 'Hartwell', 'Stanmoor'];
  H.RIVAL_KINDS = {
    merchant: { label: 'trading house' },
    martial:  { label: 'house of soldiers' },
    devout:   { label: 'pious house' }
  };
})(typeof window !== 'undefined' ? window : globalThis);

/* Heirs of Aldermere: game state and rules. No DOM, so it can be tested in Node. */
(function (root) {
  'use strict';
  var H = root.Heirs;
  var rint = H.rint, pick = H.pick, chance = H.chance, clamp = H.clamp, r = H.r;
  var ERAS = H.ERAS, PLACES = H.PLACES, TRADES = H.TRADES, HOUSES = H.HOUSES, PROPS = H.PROPS, RANKS = H.RANKS, dy = H.dy;

  /* ---------- small helpers ---------- */

  function eraIdx(year) { var i = 0; for (var k = 0; k < ERAS.length; k++) if (year >= ERAS[k].from) i = k; return i; }
  function eraOf(s) { return ERAS[eraIdx(dy(s))]; }
  function placeOf(s) { return PLACES[s.place]; }
  function houseOf(s) { return H.houseAt(s,s.houseLvl); }
  function esc(s, v) { return Math.max(1, Math.round(v * eraOf(s).prices * placeOf(s).prices)); }
  function has(p, t) { return !!p.traits && p.traits.indexOf(t) >= 0; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function yrs(n) { return plural(n, 'year'); }
  function lc(t) { return t.charAt(0).toLowerCase() + t.slice(1); }

  /* Turn a second-person log line into a sentence for the Book of the House. */
  function narrate(name, t) {
    t = t.replace(/^You were /, name + ' was ').replace(/^Your /, name + '\'s ').replace(/^You /, name + ' ');
    t = t.replace(/\s*[:,]?\s*[+\u2212-]\d+ (gold|prestige|health)( a year)?/g, '').replace(/ you /g, ' they ').replace(/ your /g, ' their ');
    t = t.replace(/ The wealth left behind is worth\.?/, '').replace(/[:,]\s*(and )?(\.|$)/g, '.').replace(/\s+\./g, '.').replace(/\.{2,}/g, '.').trim();
    return t;
  }
  function log(s, text, kind) {
    s.log.push({ y: s.year, t: text, k: kind || 'n', g: s.gen });
    if (kind === 'milestone' || kind === 'death' || kind === 'era') {
      s.hist = s.hist || [];
      s.hist.push({ y: s.year, g: s.gen, k: kind, t: narrate(s.p ? s.p.name : 'The heir', text) });
      if (s.hist.length > 220) s.hist.splice(0, s.hist.length - 220);
    }
    s.n = (s.n || 0) + 1;
    if (s.log.length > 600) s.log.splice(0, s.log.length - 600);
  }
  function notice(s, n) { s.notices.push(n); }
  function addPres(s, n) {
    if (n > 0 && has(s.p, 'ambitious')) n = Math.round(n * 1.25);
    s.prestige = Math.max(0, s.prestige + n);
    return n;
  }
  function hurt(s, d) { s.p.health = clamp(s.p.health + d, 0, 100); }

  function relicTier(s, id) {
    for (var i = 0; i < s.relics.length; i++) if (s.relics[i].id === id) return Math.min(3, 1 + Math.floor(s.relics[i].gens / 3));
    return 0;
  }
  function giveRelic(s, id) { if (!relicTier(s, id)) s.relics.push({ id: id, gens: 0 }); }
  function missingRelics(s) { return H.RELIC_ORDER.filter(function (id) { return !relicTier(s, id); }); }

  /* ---------- people ---------- */

  function randomGenome() {
    return { skin: rint(0, 5), hair: rint(0, 5), eyes: rint(0, 3), style: rint(0, 2), nose: rint(0, 2), jaw: rint(0, 2) };
  }
  function inheritGenome(a, b) {
    var g = {};
    Object.keys(randomGenome()).forEach(function (k) {
      var from = chance(0.5) ? a : b;
      g[k] = from && from[k] !== undefined ? from[k] : rint(0, 3);
      if (chance(0.1)) g[k] = clamp(g[k] + (chance(0.5) ? 1 : -1), 0, k === 'skin' || k === 'hair' ? 5 : (k === 'eyes' ? 3 : 2));
    });
    return g;
  }
  function inheritTraits(a, b) {
    var out = [];
    [a || [], b || []].forEach(function (list) {
      list.forEach(function (t) { if (chance(0.5) && out.indexOf(t) < 0) out.push(t); });
    });
    if (chance(0.08)) { var t = pick(H.TRAIT_ORDER); if (out.indexOf(t) < 0) out.push(t); }
    if (out.indexOf('robust') >= 0 && out.indexOf('sickly') >= 0) out.splice(out.indexOf(chance(0.5) ? 'robust' : 'sickly'), 1);
    return out.slice(0, 2);
  }
  function newName(sex, avoid) {
    var list = sex === 'f' ? H.NAMES_F : H.NAMES_M, n;
    for (var i = 0; i < 14; i++) { n = pick(list); if (avoid.indexOf(n) < 0) return n; }
    return n;
  }
  function familyNames(s) {
    var l = [s.p.name];
    if (s.spouse) l.push(s.spouse.name);
    s.kids.forEach(function (k) { l.push(k.name); });
    s.grand.forEach(function (k) { l.push(k.name); });
    return l;
  }
  function suggestion(sx) {
    var sex = sx === 'm' || sx === 'f' ? sx : (chance(0.5) ? 'm' : 'f');
    return { name: newName(sex, []), sex: sex, house: pick(H.HOUSE_NAMES) };
  }

  /* ---------- trades and money ---------- */

  function tradeAvailable(s, t) {
    var T = TRADES[t];
    return !!T && T.from <= dy(s) && placeOf(s).mult[t] !== undefined;
  }
  function canTrain(s, t) { return tradeAvailable(s, t) && s.rank >= TRADES[t].minRank; }
  function canWork(s, p, t) { return tradeAvailable(s, t) && (t === 'farmer' || (p.lv[t] || 0) >= 1); }
  function knownTrades(s) {
    return H.TRADE_ORDER.filter(function (t) { return canWork(s, s.p, t); });
  }
  function bestTrade(s, person) {
    var best = null, v = -1;
    H.TRADE_ORDER.forEach(function (t) {
      if (!canWork(s, person, t)) return;
      var g = income(s, t, person);
      if (g > v) { v = g; best = t; }
    });
    return best || (tradeAvailable(s, 'farmer') ? 'farmer' : 'innkeeper');
  }

  function talent(p, t, id) { return !!(p.talents && p.talents[t] && p.talents[t].indexOf(id) >= 0); }
  function guildBonus(s, t) { return s.guild && s.guild.trade === t ? H.GUILD_RANKS[s.guild.lvl].inc : 0; }
  function perk(s, id) { return !!s.perks && s.perks.indexOf(id) >= 0; }
  function diff(s) { return H.DIFF[s.diff] || H.DIFF.normal; }
  /* Heirs AI 5.0 (Living Time, world-time.js): with the living calendar the year's actions are counted in days; in the classic game H.time gives back n. */
  function actsPerYear(s) { var n = H.ACTS_PER_YEAR + (s.staff && s.staff.steward ? 1 : 0); return H.time && H.time.perYear ? H.time.perYear(s, n) : n; }
  function seasonIdx(s) {
    if (H.time && H.time.season) { var q = H.time.season(s); if (q === 0 || q === 1) return q; }      /* living calendar: the season of the date */
    var per = actsPerYear(s), used = Math.max(0, Math.min(per - 1, per - s.acts));
    return used < Math.ceil(per / 2) ? 0 : 1;
  }
  function season(s) { return H.SEASONS[seasonIdx(s)]; }
  function dist(a, b) { var A = PLACES[a], B = PLACES[b]; return Math.round(Math.sqrt(Math.pow(A.x - B.x, 2) + Math.pow(A.y - B.y, 2))); }
  /* 0.6: journey cost for a real distance in km (same formula moveCost uses for real-world dynasties). */
  function moveCostKm(s, km) { var v=H.vehicleOf(s),d=Math.min(8,km/(dy(s)>=1900?500:160));return esc(s, Math.max(1,Math.round(H.MOVE_COST * (0.5 + d)*(1-(v?v.discount:0))))); }
  function moveCost(s, to) { var v=H.vehicleOf(s),d=H.geo&&H.geo.normalize(s.geography)?Math.min(8,H.geo.distance(s.geography,s.place,to)/(dy(s)>=1900?500:160)):dist(s.place,to)/90;return esc(s, Math.max(1,Math.round(H.MOVE_COST * (0.5 + d)*(1-(v?v.discount:0))))); }
  function housePrice(s, nh) { return esc(s, nh.price * (perk(s, 'keep') ? 0.9 : 1)*(H.living?H.living.housing(s):1)); }
  function workMult(s, t) { return season(s).mult[t] || 1; }
  function income(s, t, person) {
    var p = person || s.p, era = eraOf(s), pl = placeOf(s);
    var v = TRADES[t].base * (1 + 0.4 * (p.lv[t] || 0)) * (era.mult[t] || 1) * (pl.mult[t] || 1) * era.prices * pl.prices;
    if (p.apt === t) v *= 1.25;
    if (talent(p, t, 'diligent')) v *= 1.12;
    if (talent(p, t, 'masterhand')) v *= 1.2;
    var gb = guildBonus(s, t); if (gb) v *= 1 + gb;
    if (has(p, 'clever')) v *= 1.12;
    var lt = relicTier(s, 'ledger'); if (lt) v *= 1 + 0.05 * lt;
    var st = relicTier(s, 'sword'); if (st && (t === 'soldier' || t === 'smith')) v *= 1 + 0.1 * st;
    if (t === 'merchant') v *= 1 + Math.min(0.5, s.gold / 500);
    if (s.faith === 'reform' && (t === 'scribe' || t === 'merchant')) v *= 1.08;
    if(H.technology)v*=H.technology.bonus(s,t);
    if(H.beta)v*=H.beta.multiplier(s);
    if(H.living)v*=H.living.wage(s);
    return v;
  }
  function lessonCost(s, t) {
    var T = TRADES[t], n = s.p.lv[t] || 0;
    var base = n === 0 && T.entry ? T.entry : T.lesson * (n + 1);
    if (has(s.p, 'clever')) base *= 0.85;
    if (perk(s, 'gmaster')) base *= 0.85;
    base *= season(s).lesson;
    if (s.builds && s.builds.library) base *= 0.88;
    return esc(s, base);
  }
  function gainXp(s, t, n) {
    var p = s.p;
    p.lv[t] = p.lv[t] || 0;
    p.xp[t] = (p.xp[t] || 0) + n;
    while (p.lv[t] < 5 && p.xp[t] >= 3 * (p.lv[t] + 1)) {
      p.xp[t] -= 3 * (p.lv[t] + 1);
      p.lv[t]++;
      if (p.lv[t] === 5) { addPres(s, 15); log(s, 'You became a master ' + lc(TRADES[t].name) + ': +15 prestige.', 'milestone'); }
      else log(s, 'You reached level ' + p.lv[t] + ' as a ' + lc(TRADES[t].name) + '.', 'good');
      H.TALENT_TIERS.forEach(function (T, ti) {
        if (p.lv[t] === T.lv && !(p.talents && p.talents[t] && p.talents[t].length > ti) && (s.talentQ || []).every(function (q) { return !(q.trade === t && q.tier === ti); })) {
          (s.talentQ = s.talentQ || []).push({ trade: t, tier: ti });
        }
      });
    }
    if (p.lv[t] >= 5) p.xp[t] = 0;
  }
  function gradeName(n) { return n >= 5 ? 'master' : n >= 3 ? 'journeyman' : n >= 1 ? 'apprentice' : 'untrained'; }

  /* Giving to the Church costs more the richer you are, so gold cannot be turned into prestige without limit. */
  function donationCost(s) { return Math.round(esc(s, 40) * (1 + 0.2 * (s.donations || 0))) + Math.round(0.04 * s.gold); }

  function donationGain(s) { return Math.max(1, Math.round(8 * Math.pow(0.9, s.donations || 0) * (s.faith === 'old' ? 1.25 : s.faith === 'reform' ? 0.7 : 1) * (s.builds && s.builds.chapel ? 1.2 : 1))); }

  function minorKids(s) { return s.kids.filter(function (k) { return k.age < H.ADULT_AGE; }).length; }

  function rentIncome(s) {
    var tot = 0;
    PROPS.forEach(function (P) { tot += (s.props[P.id] || 0) * esc(s, P.rent); });
    var lt = relicTier(s, 'ledger'); if (lt) tot *= 1 + 0.05 * lt;
    if (s.builds && s.builds.granary) tot *= 1.1;
    return Math.round(tot*(H.living?H.living.rents(s):1));
  }
  function workshopNet(s) {
    if (!s.workshop || !s.workshop.apprentices) return 0;
    var t = s.workshop.trade, fake = { lv: {}, apt: null, traits: s.p.traits };
    fake.lv[t] = 2;
    return Math.round(s.workshop.apprentices * 0.4 * income(s, t, fake));
  }
  function allyIncome(s) {
    var tot = 0;
    s.rivals.forEach(function (rv) { if (rv.rel >= 2) tot += esc(s, rv.kind === 'merchant' ? 7 : 4) + (rv.pact ? esc(s, 6) : 0); });
    return tot;
  }
  function upkeep(s) {
    var h = houseOf(s);
    var base = 6 + (s.spouse ? 2 : 0) + minorKids(s) * 3 + Math.round((h.rent+h.upkeep)*(H.living?H.living.housing(s):1)) + (H.modernSociety(s)?Math.floor(RANKS[s.rank].upkeep*.6):RANKS[s.rank].upkeep) + (s.guild ? H.GUILD_RANKS[s.guild.lvl].dues : 0);
    var vehicle=H.vehicleOf(s);if(vehicle)base+=vehicle.maintenance;
    H.STAFF_ORDER.forEach(function (id) { if (s.staff && s.staff[id]) base += H.STAFF[id].wage; });
    H.BUILDING_ORDER.forEach(function (id) { if (s.builds && s.builds[id]) base += 2; });
    return Math.max(1, Math.round(esc(s, base) * diff(s).upkeep));
  }
  function civicIncome(s) { return (s.council&&(!H.politics||H.politics.allowsFeudal(s)) ? esc(s, H.COUNCIL[s.council].stipend) : 0)+(H.politics?H.politics.salary(s):0); }
  function yearPreview(s) {
    var rent = rentIncome(s), shop = workshopNet(s), ally = allyIncome(s), civic = civicIncome(s), cost = upkeep(s), realm = (H.realmNet ? H.realmNet(s) : 0) + (H.extraNet ? H.extraNet(s) : 0);
    return { rent: rent, shop: shop, ally: ally, civic: civic, realm: realm, cost: cost, net: rent + shop + ally + civic + realm - cost };
  }

  function ageDecay(p) {
    var a = p.age, d = a < 30 ? 1 : a < 45 ? 2 : a < 60 ? 4 : 6;
    if (has(p, 'robust')) d = Math.max(0, d - 1);
    if (has(p, 'sickly')) d += 1;
    return d;
  }
  function probDeath(p, s) {
    if (p.health <= 0) return 1;
    var a = Math.max(0, p.age - 30);
    var v = (0.004 + (a * a) / 2500 * 0.5) * (1.5 - p.health / 100);
    if (has(p, 'robust')) v *= 0.85;
    if (has(p, 'sickly')) v *= 1.25;
    if (s) v *= diff(s).death;
    return clamp(v, 0, 0.95);
  }
  function probChild(age) { return age < 30 ? 0.75 : age < 40 ? 0.6 : age < 50 ? 0.35 : 0; }
  function wooingBonus(s) {
    var b = houseOf(s).wooing + Math.min(0.2, s.prestige / 400) + 0.04 * relicTier(s, 'ring');
    if (s.rivals.some(function (rv) { return rv.rel >= 2; })) b += 0.08;
    if (perk(s, 'first')) b += 0.06;
    return b;
  }

  /* ---------- rank, suitors, rivals ---------- */

  function promotion(s) {
    var next = s.rank + 1;
    if (next >= RANKS.length) return null;
    var P = H.PROMOTE[next], cost = P.cost,modern=H.modernSociety(s);
    if (s.p.trade === 'scribe' && (s.p.lv.scribe || 0) >= 1) cost = Math.round(cost * 0.85);
    var needs = [];
    if (s.houseLvl < P.house) needs.push('a ' + lc(H.houseAt(s,P.house).short) + ' or better');
    if (s.prestige < P.pres) needs.push(P.pres + ' prestige');
    if (P.estate && !(s.props.estate||modern&&H.PROPS.some(function(x){return x.from>=1800&&(s.props[x.id]||0)>0;}))) needs.push(modern?'an income-producing business or estate':'a manor estate');
    return { next: next, cost: esc(s, cost), gain: P.gain, verb: modern?['','Establish independence','Build your reputation','Become a community leader','Join the national elite'][next]:P.verb, done: modern?['','established personal independence','built a public reputation','became a community leader','joined the national elite'][next]:P.done, needs: needs };
  }

  function makeSuitors(s) {
    s.suitors = [];
    if (s.spouse) return;
    var pl = s.place === 'highcrest' ? 1 : 0;
    var rk = s.rank + pl;
    for (var i = 0; i < 3; i++) {
      var st = H.weighted(H.STAND_ORDER, function (k) {
        var w = H.STAND[k].w;
        if (k === 'burgher') w += rk * 1.0;
        if (k === 'gentry') w += rk * 0.8;
        if (k === 'noble') w += Math.max(0, rk - 1) * 0.8;
        return w;
      });
      var sex = s.p.sex === 'f' ? 'm' : 'f', D = H.STAND[st].dowry;
      var dowry = esc(s, rint(D[0], D[1]));
      var rt = relicTier(s, 'ring'); if (rt) dowry = Math.round(dowry * (1 + 0.08 * rt));
      s.suitors.push({ id: i + 1, name: newName(sex, familyNames(s).concat(s.suitors.map(function (x) { return x.name; }))), sex: sex,
        age: clamp(s.p.age + rint(-6, 2), H.ADULT_AGE, 45), standing: st, dowry: dowry, pres: H.STAND[st].pres,
        traits: chance(0.45) ? [pick(H.TRAIT_ORDER)] : [], gen: randomGenome() });
    }
  }
  function suitorChance(s, su) {
    return clamp(0.85 - H.STAND[su.standing].pen + wooingBonus(s), 0.05, 0.95);
  }
  function giftCost(s, su) { return esc(s, 5 * (1 + H.STAND_ORDER.indexOf(su.standing) * 0.8)); }

  function makeRivals(s) {
    var used = [s.house], kinds = ['merchant', 'martial', 'devout'];
    s.rivals = [];
    for (var i = 0; i < 3; i++) {
      var nm; do { nm = pick(H.HOUSE_NAMES); } while (used.indexOf(nm) >= 0 && used.length < H.HOUSE_NAMES.length);
      used.push(nm);
      s.rivals.push({ id: i + 1, name: nm, kind: kinds[i], prestige: Math.round(s.prestige * 0.6 + rint(8, 40)), rel: 0 });
    }
  }
  function rivalsTick(s, years) {
    var era = eraIdx(dy(s));
    for (var y = 0; y < (years || 1); y++) {
      s.rivals.forEach(function (rv) {
        rv.prestige += Math.round((2.5 + r() * 6.2) * Math.pow(ERAS[era].prices, 1.3) * diff(s).rival);
        if (chance(0.012) && rv.prestige > 150) {
          rv.prestige = Math.round(rv.prestige * 0.6);
          if (rv.rel > 0) rv.rel--;
          log(s, 'House ' + rv.name + ' fell on hard times and lost standing.', 'n');
        }
        if (rv.rel !== 0 && chance(0.1)) rv.rel += rv.rel > 0 ? -1 : 1;
      });
    }
  }
  function standings(s) {
    var l = s.rivals.map(function (rv) { return { name: rv.name, prestige: rv.prestige, you: false, rel: rv.rel, kind: rv.kind, id: rv.id, pact: !!rv.pact, temper: rv.temper }; });
    l.push({ name: s.house, prestige: s.prestige, you: true });
    l.sort(function (a, b) { return b.prestige - a.prestige; });
    return l;
  }
  function myPlace(s) {
    var l = standings(s);
    for (var i = 0; i < l.length; i++) if (l[i].you) return i + 1;
    return l.length;
  }

  /* ---------- new game ---------- */

  function randomArms() { return { f: pick(['red', 'blue', 'green', 'black', 'purple']), c: pick(['gold', 'white']), sym: pick(H.ARMS_SYMBOL_ORDER) }; }
  function marketInit(s) { s.mkt = {}; Object.keys(H.GOODS).forEach(function (g) { s.mkt[g] = 1; }); }
  function marketTick(s) {
    if (!s.mkt) marketInit(s);
    Object.keys(H.GOODS).forEach(function (g) { var m = s.mkt[g] || 1; m += (1 - m) * 0.25 + (r() - 0.5) * 0.3; s.mkt[g] = Math.round(clamp(m, 0.65, 1.6) * 100) / 100; });
  }
  function shock(s, g, f) { if (!s.mkt) marketInit(s); if (H.GOODS[g]) s.mkt[g] = Math.round(clamp((s.mkt[g] || 1) * f, 0.65, 1.8) * 100) / 100; }
  function priceWord(m) { return m < 0.88 ? 'cheap' : m > 1.12 ? 'dear' : 'fair'; }
  function perkSlots(done) { return 1 + Math.floor(done / 5); }
  function newGame(o) {
    o = o || {};
    var sex = o.sex === 'f' ? 'f' : 'm';
    var org = H.ORIGINS[o.origin] ? o.origin : 'serf', O = H.ORIGINS[org];
    var dfc = H.DIFF[o.diff] ? o.diff : 'normal';
    var SCN = H.SCENARIOS[o.scenario] ? o.scenario : 'standard', SC = H.SCENARIOS[SCN], pscale = ERAS[eraIdx(SC.year)].prices;
    var perks = (o.perks || []).filter(function (id, i, a) { return H.PERKS[id] && a.indexOf(id) === i; }).slice(0, 3);
    /* 0.7: SC.year is the starting age (development year). In a world of its own the calendar year in which this country reaches that age differs. */
    var EP = H.epoch ? H.epoch.begin(o, SC.year) : null, CY = EP && EP.mode === 'unique' ? EP.start : SC.year;
    var s = {
      v: H.VERSION, phase: 'year', year: CY, gen: 1, start: CY, scenario: SCN,
      house: (o.house || pick(H.HOUSE_NAMES)).trim().slice(0, 24),
      prestige: O.pres, acts: H.ACTS_PER_YEAR, gold: Math.round(O.gold * pscale) + H.DIFF[dfc].gold, place: O.place, rank: O.rank, houseLvl: 0,
      props: { field: 0, mill: 0, rows: 0, estate: 0 }, vehicle:null, workshop: null, relics: [], will: 'standard',
      p: { name: (o.name || newName(sex, [])).trim().slice(0, 20), sex: sex, age: H.ADULT_AGE, health: 100, trade: 'farmer',
        lv: { farmer: 0 }, xp: {}, apt: null, talents: {}, traits: chance(0.5) ? [pick(H.TRAIT_ORDER)] : [], gen: randomGenome() },
      spouse: null, kids: [], grand: [], suitors: [], rivals: [], chains: [], evq: [], event: null, notices: [],
      ancestors: [], log: [], hist: [], n: 0, last: {}, donations: 0, guild: null, council: 0, talentQ: [], best: { council: 0, guild: 0 }, eraIdx: eraIdx(SC.year), won: false, plagueCame: SC.year > 1348, quakeDone: SC.year > 1755, dispute: 0, nextId: 1,
      arms: o.arms && H.ARMS_COLORS[o.arms.f] && H.ARMS_COLORS[o.arms.c] && H.ARMS_SYMBOLS[o.arms.sym] ? { f: o.arms.f, c: o.arms.c, sym: o.arms.sym } : randomArms(),
      offers: [], goals: [], builds: {}, mkt: {}, stock: [], seed: o.seed || 0, daily: o.daily || null,
      origin: org, diff: dfc, perks: perks, staff: { steward: false, nanny: false }, faith: null, tips: [], hints: o.hints !== false, cargoTrips: 0, realm: H.newRealm()
    };
    if (EP) s.epoch = EP;
    if (EP && EP.mode === 'unique') s.notices.push({ type: 'world', title: 'A world of its own', year: CY, devYear: SC.year });
    if (O.trade) { s.p.lv[O.trade] = 1; s.p.trade = O.trade; }
    if(SC.year>=1800&&!o.daily){var available=H.startCareers(SCN,s.place),job=available.indexOf(o.career)>=0?o.career:'laborer';s.rank=Math.max(1,s.rank);s.p.lv[job]=1;s.p.trade=job;}
    perks.forEach(function (id) {
      if (id === 'gen3') s.gold += 20;
      if (id === 'rich') s.gold += 40;
      if (id === 'gen8') s.prestige += 8;
      if (id === 'end') s.prestige += 15;
      if (id === 'noble') s.rank = Math.max(1, s.rank);
      if (id === 'master') { var ts = H.TRADE_ORDER.filter(function (t) { return t !== 'farmer' && tradeAvailable(s, t) && s.rank >= TRADES[t].minRank; }); if (ts.length) s.p.apt = pick(ts); }
      if (id === 'relics') giveRelic(s, 'ledger');
      if (id === 'plague' && s.p.traits.indexOf('robust') < 0) s.p.traits = ['robust'];
      if (id === 'landed') s.props.field = 1;
      var ps = H.PERK_START && H.PERK_START[id]; if (ps) { s.gold += ps.gold || 0; s.prestige += ps.pres || 0; }
    });
    makeRivals(s);
    var rivalStart=SC.year>=H.LEGACY_START_YEAR?H.LEGACY_START_YEAR:H.START_YEAR;
    if (SC.year > rivalStart) { var y0 = s.year; for (var yy = (EP && H.epoch ? H.epoch.cal(s, rivalStart) : rivalStart); yy < y0; yy++) { s.year = yy; rivalsTick(s, 1); } s.year = y0; s.rivals.forEach(function (rv) { rv.prestige = Math.round(rv.prestige * 0.7); }); }
    marketInit(s);
    if (perk(s, 'mayor')) s.rivals.forEach(function (rv) { rv.rel = 1; });
    if (perk(s, 'patron') && s.rivals.length) s.rivals[0].rel = 1;
    makeSuitors(s);
    if ((SC.year<1800&&!O.trade) || !canWork(s, s.p, s.p.trade)) s.p.trade = bestTrade(s, s.p);
    assignGoals(s);
    var from = org === 'serf' ? 'bound to the lord\'s land' : org === 'craftsman' ? 'a freeman with a smith\'s hands' : 'a gentleman\'s younger child with no land of your own';
    log(s, s.p.name + ' turns 16 in ' + CY + ' and begins life in a rented home in ' + PLACES[s.place].name + ', ' + (SC.year>=1800?'trained as '+TRADES[s.p.trade].name.toLowerCase():from) + ', with ' + s.gold + ' gold.', 'milestone');
    return s;
  }
  /* Older saves lack newer fields: give them defaults. */
  function upgrade(o) {
    if (o.guild === undefined) o.guild = null;
    if (o.council === undefined) o.council = 0;
    if (!o.talentQ) o.talentQ = [];
    if (!o.best) o.best = { council: 0, guild: 0 };
    if (o.p && !o.p.talents) o.p.talents = {};
    if (!o.hist) o.hist = [];
    if (!o.staff) o.staff = { steward: false, nanny: false };
    if (o.faith === undefined) o.faith = null;
    if (!o.perks) o.perks = [];
    if (!o.tips) o.tips = [];
    if (o.hints === undefined) o.hints = false;
    if (!o.origin) o.origin = 'serf';
    if (!H.DIFF[o.diff]) o.diff = 'normal';
    if (!o.cargoTrips) o.cargoTrips = 0;
    if (!o.start) o.start = (H.SCENARIOS[o.scenario]||H.SCENARIOS.standard).year;
    if (!o.scenario) o.scenario = 'standard';
    if (!o.arms) o.arms = randomArms();
    if (!o.offers) o.offers = [];
    if (!o.builds) o.builds = {};
    if (!o.stock) o.stock = [];
    if (!o.mkt) marketInit(o);
    if (!o.seed) o.seed = 0;
    if (!o.realm) o.realm = H.newRealm(); else H.fixRealm(o);
    if (o.daily === undefined) o.daily = null;
    if (!o.goals || !o.goals.length) { o.goals = []; if (o.p) assignGoals(o); }
    o.v = H.VERSION;
    return o;
  }
  function valid(o) {
    var ok = !!(o && (o.v === H.VERSION || o.v === 2 || o.v === 3 || o.v === 4 || o.v === 5) && o.p && typeof o.year === 'number' && Array.isArray(o.kids) && Array.isArray(o.log) && o.props && o.rivals);
    if (ok && o.v !== H.VERSION) upgrade(o);
    return ok;
  }

  /* Stricter check for a save code the player pastes or loads from a file: an incomplete, truncated or hand-edited code must not replace the current game.
     Returns '' when the save looks usable, otherwise a short reason. Saves already in local storage still use the lenient valid(). */
  function checkImport(o) {
    if (!valid(o)) return 'basic fields are missing';
    var p = o.p, num = function (v) { return typeof v === 'number' && isFinite(v); };
    if (typeof p.name !== 'string' || !p.name.trim()) return 'the character has no name';
    if (p.sex !== 'm' && p.sex !== 'f') return 'the character has no valid sex';
    if (!num(p.age) || p.age < 0 || p.age > 130) return 'the character has no valid age';
    if (!num(p.health)) return 'the character has no health value';
    if (typeof p.trade !== 'string' || !TRADES[p.trade]) return 'the character has an unknown trade';
    if (!p.lv || typeof p.lv !== 'object') return 'the character has no skill levels';
    if (!num(o.year) || o.year < 900 || o.year > 5000) return 'the year is not valid';
    var bad = ['gold', 'prestige', 'acts', 'rank', 'houseLvl', 'gen', 'n'].filter(function (k) { return !num(o[k]) || o[k] < 0; });
    if (bad.length) return 'these values are missing or invalid: ' + bad.join(', ');
    if (['year', 'event', 'death', 'end'].indexOf(o.phase) < 0) return 'the game phase is not valid';
    if (typeof o.place !== 'string' || !H.PLACES[o.place]) return 'the home town is not valid';
    var arr = ['kids', 'grand', 'log', 'evq', 'notices', 'relics', 'chains', 'ancestors'].filter(function (k) { return o[k] !== undefined && !Array.isArray(o[k]); });
    if (arr.length) return 'these lists are damaged: ' + arr.join(', ');
    if (o.phase === 'event' && (!o.event || !Array.isArray(o.event.options) || !o.event.options.length || typeof o.event.id !== 'string' || !H.EVENTS[o.event.id])) return 'the pending event is damaged';
    try { var c = JSON.parse(JSON.stringify(o)); if (H.geo) H.geo.activate(c.geography); H.eraOf(c); H.listActions(c); H.listHeirs(c); }
    catch (e) { return 'the game cannot read it (' + String(e && e.message || e).slice(0, 60) + ')'; }
    return '';
  }

  /* ---------- actions ---------- */

  function guildOffer(s) {
    var t = s.p.trade, g = s.guild, nxt = g ? g.lvl + 1 : 1;
    if (H.GUILD_TRADES.indexOf(t) < 0 || nxt > 3) return null;
    if (g && g.trade !== t) return null;
    var R = H.GUILD_RANKS[nxt], c = esc(s, R.cost), lvl = s.p.lv[t] || 0, nm = lc(TRADES[t].name);
    var why = s.place === 'hollowford' ? 'Villages have no guilds' : s.rank < 1 ? 'Needs rank: Freeman' : lvl < R.lv ? 'Needs level ' + R.lv + ' as a ' + nm : 'You need ' + (c - s.gold) + ' more gold';
    var on = s.place !== 'hollowford' && s.rank >= 1 && lvl >= R.lv && s.gold >= c;
    return { name: g ? 'Rise to ' + R.name : 'Join the ' + nm + 's\' guild', on: on, why: why,
      det: c + ' gold · +' + R.pres + ' prestige · earns ' + Math.round(R.inc * 100) + '% more · dues ' + esc(s, R.dues) + ' a year' };
  }
  function councilChance(s, nxt) {
    var pr = s.prestige, p = 0.35 + pr / (pr + 400) * 0.4;
    if (s.rivals.some(function (rv) { return rv.rel >= 2; })) p += 0.1;
    if (s.guild && s.guild.lvl >= 2) p += 0.1;
    return clamp(p - (nxt === 2 ? 0.1 : 0), 0.1, 0.9);
  }
  function councilCost(s, nxt) { return esc(s, s.place === 'hollowford' ? 20 : H.COUNCIL[nxt].cost); }
  function councilName(s) { return s.council ? (s.place === 'hollowford' && s.council === 1 ? 'Reeve' : H.COUNCIL[s.council].name) : ''; }
  function councilOffer(s) {
    if(H.politics&&!H.politics.allowsFeudal(s))return null;
    var nxt = s.council + 1, vil = s.place === 'hollowford';
    if (nxt > 2 || (vil && nxt > 1)) return null;
    var C = H.COUNCIL[nxt], c = councilCost(s, nxt);
    if (vil) {
      var vw = s.rank < 1 ? 'Needs rank: Freeman' : s.prestige < 15 ? 'Needs 15 prestige' : 'You need ' + (c - s.gold) + ' more gold';
      return { name: 'Stand for village reeve', on: s.rank >= 1 && s.prestige >= 15 && s.gold >= c, why: vw, det: c + ' gold for the feast · ' + Math.round(councilChance(s, 1) * 100) + '% to win · +' + C.pres + ' prestige · stipend ' + esc(s, C.stipend) + ' a year' };
    }
    var why = s.rank < C.rank ? 'Needs rank: ' + RANKS[C.rank].name : s.houseLvl < C.house ? 'Needs a ' + lc(HOUSES[C.house].short) + ' or better' :
      s.prestige < C.need ? 'Needs ' + C.need + ' prestige' : 'You need ' + (c - s.gold) + ' more gold';
    var on = s.rank >= C.rank && s.houseLvl >= C.house && s.prestige >= C.need && s.gold >= c;
    return { name: nxt === 1 ? 'Stand for the town council' : 'Stand for mayor', on: on, why: why,
      det: c + ' gold for the campaign · ' + Math.round(councilChance(s, nxt) * 100) + '% to win · +' + C.pres + ' prestige · stipend ' + esc(s, C.stipend) + ' a year' };
  }

  /* ---------- generation goals ---------- */
  function maxLv(s) { var m = 0; Object.keys(s.p.lv).forEach(function (t) { m = Math.max(m, s.p.lv[t]); }); return m; }
  function propCount(s) { var n = 0; Object.keys(s.props).forEach(function (k) { n += s.props[k] || 0; }); return n; }
  function pacts(s) { return s.rivals.filter(function (rv) { return rv.pact; }).length; }
  function builtCount(s) { return Object.keys(s.builds || {}).filter(function (k) { return s.builds[k]; }).length; }
  function inTown(s) { return s.place !== 'hollowford'; }
  var GOALS = [
    { id: 'master', rw: 18, text: function () { return 'Become a master of a trade (level 5)'; }, ok: function (s) { return maxLv(s) < 5; }, done: function (s) { return maxLv(s) >= 5; } },
    { id: 'rank', rw: 20, text: function () { return 'Rise one social rank'; }, base: function (s) { return s.rank; }, ok: function (s) { return s.rank < 4; }, done: function (s, g) { return s.rank > g.base; } },
    { id: 'house', rw: 15, text: function () { return 'Buy a better house'; }, base: function (s) { return s.houseLvl; }, ok: function (s) { return s.houseLvl < 5; }, done: function (s, g) { return s.houseLvl > g.base; } },
    { id: 'marry', rw: 8, text: function () { return 'Marry'; }, ok: function (s) { return !s.spouse; }, done: function (s) { return !!s.spouse; } },
    { id: 'kids2', rw: 8, text: function () { return 'Raise two children'; }, ok: function (s) { return s.kids.length < 2; }, done: function (s) { return s.kids.length >= 2; } },
    { id: 'guild', rw: 12, text: function () { return 'Join a guild'; }, ok: function (s) { return !s.guild && inTown(s); }, done: function (s) { return !!s.guild; } },
    { id: 'council', rw: 18, text: function () { return 'Win a seat on the town council'; }, ok: function (s) { return !s.council && inTown(s) && s.rank >= 1; }, done: function (s) { return s.council >= 1; } },
    { id: 'land', rw: 12, text: function () { return 'Buy land or rents'; }, base: function (s) { return propCount(s); }, ok: function (s) { return s.rank >= 1; }, done: function (s, g) { return propCount(s) > g.base; } },
    { id: 'steward', rw: 8, text: function () { return 'Hire a steward'; }, ok: function (s) { return s.rank >= 2 && !(s.staff && s.staff.steward); }, done: function (s) { return !!(s.staff && s.staff.steward); } },
    { id: 'pact', rw: 14, text: function () { return 'Seal a marriage pact with another house'; }, base: function (s) { return pacts(s); }, ok: function (s) { return s.rank >= 1; }, done: function (s, g) { return pacts(s) > g.base; } },
    { id: 'cargo', rw: 10, text: function () { return 'Complete three cargo hauls'; }, base: function (s) { return s.cargoTrips || 0; }, ok: function (s) { return s.rank >= 1; }, done: function (s, g) { return (s.cargoTrips || 0) >= g.base + 3; } },
    { id: 'build', rw: 10, text: function () { return 'Raise a building on your estate'; }, base: function (s) { return builtCount(s); }, ok: function (s) { return s.rank >= 2; }, done: function (s, g) { return builtCount(s) > g.base; } },
    { id: 'gifts', rw: 8, text: function () { return 'Give to the Church three times'; }, ok: function (s) { return (s.donations || 0) < 3; }, done: function (s) { return (s.donations || 0) >= 3; } },
    { id: 'old', rw: 10, text: function () { return 'Live to sixty'; }, ok: function (s) { return s.p.age < 55; }, done: function (s) { return s.p.age >= 60; } },
    { id: 'relic', rw: 10, text: function () { return 'Commission an heirloom'; }, base: function (s) { return s.relics.length; }, ok: function (s) { return s.rank >= 1 && missingRelics(s).length > 0; }, done: function (s, g) { return s.relics.length > g.base; } },
    { id: 'fief', rw: 25, text: function () { return 'Take a county of your own'; }, ok: function (s) { return s.rank >= 4 && H.realmFiefs(s) === 0; }, done: function (s) { return H.realmFiefs(s) > 0; } },
    { id: 'banners', rw: 15, text: function () { return 'Raise four banners'; }, ok: function (s) { return s.rank >= 4 && s.realm && s.realm.army < 4; }, done: function (s) { return s.realm && s.realm.army >= 4; } },
    { id: 'victory', rw: 20, text: function () { return 'Win a battle'; }, base: function (s) { return s.realm ? s.realm.won : 0; }, ok: function (s) { return s.rank >= 4 && s.realm && s.realm.title >= 1; }, done: function (s, g) { return s.realm.won > g.base; } },
    { id: 'gold', rw: 10, text: function (s, g) { return 'Hold ' + g.n + ' gold'; }, num: function (s) { return Math.max(100, Math.round(s.gold * 1.6 / 50 + 6) * 50); }, ok: function (s) { return true; }, done: function (s, g) { return s.gold >= g.n; } }
  ];
  function goalDef(id) { return GOALS.filter(function (g) { return g.id === id; })[0]; }
  function assignGoals(s) {
    var pool = GOALS.filter(function (d) { return d.ok(s); }), out = [];
    while (out.length < 3 && pool.length) {
      var d = pool.splice(Math.floor(r() * pool.length), 1)[0], g = { id: d.id, done: false };
      if (d.base) g.base = d.base(s);
      if (d.num) g.n = d.num(s);
      out.push(g);
    }
    s.goals = out;
  }
  function goalList(s) { return (s.goals || []).map(function (g) { var d = goalDef(g.id); return { id: g.id, text: d ? d.text(s, g) : g.id, reward: d ? d.rw : 0, done: !!g.done }; }); }
  function checkGoals(s) {
    (s.goals || []).forEach(function (g) {
      var d = goalDef(g.id);
      if (!d || g.done || !d.done(s, g)) return;
      g.done = true;
      var p = addPres(s, d.rw);
      log(s, 'Goal reached: ' + d.text(s, g).toLowerCase() + '. +' + p + ' prestige.', 'milestone');
    });
  }

  /* ---------- proposals for the children ---------- */
  function makeOffer(s, k) {
    if (!s.offers) s.offers = [];
    if (s.offers.some(function (o) { return o.kid === k.id; }) || s.offers.length >= 3 || !chance(0.28)) return;
    var rv = chance(0.3) ? pick(s.rivals.filter(function (x) { return x.rel >= 1 && !x.pact; }).concat([null])) : null;
    var st = rv ? 'gentry' : H.weighted(H.STAND_ORDER, function (q) { var w = H.STAND[q].w; if (q === 'burgher') w += s.rank; if (q === 'gentry') w += s.rank * 0.8; if (q === 'noble') w += Math.max(0, s.rank - 1) * 0.8; return w; });
    var sx = k.sex === 'f' ? 'm' : 'f', D = H.STAND[st].dowry;
    var dowry = esc(s, rint(D[0], D[1]));
    s.offers.push({ id: s.nextId++, kid: k.id, name: newName(sx, familyNames(s)), sex: sx, age: clamp(k.age + rint(-4, 3), 16, 45), standing: st, dowry: dowry, pres: H.STAND[st].pres, house: rv ? rv.id : 0, traits: chance(0.4) ? [pick(H.TRAIT_ORDER)] : [], gen: randomGenome(), ttl: 2 });
  }
  function offersTick(s) {
    s.offers = (s.offers || []).filter(function (o) { var k = s.kids.filter(function (x) { return x.id === o.kid; })[0]; o.ttl--; return k && !k.spouse && o.ttl > 0; });
  }

  function listActions(s) {
    var p = s.p, L = [], h = houseOf(s), era = eraOf(s);
    function A(id, grp, name, det, on, why, extra) {
      var a = { id: id, grp: grp, name: name, det: det, on: !!on, why: why || '' };
      if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
      L.push(a);
      return a;
    }

    /* Life */
    A('work', 'Life', 'Work', TRADES[p.trade].name + ' · about +' + Math.round(income(s, p.trade) * workMult(s, p.trade)) + ' gold (' + season(s).short.toLowerCase() + ')', true);
    var learn = H.TRADE_ORDER.filter(function (t) { return tradeAvailable(s, t); }).map(function (t) {
      var n = p.lv[t] || 0, c = lessonCost(s, t), master = n >= 5, rank = s.rank < TRADES[t].minRank;
      var det = master ? 'You are already a master' : (n === 0 && TRADES[t].entry ? 'Join as an apprentice: ' + c + ' gold' : 'Lesson (you are level ' + n + '): ' + c + ' gold');
      var why = master ? 'You are already a master' : rank ? 'Needs rank: ' + RANKS[TRADES[t].minRank].name : 'You need ' + (c - s.gold) + ' more gold';
      return { arg: t, name: TRADES[t].name, det: rank ? 'Needs rank: ' + RANKS[TRADES[t].minRank].name : det, note: TRADES[t].note, on: !master && !rank && s.gold >= c, why: why };
    });
    A('learn', 'Life', dy(s)>=1800?'Education & training':'Learn a trade', 'Pay for lessons to gain a level', learn.some(function (o) { return o.on; }), 'No gold for lessons',
      { choice: learn, title: 'Which trade do you want to learn?', intro: 'A lesson is worth three days of work. To start a new trade you first pay an apprentice\'s entry fee.' });
    A('rest', 'Life', 'Rest', '+' + (12 + h.health + (has(p, 'robust') ? 3 : 0) + 2 * relicTier(s, 'chalice')) + ' health', p.health < 100, 'You are in full health');
    var dc = donationCost(s);
    A('donate', 'Life', 'Give to the Church', dc + ' gold · +' + donationGain(s) + ' prestige', s.gold >= dc, 'You need ' + (dc - s.gold) + ' more gold');

    /* Family */
    if (!s.spouse) {
      var cheapest = s.suitors.length ? Math.min.apply(null, s.suitors.map(function (x) { return giftCost(s, x); })) : 0;
      var su = s.suitors.map(function (x) {
        var c = giftCost(s, x), tr = x.traits.length ? ' · ' + x.traits.map(function (t) { return H.TRAITS[t].name; }).join(', ') : '';
        return { arg: x.id, name: x.name + ', ' + x.age + ' · ' + H.STAND[x.standing].label,
          det: 'Dowry ' + x.dowry + ' gold · +' + x.pres + ' prestige · ' + Math.round(suitorChance(s, x) * 100) + '% to agree' + tr,
          note: 'Gifts to the family: ' + c + ' gold, spent even if they refuse.', on: s.gold >= c, why: 'You need ' + (c - s.gold) + ' more gold for gifts' };
      });
      A('match', 'Family', 'Seek a match', s.suitors.length ? 'Gifts from ' + cheapest + ' gold' : 'No suitors this year', su.some(function (o) { return o.on; }), s.suitors.length ? 'You need ' + (cheapest - s.gold) + ' more gold for gifts' : 'No suitors this year',
        { choice: su, title: 'Who do you court?', intro: 'Better families bring larger dowries and more prestige, but refuse more often. Every suitor can only be asked once this year.' });
    } else {
      var full = s.kids.length >= h.kids, old = probChild(p.age) <= 0;
      A('child', 'Family', 'Try for a child', Math.round(probChild(p.age) * 100) + '% to have one this year', !full && !old,
        old ? 'Past the age for children' : 'The ' + h.short + ' has no room for more');
    }
    if (s.kids.length) {
      var lim = Math.min(3, p.lv[p.trade] || 0);
      var pupils = s.kids.map(function (k) {
        var n = k.lv[p.trade] || 0, on = k.age >= 8 && n < lim;
        return { arg: k.id, name: k.name + ', ' + k.age, det: on ? 'Goes from level ' + n + ' to ' + (n + 1) + ' as a ' + lc(TRADES[p.trade].name)
          : (k.age < 8 ? 'Too young, from age 8' : 'Already knows all you can teach'), on: on, why: '' };
      });
      A('teach', 'Family', 'Teach a child', 'Pass on your trade (' + lc(TRADES[p.trade].name) + ')', pupils.some(function (o) { return o.on; }),
        lim < 1 ? 'You need level 1 in your own trade' : 'No child is ready to learn', { choice: pupils, title: 'Who do you teach?',
          intro: 'A child can learn from you up to level 3 and never above your own level. An heir starts life with what they know.' });

      var dest = [];
      s.kids.forEach(function (k) {
        if (k.destiny) return;
        Object.keys(H.DESTINIES).forEach(function (d) {
          var D = H.DESTINIES[d], c = esc(s, D.cost), age = k.age >= D.age;
          dest.push({ arg: k.id + ':' + d, name: k.name + ' (' + k.age + '): ' + D.name.replace(/^Send to /, ''), det: age ? c + ' gold' : 'Needs age ' + D.age,
            note: D.text, on: age && s.gold >= c, why: age ? 'You need ' + (c - s.gold) + ' more gold' : 'Needs age ' + D.age });
        });
      });
      A('destiny', 'Family', 'Plan a child\'s future', 'Abbey, army or the Studium', dest.some(function (o) { return o.on; }), dest.length ? 'No child is ready, or you lack the gold' : 'Every child already has a path',
        { choice: dest, title: 'Where does the child go?', intro: 'Abbey and army children leave the line of heirs for good. A child at the Studium can still inherit.' });
    }
    s.offers = (s.offers || []).filter(function (o) { return s.kids.some(function (k) { return k.id === o.kid && !k.spouse; }); });
    if (s.offers.length) {
      var wo = s.offers.map(function (o) {
        var k = s.kids.filter(function (x) { return x.id === o.kid; })[0], rv = o.house ? s.rivals.filter(function (x) { return x.id === o.house; })[0] : null;
        return { arg: o.id, name: k.name + ' weds ' + o.name + ', ' + o.age, det: (rv ? 'House ' + rv.name + ' · ' : H.STAND[o.standing].label + ' · ') + 'dowry ' + o.dowry + ' gold · +' + o.pres + ' prestige' + (rv ? ' · a lasting pact' : ''),
          note: (o.traits.length ? 'Traits: ' + o.traits.map(function (t) { return H.TRAITS[t].name; }).join(', ') + '. ' : '') + 'The offer lapses in ' + (o.ttl > 1 ? 'two years' : 'a year') + '.', on: true, why: '' };
      });
      A('wed', 'Family', 'Answer a proposal', plural(s.offers.length, 'proposal') + ' for your children', true, '',
        { choice: wo, title: 'Which match do you accept?', intro: 'A new spouse joins your house and brings a dowry. Offers from allied houses bind the two families for good.' });
    }
    if (!s.kids.length && p.age >= 45) {
      var ap = esc(s, 120);
      A('adopt', 'Family', 'Adopt a nephew or niece', ap + ' gold · −15 prestige · they become your heir', s.gold >= ap, 'You need ' + (ap - s.gold) + ' more gold');
    }

    /* Property */
    if (s.houseLvl < HOUSES.length - 1) {
      var nh = H.houseAt(s,s.houseLvl + 1), pc = housePrice(s, nh), rk = s.rank >= nh.rank;
      A('house', 'Property', 'Buy a ' + nh.short, rk ? pc + ' gold · +' + nh.pres + ' prestige' : 'Needs rank: ' + RANKS[nh.rank].name, rk && s.gold >= pc,
        rk ? 'You need ' + (pc - s.gold) + ' more gold' : 'Needs rank: ' + RANKS[nh.rank].name);
    }
    var lands = PROPS.filter(function(P){return H.propertyAvailable(s,P);}).map(function (P) {
      var n = s.props[P.id] || 0, c = esc(s, P.price), rk2 = s.rank >= P.rank, max = n >= P.max;
      return { arg: P.id, name: P.name + (n ? ' (you own ' + n + ')' : ''), det: max ? 'You own the most you can' : rk2 ? c + ' gold · +' + esc(s, P.rent) + ' gold a year · +' + P.pres + ' prestige' : 'Needs rank: ' + RANKS[P.rank].name,
        on: !max && rk2 && s.gold >= c, why: max ? 'You own the most you can' : rk2 ? 'You need ' + (c - s.gold) + ' more gold' : 'Needs rank: ' + RANKS[P.rank].name };
    });
    A('land', 'Property', 'Buy income property', 'Invest in holdings that pay every year', lands.some(function (o) { return o.on; }), 'Nothing you can afford yet',
      { choice: lands, title: 'What do you buy?', intro: 'Holdings pay rent at the end of every year and pass to your heir.' });

    var vo=H.vehicleOf(s),resale=H.vehicleResale(s),vehicles=H.VEHICLES.filter(function(v){return v.from<=dy(s)&&(!vo||vo.id!==v.id);}).map(function(v){var c=H.vehicleCost(s,v)-resale;return {arg:v.id,name:v.name,det:(c>=0?c+' gold':'Refund '+(-c)+' gold')+' · '+Math.round(v.discount*100)+'% lower relocation base cost · '+esc(s,v.maintenance)+' gold/year maintenance',on:s.rank>=1&&s.gold>=Math.max(0,c),why:s.rank<1?'Requires freedom to travel':'Not enough gold'};});
    if(vo)vehicles.push({arg:'sell',name:'Sell '+vo.name,det:'+'+resale+' gold · no maintenance',on:true,why:''});
    A('vehicle','Property',vo?'Manage transport':'Buy transport','One vehicle per dynasty; trade-in included',vehicles.some(function(v){return v.on;}),'No transport affordable',{choice:vehicles,title:'Transport',intro:'Transport reduces relocation costs. Maintenance is included in annual expenses. Vehicles pass to heirs.'});
    var wopts = [];
    if (!s.workshop) {
      var oc = esc(s, 120);
      H.TRADE_ORDER.forEach(function (t) {
        if ((p.lv[t] || 0) < 5 || !tradeAvailable(s, t)) return;
        wopts.push({ arg: 'open:' + t, name: 'Open a ' + lc(TRADES[t].name) + '\'s workshop', det: oc + ' gold · you can then hire apprentices', on: s.gold >= oc && s.rank >= 2, why: s.rank < 2 ? 'Needs rank: Burgher' : 'You need ' + (oc - s.gold) + ' more gold' });
      });
    } else {
      var hc = esc(s, 45), w = s.workshop;
      wopts.push({ arg: 'hire', name: 'Hire an apprentice', det: hc + ' gold · ' + w.apprentices + ' of 3 now · each adds about +' + Math.round(workshopNet(s) / Math.max(1, w.apprentices) || 0.4 * income(s, w.trade, { lv: { [w.trade]: 2 }, traits: p.traits })) + ' gold a year',
        on: w.apprentices < 3 && s.gold >= hc, why: w.apprentices >= 3 ? 'Your workshop is full' : 'You need ' + (hc - s.gold) + ' more gold' });
    }
    A('workshop', 'Property', s.workshop ? 'Hire an apprentice' : 'Open a workshop', s.workshop ? 'Apprentices work for you every year' : 'Needs a master trade and Burgher rank',
      wopts.some(function (o) { return o.on; }), s.workshop ? (s.workshop.apprentices >= 3 ? 'Your workshop is full' : 'No gold for another apprentice') : (s.rank < 2 ? 'Needs rank: Burgher' : 'Needs a master trade and gold'),
      { choice: wopts, title: s.workshop ? 'Take on an apprentice?' : 'Which workshop?', intro: 'Each apprentice earns for you every year, net of their keep.' });

    var rl = missingRelics(s).map(function (id) {
      var R = H.RELICS[id], c = esc(s, R.cost);
      return { arg: id, name: R.name, det: c + ' gold · +3 prestige', note: R.text, on: s.gold >= c, why: 'You need ' + (c - s.gold) + ' more gold' };
    });
    if (rl.length) A('relic', 'Property', 'Commission an heirloom', 'A treasure that passes down the family', rl.some(function (o) { return o.on; }), 'No gold for it yet',
      { choice: rl, title: 'Which heirloom?', intro: 'Heirlooms always go to your heir and grow stronger every three generations.' });

    var mv = H.PLACE_ORDER.filter(function (id) { return id !== s.place; }).map(function (id) {
      var P = PLACES[id], c = moveCost(s, id), dd = dist(s.place, id);
      return { arg: id, name: P.name + ' · ' + P.kind, det: c + ' gold · ' + dd + ' leagues · prices ×' + P.prices.toFixed(2).replace(/0$/, ''), note: P.text, on: s.rank >= 1 && s.gold >= c, why: s.rank < 1 ? 'Serfs cannot leave the land' : 'You need ' + (c - s.gold) + ' more gold' };
    });
    A('move', 'Property', 'Move away', s.rank < 1 ? 'Serfs cannot leave the land' : 'Another place, other trades and prices', mv.some(function (o) { return o.on; }), s.rank < 1 ? 'Serfs cannot leave the land' : 'No gold for the journey',
      { choice: mv, title: 'Where do you go?', intro: 'You sell your house for 60% of its price and start in a rented hovel. Your fields, mills and heirlooms come with you. Your workshop, buildings, guild, council seat and rivals stay behind.' });

    var bo = H.BUILDING_ORDER.map(function (id) {
      var B = H.BUILDINGS[id], c = esc(s, B.cost), done = !!(s.builds && s.builds[id]);
      return { arg: id, name: B.name + (done ? ' (built)' : ''), det: done ? 'Already built' : s.rank < B.rank ? 'Needs rank: ' + RANKS[B.rank].name : c + ' gold · +4 prestige', note: B.text,
        on: !done && s.rank >= B.rank && s.gold >= c, why: done ? 'Already built' : s.rank < B.rank ? 'Needs rank: ' + RANKS[B.rank].name : 'You need ' + (c - s.gold) + ' more gold' };
    });
    A('build', 'Property', 'Build on your estate', 'Chapel, library, stable, granary or infirmary', bo.some(function (o) { return o.on; }), 'Nothing you can build yet',
      { choice: bo, title: 'What do you build?', intro: 'Buildings stay with the house and pass to your heir. Each costs a little to keep. Moving away leaves them behind.' });
    var stockCap = 1 + (s.builds && s.builds.granary ? 1 : 0), stk = s.stock || [], here0 = PLACES[s.place];
    var sk = here0.make.filter(function (g) { return H.GOODS[g].from <= dy(s); }).map(function (g) {
      var c = clamp(Math.round(s.gold * 0.4), esc(s, 30), esc(s, 180)), m = s.mkt[g] || 1;
      return { arg: g, name: H.GOODS[g].name.charAt(0).toUpperCase() + H.GOODS[g].name.slice(1) + ' · ' + priceWord(m), det: 'Store a load for ' + c + ' gold. Sell it when the price is dear.', note: 'Stored goods lose about 5% a year. Room for ' + stockCap + ' load' + (stockCap > 1 ? 's' : '') + '.',
        on: s.rank >= 1 && stk.length < stockCap && s.gold >= esc(s, 30), why: s.rank < 1 ? 'Serfs cannot trade' : stk.length >= stockCap ? 'Your warehouse is full' : 'You need ' + (esc(s, 30) - s.gold) + ' more gold' };
    });
    A('stock', 'Property', 'Buy goods to store', 'Buy cheap and sell later', sk.some(function (o) { return o.on; }), s.rank < 1 ? 'Serfs cannot trade' : stk.length >= stockCap ? 'Your warehouse is full' : 'No gold for a load',
      { choice: sk, title: 'Which goods do you store?', intro: 'Prices rise and fall with the seasons of trade, wars and harvests. Buy when a good is cheap and sell when it is dear.' });
    if (stk.length) {
      var ss = stk.map(function (it, i) {
        var val = stockValue(s, it), G = H.GOODS[it.g];
        return { arg: String(i), name: G.name.charAt(0).toUpperCase() + G.name.slice(1) + ' · bought for ' + it.cost, det: 'Sells for about ' + val + ' gold here' + (here0.want.indexOf(it.g) >= 0 ? ' (wanted here)' : ''), note: 'Prices now: ' + priceWord(s.mkt[it.g] || 1) + '.', on: true, why: '' };
      });
      A('sellstock', 'Property', 'Sell stored goods', plural(stk.length, 'load') + ' in the warehouse', true, '', { choice: ss, title: 'What do you sell?', intro: 'Goods sell for more in a town that wants them.' });
    }
    var cg = cargoOptions(s);
    A('cargo', 'Property', 'Haul cargo', s.rank < 1 ? 'Serfs cannot leave the land' : 'Buy goods here and sell them in another town', cg.some(function (o) { return o.on; }),
      s.rank < 1 ? 'Serfs cannot leave the land' : 'You need ' + (esc(s, 30) - s.gold) + ' more gold for a load',
      { choice: cg, title: 'Where do you take the goods?', intro: 'You spend part of your gold on a load and sell it where it is wanted. Longer roads pay better and are more dangerous. A load that nobody there wants barely pays.' });
    var sf = H.STAFF_ORDER.map(function (id) {
      var T = H.STAFF[id], c = esc(s, T.cost), w = esc(s, T.wage), has2 = !!(s.staff && s.staff[id]);
      if (has2) return { arg: 'fire:' + id, name: 'Dismiss the ' + T.name.toLowerCase(), det: 'Saves ' + w + ' gold a year', note: T.text, on: true, why: '' };
      return { arg: 'hire:' + id, name: 'Hire a ' + T.name.toLowerCase(), det: s.rank < T.rank ? 'Needs rank: ' + RANKS[T.rank].name : c + ' gold, then ' + w + ' a year', note: T.text, on: s.rank >= T.rank && s.gold >= c,
        why: s.rank < T.rank ? 'Needs rank: ' + RANKS[T.rank].name : 'You need ' + (c - s.gold) + ' more gold' };
    });
    A('staff', 'Property', 'Household staff', 'A steward or a nanny', sf.some(function (o) { return o.on; }), 'Nobody to hire yet',
      { choice: sf, title: 'Your household', intro: 'Servants stay with the house from one generation to the next, and are paid every year.' });

    /* Standing */
    var pr = promotion(s);
    if (pr) A('rank', 'Standing', pr.verb, pr.needs.length ? 'Needs ' + pr.needs.join(', ') : pr.cost + ' gold · +' + pr.gain + ' prestige', !pr.needs.length && s.gold >= pr.cost,
      pr.needs.length ? 'Needs ' + pr.needs.join(', ') : 'You need ' + (pr.cost - s.gold) + ' more gold');
    var gd = guildOffer(s);
    if (gd) A('guild', 'Standing', gd.name, gd.det, gd.on, gd.why);
    var cn = councilOffer(s);
    if (cn) A('council', 'Standing', cn.name, cn.det, cn.on, cn.why);
    var tr = s.rivals.map(function (rv) {
      var c = esc(s, 25);
      return { arg: rv.id, name: 'House ' + rv.name + ' · ' + H.RIVAL_KINDS[rv.kind].label, det: c + ' gold · ' + (rv.rel >= 3 ? 'already your closest ally' : rv.rel >= 2 ? 'allied: +1 more' : rv.rel <= -2 ? 'feuding: +1 closer to peace' : 'improves relations by 1'),
        on: rv.rel < 3 && s.gold >= c, why: rv.rel >= 3 ? 'Already your closest ally' : 'You need ' + (c - s.gold) + ' more gold' };
    });
    var al = [];
    s.rivals.forEach(function (rv) {
      if (rv.rel < 2 || rv.pact) return;
      s.kids.forEach(function (k) {
        if (k.age < H.ADULT_AGE || k.spouse || (k.destiny && k.destiny !== 'studium') || (k.destiny === 'studium' && k.studyEnd)) return;
        var c = esc(s, 45);
        al.push({ arg: k.id + ':' + rv.id, name: k.name + ' weds House ' + rv.name, det: c + ' gold dowry · +8 prestige · +' + esc(s, 6) + ' gold a year', note: 'A lasting pact with a ' + H.RIVAL_KINDS[rv.kind].label + '. Only one match per house.', on: s.gold >= c, why: 'You need ' + (c - s.gold) + ' more gold' });
      });
    });
    if (al.length || s.rivals.some(function (rv) { return rv.rel >= 2 && !rv.pact; }))
      A('alliance', 'Standing', 'Marry into an allied house', al.length ? 'Seal a friendship with a wedding' : 'Needs an adult unmarried child', al.some(function (o) { return o.on; }), al.length ? 'No gold for the dowry' : 'Needs an adult unmarried child',
        { choice: al, title: 'Which match?', intro: 'Your child marries into the allied house and the new spouse joins yours. The two houses are then bound for good and trade with each other every year.' });
    var it2 = [];
    s.rivals.forEach(function (rv) {
      if (rv.pact) return;
      var c1 = esc(s, 30), c2 = esc(s, 60);
      it2.push({ arg: 'rumour:' + rv.id, name: 'Spread a rumour about House ' + rv.name, det: c1 + ' gold · 70% to lower their standing by 8%', note: 'If found out, relations worsen and you lose 3 prestige.', on: s.rank >= 1 && s.gold >= c1, why: s.rank < 1 ? 'Serfs have no such reach' : 'You need ' + (c1 - s.gold) + ' more gold' });
      it2.push({ arg: 'sabotage:' + rv.id, name: 'Sabotage House ' + rv.name, det: c2 + ' gold · 55% to lower their standing by 15%', note: 'If caught, it becomes a feud and you lose 6 prestige.', on: s.rank >= 1 && s.gold >= c2, why: s.rank < 1 ? 'Serfs have no such reach' : 'You need ' + (c2 - s.gold) + ' more gold' });
    });
    if (it2.length) A('intrigue', 'Standing', 'Scheme against a rival', 'Rumours and sabotage', it2.some(function (o) { return o.on; }), s.rank < 1 ? 'Serfs have no such reach' : 'No gold for it',
      { choice: it2, title: 'What do you plan?', intro: 'Rivals who have lost standing fall behind you in the register. Careless schemes make enemies. You cannot scheme against a house bound to yours by marriage.' });
    A('treat', 'Standing', 'Treat with a rival house', 'Gifts and visits to improve relations', tr.some(function (o) { return o.on; }), 'No gold for gifts',
      { choice: tr, title: 'Which house do you approach?', intro: 'Allied houses (relation +2 or more) trade with you each year and make suitors more willing. Feuding houses (−2 or less) send trouble.' });

    H.hooks.actions.forEach(function (f) { f(s, A); });
    if (H.time && H.time.mark) H.time.mark(s, L);      /* living calendar: how long each deed takes, and which no longer fit in the year */
    if (s.phase !== 'year' || s.acts <= 0) L.forEach(function (a) { a.on = false; a.why = 'You have used this year\'s actions'; if (a.choice) a.choice.forEach(function (o) { o.on = false; }); });
    return L;
  }

  function stockValue(s, it) {
    var m = s.mkt[it.g] || 1, wanted = PLACES[s.place].want.indexOf(it.g) >= 0 ? 1.1 : 0.96;
    return Math.max(1, Math.round(it.cost * (m / it.buy) * wanted));
  }
  function cargoOptions(s) {
    var out = [], here = PLACES[s.place];
    var inv = clamp(Math.round(s.gold * 0.4), esc(s, 30), esc(s, 180)), min = esc(s, 30), ml = s.p.lv.merchant || 0;
    H.PLACE_ORDER.forEach(function (id) {
      if (id === s.place) return;
      var P = PLACES[id], d = dist(s.place, id);
      var avail = here.make.filter(function (g) { return H.GOODS[g].from <= dy(s); });
      var hit = avail.filter(function (g) { return P.want.indexOf(g) >= 0; });
      var good = hit.length ? hit[0] : avail[0], matched = hit.length > 0;
      var margin = (matched ? 0.18 + d / 260 : 0.05) + 0.04 * ml + (s.guild && s.guild.trade === 'merchant' ? 0.03 : 0) + (s.builds && s.builds.stable ? 0.03 : 0);
      margin = Math.max(0.02, margin + (1 - ((s.mkt && s.mkt[good]) || 1)) * 0.5);
      var risk = clamp(d / 300 * (matched ? 1 : 1.2) - 0.02 * ml, 0.03, 0.4) * (s.builds && s.builds.stable ? 0.65 : 1);
      var on = s.rank >= 1 && s.gold >= min;
      out.push({ arg: id, name: P.name + ' · ' + d + ' leagues', det: matched ? 'Carry ' + H.GOODS[good].name + ' · about +' + Math.round(margin * 100) + '% · ' + Math.round(risk * 100) + '% risk of loss'
        : 'Nobody wants your ' + H.GOODS[good].name + ' there · about +' + Math.round(margin * 100) + '%', note: 'Invests ' + inv + ' gold. A bad road loses half of it.',
        on: on, why: s.rank < 1 ? 'Serfs cannot leave the land' : 'You need ' + (min - s.gold) + ' more gold for a load', good: good, dist: d, invest: inv, margin: margin, risk: risk, matched: matched });
    });
    return out;
  }

  var DO = {
    work: function (s) {
      var p = s.p, t = p.trade, T = TRADES[t];
      var g = Math.max(1, Math.round(income(s, t) * workMult(s, t) * (1 + (r() * 2 - 1) * T.vari)));
      s.gold += g;
      hurt(s, -Math.max(0, T.wear - (talent(p, t, 'hardy') ? 1 : 0)));
      var rp = talent(p, t, 'renowned') ? addPres(s, 1) : 0;
      log(s, 'You worked as a ' + lc(T.name) + ': +' + g + ' gold' + (rp ? ', +' + rp + ' prestige' : '') + '.', 'n');
      if (T.pres) { var gp = addPres(s, T.pres); log(s, 'Your service earned +' + gp + ' prestige.', 'n'); }
      if (T.risk && chance(T.risk)) { hurt(s, -T.riskHit); log(s, t === 'navigator' ? 'Storms and scurvy on the voyage: −' + T.riskHit + ' health.' : 'You were wounded in a skirmish: −' + T.riskHit + ' health.', 'bad'); }
      gainXp(s, t, 1);
    },
    learn: function (s, t) {
      var c = lessonCost(s, t), isNew = !((s.p.lv[t] || 0) > 0) && TRADES[t].entry > 0;
      s.gold -= c;
      log(s, (isNew ? 'You joined as an apprentice ' : 'You paid for a lesson as a ') + lc(TRADES[t].name) + ': −' + c + ' gold.', 'n');
      gainXp(s, t, 3);
    },
    rest: function (s) {
      var g = 12 + houseOf(s).health + (has(s.p, 'robust') ? 3 : 0) + 2 * relicTier(s, 'chalice'), before = s.p.health;
      hurt(s, g);
      log(s, 'You rested: +' + (s.p.health - before) + ' health.', 'n');
    },
    donate: function (s) {
      var c = donationCost(s), g;
      s.gold -= c; g = addPres(s, donationGain(s)); s.donations = (s.donations || 0) + 1;
      log(s, 'You gave ' + c + ' gold to the Church: +' + g + ' prestige.', 'n');
    },
    match: function (s, id) {
      var su = s.suitors.filter(function (x) { return x.id === id; })[0], c = giftCost(s, su), p = s.p;
      s.gold -= c;
      if (chance(suitorChance(s, su))) {
        s.spouse = { name: su.name, sex: su.sex, age: su.age, traits: su.traits, gen: su.gen, standing: su.standing };
        s.gold += su.dowry;
        var g = addPres(s, su.pres);
        s.suitors = [];
        log(s, 'You married ' + su.name + ' of a ' + lc(H.STAND[su.standing].label) + '. The dowry brought ' + su.dowry + ' gold: +' + g + ' prestige.', 'milestone');
      } else {
        s.suitors = s.suitors.filter(function (x) { return x.id !== id; });
        log(s, su.name + '\'s family refused you. The gifts cost ' + c + ' gold.', 'bad');
      }
    },
    child: function (s) {
      var p = s.p;
      if (chance(probChild(p.age))) {
        var sex = chance(0.5) ? 'm' : 'f';
        var k = { id: s.nextId++, name: newName(sex, familyNames(s)), sex: sex, age: 0, apt: chance(0.5) ? p.trade : pick(H.TRADE_ORDER.filter(function (t) { return tradeAvailable(s, t); })),
          traits: inheritTraits(p.traits, s.spouse.traits), gen: inheritGenome(p.gen, s.spouse.gen), lv: {}, destiny: null, spouse: null };
        s.kids.push(k);
        var g = addPres(s, 3);
        log(s, (sex === 'f' ? 'Your daughter ' : 'Your son ') + k.name + ' was born, with a gift for ' + lc(TRADES[k.apt].name) + ': +' + g + ' prestige.', 'good');
      } else log(s, 'No child came this year.', 'n');
    },
    teach: function (s, id) {
      var k = s.kids.filter(function (x) { return x.id === id; })[0], t = s.p.trade;
      k.lv[t] = (k.lv[t] || 0) + 1;
      log(s, 'You taught ' + k.name + ': now level ' + k.lv[t] + ' as a ' + lc(TRADES[t].name) + '.', 'good');
    },
    destiny: function (s, arg) {
      var parts = String(arg).split(':'), id = Number(parts[0]), d = parts[1], D = H.DESTINIES[d], c = esc(s, D.cost);
      var k = s.kids.filter(function (x) { return x.id === id; })[0];
      s.gold -= c; k.destiny = d;
      if (d === 'studium') k.studyEnd = 17;
      var g = d === 'abbey' ? addPres(s, 8) : d === 'army' ? addPres(s, 3) : 0;
      log(s, k.name + ' was sent to ' + (d === 'abbey' ? 'the abbey' : d === 'army' ? 'the army' : 'the Studium') + ': −' + c + ' gold' + (g ? ', +' + g + ' prestige' : '') + '.', 'milestone');
    },
    adopt: function (s) {
      var c = esc(s, 120), sex = chance(0.5) ? 'm' : 'f', p = s.p;
      var k = { id: s.nextId++, name: newName(sex, familyNames(s)), sex: sex, age: rint(7, 13), apt: pick(H.TRADE_ORDER.filter(function (t) { return tradeAvailable(s, t); })),
        traits: inheritTraits(p.traits, []), gen: inheritGenome(p.gen, randomGenome()), lv: {}, destiny: null, spouse: null };
      s.gold -= c; addPres(s, -15); s.kids.push(k);
      log(s, 'You adopted your ' + (sex === 'f' ? 'niece ' : 'nephew ') + k.name + ', aged ' + k.age + ', as heir to the house: −' + c + ' gold, −15 prestige.', 'milestone');
    },
    house: function (s) {
      var nh = H.houseAt(s,s.houseLvl + 1), c = housePrice(s, nh), g;
      s.gold -= c; s.houseLvl++; g = addPres(s, nh.pres);
      log(s, 'You bought a ' + nh.short + ' for ' + c + ' gold: +' + g + ' prestige.', 'milestone');
    },
    land: function (s, id) {
      var P = PROPS.filter(function (x) { return x.id === id; })[0], c = esc(s, P.price), g;
      s.gold -= c; s.props[id] = (s.props[id] || 0) + 1; g = addPres(s, P.pres);
      log(s, 'You bought a ' + lc(P.name) + ' for ' + c + ' gold. It pays ' + esc(s, P.rent) + ' a year: +' + g + ' prestige.', 'milestone');
    },
    vehicle: function(s,id){var refund=H.vehicleResale(s);if(id==='sell'){s.gold+=refund;s.vehicle=null;log(s,'Sold transport for '+refund+' gold.','n');return;}var v=H.VEHICLES.find(function(x){return x.id===id;});var cost=H.vehicleCost(s,v)-refund;s.gold-=cost;s.vehicle=v.id;log(s,'Acquired '+v.name+'; net cost '+cost+' gold.','milestone');},
    workshop: function (s, arg) {
      if (arg === 'hire') {
        var hc = esc(s, 45);
        s.gold -= hc; s.workshop.apprentices++;
        log(s, 'You took on another apprentice: −' + hc + ' gold.', 'n');
      } else {
        var t = String(arg).split(':')[1], oc = esc(s, 120);
        s.gold -= oc; s.workshop = { trade: t, apprentices: 0 };
        log(s, 'You opened a ' + lc(TRADES[t].name) + '\'s workshop: −' + oc + ' gold.', 'milestone');
      }
    },
    relic: function (s, id) {
      var R = H.RELICS[id], c = esc(s, R.cost), g;
      s.gold -= c; giveRelic(s, id); g = addPres(s, 3);
      log(s, 'You commissioned the ' + R.name + ' for ' + c + ' gold: +' + g + ' prestige.', 'milestone');
    },
    move: function (s, id, fixedCost) {
      var c = typeof fixedCost === 'number' ? fixedCost : moveCost(s, id), old = houseOf(s), sale = Math.round(esc(s, old.price) * 0.6);
      s.gold -= c;
      if (s.houseLvl > 0) { s.gold += sale; s.houseLvl = 0; }
      s.place = id; s.workshop = null; s.guild = null; s.council = 0; s.builds = {}; s.offers = [];
      makeRivals(s);
      s.p.trade = bestTrade(s, s.p);
      log(s, 'You moved to ' + PLACES[id].name + ' for ' + c + ' gold' + (sale ? ' and sold your ' + old.short + ' for ' + sale : '') + '. You work as a ' + lc(TRADES[s.p.trade].name) + ' now.', 'milestone');
    },
    rank: function (s) {
      var pr = promotion(s), g;
      s.gold -= pr.cost; s.rank = pr.next; g = addPres(s, pr.gain);
      log(s, 'You ' + pr.done + ': −' + pr.cost + ' gold, +' + g + ' prestige. You are now ' + (RANKS[pr.next].id === 'free' ? 'a ' : RANKS[pr.next].id === 'burgher' ? 'a ' : RANKS[pr.next].id === 'gentry' ? 'of the ' : 'a ') + RANKS[pr.next].name.toLowerCase() + '.', 'milestone');
      if (s.p.trade && !tradeAvailable(s, s.p.trade)) s.p.trade = bestTrade(s, s.p);
    },
    guild: function (s) {
      var t = s.p.trade, nxt = s.guild ? s.guild.lvl + 1 : 1, R = H.GUILD_RANKS[nxt], c = esc(s, R.cost), g;
      s.gold -= c; s.guild = { trade: t, lvl: nxt }; g = addPres(s, R.pres);
      s.best.guild = Math.max(s.best.guild || 0, nxt);
      log(s, nxt === 1 ? 'You joined the ' + lc(TRADES[t].name) + 's\' guild of ' + placeOf(s).name + ': −' + c + ' gold, +' + g + ' prestige.'
        : 'You rose to ' + R.name.toLowerCase() + ' of the ' + lc(TRADES[t].name) + 's\' guild: −' + c + ' gold, +' + g + ' prestige.', 'milestone');
    },
    council: function (s) {
      var nxt = s.council + 1, C = H.COUNCIL[nxt], c = councilCost(s, nxt);
      s.gold -= c;
      if (chance(councilChance(s, nxt))) {
        s.council = nxt; var g = addPres(s, C.pres);
        s.best.council = Math.max(s.best.council || 0, nxt);
        log(s, 'You were elected ' + (placeOf(s).kind === 'Village' ? 'reeve' : C.name.toLowerCase()) + ' of ' + placeOf(s).name + ': −' + c + ' gold, +' + g + ' prestige.', 'milestone');
      } else log(s, 'The vote went against you in ' + placeOf(s).name + '. The campaign cost ' + c + ' gold.', 'bad');
    },
    wed: function (s, id) {
      var o = s.offers.filter(function (x) { return x.id === id; })[0], k = s.kids.filter(function (x) { return x.id === o.kid; })[0];
      k.spouse = { name: o.name, sex: o.sex, age: o.age, traits: o.traits, gen: o.gen, standing: o.standing };
      s.gold += o.dowry; var g = addPres(s, o.pres), extra = '';
      if (o.house) { var rv = s.rivals.filter(function (x) { return x.id === o.house; })[0]; if (rv) { rv.pact = true; rv.rel = 3; k.spouse.house = rv.name; extra = ' The two houses are bound by a pact.'; } }
      s.offers = s.offers.filter(function (x) { return x.kid !== o.kid; });
      log(s, 'Your ' + (k.sex === 'f' ? 'daughter ' : 'son ') + k.name + ' married ' + o.name + (k.spouse.house ? ' of House ' + k.spouse.house : '') + ': +' + o.dowry + ' gold, +' + g + ' prestige.' + extra, 'milestone');
    },
    build: function (s, id) {
      var B = H.BUILDINGS[id], c = esc(s, B.cost), g;
      s.gold -= c; s.builds[id] = true; g = addPres(s, 4);
      log(s, 'You built a ' + B.name.toLowerCase() + ' on your estate: −' + c + ' gold, +' + g + ' prestige.', 'milestone');
    },
    stock: function (s, g) {
      var c = clamp(Math.round(s.gold * 0.4), esc(s, 30), esc(s, 180)), m = s.mkt[g] || 1;
      s.gold -= c; s.stock.push({ g: g, cost: c, buy: m });
      log(s, 'You stored ' + H.GOODS[g].name + ' bought for ' + c + ' gold while it was ' + priceWord(m) + '.', 'n');
    },
    sellstock: function (s, arg) {
      var i = Number(arg), it = s.stock[i], v = stockValue(s, it);
      s.gold += v; s.stock.splice(i, 1);
      log(s, 'You sold stored ' + H.GOODS[it.g].name + ' for ' + v + ' gold (cost ' + it.cost + '): ' + (v >= it.cost ? '+' : '−') + Math.abs(v - it.cost) + ' gold net.', v >= it.cost ? 'good' : 'bad');
    },
    intrigue: function (s, arg) {
      var parts = String(arg).split(':'), kind = parts[0], rv = s.rivals.filter(function (x) { return x.id === Number(parts[1]); })[0], c = esc(s, kind === 'rumour' ? 30 : 60);
      s.gold -= c;
      if (chance(kind === 'rumour' ? 0.7 : 0.55)) {
        var cut = Math.round(rv.prestige * (kind === 'rumour' ? 0.08 : 0.15)); rv.prestige -= cut;
        log(s, (kind === 'rumour' ? 'Your rumour about House ' : 'Your agents sabotaged House ') + rv.name + (kind === 'rumour' ? ' spread through the district' : '') + ': −' + c + ' gold. Their standing fell by ' + cut + '.', 'good');
      } else {
        if (kind === 'rumour') { rv.rel = Math.max(-3, rv.rel - 1); addPres(s, -3); log(s, 'Your rumour about House ' + rv.name + ' was traced to you: −' + c + ' gold, −3 prestige.', 'bad'); }
        else { rv.rel = -3; addPres(s, -6); log(s, 'Your agents were caught sabotaging House ' + rv.name + ': −' + c + ' gold, −6 prestige. It is a feud now.', 'bad'); }
      }
    },
    cargo: function (s, id) {
      var o = cargoOptions(s).filter(function (x) { return x.arg === id; })[0], P = PLACES[id], G = H.GOODS[o.good];
      s.cargoTrips = (s.cargoTrips || 0) + 1;
      if (o.dist > 50) hurt(s, -3);
      if (chance(o.risk)) {
        var loss = Math.round(o.invest * 0.5); s.gold -= loss;
        log(s, 'Your ' + G.name + ' for ' + P.name + ' was ' + (o.dist > 60 ? 'taken by bandits on the road' : 'spoiled by weather on the road') + ': −' + loss + ' gold.', 'bad');
      } else {
        var gain = Math.round(o.invest * (o.margin + (r() * 2 - 1) * 0.15)); s.gold += gain;
        log(s, 'You carried ' + G.name + ' to ' + P.name + (o.matched ? ' where it is wanted' : ' where few wanted it') + ': ' + (gain >= 0 ? '+' : '−') + Math.abs(gain) + ' gold.', gain > 0 ? 'good' : 'n');
      }
      if ((s.p.lv.merchant || 0) >= 1) gainXp(s, 'merchant', 1);
    },
    staff: function (s, arg) {
      var parts = String(arg).split(':'), id = parts[1], T = H.STAFF[id];
      if (parts[0] === 'hire') {
        var c = esc(s, T.cost); s.gold -= c; s.staff[id] = true;
        if (id === 'steward') s.acts++;
        log(s, 'You hired a ' + T.name.toLowerCase() + ': −' + c + ' gold. ' + T.text, 'milestone');
      } else { s.staff[id] = false; log(s, 'You dismissed the ' + T.name.toLowerCase() + '.', 'n'); }
    },
    alliance: function (s, arg) {
      var parts = String(arg).split(':'), k = s.kids.filter(function (x) { return x.id === Number(parts[0]); })[0], rv = s.rivals.filter(function (x) { return x.id === Number(parts[1]); })[0], c = esc(s, 45);
      var sx = k.sex === 'f' ? 'm' : 'f';
      s.gold -= c; rv.pact = true; rv.rel = 3;
      k.spouse = { name: newName(sx, familyNames(s)), sex: sx, age: clamp(k.age + rint(-3, 3), 16, 45), traits: chance(0.4) ? [pick(H.TRAIT_ORDER)] : [], gen: randomGenome(), house: rv.name };
      var g = addPres(s, 8);
      log(s, k.name + ' married ' + k.spouse.name + ' of House ' + rv.name + ': −' + c + ' gold, +' + g + ' prestige. The two houses are bound by a pact.', 'milestone');
    },
    treat: function (s, id) {
      var rv = s.rivals.filter(function (x) { return x.id === id; })[0], c = esc(s, 25);
      s.gold -= c; rv.rel = Math.min(3, rv.rel + 1);
      log(s, 'You sent gifts to House ' + rv.name + ': −' + c + ' gold. Relations are now ' + (rv.rel > 0 ? '+' : '') + rv.rel + '.', 'n');
    }
  };

  function act(s, id, arg) {
    if (s.phase !== 'year' || s.acts <= 0) return false;
    var a = listActions(s).filter(function (x) { return x.id === id; })[0];
    if (!a || !a.on) return false;
    if (a.choice) {
      var o = a.choice.filter(function (x) { return String(x.arg) === String(arg); })[0];
      if (!o || !o.on) return false;
      if (id === 'match' || id === 'teach' || id === 'treat') arg = Number(arg);
      else if (id !== 'destiny' && id !== 'workshop' && id !== 'staff' && id !== 'alliance') arg = String(arg);
      if (id === 'wed') arg = Number(arg);
    }
    var cost = H.time && H.time.cost ? H.time.cost(s, id, arg) : 1;      /* one action; with the living calendar, the days the deed takes */
    if (cost > s.acts) return false;
    DO[id](s, arg);
    s.acts -= cost;
    checkGoals(s);
    return true;
  }
  function setTrade(s, t) {
    if (s.phase !== 'year' || !TRADES[t] || !canWork(s, s.p, t) || s.p.trade === t) return false;
    s.p.trade = t;
    return true;
  }
  function setWill(s, w) { if (!H.WILLS[w]) return false; s.will = w; return true; }

  /* ---------- family at large ---------- */

  function nurseryRisk(s) {
    var v = houseOf(s).nursery * (1 - 0.1 * relicTier(s, 'chalice')) * (s.staff && s.staff.nanny ? 0.5 : 1) * (s.builds && s.builds.infirmary ? 0.8 : 1);
    return v;
  }
  function familyTick(s) {
    var era = eraOf(s);
    /* children and grandchildren */
    function infant(list, kind) {
      list.slice().forEach(function (k) {
        if (k.age < 5 && chance(nurseryRisk(s) * (has(k, 'sickly') ? 1.3 : 1))) {
          if (kind === 'kid') s.kids = s.kids.filter(function (x) { return x.id !== k.id; }); else s.grand = s.grand.filter(function (x) { return x.id !== k.id; });
          log(s, k.name + ' did not survive a hard winter.', 'death');
        }
      });
    }
    infant(s.kids, 'kid'); infant(s.grand, 'grand');

    s.kids.slice().forEach(function (k) {
      if (k.age < H.ADULT_AGE) return;
      /* adult death */
      var a = Math.max(0, k.age - 35);
      var dr = 0.003 + a * a / 4000;
      if (k.destiny === 'army') dr += 0.025 * (era.mult.soldier || 1);
      if (has(k, 'robust')) dr *= 0.85; if (has(k, 'sickly')) dr *= 1.25;
      if (chance(dr)) {
        s.kids = s.kids.filter(function (x) { return x.id !== k.id; });
        s.grand.forEach(function (g) { if (g.par === k.id) g.parName = k.name; });
        log(s, k.name + ' died' + (k.destiny === 'army' ? ' in battle' : '') + ' at ' + k.age + '.', 'death');
        return;
      }
      /* destinies */
      if (k.destiny === 'abbey') {
        if (k.age === 30) { var gp = addPres(s, 6); log(s, k.name + ' became prior of the abbey: +' + gp + ' prestige.', 'good'); }
      } else if (k.destiny === 'army') {
        if (chance(0.55)) { var pay = esc(s, rint(5, 12)); s.gold += pay; log(s, k.name + ' sent ' + pay + ' gold home from the army.', 'good'); }
      } else if (k.destiny === 'studium' && k.studyEnd && k.age >= k.studyEnd) {
        k.studyEnd = 0;
        var tr = chance(0.5) ? 'scribe' : 'physician';
        k.lv[tr] = Math.max(k.lv[tr] || 0, 2);
        k.apt = tr;
        if (!has(k, 'clever') && chance(0.6)) { k.traits = (k.traits || []).filter(function (t) { return t !== 'sickly' || chance(0.5); }); if (k.traits.length < 2) k.traits.push('clever'); }
        log(s, k.name + ' came home from the Studium as a ' + tr + '.', 'good');
        addPres(s, 4);
      }
      /* marriage */
      if (!k.destiny || k.destiny === 'studium') {
        if (!k.spouse && k.age >= 17 && k.age <= 35 && !(k.destiny === 'studium' && k.studyEnd)) makeOffer(s, k);
        if (!k.spouse && k.age >= 17 && k.age <= 35 && !(k.destiny === 'studium' && k.studyEnd) && chance(0.04)) {
          var sx = k.sex === 'f' ? 'm' : 'f';
          k.spouse = { name: newName(sx, familyNames(s)), sex: sx, age: clamp(k.age + rint(-4, 3), 16, 45), traits: chance(0.4) ? [pick(H.TRAIT_ORDER)] : [], gen: randomGenome() };
          var dw = esc(s, rint(5, 15) * (1 + s.houseLvl * 0.4)); s.gold += dw;
          var mg = addPres(s, 2);
          log(s, 'Your ' + (k.sex === 'f' ? 'daughter ' : 'son ') + k.name + ' married ' + k.spouse.name + ': +' + dw + ' gold, +' + mg + ' prestige.', 'good');
        } else if (k.spouse && k.age >= 17 && k.age <= 40) {
          var mine = s.grand.filter(function (g) { return g.par === k.id; }).length;
          if (mine < 3 && chance(0.28)) {
            var gx = chance(0.5) ? 'm' : 'f';
            var G = { id: s.nextId++, par: k.id, parName: k.name, name: newName(gx, familyNames(s)), sex: gx, age: 0, apt: chance(0.5) ? (k.apt || s.p.trade) : pick(H.TRADE_ORDER.filter(function (t) { return tradeAvailable(s, t); })),
              traits: inheritTraits(k.traits, k.spouse.traits), gen: inheritGenome(k.gen, k.spouse.gen), lv: {}, destiny: null, spouse: null };
            s.grand.push(G);
            log(s, 'Your ' + (gx === 'f' ? 'granddaughter ' : 'grandson ') + G.name + ' was born to ' + k.name + ' and ' + k.spouse.name + '.', 'good');
            addPres(s, 1);
          }
        }
        if (k.spouse) k.spouse.age++;
      }
    });
    /* the abbey's remedies */
    var monks = s.kids.filter(function (k) { return k.destiny === 'abbey' && k.age >= H.ADULT_AGE; }).length;
    if (monks) hurt(s, Math.min(4, monks * 2));
  }

  /* ---------- the year ---------- */

  function milestones(s) {
    if(H.epoch)H.epoch.advance(s);
    if(H.politics)H.politics.advance(s);
    if(H.globalPower)H.globalPower.advance(s);
    if(H.technology)H.technology.advance(s);
    if(H.living)H.living.advance(s);
    if(H.modernSociety(s)&&s.rank===0){s.rank=1;log(s,'Your household is now recognized as free citizens.','milestone');}
    var i = eraIdx(dy(s));
    if (i !== s.eraIdx) {
      var from = ERAS[s.eraIdx], to = ERAS[i];
      s.eraIdx = i;
      log(s, 'The ' + to.name + ' begins.', 'era');
      notice(s, { type: 'era', era: to.id, idx: i, from: from.id, year: H.epoch && H.epoch.unique(s) ? s.year : to.from, title: to.name, text: H.epoch && H.epoch.unique(s) && to.own || to.text,
        newTrades: H.TRADE_ORDER.filter(function (t) { return TRADES[t].from > from.from && TRADES[t].from <= to.from; }).map(function (t) { return TRADES[t].name; }),
        prices: Math.round((to.prices / from.prices - 1) * 100) });
    }
    var seen=H.epoch&&s.epoch?H.epoch.span(s):[s.year-1,s.year],fresh=H.TRADE_ORDER.filter(function(t){return TRADES[t].modern&&TRADES[t].from>seen[0]&&TRADES[t].from<=seen[1];});
    if(fresh.length)log(s,'New career opportunities: '+fresh.map(function(t){return TRADES[t].name;}).join(', ')+'.','milestone');
    if (dy(s) >= H.END_YEAR && !s.won) {
      s.won = true;
      var pl = myPlace(s), bonus = 100 + (pl === 1 ? 100 : 0), own = !!(H.epoch && H.epoch.unique(s)), goal = own ? 'the ' + ERAS[eraIdx(H.END_YEAR)].name.replace(/^The /, '') : H.END_YEAR;
      s.prestige += bonus;
      log(s, 'House ' + s.house + ' reached ' + goal + ': +' + bonus + ' prestige.', 'milestone');
      notice(s, { type: 'win', title: 'You reached ' + goal,
        text: 'House ' + s.house + ' has lasted ' + ((own ? s.year : H.END_YEAR) - (s.start || H.LEGACY_START_YEAR)) + ' years and ' + plural(s.gen, 'generation') + '.' + (pl === 1 ? ' It stands first among the houses of the region.' : ' It stands ' + ['', 'first', 'second', 'third', 'fourth'][pl] + ' among the houses of the region.') + ' This is a dynasty milestone, not the end: keep playing and build your legacy.' });
    }
  }

  function passYear(s) {
    if (s.phase !== 'year') return false;
    var p = s.p, pv = yearPreview(s);
    /* accounts */
    s.gold += pv.rent + pv.shop + pv.ally + pv.civic + pv.realm - pv.cost;
    if (pv.rent + pv.shop + pv.ally + pv.civic > 0) log(s, 'Your holdings and offices brought in ' + (pv.rent + pv.shop + pv.ally + pv.civic) + ' gold.', 'n');
    if (s.gold < 0) { s.gold = 0; hurt(s, -12); addPres(s, -2); log(s, 'There was not enough gold to live on. You went hungry: −12 health, −2 prestige.', 'bad'); }
    var rp = RANKS[s.rank].pres + (s.council&&(!H.politics||H.politics.allowsFeudal(s)) ? H.COUNCIL[s.council].yearly : 0) + (talent(p, p.trade, 'patron') ? 3 : 0); if (rp) addPres(s, rp);
    hurt(s, houseOf(s).health - ageDecay(p) + (perk(s, 'long') && p.age >= 45 ? 1 : 0));
    if (s.workshop && s.workshop.apprentices && chance(0.04)) { s.workshop.apprentices--; log(s, 'An apprentice left your workshop for good.', 'n'); }
    offersTick(s);
    familyTick(s);
    rivalsTick(s, 1);
    H.hooks.year.forEach(function (f) { f(s); });
    marketTick(s);
    (s.stock || []).forEach(function (it) { it.cost = Math.max(1, Math.round(it.cost * 0.95)); });
    if (s.builds && s.builds.chapel) addPres(s, 2);
    if (s.builds && s.builds.infirmary) hurt(s, 2);
    if (s.dispute > 0) s.dispute--;

    /* queue this year's events */
    s.evq = [];
    if (dy(s) >= 1348 && !s.plagueCame) s.evq.push('plague');
    if (dy(s) >= 1755 && !s.quakeDone) s.evq.push('quake');
    var due = s.chains.filter(function (c) { return c.due <= s.year; });
    s.chains = s.chains.filter(function (c) { return c.due > s.year; });
    s.cdata = {};
    due.forEach(function (c) { s.evq.push('ch.' + c.id + '.' + c.stage); s.cdata[c.id] = c.data || {}; });
    H.hooks.events.forEach(function (f) { f(s); });
    if (chance(s.evq.length ? 0.35 : H.EVENT_PROB)) {
      var ids = Object.keys(H.EVENTS).filter(function (id) { return s.evq.indexOf(id) < 0 && (!H.beta||H.beta.eventAllowed(s,id)); });
      var id = H.weighted(ids, function (i) {
        var e = H.EVENTS[i];
        if (!e.weight) return 0;
        if (e.cooldown && s.last[i] !== undefined && s.year - s.last[i] < e.cooldown) return 0;
        return e.weight(s);
      });
      if (id) s.evq.push(id);
    }
    checkGoals(s);
    advance(s);
    return true;
  }

  function advance(s) {
    while (s.evq.length) {
      var id = s.evq.shift(), d = H.EVENTS[id];
      if (!d) continue;
      var e = d.make(s);
      if (!e) continue;
      e.id = id;
      s.last[id] = s.year;
      if (e.options.length === 1) { d.resolve(s, 0, e.data || {}); continue; }
      if (e.options.length && e.options.every(function (o) { return o.on === false; })) continue; /* nothing can be chosen: skip instead of softlocking */
      s.event = e; s.phase = 'event';
      return;
    }
    endYear(s);
  }

  /* Rescue for a save stuck on an event whose options are all disabled (pre-0.4.3 orphan softlock). */
  function unstick(s) {
    if (!s || s.phase !== 'event' || !s.event || !s.event.options || !s.event.options.length) return false;
    if (!s.event.options.every(function (o) { return o.on === false; })) return false;
    var e = s.event;
    s.event = null; s.phase = 'year';
    if (!e.act) advance(s);
    return true;
  }

  function chooseEvent(s, i) {
    if (s.phase !== 'event' || !s.event) return false;
    var e = s.event, o = e.options[i];
    if (!o || o.on === false) return false;
    H.EVENTS[e.id].resolve(s, i, e.data || {});
    s.event = null; s.phase = 'year';
    if (!e.act) advance(s);
    return true;
  }

  function endYear(s) {
    var p = s.p;
    s.phase = 'year';
    if (p.health <= 0 || chance(probDeath(p, s))) { die(s); return; }
    s.year++; p.age++;
    if (s.spouse) s.spouse.age++;
    s.kids.forEach(function (k) { k.age++; if (k.age === H.ADULT_AGE) log(s, k.name + ' turned 16 and now earns a keep.', 'n'); });
    s.grand.forEach(function (k) { k.age++; });
    s.acts = actsPerYear(s);
    makeSuitors(s);
    milestones(s);
  }

  /* ---------- death and heirs ---------- */

  function die(s) {
    var p = s.p, bonus = Math.min(30, Math.floor(s.gold / 40));
    if (bonus) s.prestige += bonus;
    s.ancestors.push({ name: p.name, sex: p.sex, born: s.year - p.age, died: s.year, age: p.age, trade: p.trade, lv: p.lv[p.trade] || 0, gold: s.gold,
      house: s.houseLvl, rank: s.rank, gen: s.gen, place: s.place, placeName: PLACES[s.place] ? PLACES[s.place].name : undefined, traits: p.traits.slice(), g: p.gen, guild: s.guild ? s.guild.lvl : 0, council: s.council || 0, title: s.realm ? s.realm.title : 0 });
    log(s, p.name + ' died aged ' + p.age + (bonus ? '. The wealth left behind is worth +' + bonus + ' prestige.' : '.'), 'death');
    s.event = null; s.evq = [];
    /* 0.6 (owner decisions P1 and P2): two last resorts, each at most once per dynasty, only when nobody can inherit.
       P1: a founder who dies childless before 25 is followed by a cousin. P2: a married head who dies childless leaves a ward,
       adopted by the surviving spouse at the cost of 30% of the gold and 15 prestige. Adopted heirs inherit no family traits. */
    if (!listHeirs(s).length) {
      var L = s.lifeline || (s.lifeline = {}), kin = null, sx = chance(0.5) ? 'm' : 'f';
      var mk = function (lo, hi) { return { id: s.nextId++, name: newName(sx, familyNames(s)), sex: sx, age: rint(lo, hi), apt: pick(H.TRADE_ORDER.filter(function (t) { return tradeAvailable(s, t); })), traits: [], gen: randomGenome(), lv: {}, destiny: null, spouse: null, found: true }; };
      if (!L.cousin && s.gen === 1 && p.age < 25) { L.cousin = s.year; kin = mk(16, 20); log(s, 'With no child to follow ' + p.name + ', a cousin, ' + kin.name + ', aged ' + kin.age + ', takes up the name of House ' + s.house + '.', 'milestone'); }
      else if (!L.ward && s.spouse) { L.ward = s.year; kin = mk(8, 14); var fee = Math.round(Math.max(0, s.gold) * 0.3); s.gold -= fee; addPres(s, -15); log(s, s.spouse.name + ' adopts a ward, ' + kin.name + ', aged ' + kin.age + ', so that House ' + s.house + ' does not end: −' + fee + ' gold, −15 prestige.', 'milestone'); }
      if (kin) s.kids.push(kin);
    }
    if (listHeirs(s).length) s.phase = 'death';
    else { s.phase = 'end'; log(s, 'With no heir, House ' + s.house + ' dies out.', 'death'); }
  }

  function eligibleKids(s) { return s.kids.filter(function (k) { return k.destiny !== 'abbey' && k.destiny !== 'army' && k.destiny !== 'wed'; }); }

  function partition(s, f, kind) {
    var G = s.gold, hr = Math.max(0.06, H.HERIOT - 0.03 * s.houseLvl);
    var heriot = Math.round(G * hr), R = G - heriot;
    var elig = eligibleKids(s), n = elig.length, church = 0, share;
    if (s.will === 'church') { church = Math.round(R * 0.25); R -= church; }
    if (kind === 'grand') share = Math.round(R * (n > 0 ? 0.4 : 1));
    else if (s.will === 'primogeniture') share = n > 1 ? Math.round(R * 0.85) : R;
    else if (s.will === 'equal') share = Math.round(R / Math.max(1, n));
    else share = Math.round(R * (0.5 + 0.5 / Math.max(1, n)));
    var tutela = Math.max(0, H.ADULT_AGE - f.age), tutor = tutela ? Math.round(share * 0.25) : 0;
    return { heriot: heriot, church: church, gold: share - tutor, sibs: R - share, tutela: tutela, tutor: tutor };
  }

  function knowsList(f) {
    return Object.keys(f.lv).filter(function (k) { return f.lv[k] > 0; }).map(function (k) { return lc(TRADES[k].name) + ' ' + f.lv[k]; });
  }
  function heirEntry(s, f, kind) {
    var e = { id: f.id, kind: kind, name: f.name, sex: f.sex, age: f.age, apt: f.apt, traits: f.traits.slice(), knows: knowsList(f), part: partition(s, f, kind), person: f };
    if (kind === 'kid') {
      e.spouse = f.spouse ? f.spouse.name : null;
      e.kids = s.grand.filter(function (g) { return g.par === f.id; }).length;
      e.studying = !!(f.destiny === 'studium' && f.studyEnd);
    } else {
      var par = s.kids.filter(function (k) { return k.id === f.par; })[0];
      e.parent = par ? par.name : f.parName + ' (deceased)';
    }
    return e;
  }
  function listHeirs(s) {
    var out = [];
    eligibleKids(s).forEach(function (k) { out.push(heirEntry(s, k, 'kid')); });
    s.grand.forEach(function (g) { out.push(heirEntry(s, g, 'grand')); });
    return out;
  }

  function succeed(s, id) {
    if (s.phase !== 'death') return false;
    var f = s.kids.filter(function (x) { return x.id === id; })[0], kind = 'kid';
    if (!f || f.destiny === 'abbey' || f.destiny === 'army' || f.destiny === 'wed') { f = s.grand.filter(function (x) { return x.id === id; })[0]; kind = 'grand'; }
    if (!f) return false;
    var pt = partition(s, f, kind), sibs = kind === 'kid' ? eligibleKids(s).length - 1 : eligibleKids(s).length;
    var spouse = null, newKids = [];
    if (kind === 'kid') {
      spouse = f.spouse || null;
      newKids = s.grand.filter(function (g) { return g.par === f.id; });
      newKids.forEach(function (g) { delete g.par; delete g.parName; });
    }
    var oldDispute = s.will === 'primogeniture' && sibs > 0;
    var leavers = eligibleKids(s).filter(function (k) { return k.id !== f.id && k.age >= H.ADULT_AGE; });
    if (kind === 'grand') leavers = eligibleKids(s).filter(function (k) { return k.age >= H.ADULT_AGE; });
    var grudged = leavers.filter(function (k) { return k.resent; });
    if (leavers.length && chance(0.5 + (grudged.length ? 0.25 : 0)) && !s.chains.some(function (c) { return c.id === 'sibling'; })) {
      var lv0 = pick(grudged.length ? grudged : leavers);
      s.chains.push({ id: 'sibling', stage: 1, due: s.year + rint(6, 14), data: { name: lv0.name, sex: lv0.sex, grudge: s.will === 'primogeniture' || s.will === 'church' || grudged.length > 0, gen: s.gen + 1 } });
    }

    if (pt.church) { var cg = addPres(s, Math.floor(pt.church / 12)); log(s, 'A bequest of ' + pt.church + ' gold went to the Church: +' + cg + ' prestige.', 'good'); }
    s.gen++;
    addPres(s, 20);
    if (pt.tutela) { s.year += pt.tutela; rivalsTick(s, pt.tutela); }
    var age = Math.max(f.age, H.ADULT_AGE);
    var lv = { farmer: 0 }; Object.keys(f.lv).forEach(function (k) { lv[k] = f.lv[k]; });
    Object.keys(s.p.talents || {}).forEach(function (t) { if (talent(s.p, t, 'dynasty') && (lv[t] || 0) >= 1) lv[t] = Math.min(5, lv[t] + 1); });
    s.p = { name: f.name, sex: f.sex, age: age, health: clamp(100 - Math.max(0, age - 25), 60, 100), trade: 'farmer', lv: lv, xp: {}, apt: f.apt, talents: {}, traits: f.traits.slice(), gen: f.gen };
    s.talentQ = [];
    s.council = 0;
    if (s.guild) { if ((lv[s.guild.trade] || 0) >= 2) s.guild.lvl = Math.max(1, s.guild.lvl - 1); else s.guild = null; }
    s.gold = pt.gold;
    s.spouse = spouse ? { name: spouse.name, sex: spouse.sex, age: spouse.age, traits: spouse.traits, gen: spouse.gen, standing: spouse.standing } : null;
    s.kids = newKids; s.grand = [];
    s.event = null; s.evq = [];
    s.acts = actsPerYear(s); s.phase = 'year';
    if (s.workshop) { s.workshop.apprentices = 0; }
    s.relics.forEach(function (rl) { rl.gens++; });
    var rg = 0; s.relics.forEach(function (rl) { rg += 2 * relicTier(s, rl.id); });
    if (rg) addPres(s, rg);
    s.p.trade = bestTrade(s, s.p);
    s.dispute = oldDispute ? 6 : 0;
    s.donations = 0;
    s.offers = [];
    for (var hi = 0; hi < H.hooks.succeed.length; hi++) H.hooks.succeed[hi](s, { sibs: sibs, kind: kind, heir: f.id });
    makeSuitors(s);
    assignGoals(s);

    var t = f.name + ' takes over the house aged ' + age + (kind === 'grand' ? ', skipping a generation' : '') + '. Inherits ' + pt.gold + ' gold' + (s.houseLvl ? ' and the ' + houseOf(s).short : ' and the rented hovel') +
      ': +20 prestige. The lord\'s heriot took ' + pt.heriot + ' gold';
    if (sibs > 0) t += ' and ' + (sibs === 1 ? 'a sibling kept' : plural(sibs, 'sibling') + ' kept') + ' ' + pt.sibs + ' between them';
    t += '.';
    if (spouse) t += ' ' + spouse.name + ' and ' + (newKids.length ? plural(newKids.length, 'child', 'children') : 'no children') + ' stay with the house.';
    if (pt.tutela) t += ' During ' + yrs(pt.tutela) + ' of minority a guardian ran the estate and spent ' + pt.tutor + ' gold.';
    log(s, t, 'milestone');
    milestones(s);
    return true;
  }

  /* ---------- export ---------- */
  /* ---------- talents, achievements ---------- */
  function talentPending(s) { return (s.talentQ && s.talentQ[0]) ? { trade: s.talentQ[0].trade, tier: s.talentQ[0].tier, opts: H.TALENT_TIERS[s.talentQ[0].tier].opts, lv: H.TALENT_TIERS[s.talentQ[0].tier].lv } : null; }
  function pickTalent(s, id) {
    var q = talentPending(s);
    if (!q || !q.opts.some(function (o) { return o.id === id; })) return false;
    var o = q.opts.filter(function (x) { return x.id === id; })[0];
    s.p.talents = s.p.talents || {};
    (s.p.talents[q.trade] = s.p.talents[q.trade] || []).push(id);
    s.talentQ.shift();
    log(s, 'You chose the ' + o.name + ' talent as a ' + lc(TRADES[q.trade].name) + ': ' + o.text, 'good');
    return true;
  }
  function achievements(s) {
    var A = s.ancestors, maxRank = s.rank, maxHouse = s.houseLvl, maxLv = 0, maxGold = s.gold, longest = s.p.age;
    A.forEach(function (a) { maxRank = Math.max(maxRank, a.rank); maxHouse = Math.max(maxHouse, a.house); maxLv = Math.max(maxLv, a.lv || 0); maxGold = Math.max(maxGold, a.gold); longest = Math.max(longest, a.age); });
    Object.keys(s.p.lv).forEach(function (t) { maxLv = Math.max(maxLv, s.p.lv[t]); });
    var best = s.best || { council: 0, guild: 0 };
    var test = {
      gen3: s.gen >= 3, gen8: s.gen >= 8, noble: maxRank >= 4, keep: maxHouse >= 5, master: maxLv >= 5, rich: maxGold >= 1000,
      relics: missingRelics(s).length === 0, first: myPlace(s) === 1 && s.year > (s.start || H.LEGACY_START_YEAR) + 40, plague: !!s.plagueCame && dy(s) > 1352,
      mayor: best.council >= 2, gmaster: best.guild >= 3, long: longest >= 75, end: !!s.won, landed: (s.props.estate || 0) > 0
    };
    H.hooks.ach.forEach(function (f) { f(s, test); });
    return H.ACHIEVEMENTS.map(function (a) { return { id: a.id, name: a.name, text: a.text, done: !!test[a.id] }; });
  }
  function verdict(pr) { var t = H.VERDICTS[0][1]; H.VERDICTS.forEach(function (v) { if (pr >= v[0]) t = v[1]; }); return t; }

  /* ---------- hints ---------- */
  var TIPS = [
    { id: 'acts', t: 'Each year you have actions, one for each season. Pick them, then press Pass the year. Unused actions are lost.', when: function () { return true; } },
    { id: 'season', t: 'Summer favours farmers, masons and sailors. Winter favours innkeepers, scribes and smiths, and lessons are cheaper in winter.', when: function (s) { return s.year > (s.start || H.LEGACY_START_YEAR); } },
    { id: 'trade', t: 'Farming pays little. Under Life, Learn a trade, then choose it as your work with the picker below.', when: function (s) { return s.year > (s.start || H.LEGACY_START_YEAR) + 1 && s.p.trade === 'farmer' && s.gold >= 30; } },
    { id: 'free', t: 'Under Standing you can buy your freedom. Freemen may move, buy land and learn clerical trades.', when: function (s) { var pr = promotion(s); return s.rank === 0 && pr && !pr.needs.length && s.gold >= pr.cost; } },
    { id: 'marry', t: 'Under Family, Seek a match. A spouse brings a dowry, and only your children can inherit the house.', when: function (s) { return !s.spouse && s.p.age >= 19; } },
    { id: 'child', t: 'You are married. Try for a child under Family: when you die, one child takes over the house.', when: function (s) { return s.spouse && !s.kids.length; } },
    { id: 'map', t: 'Open the Realm tab for the kingdom map. Free people can move to other towns or haul cargo between them for profit.', when: function (s) { return s.rank >= 1 && s.year > (s.start || H.LEGACY_START_YEAR) + 4; } },
    { id: 'will', t: 'Open the Menu to choose a will. It decides how your gold is shared among your children.', when: function (s) { return s.p.age >= 40; } },
    { id: 'goals', t: 'Tap Goals above for three aims this generation. Reaching one earns prestige at once.', when: function (s) { return s.year > s.start + 1 && (s.goals || []).length > 0; } },
    { id: 'offers', t: 'A proposal for one of your children has arrived. Choose Answer a proposal under Family before it lapses.', when: function (s) { return (s.offers || []).length > 0; } },
    { id: 'market', t: 'Goods are cheap or dear. Check the Estate tab: buy cheap goods under Property, store them and sell when dear.', when: function (s) { return s.rank >= 1 && s.year > s.start + 8; } },
    { id: 'crown', t: 'You are a noble. Open Realm → Crown: buy a county from the crown, then seek a title. A duke with a strong army may claim the throne.', when: function (s) { return s.rank >= 4 && s.year > s.start + 4; } },
    { id: 'staff', t: 'Under Property, a steward gives you one more action every year, and a nanny keeps infants alive.', when: function (s) { return s.rank >= 2; } }
  ];
  function nextTip(s) {
    if (!s.hints || s.phase !== 'year') return null;
    for (var i = 0; i < TIPS.length; i++) if ((s.tips || []).indexOf(TIPS[i].id) < 0 && TIPS[i].when(s)) return { id: TIPS[i].id, text: TIPS[i].t };
    return null;
  }
  function seenTip(s, id) { s.tips = s.tips || []; if (s.tips.indexOf(id) < 0) s.tips.push(id); return true; }

  /* ---------- the Book of the House ---------- */
  function bookTitle(s) { return 'The Book of House ' + s.house; }
  function bookLine(h) { var t = h.t; if (/^([A-Z][a-z]+ing|The|A|An|With|During|After|When) /.test(t)) t = t.charAt(0).toLowerCase() + t.slice(1); return 'In ' + h.y + ', ' + t; }
  function an(w) { return /^[aeiou]/i.test(w) ? 'An ' : 'A '; }
  function book(s) {
    var out = [], hist = s.hist || [], gens = {};
    hist.forEach(function (h) { (gens[h.g] = gens[h.g] || []).push(h); });
    var first = s.ancestors[0] || { name: s.p.name, born: s.year - s.p.age, trade: s.p.trade };
    var org = { serf: 'a serf bound to the lord\'s land', craftsman: 'a freeman craftsman', gentleman: 'a gentleman\'s younger child without land' }[s.origin] || 'a commoner';
    out.push('House ' + s.house + ' was founded in ' + (s.start || H.LEGACY_START_YEAR) + ' in ' + PLACES[s.ancestors.length ? s.ancestors[0].place : s.place].name + ' by ' + first.name + ', ' + org + '. This book records ' + plural(s.gen, 'generation') + ' of the family up to the year ' + s.year + '.');
    function pick5(list) {
      var keep = list.filter(function (h) { return h.k !== 'era'; });
      if (keep.length <= 5) return keep;
      var res = [keep[0]];
      for (var i = 1; i < 4; i++) res.push(keep[Math.round(i * (keep.length - 2) / 3)]);
      res.push(keep[keep.length - 1]);
      return res.filter(function (h, i, a) { return a.indexOf(h) === i; });
    }
    s.ancestors.forEach(function (a) {
      var tr = TRADES[a.trade] ? lc(TRADES[a.trade].name) : 'farmer';
      var epi = a.title ? ' the ' + H.TITLES[a.title][a.sex === 'f' ? 'f' : 'm'] : '';
      var head = 'Generation ' + a.gen + ': ' + a.name + epi + ' (' + a.born + '\u2013' + a.died + '). ' + an(gradeName(a.lv || 0)) + gradeName(a.lv || 0) + ' ' + tr + ' of ' + (a.placeName || (PLACES[a.place] ? PLACES[a.place].name : 'the realm')) + ', ' + RANKS[a.rank].name.toLowerCase() + ', who died at ' + a.age + ' leaving ' + a.gold + ' gold.';
      var ev = pick5(gens[a.gen] || []).map(function (h) { return bookLine(h); });
      out.push(head + (ev.length ? ' ' + ev.join(' ') : ''));
    });
    var cur = pick5(gens[s.gen] || []).map(function (h) { return bookLine(h); });
    if (s.phase !== 'end') out.push('Generation ' + s.gen + ' (now): ' + s.p.name + ', aged ' + s.p.age + ', ' + an(gradeName(s.p.lv[s.p.trade] || 0)).toLowerCase() + gradeName(s.p.lv[s.p.trade] || 0) + ' ' + lc(TRADES[s.p.trade].name) + ' of ' + placeOf(s).name + '. ' + cur.join(' '));
    if (s.realm && (s.realm.title || H.realmFiefs(s))) out.push('The house holds ' + plural(H.realmFiefs(s), 'province') + ' and the title of ' + H.titleName(s).toLowerCase() + (s.realm.king ? ', and wears the crown of '+(s.geography&&H.geo?H.geo.countryName(s.geography):'Aldermere') : '') + '. Its army counts ' + plural(s.realm.army, 'banner') + ' and has won ' + plural(s.realm.won, 'battle') + '.');
    out.push('The house stands ' + ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'][myPlace(s)] + ' among the houses of the region with ' + s.prestige + ' prestige: ' + verdict(s.prestige).toLowerCase() + '.');
    return out;
  }

  H.core = true;
  H.councilName = councilName;
  H.DO = DO;
  H.maxLv = maxLv; H.inTown = inTown; H.minorKids = minorKids;
  H.perkSlots = perkSlots; H.perk = perk; H.diff = diff; H.actsPerYear = actsPerYear; H.seasonIdx = seasonIdx; H.season = season; H.dist = dist; H.moveCost = moveCost; H.moveCostKm = moveCostKm;
  H.goalList = goalList; H.checkGoals = checkGoals; H.assignGoals = assignGoals; H.shock = shock; H.priceWord = priceWord; H.randomArms = randomArms; H.stockValue = stockValue; H.marketTick = marketTick;
  H.workMult = workMult; H.cargoOptions = cargoOptions; H.nextTip = nextTip; H.seenTip = seenTip; H.book = book; H.bookTitle = bookTitle; H.housePrice = housePrice;
  H.talentPending = talentPending; H.pickTalent = pickTalent; H.achievements = achievements; H.verdict = verdict; H.upgrade = upgrade;
  H.gainXp = gainXp; H.guildOffer = guildOffer; H.councilOffer = councilOffer; H.councilChance = councilChance; H.talent = talent;
  H.eraIdx = eraIdx; H.eraOf = eraOf; H.placeOf = placeOf; H.houseOf = houseOf; H.esc = esc; H.has = has; H.plural = plural; H.yrs = yrs; H.lc = lc;
  H.log = log; H.notice = notice; H.addPres = addPres; H.hurt = hurt;
  H.relicTier = relicTier; H.giveRelic = giveRelic; H.missingRelics = missingRelics;
  H.randomGenome = randomGenome; H.inheritGenome = inheritGenome; H.inheritTraits = inheritTraits; H.newName = newName; H.familyNames = familyNames; H.suggestion = suggestion;
  H.tradeAvailable = tradeAvailable; H.canTrain = canTrain; H.canWork = canWork; H.knownTrades = knownTrades; H.bestTrade = bestTrade;
  H.income = income; H.lessonCost = lessonCost; H.gradeName = gradeName; H.yearPreview = yearPreview; H.upkeep = upkeep;
  H.probDeath = probDeath; H.promotion = promotion; H.suitorChance = suitorChance;
  H.standings = standings; H.myPlace = myPlace;
  H.newGame = newGame; H.valid = valid; H.checkImport = checkImport;
  H.listActions = listActions; H.act = act; H.setTrade = setTrade; H.setWill = setWill;
  H.passYear = passYear; H.unstick = unstick; H.chooseEvent = chooseEvent; H.listHeirs = listHeirs; H.succeed = succeed; H.advance = advance;
  H.eligibleKids = eligibleKids; H.partition = partition;
})(typeof window !== 'undefined' ? window : globalThis);

/* Heirs of Aldermere: yearly events and multi-stage stories. Needs data.js and core.js. */
(function (root) {
  'use strict';
  var H = root.Heirs;
  var rint = H.rint, pick = H.pick, chance = H.chance, clamp = H.clamp, esc = H.esc, log = H.log, addPres = H.addPres, hurt = H.hurt, lc = H.lc;
  var EV = H.EVENTS = {};

  /* ---------- helpers ---------- */
  function E(id, def) { EV[id] = def; }
  function mk(title, text, data, opts) {
    data = data || {};
    data.keys = opts.map(function (o) { return o.k; });
    return { title: title, text: text || '', data: data, options: opts };
  }
  function auto(title, data) { return mk(title, '', data, [{ k: 'ok', r: 'Continue' }]); }
  function O(k, r, d, on, why) { var o = { k: k, r: r, d: d || '' }; if (on === false) { o.on = false; o.why = why || 'Not enough gold'; } return o; }
  function afford(s, c) { return s.gold >= c; }
  function key(d, i) { return d.keys[i]; }
  function pay(s, c) { s.gold = Math.max(0, s.gold - c); }
  function tr(s) { return s.p.trade; }
  function era(s) { return H.eraOf(s).id; }
  function eraI(s) { return H.eraIdx(H.dy(s)); }
  function rivalById(s, id) { return s.rivals.filter(function (x) { return x.id === id; })[0]; }
  function chainActive(s, id) {
    var pre = 'ch.' + id + '.';
    return s.chains.some(function (c) { return c.id === id; }) || s.evq.some(function (e) { return e.indexOf(pre) === 0; });
  }
  function chainNext(s, id, stage, delay, data) { s.chains.push({ id: id, stage: stage, due: s.year + delay, data: data || {} }); }
  function chainData(s, id) { return (s.cdata && s.cdata[id]) || {}; }
  function kidsWhere(s, f) { return s.kids.filter(f); }
  function kidById(s, id) { return s.kids.filter(function (k) { return k.id === id; })[0]; }
  function tradesNow(s) { return H.TRADE_ORDER.filter(function (t) { return H.tradeAvailable(s, t); }); }
  function newRival(s, name, ratio, rel) {
    var used = s.rivals.map(function (x) { return x.name; }).concat([s.house]), nm, id = 1;
    do { nm = pick(H.HOUSE_NAMES); } while (used.indexOf(nm) >= 0 && used.length < H.HOUSE_NAMES.length);
    s.rivals.forEach(function (x) { id = Math.max(id, x.id + 1); });
    if (s.rivals.length >= 5) return;
    s.rivals.push({ id: id, name: nm, kind: pick(['merchant', 'martial', 'devout']), prestige: Math.round(s.prestige * ratio + 10), rel: rel, kin: name });
  }
  function relicPick(s) { var m = H.missingRelics(s); return m.length ? pick(m) : null; }

  /* ---------- plain events ---------- */

  E('goodHarvest', {
    weight: function (s) { return (tr(s) === 'farmer' ? 9 : 4) * (s.place === 'hollowford' ? 1.5 : s.place === 'highcrest' ? 0.2 : 1); },
    make: function (s) { return auto('Good harvest', { g: esc(s, rint(8, 14)) }); },
    resolve: function (s, i, d) { s.gold += d.g; log(s, 'It was a good year and there was grain left to sell: +' + d.g + ' gold.', 'good'); }
  });
  E('festival', {
    cooldown: 3,
    weight: function () { return 4; },
    make: function () { return auto('Festival'); },
    resolve: function (s) { hurt(s, 5); log(s, 'There was a festival. People ate well and danced: +5 health.', 'good'); }
  });
  E('legacy', {
    weight: function () { return 2; },
    make: function (s) { return auto('A legacy', { g: esc(s, rint(18, 30)) }); },
    resolve: function (s, i, d) { s.gold += d.g; log(s, 'A childless uncle died and left you ' + d.g + ' gold.', 'good'); }
  });
  E('robbery', {
    weight: function (s) { return s.gold >= 20 ? 5 : 0; },
    make: function (s) { var part = s.houseLvl >= 2 ? 0.08 : 0.15; return auto('Robbery', { g: clamp(Math.round(s.gold * part), 3, esc(s, 60)) }); },
    resolve: function (s, i, d) { pay(s, d.g); log(s, 'Thieves took ' + d.g + ' gold in the night.', 'bad'); }
  });
  E('spices', {
    cooldown: 4,
    weight: function (s) { return eraI(s) >= 3 && (tr(s) === 'merchant' || tr(s) === 'navigator') ? 8 * (s.place === 'merrowport' ? 1.5 : 1) : 0; },
    make: function (s) { return auto('Spice cargo', { g: esc(s, rint(30, 50)) }); },
    resolve: function (s, i, d) { s.gold += d.g; log(s, 'A ship came back loaded with pepper and you had a share in it: +' + d.g + ' gold.', 'good'); }
  });
  E('churchWorks', {
    cooldown: 6,
    weight: function (s) { return tr(s) === 'mason' ? 8 : 0; },
    make: function (s) { return auto('Church works', { g: esc(s, rint(16, 24)) }); },
    resolve: function (s, i, d) { s.gold += d.g; var g = addPres(s, 4); log(s, 'The chapter commissioned a new doorway from you: +' + d.g + ' gold, +' + g + ' prestige.', 'good'); }
  });
  E('relicFind', {
    weight: function (s) { return H.missingRelics(s).length ? 2 + (tr(s) === 'smith' || tr(s) === 'soldier' ? 3 : 0) : 0; },
    make: function (s) { var id = relicPick(s); return id ? auto('A find', { id: id }) : null; },
    resolve: function (s, i, d) {
      H.giveRelic(s, d.id); var g = addPres(s, 3);
      log(s, 'Clearing out an old chest you found a ' + H.RELICS[d.id].name.toLowerCase() + ' that has been in the land for ages: +' + g + ' prestige.', 'milestone');
    }
  });
  E('fieldBlight', {
    weight: function (s) { return s.props.field > 0 ? 4 : 0; },
    make: function (s) { return auto('Blight', { g: esc(s, 6) * s.props.field }); },
    resolve: function (s, i, d) { pay(s, d.g); log(s, 'Blight spoiled the crops on your fields: −' + d.g + ' gold.', 'bad'); }
  });
  E('badHarvest', {
    weight: function (s) { return 8; },
    make: function (s) {
      var c = esc(s, 12);
      return mk('Bad harvest', 'Frost killed the crops and bread costs twice as much.', { c: c }, [
        O('buy', 'Buy bread at the high price', '−' + c + ' gold', afford(s, c)), O('belt', 'Tighten your belt', '−10 health')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'buy') { pay(s, d.c); log(s, 'Bad harvest. You paid for bread at the price they asked: −' + d.c + ' gold.', 'bad'); }
      else { hurt(s, -10); log(s, 'Bad harvest. You lived on thin soup all winter: −10 health.', 'bad'); }
    }
  });
  E('fair', {
    weight: function (s) { return afford(s, esc(s, 15)) ? (era(s) === 'fairs' ? 10 : 5) * (s.place === 'stonebridge' ? 1.5 : 1) : 0; },
    make: function (s) {
      var c = esc(s, 15), p = tr(s) === 'merchant' ? 0.75 : 0.6;
      return mk('Fair day', 'A carter offers you a share in a load of cloth for the fair.', { c: c, p: p }, [
        O('go', 'Take a share', 'Risk ' + c + ' gold · ' + Math.round(p * 100) + '% to win ' + Math.round(c * 1.5)), O('no', 'Do not risk it', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'no') { log(s, 'Fair day. You kept out of the deal.', 'n'); return; }
      if (chance(d.p)) { var g = Math.round(d.c * 1.5); s.gold += g; log(s, 'The cloth sold well at the fair: +' + g + ' gold.', 'good'); }
      else { pay(s, d.c); log(s, 'It rained all fair and the cloth went unsold: −' + d.c + ' gold.', 'bad'); }
    }
  });
  E('tax', {
    weight: function (s) { return (era(s) === 'landed' ? 9 : 7) * (s.rank === 0 ? 1.4 : 1); },
    make: function (s) {
      var c = Math.max(esc(s, 8), Math.round(s.gold * 0.12));
      return mk('A heavier demand', 'The lord\'s steward is at the door. This year there is an extra levy for new walls.', { c: c }, [
        O('pay', 'Pay', '−' + c + ' gold', afford(s, c)), O('refuse', 'Refuse', 'Half the time it passes. Otherwise −15 health and −5 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'pay') { pay(s, d.c); log(s, 'You paid the lord\'s extra levy: −' + d.c + ' gold.', 'bad'); }
      else if (chance(0.5)) log(s, 'You refused the lord\'s levy and the steward never came back.', 'good');
      else { hurt(s, -15); addPres(s, -5); log(s, 'You refused the lord\'s levy and were whipped in the square: −15 health, −5 prestige.', 'bad'); }
    }
  });
  E('fever', {
    weight: function (s) { return 6 + (s.p.age > 45 ? 3 : 0); },
    make: function (s) {
      var c = esc(s, 12), opts = [O('doc', 'Call the physician', '−' + c + ' gold, −5 health', afford(s, c)), O('bear', 'Sweat it out', '−18 health')];
      if (tr(s) === 'physician' && (s.p.lv.physician || 0) >= 1) opts.unshift(O('self', 'Treat yourself', 'Free, −5 health'));
      return mk('Fever', 'You are in bed with a tertian fever.', { c: c }, opts);
    },
    resolve: function (s, i, d) {
      var k = key(d, i);
      if (k === 'self') { hurt(s, -5); log(s, 'Fever. You brewed your own remedies: −5 health.', 'bad'); }
      else if (k === 'doc') { pay(s, d.c); hurt(s, -5); log(s, 'Fever. The physician bled you and left potions: −' + d.c + ' gold, −5 health.', 'bad'); }
      else { hurt(s, -18); log(s, 'Fever. You sweated through weeks in bed: −18 health.', 'bad'); }
    }
  });
  E('sickChild', {
    weight: function (s) { return s.kids.some(function (k) { return k.age < 12; }) ? 8 : 0; },
    make: function (s) {
      var list = s.kids.filter(function (k) { return k.age < 12; });
      if (!list.length) return null;
      var k = pick(list), c = esc(s, 15), free = tr(s) === 'physician' && (s.p.lv.physician || 0) >= 1;
      var opts = [free ? O('doc', 'Treat the child yourself', 'Free. Almost always works') : O('doc', 'Call the physician', '−' + c + ' gold. Almost always works', afford(s, c)),
        O('pray', 'Pray and wait', 'Nearly half of children do not survive this')];
      return mk(k.name + ' is ill', (k.sex === 'f' ? 'Your daughter ' : 'Your son ') + k.name + ' has burned with fever for three days.', { c: free ? 0 : c, id: k.id }, opts);
    },
    resolve: function (s, i, d) {
      var k = s.kids.filter(function (x) { return x.id === d.id; })[0];
      if (!k) return;
      var gone = false;
      if (key(d, i) === 'doc') {
        pay(s, d.c);
        if (chance(0.12)) gone = true;
        else log(s, k.name + ' fell ill. The fever broke and the child recovered' + (d.c ? ': −' + d.c + ' gold.' : '.'), 'n');
      } else if (chance(0.45 * (1 - 0.1 * H.relicTier(s, 'chalice')))) gone = true;
      else log(s, k.name + ' fell ill, but the fever broke on the fifth day.', 'good');
      if (gone) { s.kids = s.kids.filter(function (x) { return x.id !== d.id; }); log(s, k.name + ' did not survive the fever.', 'death'); }
    }
  });
  E('war', {
    cooldown: 12,
    weight: function (s) { var e = era(s); return s.p.age <= 50 ? (e === 'landed' || e === 'grey' ? 5 : 3) * (e === 'empire' || e === 'crowns' ? 1.3 : 1) : 0; },
    make: function (s) {
      var c = esc(s, 22), g = esc(s, 10), sw = H.relicTier(s, 'sword'), opts = [];
      if (tr(s) === 'soldier') opts.push(O('ride', 'Ride with your company', '−10 health, +' + esc(s, 18) + ' gold, +' + (9 + 3 * sw) + ' prestige'));
      if (s.rank >= 3) opts.push(O('lead', 'Lead your own men', '−18 health, −' + esc(s, 20) + ' gold, +' + (16 + 3 * sw) + ' prestige', afford(s, esc(s, 20))));
      opts.push(O('serve', 'Answer the call', '−18 health, +' + g + ' gold pay, +' + (6 + 3 * sw) + ' prestige'));
      opts.push(O('pay', 'Pay a substitute', '−' + c + ' gold', afford(s, c)));
      return mk('Call to arms', 'The king calls for the spears of every shire to ride for the border.', { c: c, g: g }, opts);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), sw = H.relicTier(s, 'sword'), g;
      if (k === 'ride') { var pay2 = esc(s, 18); hurt(s, -10); s.gold += pay2; g = addPres(s, 9 + 3 * sw); log(s, 'You rode with your company: −10 health, +' + pay2 + ' gold, +' + g + ' prestige.', 'milestone'); }
      else if (k === 'lead') { var oc = esc(s, 20); hurt(s, -18); pay(s, oc); g = addPres(s, 16 + 3 * sw); log(s, 'You led your own men to the border and came back with honour: −18 health, −' + oc + ' gold, +' + g + ' prestige.', 'milestone'); }
      else if (k === 'serve') { hurt(s, -18); s.gold += d.g; g = addPres(s, 6 + 3 * sw); log(s, 'You served in the king\'s host and came home wounded: −18 health, +' + d.g + ' gold, +' + g + ' prestige.', 'milestone'); }
      else { pay(s, d.c); log(s, 'You paid another man to fight in your place: −' + d.c + ' gold.', 'n'); }
    }
  });
  E('pilgrimage', {
    cooldown: 6,
    weight: function () { return 5; },
    make: function (s) {
      var c = esc(s, 5), g = esc(s, 6);
      return mk('Pilgrimage', 'The neighbours are going on pilgrimage to a shrine three days away.', { c: c, g: g }, [
        O('go', 'Go on pilgrimage', '−' + c + ' gold, +10 health, +3 prestige', afford(s, c)), O('stay', 'Stay and work', '+' + g + ' gold')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'go') { pay(s, d.c); hurt(s, 10); var g = addPres(s, 3); log(s, 'You went on pilgrimage and came back lighter of heart: +10 health, +' + g + ' prestige.', 'good'); }
      else { s.gold += d.g; log(s, 'You worked while the neighbours went on pilgrimage: +' + d.g + ' gold.', 'n'); }
    }
  });
  E('fire', {
    weight: function (s) { return s.houseLvl >= 1 ? 3 : 0; },
    make: function (s) {
      var c = Math.max(esc(s, 8), Math.round(esc(s, H.houseOf(s).price) * 0.12));
      return mk('Fire in the roof', 'A spark from the hearth lit the thatch. It was put out in time, but half the roof is gone.', { c: c }, [
        O('fix', 'Have it repaired', '−' + c + ' gold', afford(s, c)), O('leave', 'Live with it', '−10 health, −4 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'fix') { pay(s, d.c); log(s, 'Fire in the roof. You had it mended: −' + d.c + ' gold.', 'bad'); }
      else { hurt(s, -10); addPres(s, -4); log(s, 'Fire in the roof. You spent the winter with the house half open: −10 health, −4 prestige.', 'bad'); }
    }
  });
  E('millFire', {
    weight: function (s) { return s.props.mill > 0 ? 3 : 0; },
    make: function (s) {
      var c = esc(s, 40);
      return mk('The mill burns', 'A spark from the grindstones set one of your mills alight.', { c: c }, [
        O('fix', 'Rebuild it', '−' + c + ' gold', afford(s, c)), O('lose', 'Give it up', 'You lose the mill and −5 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'fix') { pay(s, d.c); log(s, 'The mill burned and you rebuilt it: −' + d.c + ' gold.', 'bad'); }
      else { s.props.mill--; addPres(s, -5); log(s, 'The mill burned and you let it go: −5 prestige.', 'bad'); }
    }
  });
  E('plague', {
    weight: function (s) { return H.dy(s) >= 1348 && s.plagueCame ? (era(s) === 'grey' ? 6 : 1.5) : 0; },
    make: function (s) {
      var c = esc(s, 25), first = !s.plagueCame;
      return mk(first ? 'The Grey Death' : 'The sickness returns',
        first ? 'It came in on a ship and within weeks it is everywhere. Every street has a house with a cross on the door.' : 'There are crosses on the doors in town again.', { c: c, first: first }, [
          O('flee', 'Flee to the country', '−' + c + ' gold, −8 health. Children are in little danger', afford(s, c)),
          O('stay', 'Stay in town', '−28 health. Each child is in serious danger')]);
    },
    resolve: function (s, i, d) {
      var risk;
      if (key(d, i) === 'flee') { pay(s, d.c); hurt(s, -8); risk = 0.06; log(s, 'The sickness came. You took the family to a farm in the country: −' + d.c + ' gold, −8 health.', 'bad'); }
      else { hurt(s, -28); risk = 0.22; log(s, 'The sickness came. You stayed in town and fell ill: −28 health.', 'bad'); }
      risk *= 1 - 0.1 * H.relicTier(s, 'chalice');
      s.kids.slice().forEach(function (k) { if (chance(risk)) { s.kids = s.kids.filter(function (x) { return x.id !== k.id; }); log(s, 'The sickness took ' + k.name + '.', 'death'); } });
      s.grand.slice().forEach(function (k) { if (chance(risk)) { s.grand = s.grand.filter(function (x) { return x.id !== k.id; }); log(s, 'The sickness took ' + k.name + '.', 'death'); } });
      s.plagueCame = true;
    }
  });
  E('quake', {
    weight: function () { return 0; },
    make: function (s) {
      var big = s.place === 'merrowport' || s.place === 'highcrest';
      var c = Math.max(esc(s, 30), Math.round(esc(s, H.houseOf(s).price) * (big ? 0.12 : 0.08)));
      return mk('The Great Shaking', 'On a still morning the ground heaves. Chimneys fall, church bells ring on their own and the harbour drains and floods again.', { c: c }, [
        O('fix', 'Rebuild at once', '−' + c + ' gold', afford(s, c)), O('wait', 'Live in the ruins', '−15 health, −6 prestige, may lose a mill or rented houses')]);
    },
    resolve: function (s, i, d) {
      s.quakeDone = true;
      if (key(d, i) === 'fix') { pay(s, d.c); log(s, 'The Great Shaking. You rebuilt straight away: −' + d.c + ' gold.', 'bad'); }
      else {
        hurt(s, -15); addPres(s, -6);
        var lost = '';
        if (s.props.mill > 0 && chance(0.5)) { s.props.mill--; lost = ' A mill was lost.'; }
        else if (s.props.rows > 0 && chance(0.5)) { s.props.rows--; lost = ' A row of houses was lost.'; }
        log(s, 'The Great Shaking. You lived in the ruins for a year: −15 health, −6 prestige.' + lost, 'bad');
      }
    }
  });
  E('crownLevy', {
    cooldown: 8,
    weight: function (s) { return eraI(s) >= 5 ? 5 : 0; },
    make: function (s) {
      var c = esc(s, 35);
      return mk('The crown\'s collectors', 'The crown\'s tax men are going door to door with their ledgers.', { c: c }, [
        O('pay', 'Pay what is asked', '−' + c + ' gold', afford(s, c)), O('hide', 'Hide your savings', 'Half the time unnoticed. Otherwise a fine of a fifth of your gold and −5 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'pay') { pay(s, d.c); log(s, 'You paid the crown\'s collectors: −' + d.c + ' gold.', 'bad'); }
      else if (chance(0.5)) log(s, 'You buried your savings and the collectors never found them.', 'good');
      else { var f = Math.round(s.gold * 0.2); pay(s, f); addPres(s, -5); log(s, 'The collectors found your hidden savings: fined ' + f + ' gold, −5 prestige.', 'bad'); }
    }
  });
  E('colonial', {
    cooldown: 6,
    weight: function (s) { return eraI(s) >= 4 && (tr(s) === 'merchant' || tr(s) === 'navigator') ? 7 * (s.place === 'merrowport' ? 1.5 : 1) : 0; },
    make: function (s) {
      var c = esc(s, 60);
      return mk('A colonial venture', 'A captain is raising money for a voyage to the new colonies.', { c: c }, [
        O('in', 'Invest', 'Risk ' + c + ' gold · 55% to win ' + Math.round(c * 2.3), afford(s, c)), O('out', 'Pass', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'out') { log(s, 'A colonial venture was offered. You passed.', 'n'); return; }
      if (chance(0.55)) { var g = Math.round(d.c * 2.3); s.gold += g - d.c; log(s, 'The ship came home full of sugar and silver: +' + (g - d.c) + ' gold.', 'good'); }
      else { pay(s, d.c); log(s, 'The ship was lost with all hands: −' + d.c + ' gold.', 'bad'); }
    }
  });
  E('portStorm', {
    cooldown: 6,
    weight: function (s) { return s.place === 'merrowport' ? 6 * (tr(s) === 'navigator' ? 2 : 1) : 0; },
    make: function (s) {
      var g = esc(s, 18);
      return mk('Gale in the harbour', 'A gale has driven ships onto the breakwater and the cargo is floating in the bay.', { g: g }, [
        O('help', 'Join the salvage crews', '−8 health, +' + g + ' gold, +3 prestige'), O('hide', 'Stay under cover', 'Nothing happens')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'help') { hurt(s, -8); s.gold += d.g; var p = addPres(s, 3); log(s, 'You hauled cargo out of the surf for a share: −8 health, +' + d.g + ' gold, +' + p + ' prestige.', 'good'); }
      else log(s, 'You sat out the gale indoors.', 'n');
    }
  });
  E('courtIntrigue', {
    cooldown: 8,
    weight: function (s) { return s.place === 'highcrest' ? 6 + (s.rank >= 2 ? 3 : 0) : 0; },
    make: function (s) {
      var c = esc(s, 10);
      return mk('Court intrigue', 'Two factions at court are looking for friends, and someone has noticed your house.', { c: c }, [
        O('chan', 'Back the Chancellor', '55%: +12 prestige. Otherwise −6 prestige and −' + c + ' gold'), O('tres', 'Back the Treasurer', '45%: +18 prestige. Otherwise −8 prestige and −' + c + ' gold'),
        O('none', 'Stay out of it', 'Nothing happens')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), g;
      if (k === 'none') { log(s, 'You kept out of the court\'s quarrels.', 'n'); return; }
      var ok = chance(k === 'chan' ? 0.55 : 0.45), win = k === 'chan' ? 12 : 18, lose = k === 'chan' ? 6 : 8;
      if (ok) { g = addPres(s, win); log(s, 'Your faction won out at court: +' + g + ' prestige.', 'good'); }
      else { addPres(s, -lose); pay(s, d.c); log(s, 'Your faction fell from favour: −' + lose + ' prestige, −' + d.c + ' gold.', 'bad'); }
    }
  });
  E('hunt', {
    cooldown: 8,
    weight: function (s) { return s.rank >= 3 ? 4 : 0; },
    make: function (s) {
      var c = esc(s, 20);
      return mk('A hunting invitation', 'A great lord invites you to ride with his hunt.', { c: c }, [
        O('go', 'Ride with the hunt', '−' + c + ' gold, +6 prestige', afford(s, c)), O('no', 'Decline politely', 'Nothing happens')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'go') { pay(s, d.c); var g = addPres(s, 6); log(s, 'You rode with the great lord\'s hunt: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else log(s, 'You turned down the lord\'s hunting party.', 'n');
    }
  });
  E('dispute', {
    weight: function (s) { return s.dispute > 0 ? 10 : 0; },
    make: function (s) {
      var c = esc(s, 25);
      return mk('The will is contested', 'A sibling you left almost nothing takes the matter to court.', { c: c }, [
        O('settle', 'Settle out of court', '−' + c + ' gold', afford(s, c)), O('fight', 'Fight it', '50%: +4 prestige. Otherwise −8 prestige and −' + c + ' gold')]);
    },
    resolve: function (s, i, d) {
      s.dispute = 0;
      if (key(d, i) === 'settle') { pay(s, d.c); log(s, 'You settled with your sibling out of court: −' + d.c + ' gold.', 'bad'); }
      else if (chance(0.5)) { var g = addPres(s, 4); log(s, 'The court upheld your father\'s will: +' + g + ' prestige.', 'good'); }
      else { pay(s, d.c); addPres(s, -8); log(s, 'The court found for your sibling: −' + d.c + ' gold, −8 prestige.', 'bad'); }
    }
  });

  /* ---------- trade events ---------- */

  E('innRowdy', {
    cooldown: 5,
    weight: function (s) { return tr(s) === 'innkeeper' && (s.p.lv.innkeeper || 0) >= 1 ? 8 : 0; },
    make: function (s) {
      var c = esc(s, 15);
      return mk('Brawl in the taproom', 'A fight is wrecking your taproom and half the drinkers are in it.', { c: c }, [
        O('pay', 'Pay the damages', '−' + c + ' gold', afford(s, c)), O('fight', 'Throw them out yourself', '55%: +3 prestige. Otherwise −10 health and −' + c + ' gold')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'pay') { pay(s, d.c); log(s, 'You paid for the broken benches: −' + d.c + ' gold.', 'bad'); }
      else if (chance(0.55)) { var g = addPres(s, 3); log(s, 'You threw the brawlers out single-handed: +' + g + ' prestige.', 'good'); }
      else { hurt(s, -10); pay(s, d.c); log(s, 'The brawl got out of hand: −10 health, −' + d.c + ' gold.', 'bad'); }
    }
  });
  E('epidemicCall', {
    cooldown: 8,
    weight: function (s) { return tr(s) === 'physician' && (s.p.lv.physician || 0) >= 1 ? 6 * (era(s) === 'grey' ? 2.5 : 1) : 0; },
    make: function (s) {
      var g = esc(s, 25);
      return mk('The sick street', 'The magistrate asks you to tend the sick of a whole street.', { g: g }, [
        O('go', 'Tend them', '−12 health, +' + g + ' gold, +6 prestige'), O('no', 'Decline', '−4 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'go') { hurt(s, -12); s.gold += d.g; var p = addPres(s, 6); log(s, 'You tended a street full of the sick: −12 health, +' + d.g + ' gold, +' + p + ' prestige.', 'good'); }
      else { addPres(s, -4); log(s, 'You refused to tend the sick street: −4 prestige.', 'bad'); }
    }
  });
  E('forgery', {
    cooldown: 5,
    weight: function (s) { return tr(s) === 'scribe' && (s.p.lv.scribe || 0) >= 1 ? 7 : 0; },
    make: function (s) {
      var g = esc(s, 60);
      return mk('A deed to alter', 'A rich merchant offers you ' + g + ' gold to alter one line of a land deed.', { g: g }, [
        O('yes', 'Alter the deed', '+' + g + ' gold. 30% caught: −12 prestige and a fine'), O('no', 'Refuse', '+3 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'no') { var p = addPres(s, 3); log(s, 'You refused to forge a deed: +' + p + ' prestige.', 'good'); return; }
      s.gold += d.g;
      if (chance(0.3)) { var f = esc(s, 30); pay(s, f); addPres(s, -12); log(s, 'The forgery came out: −12 prestige, fined ' + f + ' gold. You kept the bribe.', 'bad'); }
      else log(s, 'You altered a deed for a rich man and no one noticed: +' + d.g + ' gold.', 'n');
    }
  });
  E('tithe', {
    cooldown: 6,
    weight: function (s) { return tr(s) === 'cleric' && (s.p.lv.cleric || 0) >= 1 ? 7 : 0; },
    make: function (s) {
      var a = esc(s, 12), b = esc(s, 25);
      return mk('Tithe season', 'It is tithe season and you hold the parish\'s sacks.', { a: a, b: b }, [
        O('fair', 'Collect honestly', '+' + a + ' gold, +2 prestige'), O('skim', 'Skim a little', '+' + b + ' gold. 30% caught: −10 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'fair') { s.gold += d.a; var p = addPres(s, 2); log(s, 'You collected the tithe honestly: +' + d.a + ' gold, +' + p + ' prestige.', 'good'); }
      else { s.gold += d.b; if (chance(0.3)) { addPres(s, -10); log(s, 'The bishop\'s man found the shortfall: +' + d.b + ' gold, −10 prestige.', 'bad'); } else log(s, 'You skimmed a little from the tithe: +' + d.b + ' gold.', 'n'); }
    }
  });
  E('apprenticeRuns', {
    weight: function (s) { return s.workshop && s.workshop.apprentices > 0 ? 3 : 0; },
    make: function (s) { return auto('A runaway', { c: esc(s, 8) }); },
    resolve: function (s, i, d) { s.workshop.apprentices--; pay(s, d.c); log(s, 'An apprentice ran off with a set of tools: −' + d.c + ' gold.', 'bad'); }
  });

  /* ---------- rival houses ---------- */

  E('rivalOffer', {
    cooldown: 4,
    weight: function (s) { return s.rivals.some(function (r) { return r.rel >= 0; }) ? 5 : 0; },
    make: function (s) {
      var list = s.rivals.filter(function (r) { return r.rel >= 0; }); if (!list.length) return null;
      var rv = pick(list), c = esc(s, 25);
      return mk('A joint venture', 'House ' + rv.name + ' proposes to pool money for a shipment of wool.', { c: c, id: rv.id }, [
        O('in', 'Join in', '−' + c + ' gold · 60% to win ' + esc(s, 50) + ' · relations +1 either way', afford(s, c)), O('out', 'Decline', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      var rv = rivalById(s, d.id);
      if (key(d, i) === 'out' || !rv) { log(s, 'You turned down a joint venture.', 'n'); return; }
      rv.rel = Math.min(3, rv.rel + 1);
      if (chance(0.6)) { var g = esc(s, 50); s.gold += g - d.c; log(s, 'The shipment with House ' + rv.name + ' paid off: +' + (g - d.c) + ' gold.', 'good'); }
      else { pay(s, d.c); log(s, 'The shipment with House ' + rv.name + ' was lost: −' + d.c + ' gold.', 'bad'); }
    }
  });
  E('rivalTrouble', {
    weight: function (s) { return s.rivals.some(function (r) { return r.rel <= -1; }) ? 6 : 0; },
    make: function (s) {
      var list = s.rivals.filter(function (r) { return r.rel <= -1; }); if (!list.length) return null;
      var rv = pick(list), c = esc(s, 20), b = esc(s, 30);
      return mk('Trouble from House ' + rv.name, 'Men wearing House ' + rv.name + '\'s colours have been wrecking fences and spreading rumours about you.', { c: c, b: b, id: rv.id }, [
        O('guard', 'Pay for guards', '−' + c + ' gold', afford(s, c)), O('peace', 'Send a peace offering', '−' + b + ' gold, relations +1', afford(s, b)), O('ignore', 'Ignore it', '−5 prestige and −' + esc(s, 8) + ' gold')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), rv = rivalById(s, d.id);
      if (k === 'guard') { pay(s, d.c); log(s, 'You hired guards against House ' + (rv ? rv.name : 'your rivals') + ': −' + d.c + ' gold.', 'bad'); }
      else if (k === 'peace') { pay(s, d.b); if (rv) rv.rel = Math.min(3, rv.rel + 1); log(s, 'You sent a peace offering: −' + d.b + ' gold.', 'n'); }
      else { addPres(s, -5); pay(s, esc(s, 8)); log(s, 'You ignored the harassment and it cost you standing: −5 prestige.', 'bad'); }
    }
  });
  E('rivalWedding', {
    cooldown: 6,
    weight: function (s) { return s.rivals.some(function (r) { return r.rel >= 1; }) ? 3 : 0; },
    make: function (s) {
      var list = s.rivals.filter(function (r) { return r.rel >= 1; }); if (!list.length) return null;
      var rv = pick(list), c = esc(s, 10);
      return mk('A wedding invitation', 'House ' + rv.name + ' is marrying off a daughter and invites you to the feast.', { c: c, id: rv.id }, [
        O('go', 'Attend', '−' + c + ' gold, +3 prestige, relations +1', afford(s, c)), O('no', 'Send regrets', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      var rv = rivalById(s, d.id);
      if (key(d, i) === 'go' && rv) { pay(s, d.c); rv.rel = Math.min(3, rv.rel + 1); var g = addPres(s, 3); log(s, 'You attended the wedding of House ' + rv.name + ': −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else log(s, 'You sent regrets to a wedding.', 'n');
    }
  });

  /* ================= multi-stage stories =================
     Each story starts as an ordinary event (stage 1) and then comes back years later,
     often when a different member of the family holds the house. */

  /* --- The Stranger's Chest --- */
  E('ch.stranger.1', {
    weight: function (s) { return chainActive(s, 'stranger') ? 0 : 3; },
    make: function (s) {
      var c = esc(s, 8);
      return mk('A dying traveller', 'A traveller collapses at your door clutching a locked chest. He begs you to keep it for his family.', { c: c }, [
        O('help', 'Take him in', '−' + c + ' gold. He dies within days and you keep the chest', afford(s, c)), O('away', 'Turn him away', '−3 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'help') { pay(s, d.c); chainNext(s, 'stranger', 2, rint(2, 4)); log(s, 'A dying traveller died under your roof and left a locked chest in your keeping: −' + d.c + ' gold.', 'n'); }
      else { addPres(s, -3); log(s, 'You turned a dying traveller from your door: −3 prestige.', 'bad'); }
    }
  });
  E('ch.stranger.2', {
    make: function (s) {
      return mk('The locked chest', 'The traveller\'s chest has sat unopened in the loft for years. No one has come to claim it.', {}, [
        O('open', 'Break the lock', 'See what is inside'), O('keep', 'Keep it sealed', 'Someone may still come for it')]);
    },
    resolve: function (s, i) {
      if (key({ keys: ['open', 'keep'] }, i) === 'keep') { chainNext(s, 'stranger', 3, rint(5, 10)); log(s, 'You left the traveller\'s chest sealed.', 'n'); return; }
      var x = H.r(), rl = relicPick(s);
      if (x < 0.5) { var g = esc(s, rint(30, 60)); s.gold += g; log(s, 'The chest held old coin and a few trinkets: +' + g + ' gold.', 'good'); }
      else if (x < 0.8 && rl) { H.giveRelic(s, rl); var p = addPres(s, 3); log(s, 'The chest held a ' + H.RELICS[rl].name.toLowerCase() + ' wrapped in oiled cloth: +' + p + ' prestige.', 'milestone'); }
      else { chainNext(s, 'stranger', 3, rint(4, 9)); log(s, 'The chest held only a letter naming the traveller\'s family, and a place to find them.', 'n'); }
    }
  });
  E('ch.stranger.3', {
    make: function (s) {
      var g = esc(s, 20);
      return mk('The traveller\'s heir', 'A grey-haired stranger arrives, asking about a chest left in this house long ago. He says he is the dead man\'s son.', { g: g }, [
        O('give', 'Hand over what remains', '+8 prestige and a gift of ' + g + ' gold'), O('deny', 'Deny all knowledge', '−3 prestige. 30% he returns with a bailiff and you pay ' + esc(s, 40))]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'give') { s.gold += d.g; var p = addPres(s, 8); log(s, 'You gave the traveller\'s son what was left of his father\'s goods. He thanked you with ' + d.g + ' gold: +' + p + ' prestige.', 'good'); }
      else {
        addPres(s, -3);
        if (chance(0.3)) { var c = esc(s, 40); pay(s, c); log(s, 'You denied everything, but the stranger returned with a bailiff: −3 prestige, −' + c + ' gold.', 'bad'); }
        else log(s, 'You denied everything and the stranger went away: −3 prestige.', 'bad');
      }
    }
  });

  /* --- The Foundling --- */
  E('ch.orphan.1', {
    weight: function (s) { return chainActive(s, 'orphan') || !afford(s, esc(s, 10)) ? 0 : (era(s) === 'grey' ? 6 : 2); },
    make: function (s) {
      var c = esc(s, 10);
      return mk('An orphan at the gate', 'A child orphaned by fever stands at your gate with a bundle and a sealed ring on a string.', { c: c }, [
        O('keep', 'Take the child in', '−' + c + ' gold. The child joins your family', afford(s, c)), O('abbey', 'Send to the abbey', '−' + c + ' gold, +3 prestige', afford(s, c))]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'keep') {
        var sex = chance(0.5) ? 'm' : 'f';
        var k = { id: s.nextId++, name: H.newName(sex, H.familyNames(s)), sex: sex, age: rint(4, 9), apt: pick(Object.keys(H.TRADES).filter(function (t) { return H.tradeAvailable(s, t); })),
          traits: chance(0.4) ? [pick(H.TRAIT_ORDER)] : [], gen: H.randomGenome(), lv: {}, destiny: null, spouse: null, found: true };
        pay(s, d.c); s.kids.push(k); chainNext(s, 'orphan', 2, rint(8, 13));
        log(s, 'You took in an orphan, ' + k.name + ', aged ' + k.age + ': −' + d.c + ' gold.', 'milestone');
      } else { pay(s, d.c); var g = addPres(s, 3); log(s, 'You sent an orphan to the abbey: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
    }
  });
  E('ch.orphan.2', {
    make: function (s) {
      var g = esc(s, 100);
      return mk('The foundling\'s family', 'A rider arrives with a letter under a noble seal. The foundling your family raised was born into a great house, and they wish to make amends.', { g: g }, [
        O('take', 'Accept their gift', '+' + g + ' gold, +10 prestige'), O('keep', 'Refuse. They are your family now', '+6 prestige')]);
    },
    resolve: function (s, i, d) {
      var found = s.kids.concat(s.grand).filter(function (k) { return k.found; })[0];
      if (key(d, i) === 'take') { s.gold += d.g; var p = addPres(s, 10); log(s, 'A noble house sent ' + d.g + ' gold for the child your family raised: +' + p + ' prestige.', 'good'); }
      else {
        var q = addPres(s, 6);
        if (found && found.traits.indexOf('ambitious') < 0 && found.traits.length < 2) found.traits.push('ambitious');
        log(s, 'You refused a noble house\'s gift and kept the foundling as your own: +' + q + ' prestige.', 'good');
      }
    }
  });

  /* --- The Feud --- */
  E('ch.feud.1', {
    weight: function (s) { return !chainActive(s, 'feud') && s.rivals.length ? 3 : 0; },
    make: function (s) {
      var rv = pick(s.rivals), c = esc(s, 18);
      return mk('A boundary stone', 'Retainers of House ' + rv.name + ' have moved a boundary stone onto your land.', { c: c, id: rv.id }, [
        O('pay', 'Settle for compensation', '−' + c + ' gold, relations +1', afford(s, c)), O('firm', 'Stand firm', 'Relations −2. They will not forget it')]);
    },
    resolve: function (s, i, d) {
      var rv = rivalById(s, d.id);
      if (key(d, i) === 'pay') { pay(s, d.c); if (rv) rv.rel = Math.min(3, rv.rel + 1); log(s, 'You settled a boundary dispute with House ' + (rv ? rv.name : 'a neighbour') + ': −' + d.c + ' gold.', 'n'); }
      else { if (rv) rv.rel = Math.max(-3, rv.rel - 2); chainNext(s, 'feud', 2, rint(1, 3), { id: d.id, name: rv ? rv.name : 'your neighbours' }); log(s, 'You stood firm over a boundary stone and made an enemy of House ' + (rv ? rv.name : 'a neighbour') + '.', 'bad'); }
    }
  });
  E('ch.feud.2', {
    make: function (s) {
      var c = esc(s, 30), cd = s.chains; /* data travels in the log text instead */
      return mk('Fire in the night', 'Your barn is burning, and the tracks lead toward your old rivals\' land.', { c: c }, [
        O('law', 'Pay for guards and a lawyer', '−' + c + ' gold, the feud ends', afford(s, c)), O('hit', 'Strike back', '50%: +8 prestige. Otherwise −18 health and −' + esc(s, 20) + ' gold')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'law') {
        pay(s, d.c); s.rivals.forEach(function (rv) { if (rv.rel <= -2) rv.rel++; });
        log(s, 'You went to law over the burning barn and the feud cooled: −' + d.c + ' gold.', 'n');
      } else {
        if (chance(0.5)) { var g = addPres(s, 8); log(s, 'You burned back and your rivals backed down: +' + g + ' prestige.', 'good'); }
        else { hurt(s, -18); pay(s, esc(s, 20)); log(s, 'Your revenge went badly wrong: −18 health, −' + esc(s, 20) + ' gold.', 'bad'); }
        chainNext(s, 'feud', 3, rint(6, 12));
      }
    }
  });
  E('ch.feud.3', {
    make: function (s) {
      var c = esc(s, 60);
      return mk('The feud flares up again', 'Years later, the old quarrel has found a new generation. Masked riders were seen near your fields.', { c: c }, [
        O('peace', 'Offer a feast of peace', '−' + c + ' gold, +4 prestige, the feud ends', afford(s, c)), O('face', 'Face them down', '55%: +10 prestige. Otherwise −25 health and a holding lost')]);
    },
    resolve: function (s, i, d) {
      s.rivals.forEach(function (rv) { if (rv.rel <= -2) rv.rel = 0; });
      if (key(d, i) === 'peace') { pay(s, d.c); var g = addPres(s, 4); log(s, 'You held a feast of peace and the old feud was buried: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else if (chance(0.55)) { var p = addPres(s, 10); log(s, 'You faced the masked riders down and the old feud ended: +' + p + ' prestige.', 'good'); }
      else {
        hurt(s, -25);
        var lost = s.props.mill > 0 ? 'mill' : s.props.field > 0 ? 'field' : null;
        if (lost) { s.props[lost]--; log(s, 'The riders burned a ' + lost + ' and wounded you: −25 health.', 'bad'); }
        else { var f = esc(s, 30); pay(s, f); log(s, 'The riders wounded you and looted the house: −25 health, −' + f + ' gold.', 'bad'); }
      }
    }
  });

  /* --- The Treasure Map --- */
  E('ch.map.1', {
    weight: function (s) { return chainActive(s, 'map') ? 0 : (tr(s) === 'merchant' || tr(s) === 'navigator' || tr(s) === 'innkeeper' ? 5 : 2); },
    make: function (s) {
      var c = esc(s, 15);
      return mk('An old sailor\'s map', 'A drunk old sailor sells you a hand-drawn map he swears marks a buried hoard.', { c: c }, [
        O('buy', 'Buy the map', '−' + c + ' gold', afford(s, c)), O('no', 'Laugh him out', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'buy') { pay(s, d.c); chainNext(s, 'map', 2, rint(1, 2)); log(s, 'You bought an old sailor\'s treasure map: −' + d.c + ' gold.', 'n'); }
      else log(s, 'You laughed an old sailor out of the tavern.', 'n');
    }
  });
  E('ch.map.2', {
    make: function (s) {
      var c = esc(s, 40);
      return mk('The map', 'The map has lain on your table for a year. A guide who knows the coast offers to take you to the marked spot.', { c: c }, [
        O('go', 'Hire the guide and dig', '−' + c + ' gold. 55% a hoard, 25% nothing, 20% an ambush', afford(s, c)), O('sell', 'Sell the map to a rival house', '+' + esc(s, 40) + ' gold, relations +1')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'sell') {
        var g = esc(s, 40); s.gold += g; if (s.rivals.length) pick(s.rivals).rel++; s.rivals.forEach(function (rv) { rv.rel = Math.min(3, rv.rel); });
        log(s, 'You sold the old map to a rival house: +' + g + ' gold.', 'n'); return;
      }
      pay(s, d.c);
      var x = H.r(), rl = relicPick(s);
      if (x < 0.55) {
        var h = esc(s, rint(150, 260)); s.gold += h;
        if (rl && chance(0.4)) { H.giveRelic(s, rl); log(s, 'The map was true. You dug up ' + h + ' gold and a ' + H.RELICS[rl].name.toLowerCase() + ': +' + h + ' gold.', 'milestone'); }
        else log(s, 'The map was true. You dug up a hoard: +' + h + ' gold.', 'milestone');
      } else if (x < 0.8) log(s, 'You dug for three days and found nothing but rocks: −' + d.c + ' gold.', 'bad');
      else { hurt(s, -20); log(s, 'Bandits ambushed the dig: −' + d.c + ' gold, −20 health.', 'bad'); }
    }
  });

  /* --- The Lord's Bargain --- */
  E('ch.bargain.1', {
    weight: function (s) { return !chainActive(s, 'bargain') && s.rank >= 1 && s.rank <= 2 ? 3 : 0; },
    make: function (s) {
      var g = esc(s, 20);
      return mk('The lord\'s bargain', 'The lord of the manor will pay you ' + g + ' gold and favour your house if you promise men and horses for his next ride.', { g: g }, [
        O('yes', 'Strike the bargain', '+' + g + ' gold, +4 prestige, a debt to be called in later'), O('no', 'Decline', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'yes') { s.gold += d.g; var p = addPres(s, 4); chainNext(s, 'bargain', 2, rint(3, 6)); log(s, 'You struck a bargain with the lord of the manor: +' + d.g + ' gold, +' + p + ' prestige.', 'n'); }
      else log(s, 'You declined the lord of the manor\'s bargain.', 'n');
    }
  });
  E('ch.bargain.2', {
    make: function (s) {
      var c = esc(s, 55);
      return mk('The lord calls in the debt', 'The lord\'s banner rides to war and he calls on the house that took his gold.', { c: c }, [
        O('serve', 'Ride in person', '−18 health, +12 prestige'), O('pay', 'Pay scutage', '−' + c + ' gold. The bargain ends', afford(s, c))]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'serve') { hurt(s, -18); var p = addPres(s, 12); chainNext(s, 'bargain', 3, rint(8, 14)); log(s, 'You rode for the lord of the manor and he remembered it: −18 health, +' + p + ' prestige.', 'good'); }
      else { pay(s, d.c); log(s, 'You bought out your debt to the lord with scutage: −' + d.c + ' gold.', 'bad'); }
    }
  });
  E('ch.bargain.3', {
    make: function (s) {
      var g = esc(s, 120);
      return mk('The old lord\'s gratitude', 'The old lord\'s heir remembers the service your house gave his father, and offers a reward.', { g: g }, [
        O('court', 'Ask for a place at court', '+' + g + ' gold, +20 prestige'), O('land', 'Ask for land', 'A free field, +8 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'court') { s.gold += d.g; var p = addPres(s, 20); log(s, 'The lord\'s heir gave your house a place at court: +' + d.g + ' gold, +' + p + ' prestige.', 'milestone'); }
      else { s.props.field = Math.min(4, s.props.field + 1); var q = addPres(s, 8); log(s, 'The lord\'s heir granted your house a field: +' + q + ' prestige.', 'milestone'); }
    }
  });

  /* ================= more events ================= */

  E('wolves', {
    cooldown: 8,
    weight: function (s) { return s.place === 'hollowford' && (tr(s) === 'farmer' || s.props.field > 0) ? 5 : 0; },
    make: function (s) {
      var c = esc(s, 14);
      return mk('Wolves in the fold', 'A hard winter has driven wolves down from the hills. They have taken sheep from three farms.', { c: c }, [
        O('hunt', 'Hire hunters', '−' + c + ' gold', afford(s, c)), O('watch', 'Keep watch yourself', 'Lose 8 health. 40% you lose ' + Math.round(c / 2) + ' gold of stock anyway')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'hunt') { pay(s, d.c); log(s, 'Hunters cleared the wolves from the valley: −' + d.c + ' gold.', 'n'); }
      else { hurt(s, -8); if (chance(0.4)) { pay(s, Math.round(d.c / 2)); log(s, 'You sat up all night but the wolves still took some sheep: −8 health, −' + Math.round(d.c / 2) + ' gold.', 'bad'); } else log(s, 'You kept the wolves off your flock with fire and a spear: −8 health.', 'n'); }
    }
  });
  E('lostChild', {
    cooldown: 6,
    weight: function (s) { return kidsWhere(s, function (k) { return k.age >= 3 && k.age <= 11; }).length ? 4 : 0; },
    make: function (s) {
      var k = pick(kidsWhere(s, function (x) { return x.age >= 3 && x.age <= 11; })), c = esc(s, 16);
      return mk(k.name + ' is missing', k.name + ' did not come home at dusk. The river is high and the woods are close.', { id: k.id, name: k.name, c: c }, [
        O('search', 'Search all night yourself', '−6 health. 15% that the child is not found alive'), O('hire', 'Pay the village to search', '−' + c + ' gold, the child is found', afford(s, c))]);
    },
    resolve: function (s, i, d) {
      var k = kidById(s, d.id); if (!k) return;
      if (key(d, i) === 'hire') { pay(s, d.c); log(s, 'The village searched and found ' + d.name + ' cold but unharmed: −' + d.c + ' gold.', 'n'); return; }
      hurt(s, -6);
      if (chance(0.15)) { s.kids = s.kids.filter(function (x) { return x.id !== d.id; }); log(s, 'You searched all night. ' + d.name + ' was found in the river at dawn.', 'death'); }
      else log(s, 'You found ' + d.name + ' asleep in a hollow tree at dawn: −6 health.', 'good');
    }
  });
  E('weddingFeast', {
    cooldown: 4,
    weight: function (s) { return afford(s, esc(s, 14)) ? 4 : 0; },
    make: function (s) {
      var c = esc(s, 12);
      return mk('A wedding invitation', 'A neighbour invites your house to the wedding of their eldest. A good gift is expected.', { c: c }, [
        O('gift', 'Bring a fine gift', '−' + c + ' gold, +2 prestige', afford(s, c)), O('plain', 'Bring bread and a blessing', 'Nothing lost, nothing gained')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'gift') { pay(s, d.c); var g = addPres(s, 2); if (s.rivals.length && chance(0.4)) { var rv = pick(s.rivals); rv.rel = Math.min(3, rv.rel + 1); } log(s, 'You brought a fine gift to a neighbour\'s wedding: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else log(s, 'You went to a neighbour\'s wedding with bread and a blessing.', 'n');
    }
  });
  E('bandits', {
    cooldown: 5,
    weight: function (s) { return (tr(s) === 'merchant' || tr(s) === 'navigator') && s.gold >= 30 ? 6 : 0; },
    make: function (s) {
      var c = esc(s, 16);
      return mk('Bandits on the road', 'Your goods must cross the forest road, where riders have been robbing carts.', { c: c }, [
        O('guards', 'Hire guards', '−' + c + ' gold, safe passage', afford(s, c)), O('risk', 'Go without them', '50%: you lose a third of your gold and 10 health')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'guards') { pay(s, d.c); log(s, 'Hired guards saw your cart safely through the forest: −' + d.c + ' gold.', 'n'); return; }
      if (chance(0.5)) { var l = Math.min(Math.round(s.gold / 3), esc(s, 90)); pay(s, l); hurt(s, -10); log(s, 'Bandits stopped your cart: −' + l + ' gold, −10 health.', 'bad'); }
      else log(s, 'You took the forest road alone and nothing came of it.', 'good');
    }
  });
  E('comet', {
    cooldown: 40,
    weight: function () { return 2; },
    make: function (s) {
      var c = esc(s, 14);
      return mk('A comet in the sky', 'A bright comet hangs over the village. The priest says it warns of God\'s anger.', { c: c }, [
        O('pray', 'Give to the Church', '−' + c + ' gold, +4 prestige', afford(s, c)), O('scorn', 'Say it is only a star', '50%: nothing. 50%: −3 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'pray') { pay(s, d.c); var g = addPres(s, 4); log(s, 'You gave to the Church while a comet burned overhead: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else if (chance(0.5)) { addPres(s, -3); log(s, 'You said the comet was only a star and the village muttered: −3 prestige.', 'bad'); }
      else log(s, 'You said the comet was only a star and nobody minded.', 'n');
    }
  });
  E('guildFeast', {
    cooldown: 5,
    weight: function (s) { return s.guild ? 5 : 0; },
    make: function (s) {
      var c = esc(s, 20);
      return mk('The guild feast', 'It is your turn to supply the table for the guild\'s feast day.', { c: c }, [
        O('host', 'Host it properly', '−' + c + ' gold, +4 prestige', afford(s, c)), O('share', 'Bring your share only', '+1 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'host') { pay(s, d.c); var g = addPres(s, 4); log(s, 'You hosted the guild feast: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else { var q = addPres(s, 1); log(s, 'You brought your share to the guild feast: +' + q + ' prestige.', 'n'); }
    }
  });
  E('guildStrike', {
    cooldown: 12,
    weight: function (s) { return s.guild && eraI(s) >= 1 ? 4 : 0; },
    make: function (s) {
      var c = esc(s, 14);
      return mk('Journeymen walk out', 'The guild\'s journeymen refuse to work until wages rise. The wardens ask every member to stand together.', { c: c }, [
        O('back', 'Back the guild', '−' + c + ' gold in lost trade, +4 prestige', afford(s, c)), O('break', 'Keep working', '+' + c + ' gold, −5 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'back') { pay(s, d.c); var g = addPres(s, 4); log(s, 'You stood with the guild during the walk-out: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else { s.gold += d.c; addPres(s, -5); log(s, 'You kept working through the walk-out: +' + d.c + ' gold, −5 prestige.', 'bad'); }
    }
  });
  E('councilBudget', {
    cooldown: 5,
    weight: function (s) { return s.council ? 6 : 0; },
    make: function (s) {
      var c = esc(s, 25);
      return mk('The council budget', 'The town has money for one great work this year. The council is split.', { c: c, m: esc(s, 20) }, [
        O('wall', 'Back the new wall', '−' + c + ' gold from your purse, +6 prestige', afford(s, c)), O('market', 'Back a market hall', '+' + esc(s, 20) + ' gold in fees, +2 prestige'), O('hospital', 'Back a hospital', '−' + Math.round(c / 2) + ' gold, +4 prestige, +8 health', afford(s, Math.round(c / 2)))]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i);
      if (k === 'wall') { pay(s, d.c); var g = addPres(s, 6); log(s, 'You pushed the council to build a new wall: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else if (k === 'market') { s.gold += d.m; var q = addPres(s, 2); log(s, 'You backed a market hall that fills the town\'s purse: +' + d.m + ' gold, +' + q + ' prestige.', 'good'); }
      else { var h = Math.round(d.c / 2); pay(s, h); hurt(s, 8); var r = addPres(s, 4); log(s, 'You backed a hospital for the poor: −' + h + ' gold, +' + r + ' prestige, +8 health.', 'good'); }
    }
  });
  E('councilBribe', {
    cooldown: 8,
    weight: function (s) { return s.council ? 4 : 0; },
    make: function (s) {
      var g = esc(s, 40);
      return mk('A purse on the table', 'A wool merchant leaves a heavy purse and asks you to vote down the new tolls.', { g: g }, [
        O('take', 'Take the purse', '+' + g + ' gold. 35% a scandal: −10 prestige and you lose your seat'), O('refuse', 'Refuse and say so aloud', '+3 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'refuse') { var p = addPres(s, 3); log(s, 'You refused a merchant\'s purse in open council: +' + p + ' prestige.', 'good'); return; }
      s.gold += d.g;
      if (chance(0.35)) { addPres(s, -10); s.council = 0; log(s, 'The bribe came out. You lost your seat on the council: +' + d.g + ' gold, −10 prestige.', 'bad'); }
      else log(s, 'You took a merchant\'s purse and voted as asked: +' + d.g + ' gold.', 'n');
    }
  });
  E('mayorFeast', {
    cooldown: 8,
    weight: function (s) { return s.council >= 2 ? 6 : 0; },
    make: function (s) {
      var c = esc(s, 60);
      return mk('The mayor\'s banquet', 'A royal envoy is passing through. The town expects its mayor to make an impression.', { c: c }, [
        O('lavish', 'A lavish banquet', '−' + c + ' gold, +8 prestige', afford(s, c)), O('simple', 'A decent supper', '+2 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'lavish') { pay(s, d.c); var g = addPres(s, 8); log(s, 'You hosted the royal envoy as mayor: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else { var q = addPres(s, 2); log(s, 'You gave the royal envoy a decent supper: +' + q + ' prestige.', 'n'); }
    }
  });
  E('gossip', {
    cooldown: 4,
    weight: function (s) { return tr(s) === 'innkeeper' ? 8 : 1; },
    make: function (s) { return auto('A traveller\'s tale', { g: esc(s, rint(10, 18)) }); },
    resolve: function (s, i, d) { s.gold += d.g; log(s, 'A traveller paid well for a bed and an hour of local gossip: +' + d.g + ' gold.', 'good'); }
  });
  E('foundling', {
    cooldown: 15,
    weight: function (s) { return s.kids.length < H.houseOf(s).kids - 1 && afford(s, esc(s, 10)) ? 3 : 0; },
    make: function (s) {
      var c = esc(s, 10);
      return mk('A foundling', 'A baby has been left in a basket at your door, with a scrap of good cloth.', { c: c }, [
        O('raise', 'Take the child in', '−' + c + ' gold, +2 prestige, they join your children', afford(s, c)), O('abbey', 'Take them to the abbey', 'The monks will see to them')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'abbey') { log(s, 'You took a foundling to the abbey and the monks took the child in.', 'n'); return; }
      var sex = chance(0.5) ? 'm' : 'f';
      var k = { id: s.nextId++, name: H.newName(sex, H.familyNames(s)), sex: sex, age: rint(1, 3), apt: pick(tradesNow(s)), traits: chance(0.3) ? [pick(H.TRAIT_ORDER)] : [], gen: H.randomGenome(), lv: {}, destiny: null, spouse: null };
      pay(s, d.c); s.kids.push(k); var g = addPres(s, 2);
      log(s, 'You took in a foundling and named ' + (sex === 'f' ? 'her ' : 'him ') + k.name + ': −' + d.c + ' gold, +' + g + ' prestige.', 'good');
    }
  });
  E('bishopVisit', {
    cooldown: 12,
    weight: function (s) { return s.rank >= 1 ? (tr(s) === 'cleric' ? 7 : 2) : 0; },
    make: function (s) {
      var c = esc(s, 30);
      return mk('A bishop at the gate', 'The bishop\'s party is on the road and asks for a night\'s lodging.', { c: c }, [
        O('feast', 'Feast him well', '−' + c + ' gold, +5 prestige', afford(s, c)), O('modest', 'Offer a simple meal', '+1 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'feast') { pay(s, d.c); var g = addPres(s, 5); log(s, 'You lodged and feasted the bishop: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else { var q = addPres(s, 1); log(s, 'You gave the bishop a simple meal: +' + q + ' prestige.', 'n'); }
    }
  });
  E('flood', {
    cooldown: 10,
    weight: function (s) { return s.place === 'hollowford' || s.place === 'stonebridge' ? 4 : 0; },
    make: function (s) {
      var c = esc(s, 16);
      return mk('The river rises', 'Days of rain have swollen the river. Water is creeping toward your floor.', { c: c }, [
        O('repair', 'Pay for sandbags and carpenters', '−' + c + ' gold', afford(s, c)), O('wait', 'Hope it holds', 'Lose 10 health. 30% you lose a field or ' + c + ' gold')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'repair') { pay(s, d.c); log(s, 'You kept the flood out of the house: −' + d.c + ' gold.', 'n'); return; }
      hurt(s, -10);
      if (chance(0.3)) { if (s.props.field > 0) { s.props.field--; log(s, 'The flood washed out one of your fields: −10 health.', 'bad'); } else { pay(s, d.c); log(s, 'The flood ruined your stores: −10 health, −' + d.c + ' gold.', 'bad'); } }
      else log(s, 'You waited out the flood in a damp house: −10 health.', 'n');
    }
  });
  E('scholar', {
    cooldown: 10,
    weight: function (s) { return eraI(s) >= 1 && afford(s, esc(s, 20)) && (s.p.lv[tr(s)] || 0) < 5 ? 4 : 0; },
    make: function (s) {
      var c = esc(s, 20);
      return mk('A wandering scholar', 'A scholar is passing through and offers a few days of lessons in your trade.', { c: c }, [
        O('learn', 'Take his lessons', '−' + c + ' gold, a lesson in your trade', afford(s, c)), O('no', 'Turn him away', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'no') { log(s, 'You turned a wandering scholar away.', 'n'); return; }
      pay(s, d.c); log(s, 'A wandering scholar taught you for a few days: −' + d.c + ' gold.', 'n'); H.gainXp(s, tr(s), 3);
    }
  });
  E('tournament', {
    cooldown: 10,
    weight: function (s) { return eraI(s) <= 4 && (s.rank >= 2 || tr(s) === 'soldier') && afford(s, esc(s, 20)) ? 4 : 0; },
    make: function (s) {
      var c = esc(s, 20);
      return mk('The tournament', 'The lord holds a tournament and invites every house of standing to ride in it.', { c: c }, [
        O('enter', 'Enter the lists', '−' + c + ' gold. 55%: +10 prestige. Otherwise −15 health', afford(s, c)), O('watch', 'Watch from the stands', '+1 prestige')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'watch') { var q = addPres(s, 1); log(s, 'You watched the tournament from the stands: +' + q + ' prestige.', 'n'); return; }
      pay(s, d.c);
      if (chance(0.55 + (H.relicTier(s, 'sword') ? 0.05 * H.relicTier(s, 'sword') : 0))) { var g = addPres(s, 10); log(s, 'You rode well at the tournament: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else { hurt(s, -15); log(s, 'You were thrown from your horse at the tournament: −' + d.c + ' gold, −15 health.', 'bad'); }
    }
  });
  E('witchHunt', {
    cooldown: 15,
    weight: function (s) { return eraI(s) >= 2 && eraI(s) <= 5 ? 3 : 0; },
    make: function () {
      return mk('An old woman accused', 'The village has decided that an old herb-woman caused the sickness in the cattle. A crowd gathers at her door.', {}, [
        O('defend', 'Speak for her', '50%: +4 prestige. Otherwise −4 prestige'), O('silent', 'Stay silent', '−2 prestige')]);
    },
    resolve: function (s, i) {
      if (i === 1) { addPres(s, -2); log(s, 'You stayed silent while the village drove an old woman out: −2 prestige.', 'bad'); }
      else if (chance(0.5)) { var g = addPres(s, 4); log(s, 'You spoke for the herb-woman and the crowd drifted away: +' + g + ' prestige.', 'good'); }
      else { addPres(s, -4); log(s, 'You spoke for the herb-woman and the crowd turned on you too: −4 prestige.', 'bad'); }
    }
  });
  E('smugglers', {
    cooldown: 8,
    weight: function (s) { return s.place === 'merrowport' ? 5 : 0; },
    make: function (s) {
      var g = esc(s, 36), f = esc(s, 30);
      return mk('Smugglers\' offer', 'Dockside men offer you a cut for storing a few barrels in your cellar.', { g: g, f: f }, [
        O('join', 'Store the barrels', '+' + g + ' gold. 35%: fined ' + f + ' gold and −5 prestige'), O('refuse', 'Refuse', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'refuse') { log(s, 'You sent smugglers away from your door.', 'n'); return; }
      s.gold += d.g;
      if (chance(0.35)) { pay(s, d.f); addPres(s, -5); log(s, 'The customs men found the barrels: +' + d.g + ' gold, −' + d.f + ' gold in fines, −5 prestige.', 'bad'); }
      else log(s, 'You stored smugglers\' barrels in your cellar: +' + d.g + ' gold.', 'n');
    }
  });
  E('thiefCaught', {
    cooldown: 6,
    weight: function () { return 2; },
    make: function (s) { return auto('A thief caught', { g: esc(s, rint(6, 12)) }); },
    resolve: function (s, i, d) { s.gold += d.g; log(s, 'You caught a thief in your yard and the village paid a reward: +' + d.g + ' gold.', 'good'); }
  });
  E('masterOffer', {
    cooldown: 6,
    weight: function (s) { return kidsWhere(s, function (k) { return k.age >= 10 && k.age <= 15 && !k.destiny; }).length ? 4 : 0; },
    make: function (s) {
      var k = pick(kidsWhere(s, function (x) { return x.age >= 10 && x.age <= 15 && !x.destiny; }));
      var t = H.tradeAvailable(s, k.apt) ? k.apt : 'farmer';
      return mk('A master wants ' + k.name, 'A master ' + lc(H.TRADES[t].name) + ' in the next village is short of hands and offers to take ' + k.name + ' as an apprentice for the season, free of charge.', { id: k.id, t: t, name: k.name }, [
        O('yes', 'Send ' + k.name, k.name + ' gains a level in ' + lc(H.TRADES[t].name)), O('no', 'Keep the child at home', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      var k = kidById(s, d.id); if (!k || key(d, i) === 'no') return;
      k.lv[d.t] = Math.min(3, (k.lv[d.t] || 0) + 1);
      log(s, d.name + ' spent a season as a ' + lc(H.TRADES[d.t].name) + '\'s apprentice and came home at level ' + k.lv[d.t] + '.', 'good');
    }
  });
  E('drought', {
    cooldown: 10,
    weight: function (s) { return tr(s) === 'farmer' || s.props.field > 0 ? 4 : 0; },
    make: function (s) {
      var c = esc(s, 14);
      return mk('A dry summer', 'No rain for two months. The wells are low and the crops are failing.', { c: c }, [
        O('wells', 'Pay to deepen the wells', '−' + c + ' gold', afford(s, c)), O('pray', 'Pray for rain', '50%: rain comes. Otherwise −' + c + ' gold and −5 health')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'wells') { pay(s, d.c); log(s, 'You paid to deepen the wells through the dry summer: −' + d.c + ' gold.', 'n'); }
      else if (chance(0.5)) log(s, 'The rain came after a week of prayer.', 'good');
      else { pay(s, d.c); hurt(s, -5); log(s, 'The rain never came and half the crop was lost: −' + d.c + ' gold, −5 health.', 'bad'); }
    }
  });

  /* --- A Gifted Child --- */
  E('ch.prodigy.1', {
    weight: function (s) { return !chainActive(s, 'prodigy') && kidsWhere(s, function (k) { return k.age >= 6 && k.age <= 12 && !k.destiny; }).length ? 3 : 0; },
    make: function (s) {
      var k = pick(kidsWhere(s, function (x) { return x.age >= 6 && x.age <= 12 && !x.destiny; })), c = esc(s, 25);
      return mk(k.name + ' is gifted', 'The priest says ' + k.name + ' learns faster than any child he has taught, and asks whether the house will pay for a proper tutor.', { id: k.id, name: k.name, c: c }, [
        O('tutor', 'Pay for a tutor', '−' + c + ' gold. Something may come of it in a few years', afford(s, c)), O('no', 'Let the child be', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'tutor') { pay(s, d.c); chainNext(s, 'prodigy', 2, rint(3, 4), { id: d.id, name: d.name }); log(s, 'You paid a tutor for ' + d.name + ': −' + d.c + ' gold.', 'n'); }
      else log(s, 'You let a gifted child be.', 'n');
    }
  });
  E('ch.prodigy.2', {
    make: function (s) {
      var cd = chainData(s, 'prodigy'), k = kidById(s, cd.id);
      if (!k) return null;
      var c = esc(s, 50);
      return mk(k.name + '\'s tutor writes', 'The tutor says ' + k.name + ' has outgrown him. A famous master in the city might take the young ' + (k.sex === 'f' ? 'woman' : 'man') + ' on.', { id: k.id, name: k.name, c: c }, [
        O('master', 'Pay for the master', '−' + c + ' gold, ' + k.name + ' becomes a prodigy, +5 prestige', afford(s, c)), O('home', 'Bring ' + k.name + ' home', 'A level in their natural trade')]);
    },
    resolve: function (s, i, d) {
      var k = kidById(s, d.id); if (!k) return;
      var t = H.tradeAvailable(s, k.apt) ? k.apt : tr(s);
      if (key(d, i) === 'master') {
        pay(s, d.c); k.lv[t] = Math.max(k.lv[t] || 0, 3);
        if (k.traits.indexOf('clever') < 0 && k.traits.length < 2) k.traits.push('clever');
        var g = addPres(s, 5); log(s, k.name + ' studied under a famous master and returned a prodigy in ' + lc(H.TRADES[t].name) + ': −' + d.c + ' gold, +' + g + ' prestige.', 'milestone');
      } else { k.lv[t] = Math.max(k.lv[t] || 0, 2); log(s, k.name + ' came home with a good grounding in ' + lc(H.TRADES[t].name) + '.', 'good'); }
    }
  });

  /* --- The Stranger's Claim --- */
  E('ch.bastard.1', {
    weight: function (s) { return !chainActive(s, 'bastard') && s.gen >= 2 && afford(s, esc(s, 20)) ? 3 : 0; },
    make: function (s) {
      var c = esc(s, 20);
      return mk('A stranger at the door', 'A weathered stranger says he is the son of your grandfather by a woman in another county, and shows a ring that looks familiar.', { c: c }, [
        O('welcome', 'Welcome him as kin', '−' + c + ' gold. He may repay you later', afford(s, c)), O('away', 'Turn him away', '−2 prestige as the story spreads')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'welcome') { pay(s, d.c); chainNext(s, 'bastard', 2, rint(3, 5)); log(s, 'You took in a stranger who claimed to be your kin: −' + d.c + ' gold.', 'n'); }
      else { addPres(s, -2); log(s, 'You turned a stranger away from your door and the village talked: −2 prestige.', 'bad'); }
    }
  });
  E('ch.bastard.2', {
    make: function (s) {
      var c = esc(s, 45);
      return mk('The cousin asks for a start', 'Your newfound cousin has worked hard for you. He asks for a small loan to set himself up in business.', { c: c }, [
        O('loan', 'Lend him the money', '−' + c + ' gold. Risky, but family', afford(s, c)), O('no', 'Refuse politely', 'He leaves with your thanks')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'loan') { pay(s, d.c); chainNext(s, 'bastard', 3, rint(5, 8), { c: d.c }); log(s, 'You lent your cousin money to start a business: −' + d.c + ' gold.', 'n'); }
      else log(s, 'You refused your cousin a loan and he left on good terms.', 'n');
    }
  });
  E('ch.bastard.3', {
    make: function (s) {
      var cd = chainData(s, 'bastard'), loan = cd.c || esc(s, 45), ok = chance(0.7);
      return mk('The cousin returns', ok ? 'Your cousin has become a merchant of some standing. He returns your loan with interest and a gift for the house.' : 'Your cousin\'s business failed and he has gone abroad. Nothing came of the loan.',
        { ok: ok, g: Math.round(loan * 2.2) }, [{ k: 'ok', r: 'Continue' }]);
    },
    resolve: function (s, i, d) {
      if (d.ok) { s.gold += d.g; var g = addPres(s, 6); log(s, 'Your cousin returned with a fortune and thanked the house: +' + d.g + ' gold, +' + g + ' prestige.', 'good'); }
      else log(s, 'Your cousin\'s business failed and the loan was lost.', 'bad');
    }
  });

  /* --- The Caravan --- */
  E('ch.caravan.1', {
    weight: function (s) { return !chainActive(s, 'caravan') && s.gold >= esc(s, 60) && s.place !== 'hollowford' ? (tr(s) === 'merchant' ? 6 : 2) : 0; },
    make: function (s) {
      var a = esc(s, 35), b = esc(s, 90);
      return mk('A share in a caravan', 'A trader is putting together a great caravan to the eastern markets and is selling shares.', { a: a, b: b }, [
        O('small', 'A small share', '−' + a + ' gold', afford(s, a)), O('large', 'A large share', '−' + b + ' gold. More to win, more to lose', afford(s, b)), O('no', 'Decline', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i);
      if (k === 'no') { log(s, 'You declined a share in a caravan.', 'n'); return; }
      var c = k === 'small' ? d.a : d.b; pay(s, c);
      chainNext(s, 'caravan', 2, rint(1, 2), { c: c, big: k === 'large' });
      log(s, 'You bought a ' + k + ' share in an eastern caravan: −' + c + ' gold.', 'n');
    }
  });
  E('ch.caravan.2', {
    make: function (s) {
      var cd = chainData(s, 'caravan'), g = esc(s, 25);
      return mk('The caravan is overdue', 'There is no word from the east and the other shareholders are anxious. A rider could be sent with an armed escort to look for it.', { g: g, c: cd.c || 0, big: !!cd.big }, [
        O('escort', 'Pay for the escort', '−' + g + ' gold. Better odds', afford(s, g)), O('wait', 'Wait for news', 'Nothing paid')]);
    },
    resolve: function (s, i, d) {
      var safe = key(d, i) === 'escort'; if (safe) pay(s, d.g);
      chainNext(s, 'caravan', 3, rint(1, 2), { c: d.c, big: d.big, safe: safe });
      log(s, safe ? 'You paid for an escort to look for the overdue caravan: −' + d.g + ' gold.' : 'You waited for news of the overdue caravan.', 'n');
    }
  });
  E('ch.caravan.3', {
    make: function (s) {
      var cd = chainData(s, 'caravan'), ok = chance(cd.safe ? 0.8 : 0.55), c = cd.c || esc(s, 35);
      var back = Math.round(c * (cd.big ? 2.8 : 1.8));
      return mk(ok ? 'The caravan comes home' : 'The caravan is lost', ok ? 'The caravan returned laden with silk and spice, and the shareholders are paid.' : 'The caravan never came back. Wolves, weather or thieves took it.',
        { ok: ok, g: back, big: !!cd.big }, [{ k: 'ok', r: 'Continue' }]);
    },
    resolve: function (s, i, d) {
      if (d.ok) { s.gold += d.g; var g = addPres(s, d.big ? 6 : 2); log(s, 'The caravan came home laden with silk and spice: +' + d.g + ' gold, +' + g + ' prestige.', 'good'); }
      else { if (d.big) addPres(s, -4); log(s, 'The caravan never came back and the share was lost' + (d.big ? ': −4 prestige.' : '.'), 'bad'); }
    }
  });

  /* ---------- faith and reform ---------- */
  E('reform', {
    cooldown: 400,
    weight: function (s) { return !s.faith && eraI(s) >= 4 ? 6 : 0; },
    make: function (s) {
      return mk('A new preaching', 'Preachers in the port towns say that the Church has grown rich and far from its flock, and that scripture should be read in plain speech. Bishops call them heretics. Neighbours are taking sides, and so will your house in time.', {}, [
        O('old', 'Stand with the old Church', '+6 prestige. Gifts to the Church earn more'), O('reform', 'Hear the reformers', 'Scribes and merchants earn more. Gifts to the Church earn less'), O('quiet', 'Keep your head down', 'No gain, no risk. Pressure comes later')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i); s.faith = k;
      chainNext(s, 'faith', 2, rint(7, 12), { side: k });
      if (k === 'old') { var p = addPres(s, 6); log(s, 'Your house stood with the old Church as the reformers arrived: +' + p + ' prestige.', 'milestone'); }
      else if (k === 'reform') log(s, 'Your house listened to the reformers and took their side.', 'milestone');
      else log(s, 'Your house kept out of the quarrel over the Church.', 'n');
    }
  });
  E('ch.faith.2', {
    make: function (s) {
      var cd = chainData(s, 'faith'), side = s.faith || cd.side, c = esc(s, 40);
      if (side === 'old') return mk('The tithe and the bonfires', 'The bishop asks every good family for a special gift to put down the heresy. Some say the zeal has gone too far.', { c: c }, [
        O('give', 'Give generously', '−' + c + ' gold, +6 prestige', afford(s, c)), O('mild', 'Give a little', '−' + Math.round(c / 3) + ' gold, +1 prestige', afford(s, Math.round(c / 3))), O('refuse', 'Refuse', '−2 prestige')]);
      if (side === 'reform') return mk('The hunt for heretics', 'The bishop\'s men are searching houses in the district. A preacher knocks at your door at night.', { c: c }, [
        O('hide', 'Hide the preacher', '70% safe. If found: −8 prestige and −' + c + ' gold'), O('recant', 'Give up the cause', 'Return to the old Church, −3 prestige'), O('stand', 'Stand openly with them', '−12 health, +8 prestige')]);
      return mk('Both camps call', 'Your neighbours demand to know where you stand. The parish priest and a travelling preacher both want an answer.', {}, [
        O('old', 'Side with the old Church', '+3 prestige'), O('reform', 'Side with the reformers', 'Scribes and merchants earn more'), O('quiet', 'Stay silent', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      var cd = chainData(s, 'faith'), side = s.faith || cd.side, k = key(d, i), p;
      if (side === 'old') {
        if (k === 'give') { pay(s, d.c); p = addPres(s, 6); log(s, 'You gave generously to put down the heresy: −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
        else if (k === 'mild') { var m = Math.round(d.c / 3); pay(s, m); p = addPres(s, 1); log(s, 'You gave a modest sum to the bishop: −' + m + ' gold, +' + p + ' prestige.', 'n'); }
        else { addPres(s, -2); log(s, 'You refused the bishop\'s request: −2 prestige.', 'bad'); }
      } else if (side === 'reform') {
        if (k === 'hide') {
          if (chance(0.7)) { p = addPres(s, 3); log(s, 'The preacher left your house before dawn and was never found: +' + p + ' prestige.', 'good'); }
          else { pay(s, d.c); addPres(s, -8); log(s, 'The bishop\'s men found the preacher in your barn: −' + d.c + ' gold, −8 prestige.', 'bad'); }
        } else if (k === 'recant') { s.faith = 'old'; addPres(s, -3); log(s, 'You gave up the reformers\' cause and returned to the old Church: −3 prestige.', 'n'); }
        else { hurt(s, -12); p = addPres(s, 8); log(s, 'You stood openly with the reformers and were beaten for it: −12 health, +' + p + ' prestige.', 'milestone'); }
      } else {
        s.faith = k;
        if (k === 'old') { p = addPres(s, 3); log(s, 'You sided with the old Church: +' + p + ' prestige.', 'n'); }
        else if (k === 'reform') log(s, 'You sided with the reformers.', 'n');
        else log(s, 'You stayed silent while the parish quarrelled.', 'n');
      }
      chainNext(s, 'faith', 3, rint(18, 28), { side: s.faith });
    }
  });
  E('ch.faith.3', {
    make: function (s) {
      var side = s.faith || 'quiet', tol = chance(0.5);
      var t = side === 'old' ? 'The crown has settled the faith of Aldermere at last. The old Church is confirmed in its rights and remembers its friends.'
        : side === 'reform' ? (tol ? 'After years of dispute the crown tolerates the reformed congregations. Families who held to them are respected.' : 'The crown has banned the reformed congregations. Families who held to them must pay fines or leave the district.')
        : 'The crown has settled the faith of Aldermere. Families that took no side kept their peace, and their purses.';
      return mk('The settlement of the faith', t, { side: side, tol: tol }, [{ k: 'ok', r: 'Continue' }]);
    },
    resolve: function (s, i, d) {
      if (d.side === 'old') { var p = addPres(s, 10); log(s, 'The crown confirmed the old Church and rewarded its friends: +' + p + ' prestige.', 'milestone'); }
      else if (d.side === 'reform') {
        if (d.tol) { var q = addPres(s, 14), g = esc(s, 40); s.gold += g; log(s, 'The reformed faith was tolerated and your family was honoured: +' + g + ' gold, +' + q + ' prestige.', 'milestone'); }
        else { var f = Math.min(s.gold, Math.round(s.gold * 0.12)); s.gold -= f; addPres(s, -6); log(s, 'The reformed faith was banned and your house paid heavy fines: −' + f + ' gold, −6 prestige.', 'bad'); }
      } else { var g2 = esc(s, 20); s.gold += g2; addPres(s, 3); log(s, 'Your house kept its peace through the quarrel over the Church: +' + g2 + ' gold, +3 prestige.', 'good'); }
    }
  });

  /* ---------- the lord's war: a campaign in four stages ---------- */
  E('levy', {
    cooldown: 60,
    weight: function (s) { return s.rank >= 1 && H.dy(s) >= 1300 && !chainActive(s, 'campaign') ? 3 : 0; },
    make: function (s) {
      var c = esc(s, 40), kids = kidsWhere(s, function (k) { return k.age >= H.ADULT_AGE && (!k.destiny || k.destiny === 'studium'); });
      var canGo = s.p.age <= 50 && s.p.health >= 50, ok = kids.length > 0;
      return mk('The lord calls the levy', 'The crown is at war with a neighbour and the lord of the district wants men or silver. Each house must answer.', { c: c, kid: ok ? kids[0].id : 0 }, [
        O('go', 'Ride with the levy yourself', 'A campaign of several seasons. Risk to your health', canGo, s.p.age > 50 ? 'You are too old' : 'You are too weak'),
        O('send', 'Send ' + (ok ? kids[0].name : 'a child'), 'A campaign of several seasons. Risk to the child', ok, 'No grown child at home'),
        O('pay', 'Pay scutage', '−' + c + ' gold. Nothing more is asked', afford(s, c))]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i);
      if (k === 'pay') { pay(s, d.c); log(s, 'You paid scutage in place of service: −' + d.c + ' gold.', 'n'); return; }
      var kid = k === 'send' ? kidById(s, d.kid) : null;
      chainNext(s, 'campaign', 2, 1, { who: k, kid: kid ? kid.id : 0, name: kid ? kid.name : s.p.name, score: 0 });
      log(s, (k === 'go' ? 'You rode out with the lord\'s levy.' : kid.name + ' rode out with the lord\'s levy.'), 'n');
    }
  });
  E('ch.campaign.2', {
    make: function (s) {
      var cd = chainData(s, 'campaign'), c = esc(s, 25);
      return mk('The march', cd.name + ' is on the road with the army. Supplies are short and winter is near.', { c: c, who: cd.who, kid: cd.kid, name: cd.name, score: cd.score }, [
        O('buy', 'Send provisions', '−' + c + ' gold. Better odds in battle', afford(s, c)), O('forage', 'Let them forage', 'Nothing paid. A little health lost')]);
    },
    resolve: function (s, i, d) {
      var sc = d.score;
      if (key(d, i) === 'buy') { pay(s, d.c); sc++; log(s, 'You sent provisions to the army: −' + d.c + ' gold.', 'n'); }
      else { if (d.who === 'go') hurt(s, -8); log(s, d.name + ' went hungry on the march.', 'n'); }
      chainNext(s, 'campaign', 3, 1, { who: d.who, kid: d.kid, name: d.name, score: sc });
    }
  });
  E('ch.campaign.3', {
    make: function (s) {
      var cd = chainData(s, 'campaign');
      return mk('Before the walls', 'The army sits before an enemy town. The captains argue over whether to storm it or starve it out.', { who: cd.who, kid: cd.kid, name: cd.name, score: cd.score }, [
        O('storm', 'Urge the assault', 'High risk, high reward'), O('siege', 'Urge a patient siege', 'Slower, safer')]);
    },
    resolve: function (s, i, d) {
      var storm = key(d, i) === 'storm', sc = d.score + (storm ? (chance(0.5) ? 2 : -2) : 1);
      chainNext(s, 'campaign', 4, 1, { who: d.who, kid: d.kid, name: d.name, score: sc, storm: storm });
      log(s, 'The captains ' + (storm ? 'ordered the assault.' : 'settled in for a siege.'), 'n');
    }
  });
  E('ch.campaign.4', {
    make: function (s) {
      var cd = chainData(s, 'campaign'), win = chance(clamp(0.5 + 0.1 * cd.score, 0.15, 0.9)), hit = chance(cd.storm ? 0.35 : 0.15);
      var loot = esc(s, rint(60, 120));
      return mk(win ? 'The town falls' : 'The army is beaten back', win ? cd.name + ' returns with the victors, and with a share of the plunder.' : 'The campaign ended badly and the army came home in pieces.',
        { win: win, hit: hit, loot: loot, who: cd.who, kid: cd.kid, name: cd.name }, [{ k: 'ok', r: 'Continue' }]);
    },
    resolve: function (s, i, d) {
      if (d.win) { s.gold += d.loot; var p = addPres(s, d.who === 'go' ? 14 : 10); log(s, d.name + ' came home from the war with a share of the plunder: +' + d.loot + ' gold, +' + p + ' prestige.', 'milestone'); }
      else { addPres(s, -3); log(s, d.name + ' came home from a lost war: −3 prestige.', 'bad'); }
      if (d.hit) {
        if (d.who === 'go') { hurt(s, -(d.win ? 15 : 25)); log(s, 'You were wounded in the fighting: −' + (d.win ? 15 : 25) + ' health.', 'bad'); }
        else { var k = kidById(s, d.kid); if (k) { s.kids = s.kids.filter(function (x) { return x.id !== k.id; }); log(s, k.name + ' fell in the war.', 'death'); } }
      }
    }
  });

  /* ---------- a sibling returns ---------- */
  E('ch.sibling.1', {
    make: function (s) {
      var cd = chainData(s, 'sibling'), c = esc(s, 60), sx = cd.sex === 'f' ? 'her' : 'his';
      if (cd.grudge) return mk('A sibling returns', cd.name + ', who was left with little when the house passed down, has come back after years away. ' + (cd.sex === 'f' ? 'She' : 'He') + ' claims a fair share of what the house holds.', { c: c, name: cd.name }, [
        O('settle', 'Settle the claim', '−' + c + ' gold. A friend for life', afford(s, c)), O('court', 'Let the courts decide', 'A coin toss, and a lasting grudge if you lose'), O('refuse', 'Send ' + (cd.sex === 'f' ? 'her' : 'him') + ' away', 'A rival house will be founded')]);
      return mk('A sibling returns', cd.name + ' left home years ago to make ' + sx + ' own way and has come back with some savings and a proposal: to lend you a sum to invest in the house.', { c: c, name: cd.name }, [
        O('invest', 'Take the loan and invest it', '−' + c + ' of your own gold, a likely profit later', afford(s, c)), O('welcome', 'Welcome ' + (cd.sex === 'f' ? 'her' : 'him') + ' home', '+3 prestige'), O('away', 'Decline politely', 'Nothing changes')]);
    },
    resolve: function (s, i, d) {
      var cd = chainData(s, 'sibling'), k = key(d, i), p;
      if (k === 'settle') { pay(s, d.c); p = addPres(s, 4); chainNext(s, 'sibling', 2, rint(5, 10), { name: d.name, c: d.c }); log(s, 'You settled your sibling ' + d.name + '\'s claim: −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
      else if (k === 'court') {
        if (chance(0.5)) { p = addPres(s, 3); log(s, 'The court sided with you against your sibling ' + d.name + ': +' + p + ' prestige.', 'good'); }
        else { var lost = Math.min(s.gold, esc(s, 80)); s.gold -= lost; addPres(s, -5); log(s, 'The court gave your sibling ' + d.name + ' a share of the estate: −' + lost + ' gold, −5 prestige.', 'bad'); newRival(s, d.name, 0.35, -2); }
      } else if (k === 'refuse') { addPres(s, -2); newRival(s, d.name, 0.45, -2); log(s, 'You sent ' + d.name + ' away and ' + (cd.sex === 'f' ? 'she' : 'he') + ' founded a rival house: −2 prestige.', 'bad'); }
      else if (k === 'invest') { pay(s, d.c); chainNext(s, 'sibling', 2, rint(3, 5), { name: d.name, c: d.c, loan: true }); log(s, 'You and your sibling ' + d.name + ' put money into a joint venture: −' + d.c + ' gold.', 'n'); }
      else if (k === 'welcome') { p = addPres(s, 3); log(s, 'Your sibling ' + d.name + ' was welcomed home: +' + p + ' prestige.', 'good'); }
      else log(s, 'You politely sent your sibling ' + d.name + ' on their way.', 'n');
    }
  });
  E('ch.sibling.2', {
    make: function (s) {
      var cd = chainData(s, 'sibling'), back = Math.round((cd.c || esc(s, 60)) * (cd.loan ? 2.2 : 1.6));
      return mk(cd.loan ? 'The venture pays' : 'A sibling remembers', cd.loan ? 'The joint venture with your sibling ' + cd.name + ' has done well.' : 'Your sibling ' + cd.name + ' has prospered and has not forgotten how you settled things.', { g: back, name: cd.name }, [{ k: 'ok', r: 'Continue' }]);
    },
    resolve: function (s, i, d) { s.gold += d.g; var p = addPres(s, 3); log(s, 'Your sibling ' + d.name + ' sent word and silver: +' + d.g + ' gold, +' + p + ' prestige.', 'good'); }
  });

  /* ---------- more events: roads, markets, allies, estate, trades ---------- */
  function hasPact(s) { return s.rivals.some(function (r) { return r.pact; }); }
  function pactHouse(s) { var l = s.rivals.filter(function (r) { return r.pact; }); return l.length ? pick(l) : null; }
  function B(s, id) { return !!(s.builds && s.builds[id]); }
  function name(s, kidlist) { return kidlist.length ? pick(kidlist).name : 'a child'; }

  E('nTollRoad', {
    cooldown: 12,
    weight: function (s) { return s.rank >= 1 && (s.cargoTrips || 0) > 0 ? 4 : 0; },
    make: function (s) {
      var c = esc(s, 14);
      return mk('A baron raises the tolls', 'The baron who holds the bridge on the main road has doubled his tolls. Carters grumble, and some talk of taking the long way round.', { c: c }, [
        O('pay', 'Pay and keep trading', '−' + c + ' gold', afford(s, c)), O('detour', 'Take the long road', 'No gold lost, but −3 health on the journey'), O('petition', 'Join a petition to the lord', '−' + Math.round(c / 2) + ' gold, a fair chance of +prestige', afford(s, Math.round(c / 2)))]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i);
      if (k === 'pay') { pay(s, d.c); log(s, 'You paid the baron\'s new toll: −' + d.c + ' gold.', 'n'); }
      else if (k === 'detour') { hurt(s, -3); log(s, 'You took the long road round the baron\'s bridge: −3 health.', 'n'); }
      else { var h = Math.round(d.c / 2); pay(s, h); if (chance(0.55)) { var p = addPres(s, 3); log(s, 'The lord heard the carters\' petition and the toll was lowered: −' + h + ' gold, +' + p + ' prestige.', 'good'); } else log(s, 'The petition was ignored: −' + h + ' gold.', 'n'); }
    }
  });
  E('nGlut', {
    cooldown: 8,
    weight: function (s) { return 3; },
    make: function (s) {
      var g = pick(['grain', 'wool', 'wine', 'cloth', 'iron']);
      return mk('A glut at market', 'Ships and carts have brought so much ' + H.GOODS[g].name + ' that prices have fallen hard. Merchants say it will not last.', { g: g }, [{ k: 'ok', r: 'Continue' }]);
    },
    resolve: function (s, i, d) { H.shock(s, d.g, 0.7); log(s, 'A glut of ' + H.GOODS[d.g].name + ' lowered its price across the kingdom.', 'n'); }
  });
  E('nFamine', {
    cooldown: 15,
    weight: function (s) { return eraI(s) >= 1 ? 3 : 0; },
    make: function (s) {
      var c = esc(s, 22), safe = B(s, 'granary');
      return mk('A hungry winter', safe ? 'Grain is dear and the poor are hungry. Your granary stands full, and neighbours look to you.' : 'The harvest failed in the hills and grain is dear. Hungry people are on the roads.', { c: c, safe: safe }, [
        O('feed', 'Feed the village', '−' + c + ' gold, +5 prestige', afford(s, c)), O('hold', 'Look to your own', safe ? 'Your granary carries you' : '−5 health')]);
    },
    resolve: function (s, i, d) {
      H.shock(s, 'grain', 1.45);
      if (key(d, i) === 'feed') { pay(s, d.c); var p = addPres(s, 5); log(s, 'You fed the village through a hungry winter: −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
      else if (d.safe) log(s, 'Your granary carried the household through a hungry winter.', 'n');
      else { hurt(s, -5); log(s, 'A hungry winter wore you down: −5 health.', 'bad'); }
    }
  });
  E('nEmbargo', {
    cooldown: 25,
    weight: function (s) { return eraI(s) >= 3 ? 2 : 0; },
    make: function () { return mk('Ports are closed', 'A quarrel between crowns has closed the eastern ports. Spice and wine are suddenly scarce.', {}, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s) { H.shock(s, 'spice', 1.5); H.shock(s, 'wine', 1.3); log(s, 'The closing of the eastern ports made spice and wine dear.', 'n'); }
  });
  E('nWarPrices', {
    cooldown: 25,
    weight: function (s) { return eraI(s) >= 1 ? 2 : 0; },
    make: function () { return mk('Armourers are busy', 'The crown is arming. Smiths cannot keep up and iron is climbing in price.', {}, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s) { H.shock(s, 'iron', 1.45); log(s, 'The crown\'s arming made iron dear.', 'n'); }
  });
  E('nBridgeRepair', {
    cooldown: 14,
    weight: function (s) { return s.rank >= 1 ? 3 : 0; },
    make: function (s) {
      var c = esc(s, 18);
      return mk('The bridge is failing', 'The old bridge on the main road has cracked. The town asks every house of standing to contribute to its repair.', { c: c }, [
        O('give', 'Give to the repair', '−' + c + ' gold, +4 prestige', afford(s, c)), O('labour', 'Send labour instead', '−4 health, +2 prestige'), O('none', 'Give nothing', '−2 prestige')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), p;
      if (k === 'give') { pay(s, d.c); p = addPres(s, 4); log(s, 'You helped repair the bridge: −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
      else if (k === 'labour') { hurt(s, -4); p = addPres(s, 2); log(s, 'You took your turn mending the bridge: −4 health, +' + p + ' prestige.', 'good'); }
      else { addPres(s, -2); log(s, 'You gave nothing to the bridge: −2 prestige.', 'bad'); }
    }
  });
  E('nPactFeast', {
    cooldown: 10,
    weight: function (s) { return hasPact(s) ? 4 : 0; },
    make: function (s) {
      var rv = pactHouse(s), c = esc(s, 20);
      return mk('A feast at House ' + rv.name, 'Your allies invite your family to a great feast to mark the bond between the houses.', { id: rv.id, name: rv.name, c: c }, [
        O('go', 'Go with a handsome gift', '−' + c + ' gold, +5 prestige', afford(s, c)), O('plain', 'Go with a modest gift', '+1 prestige'), O('stay', 'Send regrets', 'Relations cool a little')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), rv = rivalById(s, d.id), p;
      if (k === 'go') { pay(s, d.c); p = addPres(s, 5); if (rv) rv.rel = 3; log(s, 'You feasted with House ' + d.name + ': −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
      else if (k === 'plain') { p = addPres(s, 1); log(s, 'You went to House ' + d.name + '\'s feast with a modest gift: +' + p + ' prestige.', 'n'); }
      else { if (rv) rv.rel = Math.max(2, rv.rel - 1); log(s, 'You sent regrets to House ' + d.name + '.', 'n'); }
    }
  });
  E('nPactAid', {
    cooldown: 14,
    weight: function (s) { return hasPact(s) ? 3 : 0; },
    make: function (s) {
      var rv = pactHouse(s), c = esc(s, 45);
      return mk('Your allies ask for help', 'House ' + rv.name + ' has had a bad year and asks its kin for a loan. They promise to repay it with thanks.', { id: rv.id, name: rv.name, c: c }, [
        O('lend', 'Lend the money', '−' + c + ' gold now, more back later', afford(s, c)), O('no', 'Decline', 'The pact cools a little')]);
    },
    resolve: function (s, i, d) {
      var rv = rivalById(s, d.id);
      if (key(d, i) === 'lend') { pay(s, d.c); chainNext(s, 'pactloan', 2, rint(3, 6), { name: d.name, c: d.c }); log(s, 'You lent House ' + d.name + ' ' + d.c + ' gold.', 'n'); }
      else { if (rv) rv.rel = Math.max(1, rv.rel - 1); log(s, 'You refused House ' + d.name + ' a loan.', 'n'); }
    }
  });
  E('ch.pactloan.2', {
    make: function (s) { var cd = chainData(s, 'pactloan'), g = Math.round((cd.c || 40) * 1.7); return mk('The loan is repaid', 'House ' + (cd.name || 'your ally') + ' has recovered and repays what it owed, with thanks.', { g: g, name: cd.name }, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s, i, d) { s.gold += d.g; var p = addPres(s, 3); log(s, 'House ' + d.name + ' repaid its loan with thanks: +' + d.g + ' gold, +' + p + ' prestige.', 'good'); }
  });
  E('nRivalScheme', {
    cooldown: 10,
    weight: function (s) { return s.rivals.some(function (r) { return r.rel <= -2; }) ? 5 : 0; },
    make: function (s) {
      var rv = pick(s.rivals.filter(function (r) { return r.rel <= -2; })), c = esc(s, 35);
      return mk('House ' + rv.name + ' schemes against you', 'Word reaches you that your enemies are spreading stories about your house and pressing a lawsuit.', { id: rv.id, name: rv.name, c: c }, [
        O('buy', 'Buy their silence', '−' + c + ' gold', afford(s, c)), O('fight', 'Answer in kind', '−' + Math.round(c / 2) + ' gold, 50% to lower their standing', afford(s, Math.round(c / 2))), O('ignore', 'Ignore it', '−4 prestige')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), rv = rivalById(s, d.id);
      if (k === 'buy') { pay(s, d.c); if (rv) rv.rel = -1; log(s, 'You bought House ' + d.name + '\'s silence: −' + d.c + ' gold.', 'n'); }
      else if (k === 'fight') { var h = Math.round(d.c / 2); pay(s, h); if (rv && chance(0.5)) { var cut = Math.round(rv.prestige * 0.1); rv.prestige -= cut; log(s, 'You answered House ' + d.name + ' in kind and their standing fell: −' + h + ' gold.', 'good'); } else { addPres(s, -2); log(s, 'Your reply to House ' + d.name + ' backfired: −' + h + ' gold, −2 prestige.', 'bad'); } }
      else { addPres(s, -4); log(s, 'You ignored the stories spread by House ' + d.name + ': −4 prestige.', 'bad'); }
    }
  });
  E('nRivalFall', {
    cooldown: 30,
    weight: function (s) { return s.rank >= 1 && s.rivals.length ? 2 : 0; },
    make: function (s) {
      var rv = pick(s.rivals), c = esc(s, 40);
      return mk('House ' + rv.name + ' sells land', 'Debts have forced House ' + rv.name + ' to sell a field far below its worth. Buyers are circling.', { id: rv.id, name: rv.name, c: c }, [
        O('buy', 'Buy the field', '−' + c + ' gold. A field that pays rent', afford(s, c) && (s.props.field || 0) < 4, (s.props.field || 0) >= 4 ? 'You own the most fields you can' : 'Not enough gold'), O('pass', 'Let it go', 'Nothing')]);
    },
    resolve: function (s, i, d) {
      if (key(d, i) === 'buy') { pay(s, d.c); s.props.field = (s.props.field || 0) + 1; var p = addPres(s, 2); log(s, 'You bought a field from House ' + d.name + ' at a bargain: −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
      else log(s, 'You let House ' + d.name + '\'s field go to another buyer.', 'n');
    }
  });
  E('nChapelMiracle', {
    cooldown: 20,
    weight: function (s) { return B(s, 'chapel') ? 4 : 0; },
    make: function () { return mk('Talk of a miracle', 'A woman healed at prayer in your chapel tells the whole district. Pilgrims begin to arrive.', {}, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s) { var g = esc(s, rint(10, 18)), p = addPres(s, 4); s.gold += g; log(s, 'Pilgrims came to your chapel and left offerings: +' + g + ' gold, +' + p + ' prestige.', 'good'); }
  });
  E('nLibraryCopy', {
    cooldown: 15,
    weight: function (s) { return B(s, 'library') ? 4 : 0; },
    make: function (s) { var g = esc(s, rint(20, 34)); return mk('A rare book to copy', 'A traveller asks to copy a text in your library and offers to pay for the privilege.', { g: g }, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s, i, d) { s.gold += d.g; var p = addPres(s, 2); log(s, 'A scholar paid to copy a book from your library: +' + d.g + ' gold, +' + p + ' prestige.', 'good'); }
  });
  E('nStableRace', {
    cooldown: 15,
    weight: function (s) { return B(s, 'stable') ? 4 : 0; },
    make: function (s) { var c = esc(s, 12); return mk('A horse race', 'Your grooms say a horse of yours could win the county race. The entry costs money, and the prize is good.', { c: c }, [
      O('race', 'Enter the horse', '−' + c + ' gold. 45% to win a prize and +prestige', afford(s, c)), O('no', 'Keep it in the stable', 'Nothing')]); },
    resolve: function (s, i, d) {
      if (key(d, i) !== 'race') { log(s, 'You kept your horses at home.', 'n'); return; }
      pay(s, d.c);
      if (chance(0.45)) { var g = esc(s, 40), p = addPres(s, 5); s.gold += g; log(s, 'Your horse won the county race: −' + d.c + ' gold, +' + g + ' prize, +' + p + ' prestige.', 'good'); }
      else log(s, 'Your horse lost the county race: −' + d.c + ' gold.', 'n');
    }
  });
  E('nLocalFever', {
    cooldown: 10,
    weight: function (s) { return B(s, 'infirmary') ? 0 : 3; },
    make: function (s) { var c = esc(s, 14); return mk('Fever in the district', 'A fever is passing from house to house. It has reached your street.', { c: c }, [
      O('doc', 'Call a physician', '−' + c + ' gold, no harm done', afford(s, c)), O('rest', 'Sit it out', '−8 health')]); },
    resolve: function (s, i, d) {
      if (key(d, i) === 'doc') { pay(s, d.c); log(s, 'A physician kept the fever from your household: −' + d.c + ' gold.', 'n'); }
      else { hurt(s, -8); log(s, 'You sat out the fever: −8 health.', 'bad'); }
    }
  });
  E('nPress', {
    cooldown: 80,
    weight: function (s) { return eraI(s) >= 3 ? 3 : 0; },
    make: function (s) {
      var scribe = (s.p.lv.scribe || 0) >= 1, c = esc(s, 30);
      return mk('The printing press', 'A printer has set up a press in town. Books that took a scribe a year can now be made in a week.', { c: c, scribe: scribe }, [
        O('invest', 'Buy a share in the press', '−' + c + ' gold. A fair chance of a good return', afford(s, c)), O('adapt', scribe ? 'Turn your pen to proofreading' : 'Buy a printed book', scribe ? 'A steady income' : '+2 prestige'), O('no', 'Ignore it', 'Nothing')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i);
      if (k === 'invest') { pay(s, d.c); if (chance(0.6)) { var g = Math.round(d.c * 2.2); s.gold += g; log(s, 'Your share in the printing press paid well: −' + d.c + ' gold, +' + g + ' gold back.', 'good'); } else log(s, 'The printing press failed within a year: −' + d.c + ' gold.', 'bad'); }
      else if (k === 'adapt') { if (d.scribe) { var g2 = esc(s, 22); s.gold += g2; log(s, 'You took work proofreading for the printer: +' + g2 + ' gold.', 'good'); } else { var p = addPres(s, 2); log(s, 'You bought a printed book and were much admired: +' + p + ' prestige.', 'good'); } }
      else log(s, 'You paid no attention to the new printing press.', 'n');
    }
  });
  E('nLoom', {
    cooldown: 80,
    weight: function (s) { return eraI(s) >= 5 ? 3 : 0; },
    make: function (s) { var c = esc(s, 40); return mk('A clever loom', 'An inventor shows a loom that weaves three times faster. Weavers fear it. Investors do not.', { c: c }, [
      O('invest', 'Back the inventor', '−' + c + ' gold. 55% to pay richly', afford(s, c)), O('no', 'Leave it', 'Nothing')]); },
    resolve: function (s, i, d) {
      if (key(d, i) !== 'invest') { log(s, 'You left the inventor\'s loom to others.', 'n'); return; }
      pay(s, d.c);
      if (chance(0.55)) { var g = Math.round(d.c * 2.6), p = addPres(s, 4); s.gold += g; log(s, 'The loom you backed made its inventor and its investors rich: −' + d.c + ' gold, +' + g + ' gold, +' + p + ' prestige.', 'good'); }
      else log(s, 'The loom was smashed by angry weavers: −' + d.c + ' gold.', 'bad');
    }
  });
  E('nEnclosure', {
    cooldown: 40,
    weight: function (s) { return eraI(s) >= 4 && (s.props.field || 0) > 0 ? 3 : 0; },
    make: function (s) { return mk('The commons are fenced', 'Great landlords are fencing common land for sheep. You own fields, and your tenants are anxious.', {}, [
      O('join', 'Fence your own land too', '+' + esc(s, 20) + ' gold, −3 prestige'), O('protect', 'Protect your tenants', '−' + esc(s, 10) + ' gold, +4 prestige', afford(s, esc(s, 10)))]); },
    resolve: function (s, i) {
      if (key({ keys: ['join', 'protect'] }, i) === 'join') { var g = esc(s, 20); s.gold += g; addPres(s, -3); log(s, 'You fenced your fields and let tenants go: +' + g + ' gold, −3 prestige.', 'n'); }
      else { var c = esc(s, 10); pay(s, c); var p = addPres(s, 4); log(s, 'You protected your tenants from the fencers: −' + c + ' gold, +' + p + ' prestige.', 'good'); }
    }
  });
  E('nTaxman', {
    cooldown: 30,
    weight: function (s) { return eraI(s) >= 5 && s.rank >= 1 ? 3 : 0; },
    make: function (s) { var c = esc(s, 26); return mk('A new tax', 'The crown has invented a hearth tax and sends men to count chimneys. Clever people know ways round it.', { c: c }, [
      O('pay', 'Pay in full', '−' + c + ' gold'), O('dodge', 'Hide what you can', 'Pay half, but 35% to be fined double and lose prestige')]); },
    resolve: function (s, i, d) {
      if (key(d, i) === 'pay') { pay(s, d.c); log(s, 'You paid the hearth tax in full: −' + d.c + ' gold.', 'n'); }
      else if (chance(0.35)) { var f = d.c * 2; pay(s, f); addPres(s, -3); log(s, 'The tax men caught you hiding your hearths: −' + f + ' gold, −3 prestige.', 'bad'); }
      else { var h = Math.round(d.c / 2); pay(s, h); log(s, 'You paid only half of the hearth tax: −' + h + ' gold.', 'n'); }
    }
  });
  E('nPirates', {
    cooldown: 20,
    weight: function (s) { return eraI(s) >= 3 && ((s.cargoTrips || 0) > 0 || tr(s) === 'navigator' || tr(s) === 'merchant') ? 3 : 0; },
    make: function (s) { var c = esc(s, 24); return mk('Pirates off the coast', 'Pirates are taking ships off Merrowport. Underwriters demand a premium, or merchants must risk it.', { c: c }, [
      O('pay', 'Pay for protection', '−' + c + ' gold, +2 prestige for being careful', afford(s, c)), O('risk', 'Take your chances', '40% to lose ' + Math.round(c * 1.5) + ' gold; otherwise +' + Math.round(c * 0.8) + ' gold')]); },
    resolve: function (s, i, d) {
      if (key(d, i) === 'pay') { pay(s, d.c); var p = addPres(s, 2); log(s, 'You paid for protection against pirates: −' + d.c + ' gold, +' + p + ' prestige.', 'n'); }
      else if (chance(0.4)) { var l = Math.round(d.c * 1.5); pay(s, l); log(s, 'Pirates took your goods: −' + l + ' gold.', 'bad'); }
      else { var g = Math.round(d.c * 0.8); s.gold += g; log(s, 'The seas were quiet and your goods fetched a high price: +' + g + ' gold.', 'good'); }
    }
  });
  E('nCathedral', {
    cooldown: 30,
    weight: function (s) { return tr(s) === 'mason' && (s.p.lv.mason || 0) >= 2 ? 5 : 0; },
    make: function (s) { var g = esc(s, rint(30, 55)); return mk('A great commission', 'The chapter wants a master mason for a new tower. The work will take months, and the name of the mason is carved in the stone.', { g: g }, [
      O('take', 'Take the commission', '−6 health, +' + g + ' gold, +6 prestige'), O('no', 'Decline', 'Nothing')]); },
    resolve: function (s, i, d) {
      if (key(d, i) === 'take') { hurt(s, -6); s.gold += d.g; var p = addPres(s, 6); log(s, 'You built a tower for the chapter and your name was carved in it: +' + d.g + ' gold, +' + p + ' prestige, −6 health.', 'milestone'); }
      else log(s, 'You turned down the chapter\'s commission.', 'n');
    }
  });
  E('nHermit', {
    cooldown: 25,
    weight: function () { return 2; },
    make: function (s) { var c = esc(s, 6); return mk('A hermit at the crossroads', 'An old hermit offers advice to travellers for a few coins. People say he has seen a great deal.', { c: c }, [
      O('ask', 'Ask his advice', '−' + c + ' gold, a lesson learned', afford(s, c)), O('pass', 'Walk on', 'Nothing')]); },
    resolve: function (s, i, d) {
      if (key(d, i) === 'ask') { pay(s, d.c); H.gainXp(s, s.p.trade, 1); log(s, 'The hermit\'s advice taught you something about your trade: −' + d.c + ' gold.', 'good'); }
      else log(s, 'You walked past the hermit.', 'n');
    }
  });
  E('nDebtor', {
    cooldown: 10,
    weight: function (s) { return s.rank >= 1 ? 3 : 0; },
    make: function (s) { var c = esc(s, 20); return mk('A neighbour asks for a loan', 'A neighbour who has always been decent needs money until harvest. He swears to repay.', { c: c }, [
      O('lend', 'Lend the money', '−' + c + ' gold. Most pay back with thanks', afford(s, c)), O('no', 'Refuse', 'Nothing')]); },
    resolve: function (s, i, d) {
      if (key(d, i) !== 'lend') { log(s, 'You refused a neighbour a loan.', 'n'); return; }
      pay(s, d.c);
      if (chance(0.75)) { var g = Math.round(d.c * 1.3); s.gold += g; var p = addPres(s, 1); log(s, 'Your neighbour repaid the loan with interest: −' + d.c + ' gold, +' + g + ' gold, +' + p + ' prestige.', 'good'); }
      else log(s, 'Your neighbour never repaid the loan: −' + d.c + ' gold.', 'bad');
    }
  });
  E('nNewcomer', {
    cooldown: 20,
    weight: function (s) { return tr(s) === 'innkeeper' || tr(s) === 'merchant' ? 5 : 2; },
    make: function (s) { return mk('A stranger with a recipe', 'A traveller from over the sea offers to teach you a way of preparing food or dyeing cloth that nobody here knows.', {}, [
      O('learn', 'Learn it', 'A little skill in your trade'), O('buy', 'Buy it', '−' + esc(s, 15) + ' gold, +3 prestige', afford(s, esc(s, 15)))]); },
    resolve: function (s, i) {
      if (key({ keys: ['learn', 'buy'] }, i) === 'learn') { H.gainXp(s, s.p.trade, 1); log(s, 'A stranger taught you a new technique.', 'good'); }
      else { var c = esc(s, 15); pay(s, c); var p = addPres(s, 3); log(s, 'You bought a foreign recipe and became known for it: −' + c + ' gold, +' + p + ' prestige.', 'good'); }
    }
  });
  E('nBadWinter', {
    cooldown: 12,
    weight: function (s) { return 3; },
    make: function (s) { var babes = s.kids.concat(s.grand).filter(function (k) { return k.age < 5; }).length; return mk('A killing winter', 'Snow lies until spring and the old and very young suffer.', { babes: babes }, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s, i, d) {
      var ward = B(s, 'infirmary') || (s.staff && s.staff.nanny), loss = ward ? 3 : 7;
      hurt(s, -loss); log(s, 'A killing winter cost you ' + loss + ' health' + (ward ? ', though your household was better prepared' : '') + '.', 'bad');
    }
  });
  E('nSteward', {
    cooldown: 20,
    weight: function (s) { return s.staff && s.staff.steward ? 4 : 0; },
    make: function (s) { var g = esc(s, 25); return mk('Your steward\'s accounts', 'Your steward comes to you with the year\'s books. They do not quite add up.', { g: g }, [
      O('trust', 'Trust his explanation', 'Fair chance he was honest'), O('audit', 'Audit the books', 'Costs a few days; you will learn the truth')]); },
    resolve: function (s, i, d) {
      var honest = chance(0.65);
      if (key(d, i) === 'trust') { if (honest) { s.gold += d.g; log(s, 'Your steward had saved you money: +' + d.g + ' gold.', 'good'); } else { var l = Math.min(s.gold, d.g * 2); s.gold -= l; log(s, 'Your steward had been skimming the accounts: −' + l + ' gold.', 'bad'); } }
      else if (honest) { var p = addPres(s, 1); log(s, 'The audit cleared your steward and he is grateful: +' + p + ' prestige.', 'good'); }
      else { s.gold += Math.round(d.g / 2); s.staff.steward = false; log(s, 'The audit found theft. You dismissed your steward and recovered some of it.', 'n'); }
    }
  });
  E('nNanny', {
    cooldown: 15,
    weight: function (s) { return s.staff && s.staff.nanny && s.kids.some(function (k) { return k.age >= 3 && k.age < 12; }) ? 4 : 0; },
    make: function (s) { var k = pick(s.kids.filter(function (x) { return x.age >= 3 && x.age < 12; })); return mk('The nanny\'s report', 'Your nanny says ' + k.name + ' is quick with numbers and always asking questions.', { id: k.id, name: k.name }, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s, i, d) { var k = kidById(s, d.id); if (k) { k.lv.merchant = Math.max(k.lv.merchant || 0, 1); k.lv.scribe = Math.max(k.lv.scribe || 0, 0); log(s, 'Your nanny noticed ' + d.name + '\'s gift for figures, and ' + (k.sex === 'f' ? 'she' : 'he') + ' learned the basics of trade early.', 'good'); } }
  });
  E('nHeirloomShow', {
    cooldown: 20,
    weight: function (s) { return s.relics.length ? 4 : 0; },
    make: function (s) { var R = H.RELICS[pick(s.relics).id]; return mk('Your heirloom is admired', 'At a gathering of the great houses, your ' + R.name.toLowerCase() + ' is passed round and praised.', {}, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s) { var p = addPres(s, 2 + s.relics.length); log(s, 'Your heirlooms were admired at a gathering: +' + p + ' prestige.', 'good'); }
  });
  E('nMarketDay', {
    cooldown: 6,
    weight: function () { return 3; },
    make: function (s) { var g = pick(Object.keys(H.GOODS).filter(function (x) { return H.GOODS[x].from <= H.dy(s); })), f = chance(0.5) ? 0.75 : 1.35; return mk('News from the market', 'Traders say ' + H.GOODS[g].name + ' is ' + (f < 1 ? 'selling cheap' : 'in short supply') + ' this season.', { g: g, f: f }, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s, i, d) { H.shock(s, d.g, d.f); log(s, 'The price of ' + H.GOODS[d.g].name + ' ' + (d.f < 1 ? 'fell' : 'rose') + ' at market.', 'n'); }
  });
  E('nDowry', {
    cooldown: 25,
    weight: function (s) { return s.spouse ? 3 : 0; },
    make: function (s) { var c = esc(s, 25); return mk('The in-laws', 'Your spouse\'s family asks for help after a bad year. They say a dowry carries obligations.', { c: c }, [
      O('help', 'Help them', '−' + c + ' gold, +2 prestige', afford(s, c)), O('refuse', 'Refuse', 'A cold winter at home: −3 health')]); },
    resolve: function (s, i, d) {
      if (key(d, i) === 'help') { pay(s, d.c); var p = addPres(s, 2); log(s, 'You helped your spouse\'s family: −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
      else { hurt(s, -3); log(s, 'You refused your in-laws and the house was cold for a season: −3 health.', 'n'); }
    }
  });
  E('nSchoolmaster', {
    cooldown: 15,
    weight: function (s) { return s.kids.some(function (k) { return k.age >= 7 && k.age < 15; }) ? 4 : 0; },
    make: function (s) { var k = pick(s.kids.filter(function (x) { return x.age >= 7 && x.age < 15; })), c = esc(s, 14); return mk('A schoolmaster in town', 'A schoolmaster has opened a school in the district and will take ' + k.name + ' for a fee.', { id: k.id, name: k.name, c: c }, [
      O('send', 'Send ' + k.name, '−' + c + ' gold, a lesson learned', afford(s, c)), O('no', 'Keep ' + (k.sex === 'f' ? 'her' : 'him') + ' at home', 'Nothing')]); },
    resolve: function (s, i, d) {
      var k = kidById(s, d.id);
      if (key(d, i) === 'send' && k) { pay(s, d.c); var t = s.p.trade; k.lv[t] = Math.max(k.lv[t] || 0, Math.min(2, (k.lv[t] || 0) + 1)); k.apt = k.apt || t; log(s, d.name + ' went to school: −' + d.c + ' gold.', 'good'); }
      else log(s, d.name + ' stayed at home.', 'n');
    }
  });
  E('nLabourShortage', {
    cooldown: 60,
    weight: function (s) { var d = H.dy(s); return d >= 1355 && d <= 1380 ? 8 : 0; },
    make: function () { return mk('Hands are scarce', 'After the plague there are fewer workers than work. Those who survived can name their price.', {}, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s) { var g = esc(s, rint(18, 30)); s.gold += g; log(s, 'Labour was scarce after the plague and wages rose: +' + g + ' gold.', 'good'); }
  });
  E('nRoyalVisit', {
    cooldown: 40,
    weight: function (s) { return s.rank >= 2 ? 3 : 0; },
    make: function (s) { var c = esc(s, 60); return mk('The king passes through', 'The royal progress will pass near your house. A host who feeds the court is remembered, and billed accordingly.', { c: c }, [
      O('host', 'Host the court', '−' + c + ' gold, +12 prestige', afford(s, c)), O('greet', 'Greet the king on the road', '+3 prestige'), O('hide', 'Stay at home', 'Nothing')]); },
    resolve: function (s, i, d) {
      var k = key(d, i), p;
      if (k === 'host') { pay(s, d.c); p = addPres(s, 12); log(s, 'You hosted the king\'s court: −' + d.c + ' gold, +' + p + ' prestige.', 'milestone'); }
      else if (k === 'greet') { p = addPres(s, 3); log(s, 'You greeted the king on the road: +' + p + ' prestige.', 'good'); }
      else log(s, 'You let the king\'s progress pass you by.', 'n');
    }
  });
  E('nBard', {
    cooldown: 25,
    weight: function (s) { return s.prestige >= 40 ? 3 : 0; },
    make: function (s) { var c = esc(s, 18); return mk('A bard at your door', 'A travelling bard offers to make a song about your house, sung in every tavern in the district, for a fee.', { c: c }, [
      O('pay', 'Commission the song', '−' + c + ' gold, +5 prestige', afford(s, c)), O('no', 'Send him on', 'Nothing')]); },
    resolve: function (s, i, d) {
      if (key(d, i) === 'pay') { pay(s, d.c); var p = addPres(s, 5); log(s, 'A bard made a song about House ' + s.house + ': −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
      else log(s, 'You sent the bard on his way.', 'n');
    }
  });
  E('nTwins', {
    cooldown: 30,
    weight: function (s) { return s.spouse && probChildOk(s) ? 2 : 0; },
    make: function () { return mk('Twins!', 'Your spouse gives birth to twins. The whole district talks of it.', {}, [{ k: 'ok', r: 'Continue' }]); },
    resolve: function (s) {
      for (var n = 0; n < 2 && s.kids.length < H.houseOf(s).kids; n++) {
        var sex = chance(0.5) ? 'm' : 'f';
        s.kids.push({ id: s.nextId++, name: H.newName(sex, H.familyNames(s)), sex: sex, age: 0, apt: pick(tradesNow(s)), traits: H.inheritTraits(s.p.traits, s.spouse.traits), gen: H.inheritGenome(s.p.gen, s.spouse.gen), lv: {}, destiny: null, spouse: null });
      }
      var p = addPres(s, 4); log(s, 'Twins were born to your house: +' + p + ' prestige.', 'good');
    }
  });
  function probChildOk(s) { return s.p.age < 40 && s.kids.length < H.houseOf(s).kids - 1; }
  E('nGuildCharter', {
    cooldown: 25,
    weight: function (s) { return s.guild ? 4 : 0; },
    make: function (s) { var c = esc(s, 22); return mk('The guild asks you to speak', 'The guild is petitioning the town for new privileges and wants a respected member to speak for them.', { c: c }, [
      O('speak', 'Speak for the guild', '−' + c + ' gold in robes and fees, +5 prestige', afford(s, c)), O('quiet', 'Send a letter instead', '+1 prestige')]); },
    resolve: function (s, i, d) {
      if (key(d, i) === 'speak') { pay(s, d.c); var p = addPres(s, 5); log(s, 'You spoke for the guild before the town: −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
      else { var q = addPres(s, 1); log(s, 'You wrote a letter on the guild\'s behalf: +' + q + ' prestige.', 'n'); }
    }
  });
  E('nCouncilRiot', {
    cooldown: 25,
    weight: function (s) { return s.council ? 4 : 0; },
    make: function (s) { var c = esc(s, 20); return mk('Bread riot in the market', 'A crowd in the market square is angry about the price of grain. The town council looks to you.', { c: c }, [
      O('open', 'Open the town granary', '−' + c + ' gold, +5 prestige', afford(s, c)), O('guard', 'Call the watch', '60% to restore order and +2 prestige; otherwise −4 prestige')]); },
    resolve: function (s, i, d) {
      if (key(d, i) === 'open') { pay(s, d.c); var p = addPres(s, 5); log(s, 'You opened the granary and calmed the crowd: −' + d.c + ' gold, +' + p + ' prestige.', 'good'); }
      else if (chance(0.6)) { var q = addPres(s, 2); log(s, 'The watch restored order in the market: +' + q + ' prestige.', 'good'); }
      else { addPres(s, -4); log(s, 'The watch made matters worse in the market: −4 prestige.', 'bad'); }
    }
  });
  E('nOldWar', {
    cooldown: 50,
    weight: function (s) { return s.p.age >= 45 ? 3 : 0; },
    make: function (s) { return mk('An old comrade', 'A grey-bearded man claims to have known your parent. He has a story to tell, and a favour to ask.', {}, [
      O('hear', 'Hear him out', 'A lesson from the past'), O('send', 'Send him away', 'Nothing')]); },
    resolve: function (s, i) {
      if (key({ keys: ['hear', 'send'] }, i) === 'hear') { H.gainXp(s, s.p.trade, 1); hurt(s, 3); log(s, 'An old comrade told you what your parent never did, and you came away wiser and calmer: +3 health.', 'good'); }
      else log(s, 'You sent an old comrade away.', 'n');
    }
  });

  H.eventCount = Object.keys(EV).length;
})(typeof window !== 'undefined' ? window : globalThis);

/* Heirs of Aldermere: the realm. Counties, titles, court, armies, wars and the crown.
   Needs data.js, core.js and events.js. Plugs into the game through H.hooks. */
(function (root) {
  'use strict';
  var H = root.Heirs;
  var rint = H.rint, pick = H.pick, chance = H.chance, clamp = H.clamp, log = H.log, addPres = H.addPres, hurt = H.hurt, lc = H.lc, plural = H.plural;
  var EV = H.EVENTS, DO = H.DO;

  /* ---------- the map: 19 provinces in four kingdoms ---------- */
  H.KINGDOMS = {
    crown:     { name: 'The Crown of Aldermere', short: 'the Crown', str: 13, bias: null, text: 'The royal house of Aldermere. Its counties are held by great lords.' },
    valdrenne: { name: 'Valdrenne', short: 'Valdrenne', str: 14, bias: 'H', text: 'An old feudal kingdom to the east, proud of its heavy horse.' },
    korvath:   { name: 'Korvath', short: 'Korvath', str: 14, bias: 'F', text: 'Mountain clans of the north. Hard men who fight on foot in tight ranks.' },
    ostmar:    { name: 'Ostmar', short: 'Ostmar', str: 9, bias: 'B', text: 'A league of rich sea towns in the south, with more silver than soldiers, and many bowmen.' }
  };
  H.KINGDOM_ORDER = ['crown', 'valdrenne', 'korvath', 'ostmar'];
  var RAW = [
    ['hollowmark', 'Hollowmark', 'crown', 22, 62, 30, 1.0], ['fenmoor', 'Fenmoor', 'crown', 12, 44, 28, 0.9], ['stoneshire', 'Stoneshire', 'crown', 40, 50, 55, 1.0],
    ['blackhill', 'Blackhill', 'crown', 26, 30, 38, 1.1], ['merrowdale', 'Merrowdale', 'crown', 46, 76, 70, 1.0], ['greywater', 'Greywater', 'crown', 60, 62, 45, 1.0],
    ['eastwold', 'Eastwold', 'crown', 62, 40, 50, 1.1], ['highmarch', 'The Highcrest March', 'crown', 44, 24, 90, 1.3],
    ['vessen', 'Vessen', 'korvath', 12, 14, 28, 1.0], ['skarn', 'Skarn', 'korvath', 30, 8, 35, 1.1], ['hrimdal', 'Hrimdal', 'korvath', 52, 7, 32, 1.1], ['korth', 'Korth', 'korvath', 74, 12, 60, 1.3],
    ['vael', 'Vael', 'valdrenne', 82, 34, 55, 1.1], ['orsin', 'Orsin', 'valdrenne', 100, 26, 80, 1.3], ['carrow', 'Carrow', 'valdrenne', 94, 50, 50, 1.0], ['dunmere', 'Dunmere', 'valdrenne', 80, 62, 45, 1.0],
    ['lisse', 'Lisse', 'ostmar', 24, 87, 60, 0.9], ['ostmar', 'Ostmar', 'ostmar', 54, 88, 95, 1.1], ['sarn', 'Sarn', 'ostmar', 82, 84, 70, 0.9]
  ];
  var PAIRS = ('hollowmark-fenmoor hollowmark-stoneshire hollowmark-merrowdale fenmoor-blackhill fenmoor-stoneshire stoneshire-blackhill stoneshire-highmarch stoneshire-eastwold stoneshire-merrowdale ' +
    'stoneshire-greywater greywater-merrowdale greywater-eastwold blackhill-highmarch highmarch-eastwold blackhill-vessen blackhill-skarn highmarch-skarn highmarch-hrimdal eastwold-hrimdal eastwold-korth ' +
    'vessen-skarn skarn-hrimdal hrimdal-korth eastwold-vael greywater-vael greywater-dunmere vael-orsin vael-carrow vael-korth orsin-carrow carrow-dunmere hollowmark-lisse merrowdale-lisse merrowdale-ostmar ' +
    'greywater-ostmar ostmar-lisse ostmar-sarn sarn-dunmere').split(' ');
  H.PROV = {}; H.PROV_ORDER = [];
  RAW.forEach(function (r) { H.PROV[r[0]] = { id: r[0], name: r[1], realm: r[2], x: r[3], y: r[4], tax: r[5], def: r[6], adj: [] }; H.PROV_ORDER.push(r[0]); });
  PAIRS.forEach(function (pr) { var a = pr.split('-'); H.PROV[a[0]].adj.push(a[1]); H.PROV[a[1]].adj.push(a[0]); });
  H.PROV_ORDER.forEach(function (id) { H.PROV[id].home = H.PROV[id].realm === 'crown'; });

  H.TITLES = [
    { m: 'Lord', f: 'Lady', fiefs: 0, pres: 0, cost: 0, army: 0, gain: 0, up: 0, yearly: 0, cap: 1, text: 'A noble of the realm with no county of your own.' },
    { m: 'Baron', f: 'Baroness', year: 0, fiefs: 1, pres: 900, cost: 600, army: 3, gain: 30, up: 8, yearly: 1, cap: 2, text: 'You hold a county of the crown by right. You may keep a small court and raise two counties.' },
    { m: 'Earl', f: 'Countess', year: 1415, fiefs: 2, pres: 2200, cost: 1600, army: 5, gain: 70, up: 20, yearly: 2, cap: 4, text: 'The greatest lords answer to you. You may hold four counties of the crown.' },
    { m: 'Duke', f: 'Duchess', year: 1500, fiefs: 4, pres: 4200, cost: 3800, army: 9, gain: 140, up: 50, yearly: 4, cap: 6, text: 'Only the crown stands above you. You may hold six counties, and you may claim the throne.' },
    { m: 'King', f: 'Queen', fiefs: 0, pres: 0, cost: 0, army: 0, gain: 400, up: 120, yearly: 8, cap: 8, text: 'You wear the crown of Aldermere. Its other counties are held by your vassals.' }
  ];
  H.COURT = {
    chancellor: { name: 'Chancellor', cost: 80, wage: 10, text: 'Gathers the taxes: +12% on all county income.' },
    marshal:    { name: 'Marshal', cost: 80, wage: 10, text: 'Commands in the field: better odds in battle, sharper scouts and fewer wounds.' },
    treasurer:  { name: 'Treasurer', cost: 80, wage: 10, text: 'Keeps the books: army upkeep is a quarter lower.' },
    bishop:     { name: 'Bishop', cost: 80, wage: 10, text: 'Blesses your rule: +1 prestige a year, and conquered lands settle faster.' }
  };
  H.COURT_ORDER = ['chancellor', 'marshal', 'treasurer', 'bishop'];
  H.TACTICS = {
    F: { name: 'Shield wall', text: 'Pikes and shields hold the line. Best against heavy horse, weak against archers.' },
    H: { name: 'Cavalry charge', text: 'Heavy horse ride them down. Best against archers, weak against pikes.' },
    B: { name: 'Archers on the ridge', text: 'Arrows from high ground. Best against men on foot, weak against horse.' }
  };
  var BEATS = { F: 'H', H: 'B', B: 'F' };
  var STANCE_WORD = { F: 'heavy pikes and shields', H: 'heavy horse', B: 'bowmen' };

  /* ---------- state ---------- */
  function newRealm() {
    return { title: 0, king: false, army: 0, court: { chancellor: null, marshal: null, treasurer: null, bishop: null }, gov: {}, war: null, truce: {}, owner: {}, since: {}, vas: {}, conq: 0, won: 0, lost: 0, annexed: [] };
  }
  function fixRealm(o) {
    var d = newRealm();
    Object.keys(d).forEach(function (k) { if (o.realm[k] === undefined) o.realm[k] = d[k]; });
    H.COURT_ORDER.forEach(function (k) { if (o.realm.court[k] === undefined) o.realm.court[k] = null; });
  }
  function R(s) { if (!s.realm) s.realm = newRealm(); return s.realm; }
  function sc(s, v) { return Math.max(1, Math.round(v * H.eraOf(s).prices)); }
  function tx(s, P) { return sc(s, P.tax * 0.7); }
  function adminCap(s) { return R(s).king ? 12 : 3 + 2 * R(s).title; }
  function ownerOf(s, id) { return R(s).owner[id] || H.PROV[id].realm; }
  function mine(s) { return H.PROV_ORDER.filter(function (id) { return ownerOf(s, id) === 'me'; }); }
  function homeMine(s) { return mine(s).filter(function (id) { return H.PROV[id].home; }); }
  function realmFiefs(s) { return mine(s).length; }
  function title(s) { return H.TITLES[R(s).title]; }
  function titleName(s, i) { var n=i===undefined?R(s).title:i,t=H.TITLES[n],name=s.p.sex==='f'?t.f:t.m;return n===4&&s.geography&&H.geo?name+' of '+H.geo.countryName(s.geography):name; }
  function capFor(s) { return H.TITLES[R(s).title].cap; }
  function maxBanners(s) { var home = homeMine(s).length; return 3 + 2 * home + Math.floor((realmFiefs(s) - home) / 2) + 2 * R(s).title; }
  function court(s, role) { return R(s).court[role]; }
  function has(s, role) { return !!court(s, role); }
  function truced(s, foe) { return (R(s).truce[foe] || 0) > s.year || !!(H.globalPower&&H.globalPower.hasTreaty(s,foe)) || !!(H.beta&&H.beta.homeConflict(s)) || !!(H.conquest&&H.conquest.occupied&&H.conquest.occupied(s)); }
  function vassalProvs(s) { return R(s).king ? H.PROV_ORDER.filter(function (id) { return H.PROV[id].home && ownerOf(s, id) === 'crown'; }) : []; }
  function frontier(s) { return mine(s).concat(vassalProvs(s)); }
  function realmOwned(s, kingdom) { return H.PROV_ORDER.filter(function (id) { return ownerOf(s, id) === kingdom; }); }
  function govKid(s, id) {
    var kid = R(s).gov[id]; if (!kid) return null;
    return s.kids.filter(function (k) { return k.id === kid && k.age >= H.ADULT_AGE; })[0] || null;
  }
  function kidsFree(s) {
    var used = Object.keys(R(s).gov).map(function (k) { return R(s).gov[k]; });
    return s.kids.filter(function (k) { return k.age >= H.ADULT_AGE && (!k.destiny || k.destiny === 'studium') && !k.role && !(k.destiny === 'studium' && k.studyEnd) && used.indexOf(k.id) < 0; });
  }

  /* ---------- money ---------- */
  function provTax(s, id) {
    var P = H.PROV[id], rl = R(s), v = tx(s, P);
    if (has(s, 'chancellor')) v *= 1.12;
    if (govKid(s, id)) v *= 1.25;
    var yrs = rl.since[id] !== undefined ? s.year - rl.since[id] : 99, span = has(s, 'bishop') ? 10 : 15;
    if (yrs < span) v *= 0.5;
    return Math.round(v);
  }
  function vassalDues(s) {
    var rl = R(s), tot = 0;
    vassalProvs(s).forEach(function (id) { if ((rl.vas[id] === undefined ? 55 : rl.vas[id]) >= 20) tot += tx(s, H.PROV[id]) * 0.3; });
    return Math.round(tot);
  }
  function armyUpkeep(s) { var rl = R(s); return Math.round(rl.army * sc(s, 5) * (rl.war ? 1.5 : 1) * (has(s, 'treasurer') ? 0.75 : 1)); }
  function garrison(s) { return mine(s).filter(function (id) { return !H.PROV[id].home; }).length * sc(s, 8); }
  function courtCost(s) { var n = 0; H.COURT_ORDER.forEach(function (r) { if (has(s, r)) n += sc(s, H.COURT[r].wage); }); return n + sc(s, title(s).up) + garrison(s); }
  function realmIncome(s) {
    if(H.politics&&!H.politics.allowsFeudal(s))return 0;
    var l = mine(s).map(function (id) { return provTax(s, id); }).sort(function (a, b) { return b - a; }), cap = adminCap(s), t = 0;
    l.forEach(function (v, i) { t += i < cap ? v : Math.round(v * 0.5); });
    return t + vassalDues(s);
  }
  function realmNet(s) {
    if(H.politics&&!H.politics.allowsFeudal(s))return 0;
    var rl = R(s);
    if (!rl.title && !mine(s).length && !rl.army) return 0;
    return realmIncome(s) - armyUpkeep(s) - courtCost(s);
  }

  /* ---------- war maths ---------- */
  function foeBase(s, foe, provId) {
    var K = H.KINGDOMS[foe], lost = 0, W = R(s).war;
    H.PROV_ORDER.forEach(function (id) { if (H.PROV[id].realm === foe && ownerOf(s, id) !== foe) lost++; });
    var v = K.str * (1 + 0.1 * H.eraIdx(H.dy(s))) * (1 - 0.06 * Math.min(lost, 5)) * H.PROV[provId].def * (1 - 0.05 * Math.min(3, (W && W.weak) || 0));
    return Math.max(2, v);
  }
  function allied(s) { var n = 0; s.rivals.forEach(function (rv) { if (rv.rel >= 2) n += rv.pact ? 2 : 1; }); return Math.min(4, n + (H.dipAllies ? H.dipAllies(s) : 0)); }
  function force(s) { return (R(s).army + (R(s).army ? allied(s) : 0)) * (1 + (has(s, 'marshal') ? 0.1 : 0) + (H.kidRole && H.kidRole(s, 'general') ? 0.08 : 0)); }
  function ratio(s, foe, provId, def) { return force(s) / (foeBase(s, foe, provId) * (def ? 1.05 : 1)); }
  function baseOdds(rt) { return clamp(0.5 + 0.35 * (rt - 1), 0.12, 0.88); }
  function oddsWord(rt) { return rt >= 1.6 ? 'You are far stronger' : rt >= 1.15 ? 'You are stronger' : rt >= 0.85 ? 'An even fight' : rt >= 0.55 ? 'They are stronger' : 'They are far stronger'; }
  function needFor(foe, provId) { return foe === 'crown' ? 4 : H.PROV[provId].def >= 1.2 ? 4 : 3; }
  function warText(s) {
    var W = R(s).war; if (!W) return '';
    var P = H.PROV[W.prov];
    return (W.def ? 'Defending ' : W.foe === 'crown' ? 'Claiming the crown at ' : 'Besieging ') + P.name + ' against ' + H.KINGDOMS[W.foe].short + ' · progress ' + Math.max(0, W.prog) + ' of ' + W.need + (W.prog < 0 ? ' (losing ground)' : '');
  }

  /* ---------- the year ---------- */
  function yearTick(s) {
    if(H.politics&&!H.politics.allowsFeudal(s))return;
    var rl = R(s);
    if (!rl.title && !mine(s).length && !rl.army) return;
    var pr = title(s).yearly + Math.floor(realmFiefs(s) / 2) + (has(s, 'bishop') ? 1 : 0);
    if (pr) addPres(s, pr);
    /* governors who died or left */
    Object.keys(rl.gov).forEach(function (id) { if (!govKid(s, id)) delete rl.gov[id]; });
    /* counsellors */
    H.COURT_ORDER.forEach(function (role) {
      var c = rl.court[role]; if (!c) return;
      c.loy = clamp(c.loy + rint(-4, 2) - (rl.war && rl.war.prog < 0 ? 2 : 0), 0, 100);
    });
    /* vassals */
    vassalProvs(s).forEach(function (id) { var v = rl.vas[id] === undefined ? 55 : rl.vas[id]; rl.vas[id] = clamp(v + rint(-5, 2) + (has(s, 'bishop') ? 1 : 0), 0, 100); });
    /* a long war wears everyone out */
    if (rl.war) {
      rl.war.years++;
      if (rl.war.years >= 7) endWar(s, 'tired');
    }
    if (rl.army > maxBanners(s)) { var drop = rl.army - maxBanners(s); rl.army = maxBanners(s); log(s, drop + ' banner' + (drop > 1 ? 's' : '') + ' went home: the house can no longer feed them.', 'n'); }
  }

  /* ---------- war: ending it ---------- */
  function endWar(s, how) {
    var rl = R(s), W = rl.war; if (!W) return;
    var P = H.PROV[W.prov], K = H.KINGDOMS[W.foe], g;
    rl.war = null;
    if (how === 'tired') {
      rl.truce[W.foe] = s.year + 5;
      log(s, 'After seven hard years the war with ' + K.short + ' ended in a tired peace. Nothing was won or lost.', 'n');
    } else if (how === 'peace') {
      rl.truce[W.foe] = s.year + 5;
      if (W.prog < 0) { addPres(s, -4); log(s, 'You sued for peace with ' + K.short + ' from a weak hand: −4 prestige.', 'bad'); } else log(s, 'You made peace with ' + K.short + ' and brought the army home.', 'n');
    } else if (how === 'won') {
      if (W.def) {
        rl.truce[W.foe] = s.year + 8; g = addPres(s, 15);
        log(s, 'You threw ' + K.short + ' back from ' + P.name + ': +' + g + ' prestige.', 'milestone');
      } else if (W.foe === 'crown') {
        becomeKing(s);
      } else {
        rl.owner[W.prov] = 'me'; rl.since[W.prov] = s.year; rl.conq++; rl.truce[W.foe] = s.year + 10;
        g = addPres(s, 15 + Math.round(P.tax / 5));
        log(s, 'You took ' + P.name + ' from ' + K.short + ': +' + g + ' prestige, and a new county to hold. A garrison will cost ' + sc(s, 8) + ' gold a year.', 'milestone');
        if (!realmOwned(s, W.foe).length && rl.annexed.indexOf(W.foe) < 0) {
          rl.annexed.push(W.foe); g = addPres(s, 150);
          log(s, K.name + ' is no more. Every province of it is yours: +' + g + ' prestige.', 'milestone');
          if (H.conquest && H.conquest.annexedKingdom) H.conquest.annexedKingdom(s, W.foe);
        }
      }
    } else if (how === 'lost') {
      if (W.def) {
        rl.owner[W.prov] = W.foe; delete rl.gov[W.prov]; delete rl.since[W.prov];
        rl.truce[W.foe] = s.year + 6; addPres(s, -20);
        log(s, K.short + ' took ' + P.name + ' from you: −20 prestige.', 'bad');
      } else if (W.foe === 'crown') {
        rl.truce.crown = s.year + 15; addPres(s, -40);
        log(s, 'Your claim to the throne failed at ' + P.name + '. The crown will not forgive it: −40 prestige.', 'bad');
      } else {
        var t = Math.min(s.gold, sc(s, 60) + Math.round(s.gold * 0.1)); s.gold -= t; rl.truce[W.foe] = s.year + 6; addPres(s, -10);
        log(s, 'You were beaten at ' + P.name + ' and paid ' + K.short + ' ' + t + ' gold for peace: −10 prestige.', 'bad');
      }
    }
  }
  function becomeKing(s) {
    var rl = R(s), g;
    if(H.politics&&!H.politics.allowsFeudal(s))return;
    if(H.conquest&&H.conquest.occupied&&H.conquest.occupied(s))return;
    rl.king = true; rl.title = 4; rl.owner.highmarch = 'me'; rl.since.highmarch = s.year - 20;
    H.PROV_ORDER.forEach(function (id) { if (H.PROV[id].home && ownerOf(s, id) === 'crown') rl.vas[id] = 55; });
    g = addPres(s, H.TITLES[4].gain);
    log(s, 'The old dynasty fell. You were crowned ' + (s.p.sex === 'f' ? 'queen' : 'king') + ' of '+(s.geography&&H.geo?H.geo.countryName(s.geography):'Aldermere')+' at '+H.PROV.highmarch.name+': +' + g + ' prestige. Its counties are now held by your vassals.', 'milestone');
    H.notice(s, { type: 'story', pic: 'crown', title: 'The crown of '+(s.geography&&H.geo?H.geo.countryName(s.geography):'Aldermere'), text: 'The old dynasty has fallen. At '+H.PROV.highmarch.name+', before the lords of the realm, ' + s.p.name + ' of House ' + s.house + ' is crowned ' + (s.p.sex === 'f' ? 'queen' : 'king') + '. The counties of the crown now answer to you.' });
  }
  function checkWar(s) {
    var rl = R(s), W = rl.war; if (!W) return;
    if (W.prog >= W.need) endWar(s, 'won');
    else if (W.prog <= -2 || rl.army <= 0) endWar(s, 'lost');
  }
  function lose(s, n) { var rl = R(s); n = Math.min(n, rl.army); rl.army -= n; return n; }

  /* ---------- battles ---------- */
  function battleEvent(s) {
    var rl = R(s), W = rl.war, P = H.PROV[W.prov], K = H.KINGDOMS[W.foe];
    var bias = K.bias, stance = bias && chance(0.55) ? bias : pick(['F', 'H', 'B']);
    var acc = Math.min(0.95, (has(s, 'marshal') ? 0.9 : 0.6) + (H.dipSpy ? H.dipSpy(s, W.foe) : 0)), guess = chance(acc) ? stance : pick(['F', 'H', 'B'].filter(function (x) { return x !== stance; }));
    var them = Math.round(foeBase(s, W.foe, W.prov) * (W.def ? 1.05 : 1)), rt = ratio(s, W.foe, W.prov, W.def);
    var opts = ['F', 'H', 'B'].map(function (t) { return { k: t, r: H.TACTICS[t].name, d: H.TACTICS[t].text }; });
    opts.push({ k: 'hold', r: 'Hold the camp', d: 'Decline battle. Nothing is gained or lost, and the season is spent' });
    var e = { title: 'The armies meet at ' + P.name, text: 'Your ' + plural(rl.army, 'banner') + (allied(s) ? ' and ' + plural(allied(s), 'allied levy', 'allied levies') : '') + ' face about ' + them + ' of ' + K.short + '. ' + oddsWord(rt) + '. ' + (has(s, 'marshal') ? 'Your marshal\'s scouts' : 'Your scouts') +
      ' say the enemy van is ' + STANCE_WORD[guess] + (acc < 0.8 ? ', though they are not sure' : '') + '. How do you array the host?',
      data: { stance: stance, guess: guess, rt: Math.round(rt * 100) / 100, keys: opts.map(function (o) { return o.k; }) }, options: opts, id: 'war.battle', act: true, pic: 'battle' };
    return e;
  }
  EV['war.battle'] = {
    make: function () { return null; },
    resolve: function (s, i, d) {
      var rl = R(s), W = rl.war, k = d.keys[i];
      if (!W) return;
      var P = H.PROV[W.prov];
      if (k === 'hold') { log(s, 'You held the camp and the enemy did the same.', 'n'); return; }
      var p = baseOdds(ratio(s, W.foe, W.prov, W.def));
      if (BEATS[k] === d.stance) p += 0.18; else if (BEATS[d.stance] === k) p -= 0.15;
      if (has(s, 'marshal')) p += 0.05;
      if (H.kidRole && H.kidRole(s, 'general')) p += 0.03;
      if (W.def) p += 0.05;
      p = clamp(p, 0.05, 0.92);
      var counter = BEATS[k] === d.stance ? ' Your ' + lc(H.TACTICS[k].name) + ' met exactly the right foe.' : BEATS[d.stance] === k ? ' They had the answer to your ' + lc(H.TACTICS[k].name) + '.' : '';
      if (chance(p)) {
        var lost = lose(s, Math.round(rl.army * 0.14 + H.r() * 1.0)), loot = sc(s, rint(10, 25)), gp = addPres(s, 1);
        s.gold += loot; W.prog++; rl.won++;
        log(s, 'You won the field at ' + P.name + '.' + counter + (lost ? ' ' + plural(lost, 'banner') + ' lost.' : '') + ' Plunder: +' + loot + ' gold, +' + gp + ' prestige.', 'good');
      } else {
        var lost2 = lose(s, Math.max(1, Math.round(rl.army * 0.3)));
        W.prog--;
        log(s, 'You were beaten at ' + P.name + '.' + counter + ' ' + plural(lost2, 'banner') + ' lost.', 'bad');
      }
      if (chance(0.06 - (has(s, 'marshal') ? 0.03 : 0))) { hurt(s, -8); log(s, 'You were wounded in the press of battle: −8 health.', 'bad'); }
      checkWar(s);
    }
  };

  /* ---------- actions ---------- */
  function addActions(s, A) {
    if(H.politics&&!H.politics.allowsFeudal(s))return;
    var rl = R(s), T = title(s), era = H.eraOf(s);
    if (s.rank < 3 && !rl.title && !mine(s).length) return;
    var locked = s.rank < 4 && !rl.title && !mine(s).length;
    var lockWhy = 'Needs rank: Noble';

    /* counties */
    var home = homeMine(s), capNow = capFor(s);
    var cs = H.PROV_ORDER.filter(function (id) { var P = H.PROV[id]; return P.home && ownerOf(s, id) === 'crown' && id !== 'highmarch' && !rl.king; }).map(function (id) {
      var P = H.PROV[id], c = sc(s, P.tax * 13), full = home.length >= capNow;
      return { arg: id, name: P.name, det: full ? 'Your title allows ' + plural(capNow, 'county', 'counties') : c + ' gold · about +' + tx(s, P) + ' gold a year · +10 prestige',
        on: !locked && s.rank >= 4 && !full && s.gold >= c, why: full ? 'Your title allows only ' + plural(capNow, 'county', 'counties') : 'You need ' + (c - s.gold) + ' more gold' };
    });
    if (!rl.king) A('fief', 'Crown', 'Take a county', locked ? lockWhy : 'Buy a county of the crown: it pays tax every year', cs.some(function (o) { return o.on; }), locked ? lockWhy : (cs.length ? (home.length >= capNow ? 'Your title allows only ' + plural(capNow, 'county', 'counties') : 'No gold for a county yet') : 'No county is for sale'),
      { choice: cs, title: 'Which county do you take?', intro: 'The crown sells counties to nobles it needs. Each pays tax every year and lets you raise more banners. A better title lets you hold more of them. A county will be lost if you cannot defend it.' });
    if (locked) return;

    /* titles */
    if (rl.title < 3) {
      var nt = H.TITLES[rl.title + 1], c1 = sc(s, nt.cost), need = [];
      if (realmFiefs(s) < nt.fiefs) need.push(plural(nt.fiefs, 'county', 'counties'));
      if (s.prestige < nt.pres) need.push(nt.pres + ' prestige');
      if (H.dy(s) < (nt.year || 0)) need.push('the year ' + H.whenText(s, nt.year));
      if (rl.army < nt.army) need.push(plural(nt.army, 'banner'));
      A('title', 'Crown', 'Become ' + (nt.m === 'Earl' ? 'an ' : 'a ') + titleName(s, rl.title + 1), need.length ? 'Needs ' + need.join(', ') : c1 + ' gold · +' + nt.gain + ' prestige · +' + sc(s, nt.up) + ' gold a year in court costs', !need.length && s.gold >= c1,
        need.length ? 'Needs ' + need.join(', ') : 'You need ' + (c1 - s.gold) + ' more gold');
    }

    /* army */
    if (rl.title >= 0) {
      var mx = maxBanners(s), cost = sc(s, 60), up = sc(s, 5), room = mx - rl.army, ao = [];
      ao.push({ arg: 'raise:1', name: 'Raise a banner', det: cost + ' gold · +' + up + ' a year to keep · ' + rl.army + ' of ' + mx, on: room >= 1 && s.gold >= cost, why: room < 1 ? 'The house can feed no more than ' + mx : 'You need ' + (cost - s.gold) + ' more gold' });
      ao.push({ arg: 'raise:3', name: 'Raise three banners', det: cost * 3 + ' gold · +' + up * 3 + ' a year to keep', on: room >= 3 && s.gold >= cost * 3, why: room < 3 ? 'The house can feed no more than ' + mx : 'You need ' + (cost * 3 - s.gold) + ' more gold' });
      ao.push({ arg: 'disband:1', name: 'Disband a banner', det: 'Saves ' + up + ' gold a year', on: rl.army >= 1 && !rl.war, why: rl.war ? 'Not in the middle of a war' : 'You have no banners' });
      A('army', 'Crown', 'Raise banners', rl.army + ' of ' + mx + ' banners · ' + armyUpkeep(s) + ' gold a year', ao.some(function (o) { return o.on; }), 'No gold for banners, or no room',
        { choice: ao, title: 'Your banners', intro: 'A banner is a company of men-at-arms. Your county lands, your title and your rank decide how many you can feed. Banners are lost in battle and cost upkeep every year, half as much again in war.' });
    }

    /* court */
    if (rl.title >= 1) {
      var co = [];
      H.COURT_ORDER.forEach(function (r) {
        var C = H.COURT[r], c = rl.court[r], cc = sc(s, C.cost);
        if (!c) co.push({ arg: 'appoint:' + r, name: 'Appoint a ' + lc(C.name), det: cc + ' gold, then ' + sc(s, C.wage) + ' a year', note: C.text, on: s.gold >= cc, why: 'You need ' + (cc - s.gold) + ' more gold' });
        else {
          co.push({ arg: 'reward:' + r, name: 'Reward ' + c.name + ', your ' + lc(C.name), det: sc(s, 40) + ' gold · loyalty ' + c.loy + ' of 100', note: 'A gift keeps a counsellor loyal. At low loyalty they plot against you.', on: s.gold >= sc(s, 40), why: 'You need ' + (sc(s, 40) - s.gold) + ' more gold' });
          co.push({ arg: 'dismiss:' + r, name: 'Dismiss ' + c.name, det: 'Saves ' + sc(s, C.wage) + ' gold a year', on: true, why: '' });
        }
      });
      A('court', 'Crown', 'Your court', H.COURT_ORDER.filter(function (r) { return has(s, r); }).length + ' of 4 counsellors', co.some(function (o) { return o.on; }), 'Nothing to do at court', { choice: co, title: 'Your court', intro: 'Four counsellors can serve you. Each helps in one way and costs a wage every year. Keep them loyal or they will plot.' });
    }

    /* governors */
    var gl = [];
    mine(s).forEach(function (id) {
      var gk = govKid(s, id), P = H.PROV[id];
      if (gk) gl.push({ arg: 'recall:' + id, name: 'Recall ' + gk.name + ' from ' + P.name, det: 'The county loses its governor', on: true, why: '' });
      else { var f = kidsFree(s)[0]; gl.push({ arg: 'send:' + id, name: f ? 'Send ' + f.name + ' to govern ' + P.name : 'Govern ' + P.name, det: f ? '+25% tax in ' + P.name : 'No grown child is free', on: !!f, why: 'No grown child is free' }); }
    });
    if (gl.length) A('governor', 'Crown', 'Appoint a governor', 'A grown child can run a county for you', gl.some(function (o) { return o.on; }), 'No grown child is free', { choice: gl, title: 'Who governs?', intro: 'A governor of your own blood raises the county\'s tax by a quarter. They stay governor until they die or you recall them, and can still be your heir.' });

    /* war */
    if (rl.war) {
      var W = rl.war, P2 = H.PROV[W.prov], rt = ratio(s, W.foe, W.prov, W.def), sg = clamp(0.4 + 0.25 * (rt - 1), 0.15, 0.85), sup = sc(s, 25);
      var wo = [
        { arg: 'battle', name: 'Give battle', det: 'Choose your array. ' + oddsWord(rt) + '. Win to gain ground, lose to lose it', on: rl.army >= 1, why: 'You have no banners' },
        { arg: 'siege', name: 'Lay siege', det: sup + ' gold in supplies · ' + Math.round(sg * 100) + '% to gain ground, and a risk of fever in camp', on: rl.army >= 1 && s.gold >= sup, why: 'You need ' + (sup - s.gold) + ' more gold for supplies' },
        { arg: 'raid', name: 'Raid the countryside', det: 'Plunder about ' + sc(s, 40) + ' gold and weaken the foe a little. Some risk to a banner', on: rl.army >= 1 && !W.def, why: 'You are defending, not raiding' },
        { arg: 'peace', name: 'Sue for peace', det: W.prog < 0 ? 'End the war. −4 prestige from a weak hand' : 'End the war with nothing gained or lost', on: true, why: '' }
      ];
      A('campaign', 'Crown', 'Wage the war', warText(s), wo.some(function (o) { return o.on; }), 'Nothing you can do', { choice: wo, title: 'The war for ' + P2.name, intro: warText(s) + '. Each season of campaigning uses one action. A war that drags on for seven years ends in a tired peace.' });
    } else if (rl.title >= 1) {
      var fr = frontier(s), tg = [];
      H.PROV_ORDER.forEach(function (id) {
        var P = H.PROV[id], ow = ownerOf(s, id);
        if (ow === 'me' || ow === 'crown' || !H.KINGDOMS[ow]) return;
        if (!P.adj.some(function (q) { return fr.indexOf(q) >= 0; })) return;
        var rt = ratio(s, ow, id, false), trc = truced(s, ow), few = rl.army < 2;
        tg.push({ arg: id, name: P.name + ' · ' + H.KINGDOMS[ow].short, det: oddsWord(rt) + ' · worth about ' + tx(s, P) + ' gold a year' + (P.def >= 1.2 ? ' · well fortified' : ''), note: 'Needs ' + needFor(ow, id) + ' victories to take. Your army is ' + rl.army + ' banners against about ' + Math.round(foeBase(s, ow, id)) + '.',
          on: !trc && !few, why: trc ? 'A truce holds until ' + R(s).truce[ow] : 'You need at least two banners' });
      });
      A('war', 'Crown', 'Declare war', tg.length ? 'Take a province from a neighbour' : 'No foreign province lies on your border', tg.some(function (o) { return o.on; }), tg.length ? 'A truce holds, or you lack banners' : 'No foreign province lies on your border',
        { choice: tg, title: 'Which province do you march on?', intro: 'You may attack any province that borders your lands. Victory gives you the county and a share of the spoils. Defeat costs gold and prestige. A war costs half as much again in upkeep.' });
    }

    /* the throne */
    if (rl.title === 3 && !rl.war) {
      var cc2 = sc(s, 1200), need2 = [];
      if (s.prestige < 7000) need2.push('7000 prestige');
      if (rl.army < 14) need2.push('fourteen banners');
      if (H.dy(s) < 1580) need2.push('the year ' + H.whenText(s, 1580));
      if (H.conquest&&H.conquest.occupied&&H.conquest.occupied(s)) need2.push('your country to be free again');
      else if (truced(s, 'crown')) need2.push('the crown\'s truce to end');
      A('claim', 'Crown', 'Claim the throne', need2.length ? 'Needs ' + need2.join(', ') : cc2 + ' gold · war on the crown for '+H.PROV.highmarch.name, !need2.length && s.gold >= cc2, need2.length ? 'Needs ' + need2.join(', ') : 'You need ' + (cc2 - s.gold) + ' more gold');
    }
    if (rl.king) {
      var fe = feastCost(s), fg = feastGain(s);
      A('feast', 'Crown', 'Hold a great court', fe + ' gold · +' + fg + ' prestige · vassals grow loyal', s.gold >= fe, 'You need ' + (fe - s.gold) + ' more gold');
      var tt = vassalProvs(s).reduce(function (a, id) { return a + tx(s, H.PROV[id]) * 0.6; }, 0);
      A('tribute', 'Crown', 'Demand tribute', 'About +' + Math.round(tt) + ' gold · vassals grow restless', true);
    }
  }

  /* ---------- action effects ---------- */
  DO.fief = function (s, id) {
    var P = H.PROV[id], c = sc(s, P.tax * 13), g;
    s.gold -= c; R(s).owner[id] = 'me'; g = addPres(s, 10);
    log(s, 'You bought the county of ' + P.name + ' from the crown for ' + c + ' gold: +' + g + ' prestige.', 'milestone');
  };
  DO.title = function (s) {
    var rl = R(s), nt = H.TITLES[rl.title + 1], c = sc(s, nt.cost), g;
    s.gold -= c; rl.title++; g = addPres(s, nt.gain);
    log(s, 'The crown created you ' + titleName(s) + ': −' + c + ' gold, +' + g + ' prestige.', 'milestone');
  };
  DO.army = function (s, arg) {
    var rl = R(s), a = String(arg).split(':'), n = Number(a[1]), c = sc(s, 60) * n;
    if (a[0] === 'raise') { s.gold -= c; rl.army += n; log(s, 'You raised ' + plural(n, 'banner') + ': −' + c + ' gold. The army is now ' + rl.army + '.', 'n'); }
    else { rl.army = Math.max(0, rl.army - n); log(s, 'You disbanded a banner. The army is now ' + rl.army + '.', 'n'); }
  };
  DO.court = function (s, arg) {
    var rl = R(s), a = String(arg).split(':'), role = a[1], C = H.COURT[role];
    if (a[0] === 'appoint') {
      var sex = chance(0.7) ? 'm' : 'f', nm = H.newName(sex, []), c = sc(s, C.cost);
      s.gold -= c; rl.court[role] = { name: nm, loy: 65, sex: sex, ambitious: chance(0.35) };
      log(s, 'You appointed ' + nm + ' as your ' + lc(C.name) + ': −' + c + ' gold.', 'n');
    } else if (a[0] === 'reward') {
      var rc = sc(s, 40), c2 = rl.court[role]; s.gold -= rc; c2.loy = clamp(c2.loy + 25, 0, 100);
      log(s, 'You rewarded ' + c2.name + ': −' + rc + ' gold. Loyalty is now ' + c2.loy + '.', 'n');
    } else {
      log(s, 'You dismissed ' + rl.court[role].name + ' from the office of ' + lc(C.name) + '.', 'n'); rl.court[role] = null;
    }
  };
  DO.governor = function (s, arg) {
    var rl = R(s), a = String(arg).split(':'), P = H.PROV[a[1]];
    if (a[0] === 'send') { var k = kidsFree(s)[0]; rl.gov[a[1]] = k.id; log(s, 'You sent ' + k.name + ' to govern ' + P.name + ': +25% tax there.', 'good'); }
    else { var gk = govKid(s, a[1]); delete rl.gov[a[1]]; log(s, 'You recalled ' + (gk ? gk.name : 'the governor') + ' from ' + P.name + '.', 'n'); }
  };
  DO.war = function (s, id) {
    var rl = R(s), ow = ownerOf(s, id), P = H.PROV[id];
    rl.war = { foe: ow, prov: id, prog: 0, need: needFor(ow, id), years: 0, def: false, weak: 0 };
    log(s, 'You declared war on ' + H.KINGDOMS[ow].short + ' and marched on ' + P.name + '.', 'milestone');
  };
  DO.claim = function (s) {
    var rl = R(s), c = sc(s, 1200);
    s.gold -= c;
    rl.war = { foe: 'crown', prov: 'highmarch', prog: 0, need: 4, years: 0, def: false, weak: 0 };
    log(s, 'You raised your banner against the crown and marched on '+H.PROV.highmarch.name+': −' + c + ' gold.', 'milestone');
  };
  function feastCost(s) { return Math.round(sc(s, 250) * (1 + 0.2 * (s.feasts || 0))); }
  function feastGain(s) { return Math.max(1, Math.round(12 * Math.pow(0.85, s.feasts || 0))); }
  DO.feast = function (s) {
    var rl = R(s), c = feastCost(s), g;
    s.gold -= c; g = addPres(s, feastGain(s)); s.feasts = (s.feasts || 0) + 1;
    vassalProvs(s).forEach(function (id) { rl.vas[id] = clamp((rl.vas[id] === undefined ? 55 : rl.vas[id]) + 15, 0, 100); });
    log(s, 'You held a great court at '+H.PROV.highmarch.name+': −' + c + ' gold, +' + g + ' prestige. The vassals went home content.', 'good');
  };
  DO.tribute = function (s) {
    var rl = R(s), tot = 0;
    vassalProvs(s).forEach(function (id) { tot += Math.round(tx(s, H.PROV[id]) * 0.6); rl.vas[id] = clamp((rl.vas[id] === undefined ? 55 : rl.vas[id]) - 12, 0, 100); });
    s.gold += tot; log(s, 'You demanded tribute from your vassals: +' + tot + ' gold. They paid with bad grace.', 'n');
  };
  DO.campaign = function (s, arg) {
    var rl = R(s), W = rl.war, P = H.PROV[W.prov], rt = ratio(s, W.foe, W.prov, W.def);
    if (arg === 'battle') {
      var e = battleEvent(s);
      s.last['war.battle'] = s.year; s.event = e; s.phase = 'event';
      return;
    }
    if (arg === 'siege') {
      var sup = sc(s, 25); s.gold -= sup;
      if (chance(clamp(0.4 + 0.25 * (rt - 1), 0.15, 0.85))) { W.prog++; log(s, 'The siege of ' + P.name + ' tightened: ' + sup + ' gold in supplies, and the defenders weakened.', 'good'); }
      else if (chance(0.4)) { var l = lose(s, 1); log(s, 'Fever swept the camp at ' + P.name + ' and ' + plural(l, 'banner') + ' was lost. ' + sup + ' gold in supplies.', 'bad'); }
      else log(s, 'The garrison of ' + P.name + ' held out another season. ' + sup + ' gold in supplies.', 'n');
      checkWar(s);
      return;
    }
    if (arg === 'raid') {
      var plunder = Math.round(sc(s, 40) * (0.6 + H.r() * 0.8)); s.gold += plunder; W.weak = Math.min(3, (W.weak || 0) + 1);
      if (chance(0.2)) { var l2 = lose(s, 1); log(s, 'Your riders plundered the land around ' + P.name + ' for ' + plunder + ' gold, but ' + plural(l2, 'banner') + ' was cut off and lost.', 'n'); }
      else log(s, 'Your riders plundered the land around ' + P.name + ': +' + plunder + ' gold. The foe grows weaker.', 'good');
      checkWar(s);
      return;
    }
    endWar(s, 'peace');
  };
  H.hooks.actions.push(addActions);
  H.hooks.year.push(yearTick);

  /* ---------- succession ---------- */
  H.hooks.succeed.push(function (s, info) {
    var rl = R(s); s.feasts = 0;
    if (!rl.title && !mine(s).length && !rl.army) return;
    rl.army = Math.ceil(rl.army / 2);
    Object.keys(rl.gov).forEach(function (id) { if (rl.gov[id] === info.heir) delete rl.gov[id]; });
    H.COURT_ORDER.forEach(function (role) {
      var c = rl.court[role]; if (!c) return;
      c.loy = clamp(c.loy - 12, 0, 100);
      if (c.loy < 25) { log(s, c.name + ' resigned as ' + lc(H.COURT[role].name) + ' on the old master\'s death.', 'n'); rl.court[role] = null; }
    });
    Object.keys(rl.vas).forEach(function (id) { rl.vas[id] = clamp(rl.vas[id] - 10, 0, 100); });
    if (rl.war) { var W = rl.war; rl.war = null; rl.truce[W.foe] = s.year + 3; log(s, 'The war with ' + H.KINGDOMS[W.foe].short + ' was put aside for the funeral.', 'n'); }
    if (rl.title >= 3 && info.sibs > 0 && s.will !== 'primogeniture' && chance(0.4) && !s.chains.some(function (c) { return c.id === 'realmSucc'; }))
      s.chains.push({ id: 'realmSucc', stage: 1, due: s.year + 1, data: {} });
  });

  H.hooks.ach.push(function (s, t) {
    var rl = R(s), best = rl.title;
    s.ancestors.forEach(function (a) { best = Math.max(best, a.title || 0); });
    t.baron = best >= 1; t.duke = best >= 3; t.king = !!rl.king || best >= 4; t.conq = rl.conq >= 3; t.empire = mine(s).length >= 12;
  });
  H.ACHIEVEMENTS.push(
    { id: 'baron',  name: 'A county of your own', text: 'Become a baron.' },
    { id: 'duke',   name: 'Only the crown above',  text: 'Become a duke.' },
    { id: 'king',   name: 'The crown of Aldermere', text: 'Take the throne and be crowned.' },
    { id: 'conq',   name: 'Conqueror',             text: 'Take three provinces from foreign kingdoms.' },
    { id: 'empire', name: 'An empire',             text: 'Hold twelve provinces at once.' });
  H.VERDICTS.push([9000, 'A royal line, spoken of for ages'], [12000, 'The house that made a kingdom']);

  /* ---------- events ---------- */
  function mk(title, text, data, opts) { data = data || {}; data.keys = opts.map(function (o) { return o.k; }); return { title: title, text: text || '', data: data, options: opts }; }
  function O(k, r, d, on, why) { var o = { k: k, r: r, d: d || '' }; if (on === false) { o.on = false; o.why = why || 'Not enough gold'; } return o; }
  function pay(s, c) { s.gold = Math.max(0, s.gold - c); }
  function key(d, i) { return d.keys[i]; }

  /* a foreign host crosses the border */
  EV['realm.invasion'] = {
    cooldown: 25,
    weight: function (s) { var rl = R(s); return rl.title >= 1 && !rl.war && invadeTarget(s) ? (1.6 + rl.title * 0.8) * (1 + 0.12 * rl.conq) : 0; },
    make: function (s) {
      var tg = invadeTarget(s), c = sc(s, 120) * (R(s).title + 1), rl = R(s), P = H.PROV[tg.prov], K = H.KINGDOMS[tg.foe];
      return mk('A host crosses the border', K.name + ' has sent an army into ' + P.name + '. The county will be lost unless you drive it out.',
        { foe: tg.foe, prov: tg.prov, c: c }, [
          O('fight', 'Muster the banners', 'War in defence of ' + P.name + '. Win ' + needDef() + ' victories to drive them out', rl.army >= 2, 'You need at least two banners'),
          O('pay', 'Buy them off', c + ' gold and −6 prestige. A truce for eight years', s.gold >= c),
          O('yield', 'Give up ' + P.name, 'Lose the county and 15 prestige', true)]);
    },
    resolve: function (s, i, d) {
      var rl = R(s), k = key(d, i), P = H.PROV[d.prov], K = H.KINGDOMS[d.foe];
      if (k === 'fight') { rl.war = { foe: d.foe, prov: d.prov, prog: 0, need: 2, years: 0, def: true, weak: 0 }; log(s, 'You mustered the banners against ' + K.short + ' at ' + P.name + '.', 'milestone'); }
      else if (k === 'pay') { pay(s, d.c); addPres(s, -6); rl.truce[d.foe] = s.year + 8; log(s, 'You paid ' + K.short + ' ' + d.c + ' gold to leave ' + P.name + ': −6 prestige.', 'bad'); }
      else { rl.owner[d.prov] = d.foe; delete rl.gov[d.prov]; delete rl.since[d.prov]; addPres(s, -15); log(s, 'You gave up ' + P.name + ' to ' + K.short + ': −15 prestige.', 'bad'); }
    }
  };
  function needDef() { return 2; }
  function invadeTarget(s) {
    var rl = R(s), out = [];
    mine(s).forEach(function (id) {
      H.PROV[id].adj.forEach(function (q) {
        var ow = ownerOf(s, q);
        if (ow !== 'me' && ow !== 'crown' && H.KINGDOMS[ow] && !truced(s, ow) && out.filter(function (x) { return x.prov === id && x.foe === ow; }).length === 0) out.push({ prov: id, foe: ow });
      });
    });
    return out.length ? pick(out) : null;
  }

  /* a counsellor plots */
  EV['realm.plot'] = {
    cooldown: 6,
    weight: function (s) { var n = 0; H.COURT_ORDER.forEach(function (r) { var c = court(s, r); if (c && c.loy < 30) n++; }); return n * 4; },
    make: function (s) {
      var roles = H.COURT_ORDER.filter(function (r) { var c = court(s, r); return c && c.loy < 30; }), role = pick(roles), c = court(s, role), cost = sc(s, 100);
      return mk('A counsellor plots', c.name + ', your ' + lc(H.COURT[role].name) + ', has been seen with your enemies. ' + (c.ambitious ? 'He is known to have bigger ambitions.' : 'Perhaps he only feels slighted.'),
        { role: role, c: cost }, [
          O('pay', 'Pay him off', cost + ' gold. He stays, loyal for now', s.gold >= cost),
          O('dismiss', 'Dismiss him', c.ambitious ? 'He may spread rumours: 40% for −4 prestige' : 'The office stands empty', true),
          O('jail', 'Throw him in the tower', '−3 prestige. The plot ends there', true)]);
    },
    resolve: function (s, i, d) {
      var rl = R(s), c = rl.court[d.role]; if (!c) return;
      var k = key(d, i), nm = c.name;
      if (k === 'pay') { pay(s, d.c); c.loy = 65; log(s, 'You paid ' + nm + ' off: −' + d.c + ' gold. He is loyal again, for the moment.', 'n'); }
      else if (k === 'dismiss') { rl.court[d.role] = null; if (c.ambitious && chance(0.4)) { addPres(s, -4); log(s, 'You dismissed ' + nm + ', who spread rumours at court: −4 prestige.', 'bad'); } else log(s, 'You dismissed ' + nm + ' before the plot could grow.', 'n'); }
      else { rl.court[d.role] = null; addPres(s, -3); log(s, nm + ' was thrown in the tower: −3 prestige.', 'bad'); }
    }
  };

  /* a great vassal rises (kings only) */
  EV['realm.revolt'] = {
    cooldown: 8,
    weight: function (s) { var rl = R(s); return rl.king && vassalProvs(s).some(function (id) { return (rl.vas[id] === undefined ? 55 : rl.vas[id]) < 30; }) ? 5 : 0; },
    make: function (s) {
      var rl = R(s), id = vassalProvs(s).filter(function (q) { return (rl.vas[q] === undefined ? 55 : rl.vas[q]) < 30; })[0], P = H.PROV[id], cost = sc(s, 300);
      return mk('The lord of ' + P.name + ' rises', 'The lord of ' + P.name + ' has raised his banner against the crown. Others are watching to see what you do.', { prov: id, c: cost }, [
        O('crush', 'Crush the rebels', 'Needs four banners. Risk: banners lost', rl.army >= 4, 'You need at least four banners'),
        O('pay', 'Buy his loyalty', cost + ' gold', s.gold >= cost),
        O('bow', 'Give him what he wants', 'Lose his dues for good and 10 prestige', true)]);
    },
    resolve: function (s, i, d) {
      var rl = R(s), k = key(d, i), P = H.PROV[d.prov];
      if (k === 'crush') {
        var p = clamp(0.55 + 0.04 * (rl.army - 4) + (has(s, 'marshal') ? 0.05 : 0), 0.3, 0.9);
        if (chance(p)) { rl.vas[d.prov] = 50; var g = addPres(s, 10); log(s, 'You crushed the rising in ' + P.name + ': +' + g + ' prestige.', 'good'); }
        else { var l = lose(s, 2); rl.vas[d.prov] = 35; addPres(s, -8); log(s, 'The rebels of ' + P.name + ' beat you back and ' + plural(l, 'banner') + ' was lost: −8 prestige.', 'bad'); }
      } else if (k === 'pay') { pay(s, d.c); rl.vas[d.prov] = 60; log(s, 'You bought the loyalty of the lord of ' + P.name + ': −' + d.c + ' gold.', 'n'); }
      else { rl.owner[d.prov] = 'free'; delete rl.vas[d.prov]; addPres(s, -10); log(s, 'You let the lord of ' + P.name + ' go his own way: −10 prestige.', 'bad'); }
    }
  };

  /* a brother claims the realm */
  EV['ch.realmSucc.1'] = {
    make: function (s) {
      var c1 = sc(s, 400);
      return mk('A brother\'s claim', 'A younger sibling of the old master says the lands should have been divided. Some lords have taken his side.', { c: c1 }, [
        O('pay', 'Buy off his supporters', c1 + ' gold', s.gold >= c1),
        O('fight', 'Break his party by force', 'Needs three banners. Risk of defeat', R(s).army >= 3, 'You need at least three banners'),
        O('grant', 'Grant him a county', R(s).title >= 1 && homeMine(s).length ? 'You lose one of your counties' : '−12 prestige', true)]);
    },
    resolve: function (s, i, d) {
      var rl = R(s), k = key(d, i);
      if (k === 'pay') { pay(s, d.c); log(s, 'You bought off your sibling\'s supporters: −' + d.c + ' gold.', 'n'); }
      else if (k === 'fight') {
        if (chance(clamp(0.55 + 0.04 * (rl.army - 3), 0.3, 0.85))) { var g = addPres(s, 8); log(s, 'You broke your sibling\'s party in the field: +' + g + ' prestige.', 'good'); }
        else { var l = lose(s, 2); addPres(s, -15); log(s, 'Your sibling\'s party beat you and ' + plural(l, 'banner') + ' was lost: −15 prestige.', 'bad'); }
      } else {
        var hm = homeMine(s).filter(function (id) { return id !== 'highmarch'; });
        if (hm.length) { var lo = hm.slice().sort(function (a, b) { return H.PROV[a].tax - H.PROV[b].tax; })[0]; rl.owner[lo] = 'crown'; delete rl.gov[lo]; log(s, 'You granted ' + H.PROV[lo].name + ' to your sibling to keep the peace.', 'n'); }
        else { addPres(s, -12); log(s, 'You had nothing to grant and your sibling left for the court of a rival: −12 prestige.', 'bad'); }
      }
    }
  };

  /* ---------- API ---------- */
  H.newRealm = newRealm; H.fixRealm = fixRealm; H.realm = R;
  H.realmFiefs = realmFiefs; H.realmNet = realmNet; H.ownerOf = ownerOf; H.provsMine = mine; H.titleName = titleName;
  H.realmWarText = warText; H.realmIncome = realmIncome; H.realmUpkeep = function (s) { return H.politics&&!H.politics.allowsFeudal(s)?0:armyUpkeep(s) + courtCost(s); }; H.maxBanners = maxBanners;
  H.provTax = provTax; H.vassalProvs = vassalProvs; H.realmOwned = realmOwned; H.govKid = govKid; H.realmActive = function (s) { var rl = R(s); return !!(rl.title || mine(s).length || rl.army || s.rank >= 3); };
  H.realmRatio = function (s, foe, prov) { return ratio(s, foe, prov, false); }; H.realmCourt = court; H.realmCap = capFor;
  H.eventCount = Object.keys(EV).length;
})(typeof window !== 'undefined' ? window : globalThis);

/* Heirs of Aldermere: the wider world. Epidemics and famine, patronage of the arts,
   rival houses with tempers, and more achievements. Needs data.js, core.js, events.js and realm.js. */
(function (root) {
  'use strict';
  var H = root.Heirs;
  var rint = H.rint, pick = H.pick, chance = H.chance, clamp = H.clamp, esc = H.esc, log = H.log, addPres = H.addPres, hurt = H.hurt, lc = H.lc, plural = H.plural;
  var EV = H.EVENTS, DO = H.DO;

  function mk(title, text, data, opts) { data = data || {}; data.keys = opts.map(function (o) { return o.k; }); return { title: title, text: text || '', data: data, options: opts }; }
  function O(k, r, d, on, why) { var o = { k: k, r: r, d: d || '' }; if (on === false) { o.on = false; o.why = why || 'Not enough gold'; } return o; }
  function pay(s, c) { s.gold = Math.max(0, s.gold - c); }
  function key(d, i) { return d.keys[i]; }
  function afford(s, c) { return s.gold >= c; }

  /* ---------- patronage of the arts ---------- */
  H.PATRONS = {
    poet:    { name: 'Fund a court poet',            cost: 50,  gain: 5,  from: 1000, text: 'Verses in your honour are sung in every hall in the county.' },
    scholar: { name: 'Endow a scholar',              cost: 110, gain: 10, from: 1300, text: 'A poor scholar is kept at the Studium in your family\'s name.' },
    window:  { name: 'Pay for a cathedral window',   cost: 240, gain: 21, from: 1300, text: 'Coloured glass with your arms in the corner, for as long as the church stands.' },
    painter: { name: 'Commission a family portrait', cost: 180, gain: 15, from: 1415, text: 'A painter from the sea cities captures the whole household.' },
    academy: { name: 'Found a learned society',      cost: 420, gain: 38, from: 1600, text: 'Gentlemen meet every month to talk of nature, numbers and the new philosophy.' }
  };
  H.PATRON_ORDER = ['poet', 'scholar', 'window', 'painter', 'academy'];
  function patronActions(s, A) {
    if (s.rank < 2) return;
    var done = s.patrons || [], list = H.PATRON_ORDER.filter(function (id) { return H.PATRONS[id].from <= H.dy(s); }).map(function (id) {
      var P = H.PATRONS[id], c = esc(s, P.cost), got = done.indexOf(id) >= 0;
      return { arg: id, name: P.name + (got ? ' (done)' : ''), det: got ? 'Once for each master of the house' : c + ' gold · +' + P.gain + ' prestige', note: P.text, on: !got && s.gold >= c, why: got ? 'Already done in this lifetime' : 'You need ' + (c - s.gold) + ' more gold' };
    });
    A('patron', 'Standing', 'Patronise the arts', 'Poets, scholars, painters and builders', list.some(function (o) { return o.on; }), 'Nothing you can afford, or all done this lifetime',
      { choice: list, title: 'What do you sponsor?', intro: 'Each gift earns lasting renown, once in each master\'s lifetime. Later ages open grander kinds of patronage.' });
  }
  DO.patron = function (s, id) {
    var P = H.PATRONS[id], c = esc(s, P.cost), g;
    s.gold -= c; g = addPres(s, P.gain); s.patrons = (s.patrons || []).concat([id]); s.patronCount = (s.patronCount || 0) + 1;
    log(s, 'You sponsored the arts: ' + lc(P.name.replace(/^Fund a |^Pay for a |^Commission a |^Found a |^Endow a /, '')) + ', −' + c + ' gold, +' + g + ' prestige.', 'good');
  };
  H.hooks.actions.push(patronActions);
  H.hooks.succeed.push(function (s) { s.patrons = []; });

  /* ---------- rivals with tempers ---------- */
  H.TEMPERS = { proud: 'proud', scheming: 'scheming', generous: 'generous', ambitious: 'ambitious' };
  var TEMPER_ORDER = ['proud', 'scheming', 'generous', 'ambitious'];
  H.hooks.year.push(function (s) {
    s.rivals.forEach(function (rv) { if (!rv.temper) rv.temper = pick(TEMPER_ORDER); });
  });
  function rivalsWith(s, temper, f) { return s.rivals.filter(function (rv) { return rv.temper === temper && !rv.pact && (!f || f(rv)); }); }
  function rv0(s, id) { return s.rivals.filter(function (x) { return x.id === id; })[0]; }
  function shift(rv, n) { rv.rel = clamp(rv.rel + n, -3, 3); }

  EV['rival.slight'] = {
    cooldown: 15,
    weight: function (s) { return s.rank >= 1 && rivalsWith(s, 'proud', function (rv) { return rv.rel <= 0; }).length ? 2.5 : 0; },
    make: function (s) {
      var rv = pick(rivalsWith(s, 'proud', function (x) { return x.rel <= 0; })), c = esc(s, 40);
      return mk('A slight, real or imagined', 'The proud head of House ' + rv.name + ' says you took the better seat at a feast, and wants to hear an apology.', { id: rv.id, c: c }, [
        O('gift', 'Send a gift and a gracious letter', c + ' gold. Relations improve', afford(s, c)),
        O('answer', 'Answer in kind', 'Relations worsen, but you are admired for it: +3 prestige'),
        O('ignore', 'Ignore it', '−2 prestige')]);
    },
    resolve: function (s, i, d) {
      var rv = rv0(s, d.id), k = key(d, i); if (!rv) return;
      if (k === 'gift') { pay(s, d.c); shift(rv, 1); log(s, 'You sent House ' + rv.name + ' a gift and a gracious letter: −' + d.c + ' gold. The quarrel cooled.', 'good'); }
      else if (k === 'answer') { shift(rv, -1); var g = addPres(s, 3); log(s, 'You answered House ' + rv.name + ' in kind. Their pride is hurt but yours is admired: +' + g + ' prestige.', 'n'); }
      else { addPres(s, -2); log(s, 'You ignored House ' + rv.name + '\'s complaint. People talked: −2 prestige.', 'bad'); }
    }
  };
  EV['rival.plot'] = {
    cooldown: 12,
    weight: function (s) { return s.rank >= 1 && rivalsWith(s, 'scheming', function (rv) { return rv.rel <= 1; }).length ? 2.5 : 0; },
    make: function (s) {
      var rv = pick(rivalsWith(s, 'scheming', function (x) { return x.rel <= 1; })), c1 = esc(s, 60), c2 = esc(s, 20);
      return mk('Whispers about the house', 'The scheming House ' + rv.name + ' is spreading stories about your family in the market and at court.', { id: rv.id, c1: c1, c2: c2 }, [
        O('spy', 'Pay a clerk to find the source', c1 + ' gold. You learn the truth and turn it on them: their standing falls 6%', afford(s, c1)),
        O('deny', 'Deny it loudly', c2 + ' gold. 60% to put an end to it', afford(s, c2)),
        O('ignore', 'Let it pass', '−6 prestige')]);
    },
    resolve: function (s, i, d) {
      var rv = rv0(s, d.id), k = key(d, i); if (!rv) return;
      if (k === 'spy') { pay(s, d.c1); rv.prestige = Math.round(rv.prestige * 0.94); log(s, 'Your clerk traced the rumours to House ' + rv.name + ' and you made sure it became known: −' + d.c1 + ' gold. Their standing fell.', 'good'); }
      else if (k === 'deny') { pay(s, d.c2); if (chance(0.6)) log(s, 'You denied the rumours of House ' + rv.name + ' and the town believed you: −' + d.c2 + ' gold.', 'good'); else { addPres(s, -6); log(s, 'Your denials only made the rumours spread: −' + d.c2 + ' gold, −6 prestige.', 'bad'); } }
      else { addPres(s, -6); log(s, 'You let House ' + rv.name + '\'s whispers pass and they stuck: −6 prestige.', 'bad'); }
    }
  };
  EV['rival.gift'] = {
    cooldown: 14,
    weight: function (s) { return s.rank >= 1 && rivalsWith(s, 'generous', function (rv) { return rv.rel >= 0; }).length ? 2.5 : 0; },
    make: function (s) {
      var rv = pick(rivalsWith(s, 'generous', function (x) { return x.rel >= 0; })), g = esc(s, 50), c = esc(s, 60);
      return mk('A generous neighbour', 'The open-handed House ' + rv.name + ' sends a cart of gifts and an invitation to dine.', { id: rv.id, g: g, c: c }, [
        O('take', 'Accept the gifts', '+' + g + ' gold. Relations improve'),
        O('match', 'Return a finer gift', c + ' gold. Relations improve twice and +3 prestige', afford(s, c))]);
    },
    resolve: function (s, i, d) {
      var rv = rv0(s, d.id), k = key(d, i); if (!rv) return;
      if (k === 'take') { s.gold += d.g; shift(rv, 1); log(s, 'You accepted the gifts of House ' + rv.name + ': +' + d.g + ' gold.', 'good'); }
      else { pay(s, d.c); shift(rv, 2); var g = addPres(s, 3); log(s, 'You returned a finer gift to House ' + rv.name + ': −' + d.c + ' gold, +' + g + ' prestige. A true friendship.', 'good'); }
    }
  };
  EV['rival.boast'] = {
    cooldown: 20,
    weight: function (s) { return s.rank >= 2 && rivalsWith(s, 'ambitious').length ? 2 : 0; },
    make: function (s) {
      var rv = pick(rivalsWith(s, 'ambitious')), c = esc(s, 80);
      return mk('A grand match next door', 'The ambitious House ' + rv.name + ' has married a child into a great family and is the talk of the county.', { id: rv.id, c: c }, [
        O('feast', 'Hold a feast to match it', c + ' gold, +6 prestige', afford(s, c)),
        O('toast', 'Send your congratulations', 'Relations improve a little'),
        O('sneer', 'Sneer at the match', 'Relations worsen. They notice')]);
    },
    resolve: function (s, i, d) {
      var rv = rv0(s, d.id), k = key(d, i); if (!rv) return;
      rv.prestige += Math.round(rv.prestige * 0.05);
      if (k === 'feast') { pay(s, d.c); var g = addPres(s, 6); log(s, 'House ' + rv.name + ' made a grand match. You held a feast to match it: −' + d.c + ' gold, +' + g + ' prestige.', 'good'); }
      else if (k === 'toast') { shift(rv, 1); log(s, 'You sent House ' + rv.name + ' your congratulations on their grand match.', 'n'); }
      else { shift(rv, -1); log(s, 'You sneered at the grand match of House ' + rv.name + '. They noticed.', 'n'); }
    }
  };

  /* ---------- sickness, famine and blight ---------- */
  function spreadSickness(s, risk, label) {
    risk *= 1 - 0.1 * H.relicTier(s, 'chalice');
    if (s.staff && s.staff.nanny) risk *= 0.85;
    if (s.builds && s.builds.infirmary) risk *= 0.8;
    s.kids.slice().forEach(function (k) { if (chance(risk)) { s.kids = s.kids.filter(function (x) { return x.id !== k.id; }); log(s, label + ' took ' + k.name + '.', 'death'); } });
    s.grand.slice().forEach(function (k) { if (chance(risk)) { s.grand = s.grand.filter(function (x) { return x.id !== k.id; }); log(s, label + ' took ' + k.name + '.', 'death'); } });
  }
  function epidemic(id, o) {
    EV[id] = {
      cooldown: o.cd,
      weight: function (s) { var d = H.dy(s); return d >= o.from && d < (o.to || 9999) ? (s.kids.length ? o.w : o.w * 0.5) * (o.town && s.place === 'hollowford' ? 0.4 : 1) : 0; },
      make: function (s) {
        var c1 = esc(s, 45), c2 = esc(s, 25);
        return mk(o.title, o.text, { c1: c1, c2: c2 }, [
          O('doctor', 'Send for a physician', c1 + ' gold, −5 health. Children are in little danger', afford(s, c1)),
          O('flee', 'Take the family away', c2 + ' gold, −3 health. Some danger to the children', afford(s, c2)),
          O('pray', 'Trust in prayer', '−14 health, +2 prestige. Children in real danger')]);
      },
      resolve: function (s, i, d) {
        var k = key(d, i), risk;
        if (k === 'doctor') { pay(s, d.c1); hurt(s, -5); risk = 0.03; log(s, o.log + ' A physician looked after the household: −' + d.c1 + ' gold, −5 health.', 'bad'); }
        else if (k === 'flee') { pay(s, d.c2); hurt(s, -3); risk = 0.07; log(s, o.log + ' You took the family away: −' + d.c2 + ' gold, −3 health.', 'bad'); }
        else { hurt(s, -14); var g = addPres(s, 2); risk = 0.16; log(s, o.log + ' You trusted in prayer: −14 health, +' + g + ' prestige.', 'bad'); }
        spreadSickness(s, risk, o.name);
      }
    };
  }
  epidemic('pox', { cd: 35, from: 1480, w: 2, title: 'The pox in the street', text: 'Spots and fever, first in the poor quarter and now in the better streets as well. Children are the most at risk.', log: 'The pox came to the street.', name: 'The pox', town: true });
  epidemic('cholera', { cd: 30, from: 1700, w: 2, title: 'Fever in the wells', text: 'The new cities are crowded and the water is foul. A sickness runs from house to house, and the doctors argue over its cause.', log: 'Fever ran through the wells.', name: 'The fever', town: true });
  epidemic('sweat', { cd: 45, from: 1485, to: 1560, w: 1.6, title: 'The sweating sickness', text: 'A man is well at breakfast and dead by supper. The sweat has come from the coast and nobody knows how to stop it.', log: 'The sweating sickness came.', name: 'The sweat', town: false });
  EV.famine = {
    cooldown: 25,
    weight: function (s) { return H.dy(s) >= 1300 ? (H.eraOf(s).id === 'grey' ? 3 : 1.6) : 0; },
    make: function (s) {
      var c = esc(s, 40 + 10 * s.kids.length), granary = !!(s.builds && s.builds.granary);
      var opts = [O('buy', 'Buy grain at the high price', c + ' gold. The family eats', afford(s, c)), O('ration', 'Tighten belts', '−10 health, and the children go thin')];
      if (granary) opts.unshift(O('stores', 'Open your granary', 'Free, and +4 prestige for feeding the neighbours'));
      return mk('A hungry year', 'Rain rotted the crop in the fields and grain is dear everywhere. Beggars are on every road.', { c: c }, opts);
    },
    resolve: function (s, i, d) {
      var k = key(d, i); H.shock(s, 'grain', 1.5);
      if (k === 'stores') { var g = addPres(s, 4); log(s, 'A hungry year. Your granary fed the family and the neighbours: +' + g + ' prestige.', 'good'); }
      else if (k === 'buy') { pay(s, d.c); log(s, 'A hungry year. You paid dearly for grain: −' + d.c + ' gold.', 'bad'); }
      else { hurt(s, -10); log(s, 'A hungry year. The family went short: −10 health.', 'bad'); if (s.kids.length && chance(0.08 * s.kids.length)) { var k0 = pick(s.kids); s.kids = s.kids.filter(function (x) { return x.id !== k0.id; }); log(s, 'The hunger took ' + k0.name + '.', 'death'); } }
    }
  };
  EV['realm.blight'] = {
    cooldown: 18,
    weight: function (s) { return s.realm && s.realm.title >= 1 && H.realmIncome(s) > 0 ? 2 : 0; },
    make: function (s) {
      var inc = H.realmIncome(s), lose = Math.round(inc * 0.4), c = esc(s, 120);
      return mk('Blight in the counties', 'The crop failed across your lands and your tenants cannot pay their dues.', { lose: lose, c: c }, [
        O('remit', 'Remit the dues', '−' + lose + ' gold, +4 prestige'),
        O('collect', 'Collect them anyway', '−5 prestige, and your vassals will remember'),
        O('relief', 'Feed the poor from your own purse', c + ' gold, +6 prestige', afford(s, c))]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i);
      if (k === 'remit') { pay(s, d.lose); var g = addPres(s, 4); log(s, 'The harvest failed in your counties. You remitted the dues: −' + d.lose + ' gold, +' + g + ' prestige.', 'good'); }
      else if (k === 'collect') { addPres(s, -5); if (s.realm.king) Object.keys(s.realm.vas).forEach(function (id) { s.realm.vas[id] = clamp(s.realm.vas[id] - 8, 0, 100); }); log(s, 'The harvest failed in your counties but you collected the dues: −5 prestige.', 'bad'); }
      else { pay(s, d.c); var g2 = addPres(s, 6); log(s, 'The harvest failed in your counties. You fed the poor from your own purse: −' + d.c + ' gold, +' + g2 + ' prestige.', 'good'); }
    }
  };

  /* ---------- achievements and the heirs' perks ---------- */
  H.hooks.ach.push(function (s, t) {
    t.patron = (s.patronCount || 0) >= 6;
    t.allies = s.rivals.length >= 3 && s.rivals.every(function (rv) { return rv.rel >= 2; });
    t.reeve = (s.best && s.best.council >= 1) || s.council >= 1;
    t.soldier = !!(s.realm && s.realm.won >= 5);
  });
  H.ACHIEVEMENTS.push(
    { id: 'patron',  name: 'A patron of the arts',  text: 'Sponsor the arts six times.' },
    { id: 'allies',  name: 'Friends all round',      text: 'Be on good terms with every rival house at once.' },
    { id: 'reeve',   name: 'A voice in the village', text: 'Be elected to office: reeve, alderman or mayor.' },
    { id: 'soldier', name: 'A winning general',      text: 'Win five battles.' });
  H.PERKS.baron  = { name: 'Landed blood', text: 'Start with +10 prestige.' };
  H.PERKS.duke   = { name: 'Ducal bearing', text: 'Start with +20 prestige.' };
  H.PERKS.king   = { name: 'Royal blood', text: 'Start with +40 prestige.' };
  H.PERKS.conq   = { name: 'Soldier\'s luck', text: 'Start with +30 gold.' };
  H.PERKS.patron = { name: 'A patron\'s eye', text: 'Start with +8 prestige and a friendly rival.' };
  H.PERK_START = { baron: { pres: 10 }, duke: { pres: 20 }, king: { pres: 40 }, conq: { gold: 30 }, patron: { pres: 8 } };

  H.eventCount = Object.keys(EV).length;
})(typeof window !== 'undefined' ? window : globalThis);

/* Heirs of Aldermere: the wider world, part two. Diplomacy between kingdoms, ships and colonies, children at court,
   banking, three great chains from history, and the epilogue. Needs data.js, core.js, events.js, realm.js and world.js. */
(function (root) {
  'use strict';
  var H = root.Heirs;
  var rint = H.rint, pick = H.pick, chance = H.chance, clamp = H.clamp, esc = H.esc, log = H.log, addPres = H.addPres, hurt = H.hurt, lc = H.lc, plural = H.plural;
  var EV = H.EVENTS, DO = H.DO, R = H.realm;

  function mk(title, text, data, opts) { data = data || {}; data.keys = opts.map(function (o) { return o.k; }); return { title: title, text: text || '', data: data, options: opts }; }
  function O(k, r, d, on, why) { var o = { k: k, r: r, d: d || '' }; if (on === false) { o.on = false; o.why = why || 'Not enough gold'; } return o; }
  function pay(s, c) { s.gold = Math.max(0, s.gold - c); }
  function key(d, i) { return d.keys[i]; }
  function afford(s, c) { return s.gold >= c; }
  function sc(s, v) { return Math.max(1, Math.round(v * H.eraOf(s).prices)); }
  function firsts(s) { if (!s.firsts) s.firsts = {}; return s.firsts; }
  function done(s) { if (!s.histDone) s.histDone = {}; return s.histDone; }
  function chainNext(s, id, stage, delay, data) { s.chains.push({ id: id, stage: stage, due: s.year + delay, data: data || {} }); }
  function chainOn(s, id) { var pre = 'ch.' + id + '.'; return s.chains.some(function (c) { return c.id === id; }) || s.evq.some(function (e) { return e.indexOf(pre) === 0; }); }
  function cd(s, id) { return (s.cdata && s.cdata[id]) || {}; }
  function govIds(s) { var g = R(s).gov, o = []; Object.keys(g).forEach(function (k) { o.push(g[k]); }); return o; }
  function pic(id, e) { e.pic = id; return e; }
  function eraI(s) { return H.eraIdx(H.dy(s)); }

  /* ============================================================
     Children at court: general, diplomat, chaplain, page
     ============================================================ */
  H.ROLES = {
    general:  { name: 'General',  age: 18, cost: 40, text: 'Leads your banners: +8% strength and slightly better odds in every battle.' },
    diplomat: { name: 'Diplomat', age: 18, cost: 40, text: 'Treaties, alliances and weddings cost 30% less, and your spies are caught half as often.' },
    chaplain: { name: 'Chaplain', age: 18, cost: 40, text: 'Prays and counsels: +1 prestige a year, and unrest in your colonies and fiefs eases.' },
    page:     { name: 'Page',     age: 8,  cost: 25, text: 'Fostered at a great lord\'s court until 16. Comes home polished, with a friend or two, and sometimes a new skill.' }
  };
  H.ROLE_ORDER = ['general', 'diplomat', 'chaplain', 'page'];
  function kidRole(s, role) { return s.kids.filter(function (k) { return k.role === role && k.age >= H.ADULT_AGE; })[0] || null; }
  function roleKidsFree(s, role) {
    var gv = govIds(s), min = H.ROLES[role].age;
    return s.kids.filter(function (k) {
      if (k.role || k.destiny || k.spouse || gv.indexOf(k.id) >= 0) return false;
      return role === 'page' ? (k.age >= 8 && k.age <= 15) : k.age >= H.ADULT_AGE;
    });
  }
  function roleActions(s, A) {
    if(H.politics&&!H.politics.allowsFeudal(s))return;
    if (s.rank < 3) return;
    var rows = [];
    H.ROLE_ORDER.forEach(function (role) {
      var Ro = H.ROLES[role], c = sc(s, Ro.cost), taken = role !== 'page' && kidRole(s, role), free = roleKidsFree(s, role);
      if (taken) { rows.push({ arg: 'free:' + taken.id, name: 'Release ' + taken.name + ' as ' + lc(Ro.name), det: 'Frees them for other duties', note: Ro.text, on: true, why: '' }); return; }
      if (role !== 'page' && s.kids.some(function (k) { return k.role === role; })) return;
      var kid = free[0];
      rows.push({ arg: 'set:' + role, name: kid ? 'Make ' + kid.name + ' your ' + lc(Ro.name) : 'Name a ' + lc(Ro.name), det: kid ? c + ' gold' : (role === 'page' ? 'No child between 8 and 15 is free' : 'No grown child is free'), note: Ro.text, on: !!kid && s.gold >= c,
        why: kid ? 'You need ' + (c - s.gold) + ' more gold' : (role === 'page' ? 'No child between 8 and 15 is free' : 'No grown child is free') });
    });
    s.kids.forEach(function (k) { if (k.role === 'page') rows.push({ arg: 'free:' + k.id, name: 'Call ' + k.name + ' home from court', det: 'Ends the fostering early', on: true, why: '' }); });
    var n = s.kids.filter(function (k) { return k.role; }).length;
    A('post', 'Family', 'Posts at court', n ? plplural(n) : 'General, diplomat, chaplain or page', rows.some(function (o) { return o.on; }), 'No free child, or no gold',
      { choice: rows, title: 'Who serves where?', intro: 'A grown child can serve the house as general, diplomat or chaplain. A young child can be fostered as a page. A child in a post cannot govern a county, and can still inherit.' });
  }
  function plplural(n) { return plural(n, 'child') + ' in service'; }
  DO.post = function (s, arg) {
    var a = String(arg).split(':');
    if (a[0] === 'set') {
      var role = a[1], Ro = H.ROLES[role], c = sc(s, Ro.cost), kid = roleKidsFree(s, role)[0];
      s.gold -= c; kid.role = role; kid.roleSince = s.year;
      if (role === 'page') { kid.roleEnd = 16; log(s, kid.name + ' was sent as a page to a great lord\'s court: −' + c + ' gold.', 'n'); }
      else log(s, kid.name + ' became your ' + lc(Ro.name) + ': −' + c + ' gold.', 'good');
    } else {
      var id = Number(a[1]), k = s.kids.filter(function (x) { return x.id === id; })[0];
      if (k) { log(s, k.name + ' left the post of ' + lc(H.ROLES[k.role].name) + '.', 'n'); k.role = null; }
    }
  };
  H.hooks.actions.push(roleActions);
  H.hooks.year.push(function (s) {
    var g = kidRole(s, 'general'), dp = kidRole(s, 'diplomat'), ch = kidRole(s, 'chaplain');
    if (ch) addPres(s, 1);
    if (dp && (allies(s).length || treatiesOn(s).length)) addPres(s, 1);
    if (g && R(s).army >= 3) addPres(s, 1);
    s.kids.forEach(function (k) {
      if (k.role === 'page' && k.age >= 16) {
        k.role = null;
        var t = s.p.trade, rv = pick(s.rivals), msg = k.name + ' came home from court, grown and polished';
        addPres(s, 4);
        if (rv && !rv.pact) { rv.rel = clamp(rv.rel + 1, -3, 3); msg += ', with a friend in House ' + rv.name; }
        if (chance(0.3)) { var tt = k.apt || t; k.lv[tt] = (k.lv[tt] || 0) + 1; msg += ' and a better hand at ' + lc(H.TRADES[tt] ? H.TRADES[tt].name : 'work'); }
        log(s, msg + ': +4 prestige.', 'good');
      }
    });
  });
  H.kidRole = kidRole;

  /* sibling rivalry */
  function adultKids(s) { return s.kids.filter(function (k) { return k.age >= H.ADULT_AGE && k.destiny !== 'abbey' && k.destiny !== 'army' && k.destiny !== 'wed'; }); }
  EV['kid.rivalry'] = {
    cooldown: 12,
    weight: function (s) { return s.rank >= 1 && adultKids(s).length >= 2 ? 2.2 : 0; },
    make: function (s) {
      var l = adultKids(s).slice().sort(function (a, b) { return (b.role ? 1 : 0) - (a.role ? 1 : 0); }); if (l.length < 2) return null;
      var a = l[0], b = pick(l.slice(1)), c = sc(s, 30);
      return mk('Your children quarrel', a.name + ' and ' + b.name + ' are at each other again, each sure that the other is the favourite. The servants have stopped pretending not to hear.', { a: a.id, b: b.id, an: a.name, bn: b.name, c: c }, [
        O('talk', 'Sit them down and settle it', c + ' gold in a family dinner. 70% they make peace', afford(s, c)),
        O('favA', 'Side with ' + a.name, b.name + ' will not forget it'),
        O('favB', 'Side with ' + b.name, a.name + ' will not forget it'),
        O('ignore', 'Let them sort it out', '40% that both hold a grudge')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), A = s.kids.filter(function (x) { return x.id === d.a; })[0], B = s.kids.filter(function (x) { return x.id === d.b; })[0];
      if (!A || !B) return;
      if (k === 'talk') { pay(s, d.c); if (chance(0.7)) { A.resent = false; B.resent = false; log(s, 'A long dinner and a gift for each settled the quarrel between ' + d.an + ' and ' + d.bn + ': −' + d.c + ' gold.', 'good'); } else log(s, 'The dinner went badly, and ' + d.an + ' and ' + d.bn + ' left without speaking: −' + d.c + ' gold.', 'bad'); }
      else if (k === 'favA') { B.resent = true; A.resent = false; log(s, 'You sided with ' + d.an + '. ' + d.bn + ' is cold to you now.', 'n'); }
      else if (k === 'favB') { A.resent = true; B.resent = false; log(s, 'You sided with ' + d.bn + '. ' + d.an + ' is cold to you now.', 'n'); }
      else if (chance(0.4)) { A.resent = true; B.resent = true; log(s, 'You let the quarrel run, and now both ' + d.an + ' and ' + d.bn + ' hold a grudge.', 'bad'); }
      else log(s, 'The quarrel between ' + d.an + ' and ' + d.bn + ' blew over by itself.', 'n');
    }
  };
  H.hooks.year.push(function (s) { s.kids.forEach(function (k) { if (k.resent && chance(0.03)) { k.resent = false; } }); });

  /* ============================================================
     Diplomacy between kingdoms
     ============================================================ */
  var FOREIGN = ['valdrenne', 'korvath', 'ostmar'];
  function D(s) { if (!s.dip) s.dip = { treaty: {}, ally: {}, spy: {}, vassal: {}, wed: {} }; ['treaty', 'ally', 'spy', 'vassal', 'wed'].forEach(function (k) { if (!s.dip[k]) s.dip[k] = {}; }); return s.dip; }
  function treatyOn(s, k) { return (D(s).treaty[k] || 0) > s.year; }
  function allyOn(s, k) { return (D(s).ally[k] || 0) > s.year; }
  function vassalOn(s, k) { return !!D(s).vassal[k]; }
  function spyOn(s, k) { return (D(s).spy[k] || 0) > s.year; }
  function allies(s) { return FOREIGN.filter(function (k) { return allyOn(s, k); }); }
  function treatiesOn(s) { return FOREIGN.filter(function (k) { return treatyOn(s, k); }); }
  function vassals(s) { return FOREIGN.filter(function (k) { return vassalOn(s, k); }); }
  function lostBy(s, k) { return H.PROV_ORDER.filter(function (id) { return H.PROV[id].realm === k && H.ownerOf(s, id) === 'me'; }).length; }
  function dsc(s, v) { var c = sc(s, v); return kidRole(s, 'diplomat') ? Math.round(c * 0.7) : c; }
  function dipOpen(s) { return s.rank >= 4 || R(s).title >= 1; }
  function status(s, k) {
    var rl = R(s), d = D(s), bits = [];
    if (rl.war && rl.war.foe === k) return 'At war';
    if (vassalOn(s, k)) bits.push('Your vassal, pays tribute');
    else if (allyOn(s, k)) bits.push('Allied until ' + d.ally[k] + (d.wed[k] ? ', bound by a royal marriage' : ''));
    else if (treatyOn(s, k)) bits.push('Treaty until ' + d.treaty[k]);
    else if ((rl.truce[k] || 0) > s.year) bits.push('Truce until ' + rl.truce[k]);
    else bits.push('No agreement');
    if (spyOn(s, k)) bits.push('your spies are there');
    return bits.join(' · ');
  }
  H.dipOpen = dipOpen; H.dipStatus = status; H.dipKingdoms = function (s) { return FOREIGN.filter(function (k) { return H.realmOwned(s, k).length; }); };
  H.colOpen = colOpen; H.bankOpen = bankOpen; H.shipUp = shipUp; H.shipMax = maxShips; H.colTotal = colTotal;
  H.dipAllies = function (s) { return s.dip ? allies(s).length : 0; };
  H.dipSpy = function (s, k) { return s.dip && spyOn(s, k) ? 0.25 : 0; };
  H.dipState = function (s) { return { treaty: treatiesOn(s), ally: allies(s), vassal: vassals(s), spy: FOREIGN.filter(function (k) { return spyOn(s, k); }) }; };

  function dipActions(s, A) {
    if(H.politics&&!H.politics.allowsFeudal(s))return;
    if (!dipOpen(s)) return;
    var rl = R(s), d = D(s), rows = [], atWar = function (k) { return rl.war && rl.war.foe === k; }, wedKid = adultKids(s).filter(function (k) { return !k.role && !k.spouse && !k.destiny && govIds(s).indexOf(k.id) < 0; })[0];
    FOREIGN.forEach(function (k) {
      var K = H.KINGDOMS[k];
      if (!H.realmOwned(s, k).length) return;
      if (vassalOn(s, k)) { rows.push({ arg: 'none:' + k, name: K.short + ' is your vassal', det: 'It pays tribute and keeps the peace', on: false, why: 'They already serve you' }); return; }
      if (atWar(k)) { rows.push({ arg: 'none:' + k, name: K.short, det: 'You are at war', on: false, why: 'You are at war with them' }); return; }
      if (!treatyOn(s, k)) {
        var c = dsc(s, 60 + 30 * rl.title);
        rows.push({ arg: 'treaty:' + k, name: 'Sign a treaty with ' + K.short, det: c + ' gold · ten years of peace · +3 prestige', note: 'No war with ' + K.short + ' until the treaty ends. They will not invade you either.', on: s.gold >= c, why: 'You need ' + (c - s.gold) + ' more gold' });
      } else if (!allyOn(s, k)) {
        var c2 = dsc(s, 140 + 40 * rl.title), pr = s.prestige >= 1200;
        rows.push({ arg: 'ally:' + k, name: 'Ally with ' + K.short, det: c2 + ' gold · fifteen years · +8 prestige', note: 'An ally sends a levy to your wars and a gift each year. In return it may call on you for help.', on: pr && s.gold >= c2, why: pr ? 'You need ' + (c2 - s.gold) + ' more gold' : 'Needs 1200 prestige' });
      } else rows.push({ arg: 'none:' + k, name: 'Allied with ' + K.short, det: 'Until ' + d.ally[k], on: false, why: 'Already allied' });
      if (!d.wed[k]) {
        var c3 = dsc(s, 180);
        rows.push({ arg: 'wed:' + k, name: 'Marry ' + (wedKid ? wedKid.name : 'a child') + ' into the royal house of ' + K.short, det: c3 + ' gold dowry · alliance for 25 years · +18 prestige', note: 'The child lives abroad and leaves the line of heirs.', on: !!wedKid && s.gold >= c3, why: wedKid ? 'You need ' + (c3 - s.gold) + ' more gold' : 'No grown, unmarried child is free' });
      }
    });
    if (rows.length) A('diplomacy', 'Crown', 'Diplomacy', treatiesOn(s).length || allies(s).length ? treatiesOn(s).length + ' treaties · ' + allies(s).length + ' allies' : 'Treaties, alliances and royal weddings', rows.some(function (o) { return o.on; }), 'Nothing you can afford',
      { choice: rows, title: 'Which court do you write to?', intro: 'Treaties bring peace, alliances bring soldiers, and a royal wedding brings both. Allied kingdoms can never be your enemy while the pact lasts.' });

    var sp = [];
    FOREIGN.forEach(function (k) {
      var K = H.KINGDOMS[k], owned = H.realmOwned(s, k);
      if (!owned.length || vassalOn(s, k)) return;
      var cs = sc(s, 50);
      if (!spyOn(s, k)) sp.push({ arg: 'spy:' + k, name: 'Plant spies in ' + K.short, det: cs + ' gold · eight years · scouts see their van clearly', note: 'Your scouts will be right about their battle array far more often. Spies may be caught.', on: s.gold >= cs, why: 'You need ' + (cs - s.gold) + ' more gold' });
      else sp.push({ arg: 'none:' + k, name: 'Spies in ' + K.short, det: 'Until ' + d.spy[k], on: false, why: 'Your spies are in place' });
      if (atWar(k) && spyOn(s, k) && !rl.war.def) {
        var cb = sc(s, 60), wk = rl.war.weak || 0;
        sp.push({ arg: 'sab:' + k, name: 'Sabotage their war effort', det: cb + ' gold · 70% to weaken the foe', note: 'Burned stores and cut bridges. A failure costs you the spy ring.', on: wk < 3 && s.gold >= cb, why: wk >= 3 ? 'They can be weakened no further' : 'You need ' + (cb - s.gold) + ' more gold' });
      }
      var lost = lostBy(s, k), vc = sc(s, 100), left = owned[0];
      if (lost >= 1 && !atWar(k)) {
        var rt = H.realmRatio ? H.realmRatio(s, k, left) : 1, why = R(s).army < 6 ? 'Needs six banners' : rt < 1.3 ? 'Your army must be clearly stronger' : 'You need ' + (vc - s.gold) + ' more gold';
        sp.push({ arg: 'vassal:' + k, name: 'Make ' + K.short + ' your vassal', det: vc + ' gold · yearly tribute · +20 prestige', note: 'They keep their lands but bow to you. Needs six banners and a clear lead over their strength.', on: R(s).army >= 6 && rt >= 1.3 && s.gold >= vc, why: why });
      }
    });
    if (sp.length) A('intel', 'Crown', 'Spies and pressure', spyCount(s) ? plural(spyCount(s), 'spy ring') + ' abroad' : 'Spies, sabotage and vassals', sp.some(function (o) { return o.on; }), 'Nothing to do here',
      { choice: sp, title: 'What do you do abroad?', intro: 'Spies show you the enemy\'s battle array. At war you can sabotage the foe. A kingdom you have beaten and out-matched can be forced to serve you.' });
  }
  function spyCount(s) { return FOREIGN.filter(function (k) { return spyOn(s, k); }).length; }

  DO.diplomacy = function (s, arg) {
    var a = String(arg).split(':'), t = a[0], k = a[1], K = H.KINGDOMS[k], d = D(s), rl = R(s), c, g;
    if (t === 'treaty') {
      c = dsc(s, 60 + 30 * rl.title); s.gold -= c; d.treaty[k] = s.year + 10; rl.truce[k] = Math.max(rl.truce[k] || 0, s.year + 10); g = addPres(s, 3);
      log(s, 'You signed a ten-year treaty with ' + K.short + ': −' + c + ' gold, +' + g + ' prestige.', 'good');
    } else if (t === 'ally') {
      c = dsc(s, 140 + 40 * rl.title); s.gold -= c; d.ally[k] = s.year + 15; rl.truce[k] = Math.max(rl.truce[k] || 0, s.year + 15); g = addPres(s, 8); firsts(s).ally = 1;
      log(s, 'You sealed an alliance with ' + K.short + ': −' + c + ' gold, +' + g + ' prestige. Their banners will stand beside yours.', 'milestone');
    } else {
      c = dsc(s, 180); s.gold -= c;
      var kid = adultKids(s).filter(function (x) { return !x.role && !x.spouse && !x.destiny && govIds(s).indexOf(x.id) < 0; })[0], sx = kid.sex === 'm' ? 'f' : 'm';
      kid.destiny = 'wed'; kid.wedTo = k;
      kid.spouse = { name: H.newName(sx, []), sex: sx, age: clamp(kid.age + rint(-3, 3), 18, 45), traits: [], gen: H.randomGenome(), house: 'the royal house of ' + K.short };
      d.wed[k] = s.year; d.ally[k] = Math.max(d.ally[k] || 0, s.year + 25); d.treaty[k] = Math.max(d.treaty[k] || 0, s.year + 25); rl.truce[k] = Math.max(rl.truce[k] || 0, s.year + 25);
      g = addPres(s, 18); firsts(s).ally = 1;
      if (!firsts(s).wed) H.notice(s, { type: 'story', pic: 'wed', title: 'A royal wedding', text: kid.name + ' of House ' + s.house + ' is married to ' + kid.spouse.name + ' of the royal house of ' + K.short + '. Two crowns drink to the match, and for a generation they will not draw swords on each other.' });
      firsts(s).wed = 1;
      log(s, kid.name + ' married ' + kid.spouse.name + ' of the royal house of ' + K.short + ': −' + c + ' gold, +' + g + ' prestige. The two crowns are allies for a generation.', 'milestone');
    }
  };
  DO.intel = function (s, arg) {
    var a = String(arg).split(':'), t = a[0], k = a[1], K = H.KINGDOMS[k], d = D(s), rl = R(s), c, g;
    if (t === 'spy') { c = sc(s, 50); s.gold -= c; d.spy[k] = s.year + 8; log(s, 'You planted spies in ' + K.short + ': −' + c + ' gold. Your scouts will see more clearly.', 'n'); }
    else if (t === 'sab') {
      c = sc(s, 60); s.gold -= c;
      if (chance(0.7)) { rl.war.weak = Math.min(3, (rl.war.weak || 0) + 1); log(s, 'Your spies burned the stores and cut the bridges of ' + K.short + ': −' + c + ' gold. The foe grows weaker.', 'good'); }
      else { delete d.spy[k]; log(s, 'Your saboteurs were caught in ' + K.short + ' and the spy ring was lost: −' + c + ' gold.', 'bad'); }
    } else {
      c = sc(s, 100); s.gold -= c; d.vassal[k] = s.year; rl.truce[k] = Math.max(rl.truce[k] || 0, s.year + 5); g = addPres(s, 20); firsts(s).vassal = 1;
      log(s, K.name + ' bowed to you and became your vassal: −' + c + ' gold, +' + g + ' prestige. It will pay tribute every year.', 'milestone');
    }
  };
  H.hooks.actions.push(dipActions);
  H.hooks.year.push(function (s) {
    if (!s.dip) return;
    var d = D(s), rl = R(s), caught = kidRole(s, 'diplomat') ? 0.05 : 0.1;
    FOREIGN.forEach(function (k) {
      var K = H.KINGDOMS[k];
      if (allyOn(s, k) || vassalOn(s, k)) rl.truce[k] = Math.max(rl.truce[k] || 0, s.year + 2);
      if (vassalOn(s, k) && chance(0.05)) { delete d.vassal[k]; addPres(s, -6); log(s, K.name + ' threw off your yoke and stopped paying tribute: −6 prestige.', 'bad'); }
      if (d.ally[k] && d.ally[k] <= s.year) { delete d.ally[k]; log(s, 'Your alliance with ' + K.short + ' ran out.', 'n'); }
      if (d.spy[k] && d.spy[k] <= s.year) delete d.spy[k];
      if (spyOn(s, k) && chance(caught)) {
        delete d.spy[k]; addPres(s, -4);
        if (allyOn(s, k)) { delete d.ally[k]; log(s, 'Your spies in ' + K.short + ' were caught. The alliance is over: −4 prestige.', 'bad'); }
        else log(s, 'Your spies in ' + K.short + ' were caught and hanged: −4 prestige.', 'bad');
      }
    });
  });
  /* an ally calls for help */
  EV['dip.call'] = {
    cooldown: 9,
    weight: function (s) { return !R(s).war && s.dip && allies(s).length ? 2.2 : 0; },
    make: function (s) {
      if (!s.dip || !allies(s).length) return null;
      var k = pick(allies(s)), K = H.KINGDOMS[k], c = sc(s, 50);
      return mk('A call to arms', 'The ruler of ' + K.name + ' reminds you of your alliance. A great vassal of his has risen against him and he asks for banners.', { k: k, c: c }, [
        O('send', 'Send two banners', 'Needs three banners. 40% to lose one. +6 prestige and a gift', R(s).army >= 3, 'You need at least three banners'),
        O('silver', 'Send silver instead', c + ' gold. The alliance holds', afford(s, c)),
        O('refuse', 'Refuse', 'The alliance ends and you lose 5 prestige')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), K = H.KINGDOMS[d.k], dd = D(s);
      if (k === 'send') {
        var gift = sc(s, 60), g = addPres(s, 6); s.gold += gift; if (dd.ally[d.k]) dd.ally[d.k] += 4;
        if (chance(0.4)) { R(s).army = Math.max(0, R(s).army - 1); log(s, 'Your banners helped ' + K.short + ' crush the rising, and one was lost: +' + gift + ' gold, +' + g + ' prestige.', 'good'); }
        else log(s, 'Your banners helped ' + K.short + ' crush the rising and came home: +' + gift + ' gold, +' + g + ' prestige.', 'good');
      } else if (k === 'silver') { pay(s, d.c); log(s, 'You sent ' + K.short + ' ' + d.c + ' gold. The alliance holds.', 'n'); }
      else { delete dd.ally[d.k]; addPres(s, -5); log(s, 'You refused ' + K.short + ' and the alliance ended: −5 prestige.', 'bad'); }
    }
  };

  /* ============================================================
     Ships and colonies
     ============================================================ */
  H.SITES = {
    sorrel: { name: 'the Isle of Sorrel',     from: 1415, cost: 150, inc: 22, text: 'Sugar and timber on a warm island, a month beyond the last known coast.' },
    ember:  { name: 'the Ember Coast',        from: 1415, cost: 170, inc: 26, text: 'Red cliffs and good harbours, and people who trade fish for iron.' },
    spice:  { name: 'Spice Harbour',          from: 1500, cost: 220, inc: 34, text: 'Pepper, cloves and a sultan who wants a friend with ships.' },
    silver: { name: 'Silver Bay',             from: 1500, cost: 260, inc: 42, text: 'A river that runs grey with silver, and a hill of ore behind it.' },
    furs:   { name: 'the Northern Fur Posts', from: 1580, cost: 240, inc: 38, text: 'Beaver and marten, and a short summer to carry them home.' }
  };
  H.SITE_ORDER = ['sorrel', 'ember', 'spice', 'silver', 'furs'];
  function Cn(s) { if (!s.col) s.col = { ships: 0, voyages: [], sites: {} }; return s.col; }
  function shipPrice(s) { return sc(s, 200); }
  function shipUp(s) { return sc(s, 6); }
  function maxShips() { return 4; }
  function colInc(s, id) { var c = Cn(s).sites[id], v = sc(s, H.SITES[id].inc) * (0.55 + 0.3 * c.lvl); if (c.unrest >= 50) v *= 0.5; return Math.round(v); }
  function colTotal(s) { var t = 0; Object.keys(Cn(s).sites).forEach(function (id) { t += colInc(s, id) - (Cn(s).sites[id].garrison ? sc(s, 10) : 0); }); return t; }
  function colCount(s) { return s.col ? Object.keys(s.col.sites).length : 0; }
  function colOpen(s) { return s.rank >= 2 && H.dy(s) >= 1415; }
  H.colCount = colCount;
  H.colState = function (s) { return Cn(s); };
  H.colInc = colInc;

  function colActions(s, A) {
    if (!colOpen(s)) return;
    var c = Cn(s), rows = [], sp = shipPrice(s), free = c.ships - c.voyages.length;
    rows.push({ arg: 'ship', name: 'Build a ship', det: sp + ' gold · ' + shipUp(s) + ' a year to keep · ' + c.ships + ' of ' + maxShips(), note: 'A ship can carry one expedition at a time. Ships can be lost to storms and pirates.', on: c.ships < maxShips() && s.gold >= sp, why: c.ships >= maxShips() ? 'No more than four ships' : 'You need ' + (sp - s.gold) + ' more gold' });
    H.SITE_ORDER.forEach(function (id) {
      var S = H.SITES[id];
      if (S.from > H.dy(s) || c.sites[id]) return;
      var busy = c.voyages.some(function (v) { return v.site === id; }), vc = sc(s, S.cost);
      rows.push({ arg: 'voyage:' + id, name: 'Send an expedition to ' + S.name, det: vc + ' gold · two years at sea · about ' + Math.round(voyageChance(s) * 100) + '% to found a colony', note: S.text, on: !busy && free >= 1 && s.gold >= vc,
        why: busy ? 'A ship is already on the way' : free < 1 ? 'You have no ship free' : 'You need ' + (vc - s.gold) + ' more gold' });
    });
    A('ships', 'Property', 'Ships and voyages', plural(c.ships, 'ship') + (c.voyages.length ? ' · ' + plural(c.voyages.length, 'voyage') + ' at sea' : ''), rows.some(function (o) { return o.on; }), 'No gold, or no ship free',
      { choice: rows, title: 'Ships and voyages', intro: 'Ships carry settlers and goods to far coasts. A successful voyage founds a colony that pays you every year. A navigator in the family helps the odds.' });
    var ids = Object.keys(c.sites), cr = [];
    ids.forEach(function (id) {
      var S = H.SITES[id], cs = c.sites[id], st = sc(s, 100), cm = sc(s, 40), gr = sc(s, 60);
      if (cs.lvl < 3) cr.push({ arg: 'settle:' + id, name: 'Send settlers to ' + S.name, det: st + ' gold · level ' + cs.lvl + ' of 3 · about +' + (colInc(s, id) ? Math.round(sc(s, S.inc) * 0.3) : 0) + ' a year', on: s.gold >= st, why: 'You need ' + (st - s.gold) + ' more gold' });
      cr.push({ arg: 'calm:' + id, name: 'Send a governor\'s gifts to ' + S.name, det: cm + ' gold · unrest ' + cs.unrest + ' of 100 · −25 unrest', on: s.gold >= cm && cs.unrest > 0, why: cs.unrest <= 0 ? 'The colony is calm' : 'You need ' + (cm - s.gold) + ' more gold' });
      cr.push({ arg: 'garrison:' + id, name: cs.garrison ? 'Recall the garrison from ' + S.name : 'Garrison ' + S.name, det: cs.garrison ? 'Saves ' + sc(s, 10) + ' a year' : gr + ' gold, then ' + sc(s, 10) + ' a year · unrest rises more slowly', on: cs.garrison || s.gold >= gr, why: 'You need ' + (gr - s.gold) + ' more gold' });
    });
    if (cr.length) A('colonies', 'Property', 'Your colonies', plural(ids.length, 'colony', 'colonies') + ' · about +' + colTotal(s) + ' a year', cr.some(function (o) { return o.on; }), 'Nothing you can afford',
      { choice: cr, title: 'Your colonies', intro: 'Settlers raise the yield. A colony in unrest pays half as much and may rise against you. Soldiers keep it quiet, at a price.' });
  }
  function voyageChance(s) { return clamp(0.62 + ((s.p.lv.navigator || 0) >= 2 ? 0.1 : 0) + (s.p.trade === 'navigator' ? 0.05 : 0), 0.3, 0.9); }
  DO.ships = function (s, arg) {
    var a = String(arg).split(':'), c = Cn(s), g;
    if (a[0] === 'ship') { var sp = shipPrice(s); s.gold -= sp; c.ships++; log(s, 'You had a ship built at the yards: −' + sp + ' gold. The house now owns ' + plural(c.ships, 'ship') + '.', 'n'); }
    else { var S = H.SITES[a[1]], vc = sc(s, S.cost); s.gold -= vc; c.voyages.push({ site: a[1], due: s.year + 2 }); log(s, 'You sent an expedition to ' + S.name + ': −' + vc + ' gold. News may take two years.', 'n'); }
  };
  DO.colonies = function (s, arg) {
    var a = String(arg).split(':'), c = Cn(s), cs = c.sites[a[1]], S = H.SITES[a[1]], g;
    if (a[0] === 'settle') { var st = sc(s, 100); s.gold -= st; cs.lvl = Math.min(3, cs.lvl + 1); log(s, 'Settlers sailed to ' + S.name + ': −' + st + ' gold. The colony is now level ' + cs.lvl + '.', 'good'); }
    else if (a[0] === 'calm') { var cm = sc(s, 40); s.gold -= cm; cs.unrest = Math.max(0, cs.unrest - 25); log(s, 'Gifts and a firm word calmed ' + S.name + ': −' + cm + ' gold.', 'n'); }
    else if (cs.garrison) { cs.garrison = false; log(s, 'You recalled the garrison from ' + S.name + '.', 'n'); }
    else { var gr = sc(s, 60); s.gold -= gr; cs.garrison = true; log(s, 'You sent soldiers to hold ' + S.name + ': −' + gr + ' gold.', 'n'); }
  };
  H.hooks.actions.push(colActions);
  H.hooks.year.push(function (s) {
    if (!s.col) return;
    var c = s.col, pres = kidRole(s, 'chaplain') ? 1 : 0, left = [];
    c.voyages.forEach(function (v) {
      if (v.due > s.year) { left.push(v); return; }
      var S = H.SITES[v.site];
      if (chance(voyageChance(s))) {
        c.sites[v.site] = { year: s.year, lvl: 1, unrest: 10, garrison: false };
        if (!firsts(s).colony) H.notice(s, { type: 'story', pic: 'colony', title: 'A colony beyond the sea', text: 'The ship has returned with word that settlers have landed at ' + S.name + ' and raised your arms over the first huts. The house now has land across the water.' });
        firsts(s).colony = 1;
        var g = addPres(s, 18);
        log(s, 'The ship came back with word: a colony was founded at ' + S.name + '. +' + g + ' prestige.', 'milestone');
      } else if (chance(0.5)) { c.ships = Math.max(0, c.ships - 1); log(s, 'The expedition to ' + S.name + ' was never heard of again. The ship is lost.', 'bad'); }
      else log(s, 'The expedition to ' + S.name + ' turned back after a bad crossing. The ship is safe, but the money is gone.', 'n');
    });
    c.voyages = left;
    if (c.voyages.length > c.ships) c.voyages = c.voyages.slice(0, c.ships);
    Object.keys(c.sites).forEach(function (id) {
      var cs = c.sites[id];
      cs.unrest = clamp(cs.unrest + rint(0, 4) - (cs.garrison ? 3 : 0) - pres, 0, 100);
    });
    var n = Object.keys(c.sites).length;
    if (n >= 2) addPres(s, Math.floor(n / 2));
  });
  EV['col.pirates'] = {
    cooldown: 10,
    weight: function (s) { return s.col && (s.col.ships > 0 || colCount(s) > 0) ? 2.2 : 0; },
    make: function (s) {
      var c1 = sc(s, 70), c2 = sc(s, 45), c = Cn(s);
      return mk('Pirates on the sea lanes', 'Corsairs are taking ships off the coast, and your cargoes sail the same water.', { c1: c1, c2: c2 }, [
        O('convoy', 'Hire an escort', c1 + ' gold. Your cargoes sail safe', afford(s, c1)),
        O('fight', 'Hunt them with your own ships', 'Needs a ship. Better with more ships. Loot and renown, or a ship lost', c.ships >= 1, 'You have no ship'),
        O('pay', 'Pay the captain a toll', c2 + ' gold', afford(s, c2)),
        O('ignore', 'Do nothing', 'Lose about a year of colonial income, and perhaps a ship')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), c = Cn(s);
      if (k === 'convoy') { pay(s, d.c1); log(s, 'An escort sailed with your cargoes and the pirates stayed away: −' + d.c1 + ' gold.', 'n'); }
      else if (k === 'fight') {
        if (chance(clamp(0.45 + 0.07 * c.ships, 0.3, 0.8))) { var loot = sc(s, rint(60, 120)), g = addPres(s, 4); s.gold += loot; log(s, 'Your ships caught the corsairs: +' + loot + ' gold, +' + g + ' prestige.', 'good'); }
        else { c.ships = Math.max(0, c.ships - 1); c.voyages = c.voyages.slice(0, c.ships); log(s, 'The corsairs sank one of your ships.', 'bad'); }
      } else if (k === 'pay') { pay(s, d.c2); log(s, 'You paid the pirate captain ' + d.c2 + ' gold to look the other way.', 'n'); }
      else {
        var loss = Math.min(s.gold, Math.max(0, colTotal(s))); s.gold -= loss;
        if (c.ships > 0 && chance(0.25)) { c.ships--; c.voyages = c.voyages.slice(0, c.ships); log(s, 'Pirates took your cargoes and a ship: −' + loss + ' gold.', 'bad'); } else log(s, 'Pirates took your cargoes: −' + loss + ' gold.', 'bad');
      }
    }
  };
  EV['col.revolt'] = {
    cooldown: 6,
    weight: function (s) { return s.col && Object.keys(s.col.sites).some(function (id) { return s.col.sites[id].unrest >= 60; }) ? 5 : 0; },
    make: function (s) {
      var id = s.col && Object.keys(s.col.sites).filter(function (q) { return s.col.sites[q].unrest >= 60; })[0]; if (!id) return null;
      var S = H.SITES[id], c1 = sc(s, 50);
      return mk('Unrest in ' + S.name, 'The settlers of ' + S.name + ' are tired of paying and say so with torches.', { id: id, c: c1 }, [
        O('troops', 'Send soldiers', 'Needs two banners. Likely to hold, at the cost of some men', R(s).army >= 2, 'You need at least two banners'),
        O('concede', 'Give them what they ask', c1 + ' gold and a calmer colony', afford(s, c1)),
        O('abandon', 'Give up the colony', 'Lose ' + S.name + ' and 10 prestige')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i), c = Cn(s), cs = c.sites[d.id], S = H.SITES[d.id]; if (!cs) return;
      if (k === 'troops') {
        if (chance(clamp(0.6 + 0.05 * R(s).army, 0.5, 0.9))) { cs.unrest = 25; var g = addPres(s, 3); log(s, 'Your soldiers put down the rising in ' + S.name + ': +' + g + ' prestige.', 'good'); }
        else { R(s).army = Math.max(0, R(s).army - 1); cs.unrest = 50; log(s, 'The settlers of ' + S.name + ' beat your soldiers back and a banner was lost.', 'bad'); }
      } else if (k === 'concede') { pay(s, d.c); cs.unrest = 20; log(s, 'You gave the settlers of ' + S.name + ' what they asked: −' + d.c + ' gold.', 'n'); }
      else { delete c.sites[d.id]; addPres(s, -10); log(s, 'You gave up ' + S.name + ': −10 prestige.', 'bad'); }
    }
  };

  /* ============================================================
     Banking and loans
     ============================================================ */
  function Bk(s) { if (!s.bank) s.bank = { debt: 0, dep: 0, since: 0 }; return s.bank; }
  function bankOpen(s) { return s.rank >= 1 && H.dy(s) >= 1300 && s.place !== 'hollowford'; }
  function creditLimit(s) { return Math.min(sc(s, 1500), sc(s, 100 + 80 * s.rank) + Math.round(s.prestige * 0.2)); }
  function loanRate(s) { return 0.11 - (s.p.trade === 'merchant' ? 0.02 : 0) - (s.guild ? 0.01 : 0); }
  function depMax(s) { return sc(s, 2000); }
  H.bankInfo = function (s) { var b = Bk(s); return { debt: b.debt, dep: b.dep, limit: creditLimit(s), rate: loanRate(s), open: bankOpen(s) }; };
  function bankActions(s, A) {
    if (!bankOpen(s)) return;
    var b = Bk(s), lim = creditLimit(s), rows = [], rate = loanRate(s);
    [100, 300, 700].forEach(function (v) {
      var amt = sc(s, v), room = lim - b.debt;
      rows.push({ arg: 'borrow:' + amt, name: 'Borrow ' + amt + ' gold', det: Math.round(rate * 100) + '% a year · you owe ' + b.debt + ' of ' + lim, note: 'The interest is taken from your income each year. A loan unpaid for too long brings the collector.', on: room >= amt, why: 'The bank will lend you no more than ' + lim + ' in all' });
    });
    if (b.debt > 0) {
      var half = Math.min(b.debt, Math.max(1, Math.round(b.debt / 2))), all = b.debt;
      rows.push({ arg: 'repay:' + half, name: 'Repay ' + half + ' gold', det: 'Half of what you owe', on: s.gold >= half, why: 'You need ' + (half - s.gold) + ' more gold' });
      if (all !== half) rows.push({ arg: 'repay:' + all, name: 'Repay all ' + all + ' gold', det: 'Clears the debt', on: s.gold >= all, why: 'You need ' + (all - s.gold) + ' more gold' });
    }
    [100, 400].forEach(function (v) {
      var amt = sc(s, v);
      rows.push({ arg: 'deposit:' + amt, name: 'Deposit ' + amt + ' gold', det: 'About +4.5% a year · you have ' + b.dep + ' in the bank', note: 'Safe, mostly. A bank can fail.', on: s.gold >= amt && b.dep + amt <= depMax(s), why: s.gold < amt ? 'You need ' + (amt - s.gold) + ' more gold' : 'The bank takes no more than ' + depMax(s) });
    });
    if (b.dep > 0) rows.push({ arg: 'withdraw:' + b.dep, name: 'Withdraw ' + b.dep + ' gold', det: 'Take all your deposit home', on: true, why: '' });
    A('bank', 'Standing', 'The bank', b.debt ? 'You owe ' + b.debt + ' gold' : b.dep ? b.dep + ' gold on deposit' : 'Loans and deposits', rows.some(function (o) { return o.on; }), 'Nothing to do at the bank',
      { choice: rows, title: 'The bank', intro: 'Borrow against your name and repay when you can. Or leave spare gold in the bank to grow slowly. The bank will lend more to the great than to the small.' });
  }
  DO.bank = function (s, arg) {
    var a = String(arg).split(':'), t = a[0], amt = Number(a[1]), b = Bk(s);
    if (t === 'borrow') { s.gold += amt; b.debt += amt; if (!b.since) b.since = s.year; log(s, 'You borrowed ' + amt + ' gold from the bank at ' + Math.round(loanRate(s) * 100) + '% a year.', 'n'); }
    else if (t === 'repay') { s.gold -= amt; b.debt -= amt; if (b.debt <= 0) { b.debt = 0; b.since = 0; firsts(s).solvent = 1; log(s, 'You repaid ' + amt + ' gold and the bank closed your account in good standing.', 'good'); } else log(s, 'You repaid ' + amt + ' gold. You still owe ' + b.debt + '.', 'n'); }
    else if (t === 'deposit') { s.gold -= amt; b.dep += amt; log(s, 'You left ' + amt + ' gold with the bank.', 'n'); }
    else { s.gold += b.dep; log(s, 'You took ' + b.dep + ' gold home from the bank.', 'n'); b.dep = 0; }
  };
  H.hooks.actions.push(bankActions);
  EV['bank.collector'] = {
    cooldown: 6,
    weight: function (s) { var b = Bk(s); return b.debt > 0 && (s.year - (b.since || s.year) >= 6 || b.debt > creditLimit(s) * 1.2) ? 4 : 0; },
    make: function (s) {
      var b = Bk(s), half = Math.min(b.debt, Math.max(1, Math.round(b.debt / 2))); if (b.debt <= 0) return null;
      return mk('The banker\'s collector', 'A man in a good coat sits in your hall, and he is not here for the beer. He holds a note for ' + b.debt + ' gold.', { half: half }, [
        O('pay', 'Pay half now', half + ' gold. He goes away satisfied', s.gold >= half, 'You need ' + (half - s.gold) + ' more gold'),
        O('plate', 'Give up the family plate', 'The debt falls by a third. −6 prestige', true),
        O('refuse', 'Throw him out', '−10 prestige and his men take a fifth of your gold')]);
    },
    resolve: function (s, i, d) {
      var b = Bk(s), k = key(d, i);
      if (k === 'pay') { s.gold -= d.half; b.debt = Math.max(0, b.debt - d.half); b.since = s.year; log(s, 'You paid the collector ' + d.half + ' gold. He will be back, but not soon.', 'n'); }
      else if (k === 'plate') { var cut = Math.round(b.debt / 3); b.debt -= cut; b.since = s.year; addPres(s, -6); log(s, 'The family plate went to the banker and the debt fell by ' + cut + ': −6 prestige.', 'bad'); }
      else { var tk = Math.round(s.gold * 0.2); s.gold -= tk; addPres(s, -10); log(s, 'You threw the collector out. His men came back at night and took ' + tk + ' gold: −10 prestige.', 'bad'); }
    }
  };
  EV['bank.run'] = {
    cooldown: 20,
    weight: function (s) { return s.bank && s.bank.dep > 0 && H.dy(s) >= 1415 ? 2 : 0; },
    make: function (s) {
      var dep = Bk(s).dep; if (dep <= 0) return null;
      return mk('A run on the bank', 'Word is out that the bank has lent too much to the crown. Crowds are at its doors, and your ' + dep + ' gold is inside.', { dep: dep }, [
        O('out', 'Take your gold out now', 'Safe: you have it home today'),
        O('stay', 'Leave it, and hope', '45% the bank fails and you lose 60% of it')]);
    },
    resolve: function (s, i, d) {
      var b = Bk(s), k = key(d, i);
      if (k === 'out') { s.gold += b.dep; log(s, 'You took ' + b.dep + ' gold out before the doors closed.', 'good'); b.dep = 0; }
      else if (chance(0.45)) { var lost = Math.round(b.dep * 0.6); b.dep -= lost; log(s, 'The bank failed. You lost ' + lost + ' gold of your deposit.', 'bad'); }
      else log(s, 'The bank held, and the crowds went home. Your gold is safe.', 'n');
    }
  };

  /* what the extra systems add to the yearly accounts */
  H.extraNet = function (s) {
    var t = 0;
    if (s.col) t += colTotal(s) - s.col.ships * shipUp(s);
    if (s.dip) {
      allies(s).forEach(function () { t += sc(s, 8); });
      vassals(s).forEach(function (k) { t += sc(s, 22) + 10 * lostBy(s, k); });
    }
    if (s.bank) t += Math.round(s.bank.dep * 0.045) - Math.round(s.bank.debt * loanRate(s));
    if (H.conquest && H.conquest.tribute) t -= H.conquest.tribute(s);
    return Math.round(t);
  };
  H.hooks.succeed.push(function (s) {
    if (s.bank && s.bank.debt > 0) log(s, 'The new master inherits a debt of ' + s.bank.debt + ' gold to the bank.', 'n');
  });

  /* ============================================================
     History: three great chains
     ============================================================ */
  /* the peasants' revolt */
  EV['ch.revolt.1'] = {
    cooldown: 80,
    weight: function (s) { var d = H.dy(s); return d >= 1352 && d <= 1450 && s.rank >= 3 && !done(s).revolt && !chainOn(s, 'revolt') ? 5 : 0; },
    make: function (s) {
      var c1 = sc(s, 60), c2 = sc(s, 90);
      return mk('Murmurs in the villages', 'Since the Grey Death there are too few hands and too many dues. In the alehouses your tenants talk of a free life, and some of them carry knives.', { c1: c1, c2: c2 }, [
        O('ease', 'Ease the dues', c1 + ' gold a year forgone at once. The tenants will remember', afford(s, c1)),
        O('guards', 'Hire guards for the manor', c2 + ' gold. You will be ready if it comes', afford(s, c2)),
        O('ignore', 'Do nothing', 'Perhaps it will pass')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i); done(s).revolt = 1;
      if (k === 'ease') { pay(s, d.c1); log(s, 'You eased the dues on your tenants: −' + d.c1 + ' gold.', 'n'); }
      else if (k === 'guards') { pay(s, d.c2); log(s, 'You hired guards for the manor: −' + d.c2 + ' gold.', 'n'); }
      else log(s, 'You ignored the talk in the villages.', 'n');
      chainNext(s, 'revolt', 2, rint(1, 2), { st: k });
    }
  };
  EV['ch.revolt.2'] = {
    make: function (s) {
      var st = cd(s, 'revolt').st || 'ignore', c1 = sc(s, 40), c2 = sc(s, 100);
      return pic('revolt', mk('The villages rise', 'A great host of peasants with scythes and pitchforks has taken the roads, and it is marching on the manors. ' + (st === 'ease' ? 'Your own tenants are said to be among the calmest.' : st === 'guards' ? 'Your guards watch the gate.' : 'Nobody has warned your household.'),
        { st: st, c1: c1, c2: c2 }, [
          O('parley', 'Ride out and parley', c1 + ' gold in gifts. A fair chance to talk them down', afford(s, c1)),
          O('crush', 'Hold the manor by force', c2 + ' gold for hired men. Hard on your name if it works', afford(s, c2)),
          O('flee', 'Leave for the town until it passes', 'You lose 80 gold of goods and 12 prestige')]));
    },
    resolve: function (s, i, d) {
      var k = key(d, i), out = { st: d.st };
      if (k === 'parley') {
        pay(s, d.c1);
        if (chance(clamp(0.5 + (d.st === 'ease' ? 0.3 : 0) - (d.st === 'ignore' ? 0.1 : 0), 0.3, 0.85))) { var g = addPres(s, 8); out.won = 1; log(s, 'You rode out and talked the peasants down: −' + d.c1 + ' gold, +' + g + ' prestige.', 'good'); }
        else { var l = Math.min(s.gold, sc(s, 100)); s.gold -= l; addPres(s, -5); out.won = 0; log(s, 'The peasants would not listen and sacked your barns before they moved on: −' + (d.c1 + l) + ' gold, −5 prestige.', 'bad'); }
      } else if (k === 'crush') {
        pay(s, d.c2);
        if (chance(clamp(0.55 + (d.st === 'guards' ? 0.25 : 0), 0.3, 0.85))) { addPres(s, -6); out.won = 1; out.cruel = 1; log(s, 'Your hired men held the manor and the rebels scattered. The hangings were remembered: −' + d.c2 + ' gold, −6 prestige.', 'n'); }
        else { var l2 = Math.min(s.gold, sc(s, 120)); s.gold -= l2; addPres(s, -10); out.won = 0; log(s, 'The manor was stormed and burned in part: −' + (d.c2 + l2) + ' gold, −10 prestige.', 'bad'); }
      } else { var lf = Math.min(s.gold, sc(s, 80)); s.gold -= lf; addPres(s, -12); out.won = 0; log(s, 'You left for the town and came back to a looted house: −' + lf + ' gold, −12 prestige.', 'bad'); }
      chainNext(s, 'revolt', 3, rint(2, 3), out);
    }
  };
  EV['ch.revolt.3'] = {
    make: function (s) {
      var o = cd(s, 'revolt'), c1 = sc(s, 70);
      return mk('The royal commission', 'The crown has sent clerks to ask what the rising was about, and every lord in the county is waiting to hear what the others will say.', { c1: c1, won: o.won || 0, cruel: o.cruel || 0 }, [
        O('free', 'Grant your tenants a charter', c1 + ' gold. Your name is spoken well, for a long time', afford(s, c1)),
        O('keep', 'Keep the old dues', 'Gain ' + sc(s, 80) + ' gold from the settlement, lose 5 prestige')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i);
      if (k === 'free') { pay(s, d.c1); var g = addPres(s, 10 + (d.won && !d.cruel ? 6 : 0)); log(s, 'You granted a charter to your tenants: −' + d.c1 + ' gold, +' + g + ' prestige. The old villages sing of it.', 'milestone'); }
      else { var gg = sc(s, 80); s.gold += gg; addPres(s, -5); log(s, 'You kept the old dues and took your share of the settlement: +' + gg + ' gold, −5 prestige.', 'n'); }
      firsts(s).revolt = 1;
    }
  };

  /* the inquisitor */
  EV['ch.inq.1'] = {
    cooldown: 80,
    weight: function (s) { var d = H.dy(s); return d >= 1470 && d <= 1650 && s.rank >= 1 && !done(s).inq && !chainOn(s, 'inq') ? 4 : 0; },
    make: function (s) {
      var c = sc(s, 50);
      return pic('inq', mk('The inquisitor comes to town', 'A grey man in black and his clerks have taken rooms at the inn. By evening a widowed herbalist, who once cured your child, is named as a witch.', { c: c }, [
        O('shield', 'Stand up for her', c + ' gold in bribes and witnesses. Risky, and brave', afford(s, c)),
        O('denounce', 'Denounce her yourself', '+5 prestige, and a clean conscience is not part of it'),
        O('silent', 'Say nothing', '−2 prestige. The matter ends')]));
    },
    resolve: function (s, i, d) {
      var k = key(d, i); done(s).inq = 1;
      if (k === 'shield') { pay(s, d.c); log(s, 'You paid witnesses to speak for the herbalist: −' + d.c + ' gold.', 'n'); chainNext(s, 'inq', 2, rint(1, 2), { st: 'shield' }); }
      else if (k === 'denounce') { var g = addPres(s, 5); log(s, 'You named the herbalist before the inquisitor, and the town thanked you: +' + g + ' prestige.', 'n'); chainNext(s, 'inq', 2, rint(1, 2), { st: 'denounce' }); }
      else { addPres(s, -2); log(s, 'The herbalist was taken away and you said nothing: −2 prestige.', 'bad'); }
    }
  };
  EV['ch.inq.2'] = {
    make: function (s) {
      var st = cd(s, 'inq').st || 'denounce', c1 = sc(s, 160), c2 = sc(s, 60);
      if (st === 'shield') return mk('The inquisitor sends for you', 'The black clerk has not forgotten who paid the witnesses. You are summoned to answer a few questions about your own household.', { st: st, c1: c1 }, [
        O('fine', 'Pay for a pardon', c1 + ' gold. It ends here', afford(s, c1)),
        O('witness', 'Call your own witnesses', 'Needs standing. 60% to clear your name and gain renown; if not, a heavier fine', s.rank >= 2, 'Needs rank: Burgher'),
        O('leave', 'Leave town for a season', 'Cost: 60 gold of goods and 8 prestige')]);
      return mk('The herbalist\'s family', 'The woman is dead, and her son and daughter have been seen near your house. Half the town is on their side now, and the other half is glad.', { st: st, c2: c2 }, [
        O('comp', 'Pay compensation', c2 + ' gold. They go away', afford(s, c2)),
        O('priest', 'Say the priest led you astray', '50%: they believe it. If not, −8 prestige'),
        O('ignore', 'Ignore them', '−6 prestige')]);
    },
    resolve: function (s, i, d) {
      var k = key(d, i);
      if (k === 'fine') { pay(s, d.c1); log(s, 'You paid for a pardon from the inquisitor: −' + d.c1 + ' gold.', 'n'); }
      else if (k === 'witness') {
        if (chance(0.6)) { var g = addPres(s, 12); log(s, 'Your witnesses spoke well and the inquisitor dropped the matter. The town remembers who stood up: +' + g + ' prestige.', 'good'); }
        else { var f = Math.min(s.gold, sc(s, 240)); s.gold -= f; addPres(s, -6); log(s, 'The witnesses faltered and you paid a heavy fine: −' + f + ' gold, −6 prestige.', 'bad'); }
      } else if (k === 'leave') { var l = Math.min(s.gold, sc(s, 60)); s.gold -= l; addPres(s, -8); log(s, 'You left town for a season and lost some goods: −' + l + ' gold, −8 prestige.', 'bad'); }
      else if (k === 'comp') { pay(s, d.c2); log(s, 'You paid the herbalist\'s children: −' + d.c2 + ' gold. They left town.', 'n'); }
      else if (k === 'priest') { if (chance(0.5)) log(s, 'You blamed the priest, and the family believed you.', 'n'); else { addPres(s, -8); log(s, 'Nobody believed you: −8 prestige.', 'bad'); } }
      else { addPres(s, -6); log(s, 'You ignored the herbalist\'s family and the town began to look at you sideways: −6 prestige.', 'bad'); }
      firsts(s).inq = 1;
    }
  };

  /* the crusade */
  function crusadeWindow(y) { return (y >= 1250 && y <= 1296) || (y >= 1396 && y <= 1450); }
  EV['ch.crusade.1'] = {
    cooldown: 60,
    weight: function (s) { var d = H.dy(s); return crusadeWindow(d) && s.rank >= 1 && !chainOn(s, 'crusade') && !done(s)['crusade' + (d < 1350 ? 'a' : 'b')] ? 4 : 0; },
    make: function (s) {
      var c1 = sc(s, 160), c2 = sc(s, 100), c3 = sc(s, 60), sons = s.kids.filter(function (k) { return k.age >= H.ADULT_AGE && k.sex === 'm' && !k.destiny && !k.role; }), son = sons[0];
      var me = s.p.age >= 18 && s.p.age <= 48 && s.p.health >= 50;
      return pic('crusade', mk('The cross is preached', 'A legate stands in the market and calls for a crusade. Every parish is asked for men, silver, or both.', { c1: c1, c2: c2, c3: c3, son: son ? son.id : 0, sn: son ? son.name : '' }, [
        O('go', 'Take the cross yourself', c1 + ' gold. Risk of death, a chance of riches', me && afford(s, c1), me ? 'You need ' + (c1 - s.gold) + ' more gold' : 'You are not fit to go'),
        O('send', son ? 'Send ' + son.name : 'Send a grown son', c2 + ' gold. Risk of death, renown if he returns', !!son && afford(s, c2), son ? 'You need ' + (c2 - s.gold) + ' more gold' : 'No grown son is free'),
        O('fund', 'Pay for others to go', c3 + ' gold, +6 prestige', afford(s, c3)),
        O('refuse', 'Decline', s.rank >= 3 ? '−3 prestige' : 'Nothing happens')]));
    },
    resolve: function (s, i, d) {
      var k = key(d, i); done(s)['crusade' + (H.dy(s) < 1350 ? 'a' : 'b')] = 1;
      if (k === 'go') { pay(s, d.c1); log(s, 'You took the cross and left your house in the hands of the steward: −' + d.c1 + ' gold.', 'milestone'); chainNext(s, 'crusade', 2, rint(2, 3), { who: 'me', roll: H.r() }); }
      else if (k === 'send') { pay(s, d.c2); var kid = s.kids.filter(function (x) { return x.id === d.son; })[0]; if (kid) kid.destiny = 'army'; log(s, d.sn + ' took the cross in your place: −' + d.c2 + ' gold.', 'milestone'); chainNext(s, 'crusade', 2, rint(2, 3), { who: 'son', son: d.son, sn: d.sn, roll: H.r() }); }
      else if (k === 'fund') { pay(s, d.c3); var g = addPres(s, 6); log(s, 'You paid for others to take the cross: −' + d.c3 + ' gold, +' + g + ' prestige.', 'good'); }
      else if (s.rank >= 3) { addPres(s, -3); log(s, 'You declined the cross, and people noticed: −3 prestige.', 'n'); }
      else log(s, 'You declined the cross.', 'n');
    }
  };
  EV['ch.crusade.2'] = {
    make: function (s) {
      var o = cd(s, 'crusade'), roll = o.roll === undefined ? 0.5 : o.roll, me = o.who === 'me', nm = me ? 'You' : (o.sn || 'Your son');
      var out = roll < (me ? 0.2 : 0.3) ? 'dead' : roll < (me ? 0.55 : 0.6) ? 'poor' : 'rich';
      var text = me ? (out === 'dead' ? 'The news comes by a monk: you did not live to see the walls. A letter in your hand tells of a fever in the camp.' : out === 'poor' ? 'You came home thin and brown, with a cough and a story. The cross was won, but little else.' : 'You came home with a chest of eastern silver and a story that will last three generations.')
        : (out === 'dead' ? nm + ' died on the road east, of fever, with a rosary in his hands.' : out === 'poor' ? nm + ' came home thin and quiet, with a scar and a few good tales.' : nm + ' came home rich and famous. The whole county turned out to see the banner.');
      return mk('News from the crusade', text, { out: out, who: o.who, son: o.son || 0, sn: o.sn || '', text: text }, [{ k: 'ok', r: 'Continue' }]);
    },
    resolve: function (s, i, d) {
      var me = d.who === 'me';
      if (d.text) log(s, d.text, d.out === 'dead' ? 'death' : 'n');
      if (d.out === 'dead') {
        if (me) { s.p.health = 0; log(s, 'You did not come back from the crusade.', 'death'); }
        else { s.kids = s.kids.filter(function (x) { return x.id !== d.son; }); addPres(s, 4); log(s, d.sn + ' died on the crusade. The house wears black for a year: +4 prestige.', 'death'); }
      } else if (d.out === 'poor') {
        var g = addPres(s, me ? 14 : 12); if (me) hurt(s, -20); else { var kid = s.kids.filter(function (x) { return x.id === d.son; })[0]; if (kid) kid.destiny = null; }
        log(s, (me ? 'You returned from the crusade with a cough and a name for piety' : d.sn + ' returned from the crusade with a name for piety') + ': +' + g + ' prestige.', 'good');
      } else {
        var gold = sc(s, 220), g2 = addPres(s, me ? 28 : 24); s.gold += gold; if (!me) { var kd = s.kids.filter(function (x) { return x.id === d.son; })[0]; if (kd) kd.destiny = null; }
        log(s, (me ? 'You returned' : d.sn + ' returned') + ' from the crusade with eastern silver: +' + gold + ' gold, +' + g2 + ' prestige.', 'milestone');
      }
      firsts(s).crusade = 1;
    }
  };

  /* ============================================================
     Achievements
     ============================================================ */
  H.hooks.ach.push(function (s, t) {
    var f = firsts(s);
    t.ally = !!f.ally; t.royalwed = !!f.wed; t.colony = !!f.colony; t.crusade = !!f.crusade; t.charter = !!f.revolt; t.vassalk = !!f.vassal; t.solvent = !!f.solvent;
    t.fleet = colCount(s) >= 3;
  });
  H.ACHIEVEMENTS.push(
    { id: 'ally',     name: 'A friend with a crown',   text: 'Seal an alliance with a foreign kingdom.' },
    { id: 'royalwed', name: 'Blood royal',             text: 'Marry a child into a royal house.' },
    { id: 'colony',   name: 'Beyond the horizon',      text: 'Found a colony overseas.' },
    { id: 'fleet',    name: 'The sun never sets',      text: 'Hold three colonies at once.' },
    { id: 'vassalk',  name: 'A kingdom at your feet',  text: 'Force a kingdom to become your vassal.' },
    { id: 'crusade',  name: 'The cross and the road',  text: 'See a crusade through to its end.' },
    { id: 'charter',  name: 'Remembered by the villages', text: 'Live through the peasants\' revolt.' },
    { id: 'solvent',  name: 'Paid in full',            text: 'Borrow from the bank and repay every coin.' });

  /* ============================================================
     The epilogue
     ============================================================ */
  H.epilogue = function (s) {
    var years = s.year - (s.start || H.LEGACY_START_YEAR), p = H.book(s), rl = R(s), best = rl.title;
    s.ancestors.forEach(function (a) { best = Math.max(best, a.title || 0); });
    var bestName = best ? H.TITLES[best].m : (s.rank >= 4 ? 'Noble' : H.RANKS[s.rank].name);
    var cols = colCount(s), dip = s.dip ? { a: allies(s).length, v: vassals(s).length } : { a: 0, v: 0 };
    var extra = [];
    if (cols) extra.push('Across the sea the house holds ' + plural(cols, 'colony', 'colonies') + '.');
    if (dip.a || dip.v) extra.push('It counts ' + (dip.a ? plural(dip.a, 'ally', 'allies') : '') + (dip.a && dip.v ? ' and ' : '') + (dip.v ? plural(dip.v, 'vassal kingdom') : '') + ' among its friends abroad.');
    if (s.bank && s.bank.debt > 0) extra.push('The bank still holds a note for ' + s.bank.debt + ' gold.');
    var verdict = H.verdict(s.prestige);
    var stats = [
      ['Years', String(years)], ['Generations', String(s.gen)], ['Prestige', String(s.prestige)], ['Highest standing', bestName],
      ['Provinces', String(H.realmFiefs(s))], ['Colonies', String(cols)], ['Battles won', String(rl.won)], ['Verdict', verdict]];
    var paras = p.concat(extra);
    var title = 'The Book of House ' + s.house;
    var text = title + '\n' + (s.start || H.LEGACY_START_YEAR) + '–' + s.year + ' · ' + plural(s.gen, 'generation') + ' · ' + s.prestige + ' prestige · ' + verdict + '\n\n' + paras.join('\n\n') + '\n\nHeirs of Aldermere';
    return { title: title, sub: (s.start || H.LEGACY_START_YEAR) + '–' + s.year, stats: stats, paras: paras, text: text, verdict: verdict, best: bestName };
  };
})(typeof window !== 'undefined' ? window : globalThis);

/* Pictures made with PixelLab. Packed by test/pack-art.js. */
(function (root) { root.Heirs = root.Heirs || {}; root.Heirs.IMG = {"house":[HOA_ASSETS[0],HOA_ASSETS[1],HOA_ASSETS[2],HOA_ASSETS[3],HOA_ASSETS[4],HOA_ASSETS[5]],"scene":{"landed":HOA_ASSETS[6],"fairs":HOA_ASSETS[7],"grey":HOA_ASSETS[8],"sail":HOA_ASSETS[9],"empire":HOA_ASSETS[10],"crowns":HOA_ASSETS[11],"reason":HOA_ASSETS[12],"battle":HOA_ASSETS[13],"crown":HOA_ASSETS[14],"colony":HOA_ASSETS[15],"wed":HOA_ASSETS[16],"crusade":HOA_ASSETS[17],"revolt":HOA_ASSETS[18],"inq":HOA_ASSETS[19]}}; })(typeof window !== "undefined" ? window : globalThis);

/* Heirs of Aldermere: pixel art drawn by code. Portraits age and inherit features; houses and era scenes are drawn on small grids. */
(function (root) {
  'use strict';
  var H = root.Heirs;
  var A = H.Art = {};

  var SKIN = ['#f7d9bd', '#ebbe96', '#cf9669', '#a9704a', '#7d4e30', '#573523'];
  var HAIR = ['#19151a', '#3b291e', '#6a4528', '#9a4a28', '#d8b056', '#c7622c'];
  var EYES = ['#2c4572', '#3f6e3c', '#5b3b22', '#707680'];
  var GREY = '#b9b9c0', WHITE = '#efecf0';
  var CLOTH = { farmer: '#7e9150', smith: '#5d6270', merchant: '#7c3d6c', innkeeper: '#a65d2e', soldier: '#6f2d2d', cleric: '#e6dfcf',
    scribe: '#2e507c', physician: '#3c6c5d', mason: '#8b806b', navigator: '#21506f' };

  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function k(v) { return Math.max(0, Math.min(255, Math.round(v * f))); }
    return '#' + ((1 << 24) | (k(r) << 16) | (k(g) << 8) | k(b)).toString(16).slice(1);
  }
  function setup(canvas, w, h) {
    canvas.width = w; canvas.height = h;
    var c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, w, h);
    return c;
  }
  function R(c, col, x, y, w, h) { c.fillStyle = col; c.fillRect(x, y, w, h || 1); }

  /* ---------- portrait: 24 x 28 grid ---------- */
  var JAW = [[6, 8, 10, 10, 10, 10, 10, 9, 8, 6, 4], [6, 8, 10, 10, 10, 10, 10, 10, 10, 8, 6], [6, 8, 10, 10, 10, 10, 9, 8, 7, 5, 3]];


  A.portrait = function (canvas, spec) {
    var c = setup(canvas, 48, 56), g = spec.g || { skin: 2, hair: 2, eyes: 0, style: 0, nose: 1, jaw: 0 };
    var age = spec.age || 0, female = spec.sex === 'f', child = age < 13, old = age >= 55;
    var skin = SKIN[g.skin] || SKIN[2], skinD = shade(skin, 0.82), skinL = shade(skin, 1.08);
    var hair = HAIR[g.hair] || HAIR[2], ec = EYES[g.eyes] || EYES[0];
    var grey = age >= 68 ? 1 : age >= 48 ? 0.45 : 0;
    function hairCol(x, y) { return grey === 1 ? (age >= 78 ? WHITE : GREY) : (grey && ((x + y) % 2 === 0) ? GREY : hair); }
    var cloth = CLOTH[spec.trade] || '#6c6c78', clothD = shade(cloth, 0.78), clothL = shade(cloth, 1.15);
    var bg = {
      farmer: '#556744', smith: '#4e5562', merchant: '#6a415f', innkeeper: '#8c5832', soldier: '#5c3b3a', cleric: '#8a8579',
      scribe: '#324a69', physician: '#37584d', mason: '#6d6657', navigator: '#28495d'
    }[spec.trade] || '#706353';
    var bg2 = shade(bg, 0.8), frame = spec.rank >= 4 ? '#d9b25a' : spec.rank >= 2 ? '#9e8f6d' : '#5a4533';
    var cx = 24;

    function CR(col, y, w, h, dx) { R(c, col, Math.round(cx - w / 2 + (dx || 0)), y, w, h || 1); }
    function outlineRows(y0, rows, fill, edge, dx) {
      for (var i = 0; i < rows.length; i++) {
        var w = rows[i], x = Math.round(cx - w / 2 + (dx || 0));
        R(c, edge, x - 1, y0 + i, w + 2, 1);
        R(c, fill, x, y0 + i, w, 1);
      }
    }

    /* portrait panel background */
    R(c, shade(frame, 0.72), 0, 0, 48, 56);
    R(c, frame, 1, 1, 46, 54);
    R(c, shade(frame, 0.65), 2, 2, 44, 52);
    for (var yy = 3; yy < 51; yy++) {
      var band = yy < 18 ? shade(bg, 1.08) : yy < 34 ? bg : shade(bg2, 1.02);
      R(c, band, 3, yy, 42, 1);
    }
    CR(shade(bg, 1.15), 8, 26, 1); CR(shade(bg, 1.1), 9, 32, 1); CR(shade(bg, 1.06), 10, 38, 1);
    R(c, shade(frame, 0.82), 4, 50, 40, 1);

    /* shoulders and torso */
    var bodyTop = child ? 34 : 32;
    var cloak = child ? [16, 22, 28, 34, 38, 40, 40, 40, 38, 36, 34, 32, 30, 28, 26, 24, 22, 20, 18, 16] :
                        [18, 24, 30, 36, 40, 42, 42, 42, 40, 38, 36, 34, 32, 30, 28, 26, 24, 22, 20, 18, 16, 14];
    outlineRows(bodyTop, cloak, cloth, clothD, 0);
    CR(clothL, bodyTop + 1, 12); CR(clothL, bodyTop + 2, 8);
    var neckY = bodyTop - 4;
    R(c, skinD, 20, neckY, 8, 5); R(c, skin, 21, neckY, 6, 5);
    CR('#eadfca', bodyTop, 16, 1);
    CR('#eadfca', bodyTop + 1, 10, 1);
    R(c, skin, 22, bodyTop, 4, 1);
    if (spec.rank >= 3) { CR('#caa147', bodyTop + 3, 22, 1); }
    if (spec.trade === 'smith') { CR('#49382b', bodyTop + 3, 24, 10); CR('#5d4a39', bodyTop + 4, 18, 8); }
    if (spec.trade === 'soldier') { CR('#aeb5c1', bodyTop + 1, 22, 3); CR('#8f96a3', bodyTop + 4, 24, 2); }
    if (spec.trade === 'cleric') { R(c, '#211c23', 23, bodyTop, 2, 22); }

    /* head */
    var headTop = child ? 12 : 10;
    var headRows = child ? [12,16,20,22,24,25,26,27,28,28,28,27,26,25,24,23,22,20,18,16,14,12] :
      (g.jaw === 2 ? [12,16,20,22,24,26,28,29,30,30,30,30,29,28,27,26,25,24,23,22,20,18,16,14] :
      g.jaw === 1 ? [12,16,20,22,24,26,28,30,31,31,31,31,31,30,29,28,27,26,25,24,22,20,18,16] :
                     [12,16,20,22,24,26,28,29,30,30,30,30,29,28,27,26,25,24,23,22,20,18,15,12]);
    outlineRows(headTop, headRows, skin, skinD, 0);
    for (var i = 0; i < headRows.length; i++) {
      var w = headRows[i];
      if (w > 14) {
        var x = Math.round(cx - w / 2);
        R(c, skinL, x + 4, headTop + i, Math.max(2, Math.floor(w * 0.22)), 1);
      }
    }
    /* ears */
    R(c, skinD, 9, headTop + 10, 2, 5); R(c, skin, 10, headTop + 10, 1, 5);
    R(c, skinD, 37, headTop + 10, 2, 5); R(c, skin, 37, headTop + 10, 1, 5);

    /* eyes, brows, nose, mouth */
    var ey = child ? headTop + 9 : headTop + 10;
    var brow = old ? shade(hairCol(18, ey), 0.82) : hairCol(18, ey);
    R(c, brow, 15, ey - 2, 6, 1); R(c, brow, 27, ey - 2, 6, 1);
    R(c, WHITE, 16, ey, 4, 2); R(c, WHITE, 28, ey, 4, 2);
    R(c, ec, 18, ey, 2, 2); R(c, ec, 28, ey, 2, 2);
    R(c, '#1d1712', 18, ey, 1, 1); R(c, '#1d1712', 28, ey, 1, 1);
    var ny = ey + 5;
    if (g.nose === 0) { R(c, skinD, 24, ny, 1, 4); R(c, skinD, 23, ny + 3, 3, 1); }
    else if (g.nose === 1) { R(c, skinD, 24, ny, 1, 5); R(c, skinD, 23, ny + 4, 3, 1); }
    else { R(c, skinD, 24, ny, 1, 4); R(c, skinD, 22, ny + 3, 4, 1); }
    var my = ny + 7;
    R(c, '#a35a58', 20, my, 8, 1);
    R(c, '#8b4747', 21, my + 1, 6, 1);
    if (old) {
      R(c, skinD, 14, ey + 3, 2, 1); R(c, skinD, 32, ey + 3, 2, 1);
      R(c, skinD, 17, my + 2, 2, 1); R(c, skinD, 29, my + 2, 2, 1);
    }
    if (age >= 70) { CR(skinD, headTop + 5, 12, 1); }

    /* hair behind head */
    if (female && !child) {
      if (g.style >= 1) {
        for (var y = headTop + 5; y <= headTop + 18; y++) { R(c, hairCol(8, y), 8, y, 5, 1); R(c, hairCol(35, y), 35, y, 5, 1); }
      }
      if (g.style === 2) {
        for (var y2 = headTop + 14; y2 <= headTop + 22; y2++) { R(c, hairCol(9, y2), 9, y2, 4, 1); R(c, hairCol(35, y2), 35, y2, 4, 1); }
      }
    }

    /* hair on top */
    if (child) {
      CR(hairCol(24, headTop - 1), headTop - 1, 16, 2); CR(hairCol(24, headTop + 1), headTop + 1, 22, 3);
      R(c, hairCol(10, headTop + 2), 11, headTop + 2, 3, 7); R(c, hairCol(36, headTop + 2), 34, headTop + 2, 3, 7);
    } else if (female) {
      CR(hairCol(24, headTop - 2), headTop - 2, 12, 1);
      CR(hairCol(24, headTop - 1), headTop - 1, 18, 2);
      CR(hairCol(24, headTop + 1), headTop + 1, 24, 3);
      CR(hairCol(24, headTop + 4), headTop + 4, 28, 3);
      R(c, hairCol(11, headTop + 4), 10, headTop + 4, 4, 12); R(c, hairCol(34, headTop + 4), 34, headTop + 4, 4, 12);
      if (g.style === 0) { CR(hairCol(24, headTop - 3), headTop - 3, 8, 1); }
      if (g.style === 2) { CR(hairCol(24, headTop + 3), headTop + 3, 30, 2); }
    } else {
      if (g.style === 2 && age >= 28) {
        R(c, hairCol(11, headTop + 2), 10, headTop + 2, 5, 10); R(c, hairCol(34, headTop + 2), 33, headTop + 2, 5, 10);
        CR(hairCol(24, headTop - 1), headTop - 1, 10, 1);
      } else {
        CR(hairCol(24, headTop - 2), headTop - 2, 10, 1);
        CR(hairCol(24, headTop - 1), headTop - 1, 18, 2);
        CR(hairCol(24, headTop + 1), headTop + 1, 24, 3);
        CR(hairCol(24, headTop + 4), headTop + 4, g.style === 1 ? 28 : 26, 2);
        R(c, hairCol(11, headTop + 3), 11, headTop + 3, 3, 9); R(c, hairCol(35, headTop + 3), 34, headTop + 3, 3, 9);
      }
    }

    /* beard / moustache */
    if (!female && !child && age >= 18) {
      if (g.style === 1) {
        CR(hairCol(24, my - 1), my - 1, 12, 2); CR(hairCol(24, my + 1), my + 1, 14, 2); CR(hairCol(24, my + 3), my + 3, 12, 2);
        CR(hairCol(24, my + 5), my + 5, 10, 2); CR(hairCol(24, my + 7), my + 7, 8, 1);
        R(c, '#a35a58', 20, my, 8, 1);
      } else if (g.style === 2) {
        CR(hairCol(24, my - 1), my - 1, 10, 2); CR(hairCol(24, my + 5), my + 5, 4, 2);
      }
    }

    /* trade headwear */
    if (!child) {
      if (spec.trade === 'farmer') {
        CR('#d8b35d', headTop - 1, 30, 2); CR('#caa147', headTop - 4, 16, 3);
      } else if (spec.trade === 'soldier') {
        CR('#8f96a3', headTop - 1, 26, 3); CR('#b2bac6', headTop - 4, 14, 3); R(c, '#8f96a3', 23, headTop + 1, 2, 8);
      } else if (spec.trade === 'navigator') {
        CR('#1f4056', headTop - 1, 26, 2); CR('#163244', headTop - 4, 18, 3); CR('#efe4cf', headTop + 1, 22, 1);
      } else if (spec.trade === 'scribe' || spec.trade === 'physician') {
        CR('#2a2630', headTop - 1, 24, 2); CR('#2a2630', headTop + 1, 28, 2);
      } else if (spec.trade === 'cleric') {
        CR(skin, headTop - 1, 10, 2);
      } else if (spec.trade === 'merchant') {
        CR('#57324d', headTop - 2, 20, 4); R(c, '#d7c78a', 31, headTop - 2, 2, 5);
      }
      if (spec.rank >= 4) {
        CR('#e1b43e', headTop - 4, 16, 1); R(c, '#e1b43e', 17, headTop - 6, 2, 3); R(c, '#e1b43e', 23, headTop - 7, 2, 4); R(c, '#e1b43e', 29, headTop - 6, 2, 3);
      } else if (spec.rank >= 3) {
        CR('#d7bf72', headTop - 3, 14, 1);
      }
    }

    /* tiny shoulder brooch */
    if (spec.rank >= 2) { R(c, '#d8b35d', 33, bodyTop + 6, 3, 3); R(c, '#f0d37b', 34, bodyTop + 7, 1, 1); }
  };


  /* ---------- houses: 56 x 36 grid ---------- */
  function ground(c) {
    R(c, '#5f8a3e', 0, 30, 56, 6); R(c, '#4b7231', 0, 30, 56, 1);
    for (var i = 0; i < 12; i++) R(c, '#79a24d', (i * 11 + 3) % 54, 31 + (i % 3) * 2, 2, 1);
  }
  function smoke(c, x, y) { R(c, '#c9c9d2', x, y, 2, 2); R(c, '#dcdce3', x + 2, y - 3, 2, 2); R(c, '#ebebf0', x + 1, y - 6, 3, 2); }
  function door(c, x, y, w, h, col) { R(c, col || '#4a2e1c', x, y, w, h); R(c, '#e3b653', x + w - 2, y + Math.floor(h / 2), 1, 1); }
  function win(c, x, y) { R(c, '#3a2a20', x - 1, y - 1, 5, 5); R(c, '#e8cf7a', x, y, 3, 3); R(c, '#3a2a20', x + 1, y, 1, 3); }
  function tileRoof(c, x0, x1, y0, rows, col) {
    for (var i = 0; i < rows; i++) {
      var a = x0 + i, b = x1 - i; if (b <= a) break;
      R(c, i % 2 ? shade(col, 0.9) : col, a, y0 + i, b - a + 1, 1);
    }
  }
  function stones(c, x, y, w, h, col) {
    R(c, col, x, y, w, h);
    for (var j = 0; j < h; j += 3) { R(c, shade(col, 0.85), x, y + j, w, 1); for (var i = (j / 3) % 2 ? 2 : 5; i < w; i += 6) R(c, shade(col, 0.85), x + i, y + j, 1, Math.min(3, h - j)); }
  }

  var HOUSE = [
    function (c) { /* rented hovel */
      R(c, '#7b5a3c', 16, 22, 24, 8); R(c, '#634830', 16, 22, 24, 1); door(c, 25, 24, 5, 6);
      for (var i = 0; i < 7; i++) R(c, i % 2 ? '#c9a24c' : '#b8913d', 13 + i, 15 + i, 30 - 2 * i, 1);
      R(c, '#9a7a34', 20, 22, 16, 1); R(c, '#6f522e', 13, 22, 30, 1); smoke(c, 36, 9);
    },
    function (c) { /* cabin */
      R(c, '#8a5a34', 13, 20, 30, 10); for (var i = 20; i < 30; i += 2) R(c, '#6d4527', 13, i, 30, 1);
      for (var k = 0; k < 8; k++) R(c, k % 2 ? '#c4a04a' : '#b58f3a', 10 + k, 11 + k, 36 - 2 * k, 1);
      R(c, '#6f522e', 10, 19, 36, 1); door(c, 24, 22, 6, 8); win(c, 16, 23); win(c, 36, 23);
      R(c, '#7a7a82', 38, 10, 4, 7); R(c, '#5d5d66', 38, 10, 4, 1); smoke(c, 38, 6);
    },
    function (c) { /* stone house */
      stones(c, 11, 18, 34, 12, '#9a9aa2'); tileRoof(c, 8, 47, 8, 10, '#a84b36');
      R(c, '#7d3828', 8, 17, 40, 1); door(c, 24, 21, 7, 9, '#4a2e1c'); win(c, 15, 22); win(c, 38, 22);
      R(c, '#7a7a82', 38, 5, 5, 8); R(c, '#5d5d66', 38, 5, 5, 1); smoke(c, 39, 1);
    },
    function (c) { /* manor: timber frame, two floors */
      R(c, '#e8dfc9', 8, 15, 40, 15); R(c, '#5a3d28', 8, 15, 40, 1); R(c, '#5a3d28', 8, 22, 40, 1);
      for (var i = 8; i <= 46; i += 8) R(c, '#5a3d28', i, 15, 2, 15);
      tileRoof(c, 5, 50, 5, 10, '#8c3b2e'); R(c, '#6e2c22', 5, 14, 46, 1);
      win(c, 12, 17); win(c, 26, 17); win(c, 40, 17); win(c, 12, 25); win(c, 40, 25); door(c, 25, 23, 7, 7);
      R(c, '#7a7a82', 11, 1, 4, 8); R(c, '#7a7a82', 41, 1, 4, 8); smoke(c, 12, -2 + 2);
    },
    function (c) { /* great hall */
      stones(c, 4, 14, 48, 16, '#a3a3ab'); tileRoof(c, 2, 53, 3, 11, '#3f4f6b'); R(c, '#2d3a50', 2, 13, 52, 1);
      R(c, '#7a7a82', 8, 0, 4, 8); R(c, '#7a7a82', 44, 0, 4, 8);
      for (var i = 0; i < 4; i++) win(c, 10 + i * 9, 18);
      R(c, '#4a2e1c', 24, 20, 8, 10); R(c, '#2b1a10', 26, 20, 4, 1); R(c, '#2b1a10', 25, 21, 6, 1); R(c, '#4a2e1c', 24, 20, 8, 10);
      R(c, '#e3b653', 29, 25, 1, 1);
      R(c, '#5a3d28', 27, -3 + 4, 1, 6); R(c, '#c5351f', 28, 1 + 0, 5, 3);
    },
    function (c) { /* fortified keep */
      stones(c, 18, 6, 20, 24, '#8e8e98'); stones(c, 6, 18, 14, 12, '#9a9aa4'); stones(c, 36, 18, 14, 12, '#9a9aa4');
      for (var i = 0; i < 5; i++) { R(c, '#8e8e98', 18 + i * 5, 3, 3, 3); }
      for (var j = 0; j < 3; j++) { R(c, '#9a9aa4', 6 + j * 5, 15, 3, 3); R(c, '#9a9aa4', 36 + j * 5, 15, 3, 3); }
      R(c, '#2b2630', 25, 20, 6, 10); R(c, '#2b2630', 26, 19, 4, 1); R(c, '#6a5a44', 25, 22, 6, 1); R(c, '#6a5a44', 25, 26, 6, 1);
      R(c, '#e8cf7a', 27, 11, 2, 4); R(c, '#e8cf7a', 22, 22, 1, 3); R(c, '#e8cf7a', 33, 22, 1, 3);
      R(c, '#5a3d28', 27, -1, 1, 5); R(c, '#c5351f', 28, -1, 6, 3); R(c, '#e1b43e', 30, 0, 2, 1);
    }
  ];
  function houseProc(canvas, level) {
    var c = setup(canvas, 56, 36);
    ground(c);
    (HOUSE[Math.max(0, Math.min(5, level))])(c);
  }
  /* PixelLab pictures are used when they have loaded; the code-drawn art is the stand-in until then. */
  var cache = {};
  function pic(src) { var i = cache[src]; if (!i) { i = cache[src] = new Image(); i.src = src; } return i; }
  function viaPic(canvas, src, w, h, proc, again) {
    var im = src ? pic(src) : null;
    if (im && im.complete && im.naturalWidth) { var c = setup(canvas, im.naturalWidth, im.naturalHeight); c.drawImage(im, 0, 0); return; }
    var t = document.createElement('canvas'); proc(t);
    var c2 = setup(canvas, w, h); c2.drawImage(t, 0, 0, w, h);
    if (im && !im.complete) im.addEventListener('load', again, { once: true });
  }
  A.house = function (canvas, level) {
    var lv = Math.max(0, Math.min(5, level));
    viaPic(canvas, H.IMG && H.IMG.house[lv], 96, 96, function (t) { houseProc(t, lv); }, function () { A.house(canvas, lv); });
  };

  /* ---------- era scenes: 96 x 28 grid ---------- */
  var SKY = {
    landed:  ['#b9d7e8', '#d7e8ee'], fairs: ['#f1cf8a', '#f8e6b8'], grey: ['#7e8a74', '#a3ac98'],
    sail: ['#9ac6dd', '#cfe6ee'], empire: ['#e7a76a', '#f4d19a'], crowns: ['#a9a3d0', '#d2cde6'], reason: ['#8fa8c8', '#c3d1e2']
  };
  function sky(c, id) {
    var s = SKY[id]; R(c, s[0], 0, 0, 96, 12); R(c, s[1], 0, 12, 96, 16);
    R(c, shade(s[1], 1.03), 0, 8, 96, 1);
  }
  function hills(c, col, base, amp, ph) {
    for (var x = 0; x < 96; x++) { var h = Math.round(base - amp * Math.abs(Math.sin((x + ph) / 11))); R(c, col, x, h, 1, 28 - h); }
  }
  function tent(c, x, y, col) { for (var i = 0; i < 5; i++) R(c, i % 2 ? '#f0e6d0' : col, x + 4 - i, y + i, 2 * i + 2, 1); R(c, '#5a3d28', x + 5, y - 3, 1, 3); R(c, col, x + 6, y - 3, 3, 2); R(c, '#3a2a20', x + 3, y + 5, 4, 3); }
  function ship(c, x, y, big) {
    R(c, '#4a2e1c', x, y + 8, big ? 16 : 11, 3); R(c, '#4a2e1c', x + 1, y + 11, big ? 14 : 9, 1);
    R(c, '#5a3d28', x + 5, y, 1, 9); R(c, '#f2eadb', x + 6, y + 1, big ? 6 : 4, 6); R(c, '#e6dcc2', x + 1, y + 3, 4, 4);
    if (big) { R(c, '#5a3d28', x + 12, y + 3, 1, 6); R(c, '#f2eadb', x + 13, y + 4, 3, 4); R(c, '#c5351f', x + 6, y - 1, 3, 1); }
  }
  var SCENE = {
    landed: function (c) {
      hills(c, '#8fae62', 19, 5, 0); hills(c, '#6f9a49', 23, 3, 17);
      R(c, '#7b5a3c', 16, 20, 8, 5); for (var i = 0; i < 4; i++) R(c, '#c4a04a', 15 + i, 17 + i, 10 - 2 * i, 1);
      R(c, '#7b5a3c', 30, 21, 7, 4); for (var j = 0; j < 4; j++) R(c, '#c4a04a', 29 + j, 18 + j, 9 - 2 * j, 1);
      R(c, '#9a9aa2', 66, 9, 8, 15); R(c, '#9a9aa2', 65, 6, 10, 3); for (var k = 0; k < 4; k++) R(c, '#9a9aa2', 65 + k * 3, 4, 2, 2); R(c, '#3a2a30', 69, 19, 2, 5);
      for (var f = 0; f < 6; f++) R(c, f % 2 ? '#d9bd5f' : '#c4a843', 44 + f * 3, 22, 2, 5);
    },
    fairs: function (c) {
      hills(c, '#a3b56a', 21, 3, 5); tent(c, 14, 15, '#c5351f'); tent(c, 36, 14, '#2a3478'); tent(c, 58, 15, '#1e7a71');
      R(c, '#6b4a2e', 0, 24, 96, 4); for (var i = 0; i < 9; i++) R(c, ['#c5351f', '#f0ae1b', '#2a3478'][i % 3], 4 + i * 11, 7 + (i % 2), 3, 4);
      R(c, '#5a3d28', 80, 14, 1, 10); R(c, '#9a9aa2', 76, 10, 9, 4);
    },
    grey: function (c) {
      hills(c, '#5d6a52', 20, 4, 8); hills(c, '#47523f', 24, 2, 3);
      R(c, '#3a3028', 22, 8, 2, 16); R(c, '#3a3028', 18, 11, 5, 1); R(c, '#3a3028', 24, 13, 5, 1); R(c, '#3a3028', 20, 9, 1, 3);
      R(c, '#1c1a1e', 17, 9, 2, 1); R(c, '#1c1a1e', 27, 12, 2, 1); R(c, '#1c1a1e', 14, 5, 2, 1); R(c, '#1c1a1e', 36, 7, 2, 1);
      R(c, '#4a3a2c', 52, 20, 10, 4); R(c, '#2a2018', 50, 24, 4, 3); R(c, '#2a2018', 60, 24, 4, 3);
      R(c, '#f0a02a', 72, 20, 4, 4); R(c, '#e65a1c', 73, 18, 2, 2); R(c, '#9a9aa2', 74, 10, 2, 8); R(c, '#bdbdc4', 76, 6, 3, 3);
    },
    sail: function (c) {
      R(c, '#4c82a8', 0, 17, 96, 11); for (var i = 0; i < 14; i++) R(c, '#6fa2c4', (i * 17) % 92, 19 + (i % 4) * 2, 4, 1);
      ship(c, 14, 4, false); ship(c, 50, 6, false); R(c, '#9a9aa2', 76, 11, 14, 6); R(c, '#8a5a34', 74, 17, 22, 3);
      R(c, '#a84b36', 78, 8, 10, 3); R(c, '#7a7a82', 83, 4, 3, 5);
    },
    empire: function (c) {
      R(c, '#3f7898', 0, 17, 96, 11); for (var i = 0; i < 14; i++) R(c, '#5d9abc', (i * 13) % 92, 19 + (i % 4) * 2, 4, 1);
      ship(c, 8, 1, true); ship(c, 40, 4, true);
      R(c, '#b9a07a', 68, 10, 12, 8); R(c, '#8c3b2e', 67, 8, 14, 3); R(c, '#b9a07a', 82, 12, 10, 6); R(c, '#8c3b2e', 81, 10, 12, 3); R(c, '#6b4a2e', 66, 18, 28, 3);
    },
    crowns: function (c) {
      hills(c, '#7f9a73', 21, 3, 4);
      R(c, '#a9a9b6', 26, 10, 44, 14); R(c, '#8f8fa0', 26, 10, 44, 1);
      for (var i = 0; i < 3; i++) { var x = 26 + i * 20; R(c, '#a9a9b6', x, 3, 6, 8); R(c, '#4f4a85', x - 1, 0, 8, 3); R(c, '#4f4a85', x + 1, -1, 4, 1); R(c, '#c5351f', x + 6, 1, 4, 2); }
      R(c, '#34304f', 44, 16, 8, 8); R(c, '#e8cf7a', 31, 15, 2, 3); R(c, '#e8cf7a', 61, 15, 2, 3);
    },
    reason: function (c) {
      hills(c, '#88a07a', 21, 3, 9);
      R(c, '#d9d4c4', 20, 12, 14, 12); R(c, '#5a6a8a', 22, 7, 10, 5); R(c, '#5a6a8a', 24, 5, 6, 2); R(c, '#2a3040', 26, 8, 2, 4);
      R(c, '#a84b36', 52, 14, 16, 10); R(c, '#7a7a82', 56, 4, 4, 11); R(c, '#bdbdc6', 58, 1, 4, 3); R(c, '#cfcfd6', 61, -1, 4, 3);
      R(c, '#3a3a44', 80, 12, 1, 12); R(c, '#e8cf7a', 79, 10, 3, 3); R(c, '#3a3a44', 88, 12, 1, 12); R(c, '#e8cf7a', 87, 10, 3, 3);
    }
  };
  /* Original procedural skyline scenes, no external art dependency. */
  ['industrial','modern','postwar','global'].forEach(function(id,era){
    SKY[id]=[['#a7a4a0','#d3c4a8'],['#9bafbf','#e3d6c3'],['#a1c5d5','#d5e0dc'],['#667f9d','#ccdbe3']][era];
    SCENE[id]=function(c){
      hills(c,'#87958c',20,3,7);
      var palette=['#89766b','#9e9a8d','#a0b6bc','#7b8fa6'];
      for(var i=0;i<7;i++){var x=3+i*13,w=10+(i%2),ht=7+((i*3+era*5)%9)+era*2,y=24-ht;R(c,palette[era],x,y,w,ht);R(c,'#53636b',x+w-2,y,2,ht);
        for(var yy=y+2;yy<23;yy+=3)for(var xx=x+2;xx<x+w-2;xx+=3)R(c,era>=2?'#b9dbe0':'#e6cc91',xx,yy,1,2);
        if(era===0&&i%2===0){R(c,'#6e5751',x+2,y-5,2,6);R(c,'#bdc0bd',x+3,y-7,4,2);}
      }
      R(c,'#575d62',0,24,96,4);for(var k=0;k<96;k+=9)R(c,'#e1d8ac',k,26,4,1);
      if(era>0){R(c,'#a75244',16,23,11,3);R(c,'#c7dce0',19,21,6,2);R(c,'#30353a',18,26,2,1);R(c,'#30353a',24,26,2,1);}
    };
  });
  SKY.automation=['#7999b0','#d3e4e6'];SKY.spaceage=['#243953','#7892b5'];
  ['automation','spaceage'].forEach(function(id,i){SCENE[id]=function(c){
    hills(c,i?'#53677c':'#719b93',20,3,7);
    for(var k=0;k<8;k++){var x=2+k*12,w=9,ht=7+(k*7%11)+i*2,y=24-ht;R(c,i?'#60738f':'#a3bcc0',x,y,w,ht);R(c,'#374f66',x+w-2,y,2,ht);
    for(var yy=y+2;yy<23;yy+=3)for(var xx=x+1;xx<x+w-2;xx+=3)R(c,'#c7e9ed',xx,yy,1,1);
    if(k%2===0){R(c,'#344e6a',x,y-1,w,1);R(c,'#86c7d4',x+2,y-2,w-4,1);}}
    R(c,'#4e646e',0,24,96,4);for(var k=0;k<96;k+=12)R(c,'#bddecb',k,26,6,1);
    R(c,'#bfd0dd',14,8,7,2);R(c,'#e5e3b2',15,10,5,1);R(c,'#bfd0dd',65,5,9,2);
    if(i){R(c,'#dae4e9',82,2,2,12);R(c,'#b4dce6',81,6,4,6);R(c,'#eabf8d',82,14,2,3);}
  };});
  function sceneProc(canvas, eraId) {
    var c = setup(canvas, 96, 28);
    var key = SCENE[eraId] ? eraId : (eraId==='automation'||eraId==='spaceage')?'global': (eraId === 'industrial' || eraId === 'modern' || eraId === 'postwar' || eraId === 'global') ? 'reason' : 'landed';
    sky(c, key);
    SCENE[key](c);
  }
  A.scene = function (canvas, eraId) {
    viaPic(canvas, H.IMG && H.IMG.scene[eraId], 256, 96, function (t) { sceneProc(t, eraId); }, function () { A.scene(canvas, eraId); });
  };

  /* draw every canvas that asks for art */
  A.paintAll = function (rootEl) {
    var list = (rootEl || document).querySelectorAll('canvas[data-art]');
    for (var i = 0; i < list.length; i++) {
      var cv = list[i], kind = cv.getAttribute('data-art'), spec = {};
      try { spec = JSON.parse(cv.getAttribute('data-spec') || '{}'); } catch (e) { spec = {}; }
      if (kind === 'portrait') A.portrait(cv, spec);
      else if (kind === 'house') A.house(cv, spec.level || 0);
      else if (kind === 'scene') A.scene(cv, spec.era || 'landed');
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
