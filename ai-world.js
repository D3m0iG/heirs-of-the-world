/* Heirs of the World AI: Living World (Heirs AI 4.0, Beta 0.12.0). Engine side, no browser APIs, loaded by the tests too.

   The AI is the narrator of the world, not its ruler. The simulation already runs the world without the player (27 states and their
   regimes, treaties and conflicts, technology, towns and populations, rival houses); this file reads what the engine itself recorded
   and lets the AI tell it:
   - Annals: every 25 years of play, a chronicle entry for the period, written from facts the engine collects (facts()).
   - Lives: when a head of the house dies, a short biography written from the game's own record of that life.
   - Memory across generations: up to two unfinished stories pass to the heir (see threadsOf in ai-director.js); past lives,
     recent world facts, the technologies this world has discovered and the nature of rival houses go to every provider request.
   - Technology by world: techCheck() refuses any AI text that names something this world's simulation has not discovered yet,
     so an alternative world where steam came late does not get railways early (on top of the age word list).
   Nothing written here changes the game: annals and lives are prose kept in the save; a rival house's nature is flavour.
   Everything lives in s.ai.world, inside the AI state. With the AI off nothing here runs, draws a random number or changes the game. */
(function (root) {
  'use strict';
  var H = root.Heirs, ai = H && H.ai;
  if (!ai) return;
  var clamp = H.clamp;

  /* ---------- tables ---------- */

  var LIMITS = {
    annalYears: 25,        // calendar years between two entries of the chronicle
    facts: 24, factText: 170, jobs: 4,
    title: 60, text: 900, sum: 160, aim: 80, houses: 8,
    annals: 24,            // entries kept in full; older ones keep their title and summary only
    annalsMax: 80, lives: 12, livesMax: 100,
    recent: 6, recentYears: 40, tech: 18, pastLives: 3, notes: 8, people: 6, raw: 20000
  };
  /* Words that name a technology of the engine's own tree (world-technology.js). A text that uses one before this world discovered it is refused. */
  var TECH_WORDS = {
    printing: /\b(printing press(es)?|printed (books?|pamphlets?|sheets?|bibles?)|print shops?|printing houses?)\b/i,
    steam: /\b(steam (engines?|power|pumps?|ships?|mills?|hammers?|looms?)|steamships?|steamboats?|steamers?)\b/i,
    rail: /\b(railways?|railroads?|locomotives?|train stations?|railway stations?|rail lines?|steam trains?)\b/i,
    electricity: /\b(electricity|electric (lights?|lamps?|power|motors?|trams?|works)|power lines?|light bulbs?|power stations?)\b/i,
    aviation: /\b(aeroplanes?|airplanes?|aircraft|airlines?|airports?|aviation|flying machines?|airfields?)\b/i,
    computing: /\b(computers?|computing|software|microchips?|programmers?)\b/i,
    rocketry: /\b(space rockets?|orbital rockets?|launch pads?|rocketry)\b/i,
    satellite: /\b(satellites?)\b/i,
    internet: /\b(internet|websites?|e-?mails?|online|social media)\b/i,
    robotics: /\b(robots?|robotic|robotics)\b/i,
    ai: /\b(artificial intelligence|thinking machines?)\b/i,
    lunar_habitat: /\b(lunar (bases?|habitats?|colon(y|ies))|moon bases?)\b/i,
    mars_habitat: /\b(mars colon(y|ies)|martian (habitats?|colon(y|ies)|settlements?))\b/i,
    fusion: /\b(fusion (reactors?|power|plants?))\b/i
  };
  var NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, a: 1, an: 1, no: 0 };
  var NUM_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  /* "his son Pedro": the family's members are the engine's, and their names stay out of what the AI writes (they are typed or private). */
  var FAMILY_NAMED = /\b(his|her|their|a|the|whose|eldest|youngest|only|second|first|elder|younger)\s+(son|daughter|wife|husband|heir|heiress|grandson|granddaughter|firstborn|child|spouse),?\s+(named |called )?[A-Z][a-z]{2,}/;
  var PLACE_OK = ['name', 'house', 'heir', 'place', 'country', 'spouse'];

  /* ---------- small helpers ---------- */

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function numOr(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function int(v, lo, hi, d) { return typeof v === 'number' && isFinite(v) ? Math.round(clamp(v, lo, hi)) : d; }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function cap(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
  function lc(t) { return t ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  function words(n) { return n >= 0 && n < NUM_WORDS.length ? NUM_WORDS[n] : String(n); }
  function plural(n, one, many) { return words(n) + ' ' + (n === 1 ? one : many); }
  /* Cleans a text of the chronicle: the usual cleaning (no markup, links or unknown braces), with {heir} allowed too. */
  function clean(v, max, required) {
    if (typeof v === 'string') v = v.replace(/\{heir\}/g, '§HEIR§');
    var t = ai.cleanText(v, max, required);
    if (!t) return t;
    if (/\{(rival|person)\}/.test(t)) return null;
    return t.replace(/§HEIR§/g, '{heir}');
  }

  /* ---------- technology of this world ---------- */

  function discovered(s, id) { var t = s.technology && s.technology.discovered; return !!(t && typeof t[id] === 'number' && t[id] <= s.year); }
  /* '' when the text names only technology this world has discovered, otherwise the reason. Without the engine's technology state, nothing is checked. */
  function techCheck(s, text) {
    if (!s || !s.technology || !isObj(s.technology.discovered)) return '';
    for (var id in TECH_WORDS) {
      if (!own(TECH_WORDS, id) || !TECH_WORDS[id].test(text) || discovered(s, id)) continue;
      var T = (H.technology.tree || []).filter(function (x) { return x.id === id; })[0];
      return 'it speaks of ' + lc(T ? T.name : id) + ', which this world has not discovered yet';
    }
    return '';
  }
  /* The technologies a text needs (ids), and whether this world has them all now: an AI event waits until it has (see fits in ai-director.js). */
  function techNeeds(text) { return Object.keys(TECH_WORDS).filter(function (id) { return TECH_WORDS[id].test(text); }); }
  function techKnown(s, ids) { return !s.technology || !isObj(s.technology.discovered) || ids.every(function (id) { return !own(TECH_WORDS, id) || discovered(s, id); }); }
  function techNames(s) {
    var d = s.technology && s.technology.discovered; if (!isObj(d)) return [];
    return (H.technology.tree || []).filter(function (t) { return typeof d[t.id] === 'number' && d[t.id] <= s.year; }).map(function (t) { return t.name; }).slice(-LIMITS.tech);
  }

  /* ---------- state ---------- */

  function freshWorld() { return { v: 1, last: null, jobs: [], annals: [], lives: [], houses: {}, fam: null, rank: [] }; }
  function soundEntry(e, life) {
    return isObj(e) && typeof e.t === 'string' && e.t && typeof e.sum === 'string' && (e.x === undefined || typeof e.x === 'string') && typeof e.y0 === 'number' && typeof e.y1 === 'number' && (!life || typeof e.g === 'number');
  }
  function repair(a) {
    var w = a.world;
    if (!isObj(w)) w = a.world = freshWorld();
    w.v = 1; w.last = typeof w.last === 'number' && isFinite(w.last) ? w.last : null;
    if (!Array.isArray(w.jobs)) w.jobs = [];
    w.jobs = w.jobs.filter(function (j) { return isObj(j) && (j.k === 'annals' ? typeof j.from === 'number' && typeof j.to === 'number' : j.k === 'life' && isObj(j.d) && typeof j.d.g === 'number'); }).slice(-LIMITS.jobs);
    ['annals', 'lives'].forEach(function (k) {
      if (!Array.isArray(w[k])) w[k] = [];
      w[k] = w[k].filter(function (e) { return soundEntry(e, k === 'lives'); }).map(function (e) {
        var o = { y0: e.y0, y1: e.y1, t: e.t.slice(0, LIMITS.title + 1), sum: e.sum.slice(0, LIMITS.sum + 1), src: str(e.src, 12), g: int(e.g, 0, 9999, 0) };
        if (typeof e.x === 'string') o.x = e.x.slice(0, LIMITS.text + 1);
        return o;
      });
    });
    compact(w);
    if (!isObj(w.houses)) w.houses = {};
    Object.keys(w.houses).forEach(function (n) {
      var h = w.houses[n];
      if (!isObj(h) || typeof h.aim !== 'string' || !Array.isArray(h.traits)) { delete w.houses[n]; return; }
      h.traits = h.traits.filter(function (t) { return ai.TRAITS.indexOf(t) >= 0; }).slice(0, 2); h.aim = h.aim.slice(0, LIMITS.aim + 1); h.y = int(h.y, 0, 99999, 0);
    });
    if (Object.keys(w.houses).length > LIMITS.houses * 2) w.houses = {};
    if (!isObj(w.fam)) w.fam = null;
    else ['kids', 'sons', 'daughters', 'grand'].forEach(function (k) { w.fam[k] = int(w.fam[k], 0, 99, 0); });
    w.rank = Array.isArray(w.rank) ? w.rank.filter(function (n) { return typeof n === 'string'; }).slice(0, 12) : [];
    return w;
  }
  /* Long games: only the newest entries keep their full text; the oldest go first when the list is full. */
  function compact(w) {
    if (w.annals.length > LIMITS.annalsMax) w.annals.splice(0, w.annals.length - LIMITS.annalsMax);
    if (w.lives.length > LIMITS.livesMax) w.lives.splice(0, w.lives.length - LIMITS.livesMax);
    for (var i = 0; i < w.annals.length - LIMITS.annals; i++) delete w.annals[i].x;
    for (var k = 0; k < w.lives.length - LIMITS.lives; k++) delete w.lives[k].x;
  }
  var checked = typeof WeakSet === 'function' ? new WeakSet() : null;
  function world(s) {
    var a = s && ai.ensure(s); if (!a) return null;
    if (!checked || !isObj(a.world) || !checked.has(a.world)) { repair(a); if (checked) checked.add(a.world); }
    return a.world;
  }

  /* ---------- facts the engine recorded (nothing typed by the player) ---------- */

  function homeName(s) { return H.geo && s.geography ? H.geo.countryName(s.geography) : ''; }
  function regimeName(id) { var R = H.politics && H.politics.regimes && H.politics.regimes[id]; return R ? R.name : String(id || ''); }
  /* World facts of a period, oldest first, as plain sentences. Home country first, then technology, then the wider world. */
  function worldFacts(s, from, to) {
    var home = homeName(s), out = [];
    function add(y, t, w) { if (y >= from && y <= to && t) out.push({ y: y, t: t.slice(0, LIMITS.factText), w: w }); }
    (s.hist || []).forEach(function (h) {
      var m = /^([A-Z][A-Za-z .'-]{1,40}): (.{2,60}) → (.{2,60})\.$/.exec(String(h.t || ''));
      if (m) add(h.y, 'In ' + h.y + ' ' + m[1] + ' went from ' + lc(m[2]) + ' to ' + lc(m[3]) + '.', m[1] === home ? 3 : 1);
    });
    var tech = s.technology && Array.isArray(s.technology.history) ? s.technology.history : [];
    tech.forEach(function (h) { var m = /^(.{2,60}) discovered/.exec(String(h.text || '')); if (m) add(h.year, 'In ' + h.year + ' the world learned of ' + lc(m[1]) + '.', 2); });
    var beta = s.betaWorld && Array.isArray(s.betaWorld.history) ? s.betaWorld.history : [];
    beta.forEach(function (h) { var t = String(h.text || ''); if (/[<>{}]/.test(t)) return; add(h.year, 'In ' + h.year + ', ' + t.replace(/\.$/, '') + '.', home && t.indexOf(home) >= 0 ? 3 : /war|conflict|peace|invad|occup/i.test(t) ? 2 : 0); });
    var conq = s.conquest && Array.isArray(s.conquest.history) ? s.conquest.history : [];
    conq.forEach(function (h) { var t = String(h.text || ''); if (!/[<>{}]/.test(t)) add(h.year, 'In ' + h.year + ', ' + t.replace(/\.$/, '') + '.', 3); });
    /* the most telling first, then put back in order of years */
    out.sort(function (x, y) { return y.w - x.w || x.y - y.y; });
    return out.slice(0, LIMITS.facts).sort(function (x, y) { return x.y - y.y; }).map(function (f) { return f.t; });
  }
  /* The rival houses ordered by standing; a change of the foremost house is a fact of the period. */
  function houseFacts(s, w) {
    var order = s.rivals.slice().sort(function (x, y) { return (y.prestige || 0) - (x.prestige || 0); }).map(function (r) { return r.name; }), out = [];
    if (order.length && w.rank.length && order[0] !== w.rank[0]) out.push('House ' + order[0] + ' became the foremost of the rival houses, ahead of House ' + w.rank[0] + '.');
    w.rank.forEach(function (n) { if (order.indexOf(n) < 0) out.push('House ' + n + ' is no longer counted among the rival houses.'); });
    order.forEach(function (n) { if (w.rank.length && w.rank.indexOf(n) < 0) out.push('House ' + n + ' rose to be counted among the rival houses.'); });
    w.rank = order.slice(0, 12);
    return out;
  }
  /* The family's own facts of a period: the AI's notes (names stay as {name}, which in annals means the head of that time). */
  function familyFacts(s, from, to) {
    var a = s.ai, cur = s.gen;
    return a.mem.facts.filter(function (f) { return f.y >= from && f.y <= to && f.k === 'fact'; }).slice(-8).map(function (f) {
      return f.y + ': ' + f.t.replace(/\{name\}/g, f.g === cur ? '{name}' : 'the head of the house in that time').replace(/\{spouse\}/g, 'the spouse');
    });
  }

  /* ---------- jobs: what is waiting to be written ---------- */

  function snapshot(s) {
    var sons = s.kids.filter(function (k) { return k.sex !== 'f'; }).length;
    return { kids: s.kids.length, sons: sons, daughters: s.kids.length - sons, grand: s.grand.length, spouse: !!s.spouse };
  }
  function push(w, job) { w.jobs.push(job); if (w.jobs.length > LIMITS.jobs) { var i = w.jobs.findIndex(function (j) { return j.k === 'annals'; }); w.jobs.splice(i < 0 ? 0 : i, 1); } }
  /* Every year (AI on): remember the family as it stands (for the life written at death) and plan the next entry of the annals. Draws no random number. */
  H.hooks.year.push(function (s) {
    if (!ai.active(s) || !s.ai) return;
    var w = world(s); if (!w) return;
    w.fam = snapshot(s);
    /* 8.0: friendship and enmity fade when nobody keeps them up (a tenth a year for people the family has not dealt with for two years) */
    s.ai.mem.people.forEach(function (p) { if (!p.gone && typeof p.bond === 'number' && p.bond !== 0 && s.year - (p.last || p.met || 0) >= 2) p.bond = p.bond > 0 ? Math.floor(p.bond * 0.9) : Math.ceil(p.bond * 0.9); });
    if (w.last === null) { w.last = s.year; if (!w.rank.length) houseFacts(s, w); return; }
    if (s.year - w.last >= LIMITS.annalYears) { push(w, { k: 'annals', from: w.last + 1, to: s.year, houses: houseFacts(s, w) }); w.last = s.year; }
  });
  function heirWord(s, kind) {
    var f = s.p.sex === 'f';
    return kind === 'grand' ? (f ? 'granddaughter' : 'grandson') : kind === 'kid' ? (f ? 'daughter' : 'son') : (f ? 'heiress' : 'heir');
  }
  /* At the death of a head of the house: the life to be written (from the engine's own record), and the stories the heir inherits. */
  H.hooks.succeed.push(function (s, info) {
    if (!s.ai) return;
    var a = ai.ensure(s); if (!a || !a.on) return;
    var w = world(s), old = s.gen - 1, dead = s.ancestors && s.ancestors[s.ancestors.length - 1];
    /* stories: the two newest unfinished ones pass to the heir; the rest are closed */
    var open = a.mem.facts.filter(function (f) { return f.th === 1 && f.id && f.g === old && f.leg !== 1; });
    a.mem.facts.forEach(function (f) { if (f.th === 1 && f.g < old) f.th = 0; });
    open.forEach(function (f, i) { if (i >= open.length - 2) f.leg = 1; else f.th = 0; });
    if (!dead) return;
    var fam = w.fam || { kids: 0, sons: 0, daughters: 0, grand: 0, spouse: false }, born = numOr(dead.born, s.year - 50), died = numOr(dead.died, s.year);
    var will = a.will, works = will ? will.done.filter(function (d) { return d.st === 'done' && d.y >= born && d.y <= died; }).map(function (d) { return d.t; }).slice(-4) : [];
    var promises = a.mem.promises.filter(function (r) { return r.y >= born && r.y <= died && r.by === 'you'; });
    push(w, { k: 'life', d: {
      g: old, born: born, died: died, age: numOr(dead.age, died - born), trade: H.TRADES[dead.trade] ? H.TRADES[dead.trade].name : 'a working life',
      rank: (H.rankAt ? H.rankAt(s, int(dead.rank, 0, 4, 0)) : H.RANKS[int(dead.rank, 0, 4, 0)]).name, place: str(dead.placeName, 40) || (H.PLACES[dead.place] ? H.PLACES[dead.place].name : ''),
      wealth: dead.gold > 5000 ? 'rich' : dead.gold > 1500 ? 'comfortable' : dead.gold > 300 ? 'modest' : 'poor',
      spouse: !!fam.spouse, children: fam.kids, sons: fam.sons, daughters: fam.daughters, grandchildren: fam.grand, heir: heirWord(s, info && info.kind),
      notes: a.mem.facts.filter(function (f) { return f.g === old; }).slice(-LIMITS.notes).map(function (f) {
        var t = f.t.replace(/\{spouse\}/g, 'the spouse'), m = f.k === 'choice' && /^(.{2,70}?): (.{2,80})$/.exec(t);
        return f.y + ': ' + (m ? 'faced \u201c' + m[1] + '\u201d and chose: ' + lc(m[2]) : t);
      }),
      people: a.mem.people.filter(function (p) { return p.met >= born && p.met <= died; }).slice(-LIMITS.people).map(function (p) { return p.name + ', ' + p.role; }),
      works: works, kept: promises.filter(function (r) { return r.st === 'kept'; }).length, broken: promises.filter(function (r) { return r.st === 'broken'; }).length
    } });
  });

  /* ---------- the last guard: what a provider wrote ---------- */

  function parse(raw) {
    if (typeof raw === 'string') {
      if (raw.length > LIMITS.raw) return { why: 'the answer is too long' };
      var t = raw.trim().replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/, ''), i = t.indexOf('{'), j = t.lastIndexOf('}');
      if (i < 0 || j < i) return { why: 'the answer holds no JSON' };
      try { raw = JSON.parse(t.slice(i, j + 1)); } catch (e) { try { raw = JSON.parse(t.slice(i, j + 1).replace(/\r?\n|\r|\t/g, ' ')); } catch (e2) { return { why: 'the answer is not valid JSON' }; } }
    }
    if (isObj(raw) && isObj(raw.chronicle)) raw = raw.chronicle;
    return isObj(raw) ? { r: raw } : { why: 'the answer is not an object' };
  }
  /* The years a text may speak of: from the earliest year of the material it was given to the end of the period, never later. */
  function yearsCheck(text, lo, hi) {
    var m, re = /\b(1[0-9]{3}|2[0-9]{3})\b/g;
    while ((m = re.exec(text))) { var y = Number(m[1]); if (y > hi) return 'it speaks of a year that has not come yet (' + y + ')'; if (y < lo) return 'it speaks of a year outside its period (' + y + ')'; }
    return '';
  }
  function earliest(list, dflt) {
    var lo = dflt; (list || []).forEach(function (t) { var m, re = /\b(1[0-9]{3}|2[0-9]{3})\b/g; while ((m = re.exec(String(t)))) lo = Math.min(lo, Number(m[1])); });
    return lo;
  }
  /* Family members are the engine's: a text may not give them names of its own, nor count them differently. */
  function familyCheck(text, d) {
    var m = FAMILY_NAMED.exec(text);
    if (m && !/^(House|God|Saint|St|The|Our|Lady)$/.test(m[0].split(/\s+/).pop())) return 'it names a member of the family the game did not name';
    var re = /\b(no|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})\s+(children|sons|daughters|grandchildren|sons and daughters)\b/gi, c;
    while ((c = re.exec(text))) {
      var n = own(NUM, c[1].toLowerCase()) ? NUM[c[1].toLowerCase()] : Number(c[1]), k = c[2].toLowerCase();
      var real = k === 'sons' ? d.sons : k === 'daughters' ? d.daughters : k === 'grandchildren' ? d.grandchildren : d.children;
      if (typeof real === 'number' && n !== real) return 'it counts the family wrongly (' + c[0] + ', the game knows ' + real + ')';
    }
    return '';
  }
  /* Checks an entry of the chronicle or a life. Returns { entry, houses } or { why }; changes nothing in the save. */
  function validate(s, raw, job) {
    var p = parse(raw); if (!p.r) return { why: p.why };
    var r = p.r, title = clean(r.title, LIMITS.title, true), text = clean(r.text, LIMITS.text, true);
    if (!title) return { why: 'the title is missing or not allowed' };
    if (!text) return { why: 'the text is missing or not allowed' };
    var sum = r.summary === undefined || r.summary === null || r.summary === '' ? '' : clean(r.summary, LIMITS.sum, false);
    if (sum === null) return { why: 'the summary is not allowed' };
    if (!sum) { sum = (/^.*?[.!?](\s|$)/.exec(text) || [text])[0].trim(); if (sum.length > LIMITS.sum) sum = sum.slice(0, LIMITS.sum - 1).replace(/\s+\S*$/, '') + '…'; }
    var all = title + ' ' + text + ' ' + sum, d = job.k === 'life' ? job.d : null;
    if (/\{(spouse)\}/.test(all) && d && !d.spouse) return { why: 'it speaks of a spouse the head of the house did not have' };
    var lo = d ? d.born - 30 : Math.min(job.from - 100, earliest((job.facts || []).concat(job.fam || []), job.from), typeof job.since === 'number' ? job.since : Infinity), hi = d ? d.died : job.to;      /* the year the regime began is given too */
    var why = yearsCheck(all, lo, hi) || ai.eraCheck(all, H.dy(s)) || techCheck(s, all) || familyCheck(all, d);
    if (why) return { why: why };
    if (/\d[\d,.\s]*\s*(gold|coins?|ducats?|florins?|prestige)\b/i.test(all)) return { why: 'it writes amounts, which belong to the game' };
    var houses = [];
    if (Array.isArray(r.houses)) r.houses.slice(0, LIMITS.houses).forEach(function (h) {
      if (!isObj(h) || !s.rivals.some(function (x) { return x.name === h.name; })) return;
      var tr = Array.isArray(h.traits) ? h.traits.filter(function (t, i, l) { return ai.TRAITS.indexOf(t) >= 0 && l.indexOf(t) === i; }).slice(0, 2) : [];
      var aim = clean(h.aim, LIMITS.aim, true);
      if (!aim || !tr.length || ai.eraCheck(aim, H.dy(s)) || techCheck(s, aim)) return;
      houses.push({ name: h.name, traits: tr, aim: aim });
    });
    return { entry: { t: title, x: text, sum: sum }, houses: houses };
  }

  /* ---------- what a provider is told ---------- */

  function bandWord(v) { return v >= 75 ? 'strong' : v >= 50 ? 'fair' : v >= 25 ? 'weak' : 'very weak'; }
  function jobContext(s, w, job) {
    if (job.k === 'life') return { kind: 'life', life: job.d };
    var c = { kind: 'annals', from: job.from, to: job.to, facts: worldFacts(s, job.from, job.to).concat(job.houses || []).slice(0, LIMITS.facts), family: familyFacts(s, job.from, job.to),
      houses: s.rivals.map(function (r) { var h = w.houses[r.name]; return { name: r.name, kind: r.kind, temper: str(r.temper, 20), described: !!h }; }).slice(0, LIMITS.houses) };
    return c;
  }
  /* Added to every request (events, wishes, the chronicle): the world as the engine has it now, the family's past, and the rival houses' natures. */
  ai.extras.push(function (s, c) {
    if (!s.ai) return;
    var home = H.politics && s.politics ? H.politics.home(s) : null;
    c.now = { regime: home ? regimeName(home.regime) : null, since: home && typeof home.since === 'number' ? home.since : null, economy: home && typeof home.economy === 'number' ? bandWord(home.economy) : null,
      recent: worldFacts(s, s.year - LIMITS.recentYears, s.year).slice(-LIMITS.recent) };
    c.tech = techNames(s);
    if (!isObj(s.ai.world)) return;                 /* past lives and rival natures exist once the chronicle has begun */
    var w = world(s), past = w.lives.slice(-LIMITS.pastLives);
    if (past.length) c.lives = past.map(function (l) { return { gen: l.g, years: l.y0 + '-' + l.y1, summary: l.sum.replace(/\{name\}/g, 'the head of generation ' + l.g).replace(/\{heir\}/g, 'the heir').replace(/\{spouse\}/g, 'the spouse') }; });
    var hs = s.rivals.filter(function (r) { return w.houses[r.name]; }).map(function (r) { var h = w.houses[r.name]; return { name: r.name, traits: h.traits, aim: h.aim }; });
    if (hs.length) c.houses = hs;
  });

  /* ---------- the demo writer: plain prose from the same facts, through the same checks ---------- */

  function demoAnnals(s, ctx) {
    var ch = ctx.chron, facts = ch.facts.slice(0, 5), fam = ch.family.slice(-2);
    var parts = ['The years from ' + ch.from + ' to ' + ch.to + ' passed for House {house} in {place}.'];
    if (facts.length) parts.push('In the wider world: ' + facts.map(function (f) { return f.replace(/\.$/, ''); }).join('; ') + '.');
    else parts.push('The wider world brought no great change that reached {place}.');
    if (fam.length) parts.push('In the house itself: ' + fam.map(function (f) { return f.replace(/^\d+: /, '').replace(/\.$/, ''); }).join('; ') + '.');
    var text = parts.join(' ');
    if (text.length > LIMITS.text) text = text.slice(0, LIMITS.text - 1).replace(/\s+\S*$/, '') + '…';
    var out = { title: 'Annals of the years ' + ch.from + ' to ' + ch.to, text: text, summary: facts.length ? facts[facts.length - 1] : 'Quiet years for House {house}.' };
    var nature = { merchant: ['shrewd', 'greedy'], martial: ['proud', 'hot-tempered'], devout: ['pious', 'honest'] }, aim = { merchant: 'to be the richest house of {place}', martial: 'to win honour and command', devout: 'to be known for piety and good works' };
    out.houses = ch.houses.filter(function (h) { return !h.described; }).map(function (h) { return { name: h.name, traits: nature[h.kind] || ['ambitious'], aim: (aim[h.kind] || 'to rise above the other houses').replace('{place}', 'the town') }; });
    return out;
  }
  function demoLife(s, ctx) {
    var d = ctx.chron.life, kids = d.children ? 'Of the family {name} raised, ' + plural(d.children, 'child', 'children') + ' lived to see the end.' : '{name} left no children of their own.';
    var notes = d.notes.filter(function (n) { return n.indexOf('faced \u201c') < 0 && !/became head of the house/.test(n); }).slice(-2).map(function (n) { return n.replace(/^\d+: /, '').replace(/\.$/, ''); });
    var text = '{name} was born in ' + d.born + ' and died in ' + d.died + ', aged ' + d.age + '. ' + cap(article(lc(d.trade))) + ' by trade and ' + lc(d.rank) + ' by standing, {name} lived in ' + (d.place || '{place}') + ' and left the house ' + d.wealth + '. ' +
      (d.spouse ? '{name} was married. ' : '') + kids + (notes.length ? ' Remembered: ' + notes.join('; ') + '.' : '') + (d.works.length ? ' Works finished: ' + d.works.join(', ') + '.' : '') +
      (d.broken ? ' Not every promise was kept.' : d.kept ? ' A word given was a word kept.' : '') + ' The ' + d.heir + ', {heir}, took over the house.';
    if (text.length > LIMITS.text) text = text.slice(0, LIMITS.text - 1).replace(/\s+\S*$/, '') + '…';
    return { title: 'The life of {name}', text: text, summary: '{name} (' + d.born + '-' + d.died + '), ' + lc(d.trade) + ', ' + lc(d.rank) + '.' };
  }
  function article(w) { return (/^[aeiou]/i.test(w) && !/^(uni|use|eu|one)/i.test(w) ? 'an ' : 'a ') + w; }
  function demo(s, ctx) { var o = ctx.chron.kind === 'life' ? demoLife(s, ctx) : demoAnnals(s, ctx), t = JSON.stringify(o); return { text: t, usage: { input: 600 + Math.ceil(JSON.stringify(ctx).length / 4), output: Math.ceil(t.length / 4) }, model: 'demo' }; }

  /* ---------- writing ---------- */

  var flight = false;
  function pending(s) { var w = s && s.ai && isObj(s.ai.world) ? world(s) : null; return w ? w.jobs.length : 0; }
  function wantsWriting(s) { return ai.active(s) && !flight && pending(s) > 0; }
  function log(s, row) { var a = s.ai; row.t = ai.clock().toISOString(); row.y = s.year; a.log.push(row); if (a.log.length > 30) a.log.splice(0, a.log.length - 30); }
  function store(s, w, job, v, src) {
    var e = v.entry; e.src = src; e.g = s.gen;
    if (job.k === 'life') { e.g = job.d.g; e.y0 = job.d.born; e.y1 = job.d.died; w.lives.push(e); }
    else { e.y0 = job.from; e.y1 = job.to; w.annals.push(e); }
    v.houses.forEach(function (h) { if (!w.houses[h.name]) w.houses[h.name] = { traits: h.traits, aim: h.aim, y: s.year }; });
    var names = Object.keys(w.houses); if (names.length > LIMITS.houses) names.filter(function (n) { return !s.rivals.some(function (r) { return r.name === n; }); }).forEach(function (n) { delete w.houses[n]; });
    compact(w);
  }
  /* Writes the oldest waiting entry. A provider's text that breaks the rules, a failure or the monthly limit: the demo writes it instead,
     so the chronicle never has a gap. Resolves with { ok, why, src, kind }; never rejects. */
  function write(s, opts) {
    opts = opts || {};
    if (!ai.active(s)) return Promise.resolve({ ok: false, why: 'off' });
    var w = world(s); if (!w || !w.jobs.length) return Promise.resolve({ ok: false, why: 'nothing to write' });
    if (flight) return Promise.resolve({ ok: false, why: 'busy' });
    var job = w.jobs[0], a = s.ai, name = opts.provider || ai.provider, P = ai.providers[name];
    if (P && typeof P.chronicle !== 'function') P = null;
    if (P && P.paid && ai.budget(s).left <= 0) P = null;
    var ctx = ai.context(s, 1); ctx.chron = jobContext(s, w, job);
    var vjob = job.k === 'annals' ? { k: job.k, from: job.from, to: job.to, facts: ctx.chron.facts, fam: ctx.chron.family, since: ctx.now && ctx.now.since } : job;
    flight = true;
    var src = P ? name : 'fake', jobP; try { jobP = Promise.resolve(P ? P.chronicle(ctx) : demo(s, ctx)); } catch (e) { jobP = Promise.reject(e); }
    return jobP.then(function (res) { return { res: res || {} }; }, function (err) { return { err: err }; }).then(function (x) {
      flight = false;
      if (s.ai !== a || !a.on || w.jobs[0] !== job) return { ok: false, why: 'stale' };
      var v = null, refused = '';
      if (x.res) {
        v = validate(s, x.res.text !== undefined ? x.res.text : x.res.chronicle, vjob); if (!v.entry) { refused = v.why; v = null; }
        var usage = isObj(x.res.usage) ? x.res.usage : {}, tin = Math.max(0, Number(usage.input) || 0), tout = Math.max(0, Number(usage.output) || 0);
        var usd = P && P.paid ? Math.max(0, Number(x.res.usd) || 0) : 0, sim = P && P.paid ? 0 : Math.round(tin * ai.SIM_PRICE.input + tout * ai.SIM_PRICE.output) / 1e6;
        ai.budget(s); a.spent.usd = Math.round((a.spent.usd + usd) * 1e6) / 1e6; a.spent.all = Math.round((a.spent.all + usd) * 1e6) / 1e6; a.spent.sim = Math.round((a.spent.sim + sim) * 1e6) / 1e6; a.spent.calls++;
        log(s, { src: src, ok: !!v, n: v ? 1 : 0, rej: v ? 0 : 1, 'in': tin, out: tout, usd: usd, sim: sim, model: typeof x.res.model === 'string' ? x.res.model.slice(0, 40) : '', why: (job.k === 'life' ? 'life' : 'annals') + (refused ? ': ' + refused : '') });
      } else log(s, { src: src, ok: false, n: 0, rej: 0, why: (job.k === 'life' ? 'life' : 'annals') + ': ' + String(x.err && x.err.message || x.err || 'no answer').slice(0, 120) });
      if (!v) { var dv = validate(s, demo(s, ctx).text, vjob); if (dv.entry) { v = dv; src = 'reserve'; } }
      w.jobs.shift();
      if (!v) return { ok: false, why: 'nothing usable could be written' + (refused ? ' (' + refused + ')' : ''), kind: job.k };
      store(s, w, job, v, src);
      return { ok: true, why: '', src: src, kind: job.k, refused: refused };
    });
  }
  ai.providers.fake.chronicle = function (ctx) { return demo(null, ctx); };

  /* Fills the names of an entry for the player: {name} is the head the entry is about (a life) or the head of that time (annals). */
  function names(s, e, life) {
    var anc = s.ancestors || [], at = function (g) { return g > 0 && g < s.gen && anc[g - 1] ? anc[g - 1].name : g === s.gen ? s.p.name : 'a forebear'; };
    var loc = H.geo && s.geography ? H.geo.current(s) : null;
    return { name: at(e.g), heir: life ? at(e.g + 1) : '', house: s.house, spouse: !life && e.g === s.gen && s.spouse ? s.spouse.name : 'the spouse', place: loc ? loc.name : H.PLACES[s.place].name, country: homeName(s) || 'Aldermere' };
  }
  function read(s, e, life) { var n = names(s, e, life); return { t: ai.fill(e.t, n), x: e.x ? ai.fill(e.x, n) : '', sum: ai.fill(e.sum, n) }; }

  ai.world = {
    LIMITS: LIMITS, TECH_WORDS: TECH_WORDS,
    state: world, techCheck: techCheck, techNeeds: techNeeds, techKnown: techKnown, techNames: techNames, facts: worldFacts, familyFacts: familyFacts, validate: validate, demo: demo, write: write, pending: pending, wantsWriting: wantsWriting, read: read,
    busy: function () { return flight; }, abandon: function () { flight = false; }
  };
  ai.techCheck = techCheck; ai.techNeeds = techNeeds; ai.techKnown = techKnown;
})(typeof window !== 'undefined' ? window : globalThis);
