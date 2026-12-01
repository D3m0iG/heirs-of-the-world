/* Heirs of the World AI: the AI Director (Beta 0.9.0). Engine side, no browser APIs, loaded by the tests too.

   The one rule: the AI proposes, the engine decides.
   - A provider (the built-in demo provider, or later the Cloudflare proxy) returns event proposals as JSON.
   - validate() turns each proposal into a clean event made only of known fields, or rejects it with a reason.
     Amounts are never chosen by the AI: it picks a size (small / medium / large) and the engine rolls the number
     from the same ranges the hand-written events use, scaled by the age and the town like every other price.
   - Clean events wait in the save (s.ai.q). Each year the engine may show one whose conditions still hold.
   - Everything lives inside the save under s.ai, which does not exist until the player turns the AI on.
     With no s.ai (or s.ai.on === false) this file draws no random number and changes nothing: the game is Beta 0.7.1. */
(function (root) {
  'use strict';
  var H = root.Heirs;
  var clamp = H.clamp;

  /* ---------- tables: every balance number of the AI layer lives here ---------- */

  var KINDS = ['personal', 'work', 'trade', 'family', 'disaster', 'politics', 'proposal', 'encounter', 'discovery'];
  var ARTS = ['general', 'birth', 'marriage', 'harvest', 'trade', 'illness', 'war', 'crown', 'death', 'festival', 'flood'];
  /* Picture used when a proposal names none. Only trade and proposals have a picture that always suits them; the rest get the scene of the age
     (a coronation is the wrong picture for a visit from the tax assessor). */
  var KIND_ART = { personal: 'general', work: 'general', trade: 'trade', family: 'general', disaster: 'general', politics: 'general', proposal: 'marriage', encounter: 'general', discovery: 'general' };
  var SIZES = ['small', 'medium', 'large'];
  var STORIES = ['historical', 'alternative', 'fictional', 'free'];
  /* p: chance a year brings an AI event (when one is ready); gap: quiet years after one */
  var FREQ = { reduced: { p: 0.12, gap: 4 }, normal: { p: 0.22, gap: 2 }, high: { p: 0.38, gap: 1 }, veryhigh: { p: 0.55, gap: 0 } };
  var FREQ_ORDER = ['reduced', 'normal', 'high', 'veryhigh'];
  var CAPS = [1, 2, 5, 10, 20, 50];            // monthly spending limits the player can pick, in US dollars
  /* Ranges before the usual price scaling (H.esc) for gold; plain points for the rest. Same orders of magnitude as core.js events. */
  var TIERS = {
    gold: { small: [6, 14], medium: [15, 30], large: [35, 60] },
    prestige: { small: [1, 3], medium: [4, 6], large: [8, 10] },
    health: { small: [3, 6], medium: [8, 12], large: [15, 18] },
    xp: { small: [1, 1], medium: [3, 3], large: [5, 5] },
    bond: { small: [10, 10], medium: [20, 20], large: [30, 30] },
    rival: { small: [1, 1], medium: [1, 1], large: [1, 1] }
  };
  /* What an effect is worth when the validator weighs an option (gains positive, losses negative). */
  var POINTS = {
    gold: { small: 1, medium: 2, large: 3 }, prestige: { small: 1, medium: 2, large: 3 }, health: { small: 0.5, medium: 1, large: 1.5 },
    xp: { small: 1, medium: 2, large: 3 }, rival: { small: 0.5, medium: 0.5, large: 0.5 }, bond: { small: 0, medium: 0, large: 0 }
  };
  var LIMITS = {
    title: 60, text: 420, label: 48, outcome: 200, riskText: 160, remember: 120, personName: 28, personRole: 40,
    options: [2, 4], effects: 3, batch: 12, rawChars: 80000,
    maxValue: 2.5,        // most an option may be worth on average (about one medium gain for free)
    maxLoss: 5,           // most a single outcome may take away
    risk: [0.1, 0.6],     // allowed chance of the bad outcome
    queue: 12, low: 3, ask: 6,
    eventLife: 40,        // calendar years a waiting event stays usable
    ahead: 80,            // an event may not start further ahead than this (development years)
    facts: 40, choices: 24, people: 16, personLife: 45, recent: 12, log: 30,
    threads: 4,           // unfinished stories offered to the provider
    chapters: 3,          // a story may run this many events at most (the first, then up to two more)
    threadLife: 25,       // calendar years an unfinished story stays open

    healthFloor: 5        // an AI event never takes health below this
  };
  var PLACEHOLDERS = ['name', 'house', 'spouse', 'place', 'country', 'rival', 'person'];
  /* Words that give away the wrong age: [pattern, first development year it may appear, last year]. A heuristic, not a historian. */
  var ANACHRONISMS = [
    [/\b(cannon|gunpowder|musket)s?\b/i, 1330, 9999], [/\b(printing press|printed book|printer)s?\b/i, 1450, 9999],
    [/\b(telescope|newspaper|coffee ?house)s?\b/i, 1600, 9999], [/\b(steam engine|factory|factories|railway|railroad|locomotive)s?\b/i, 1780, 9999],
    [/\b(telegraph|photograph|photography)s?\b/i, 1840, 9999], [/\b(telephone|electric light|electricity|bicycle)s?\b/i, 1876, 9999],
    [/\b(motor ?car|automobile|aeroplane|airplane|aircraft|radio|cinema|lorry|lorries|truck)s?\b/i, 1900, 9999],
    [/\b(television|antibiotic|penicillin|jet)s?\b/i, 1940, 9999], [/\b(computer|satellite|microchip)s?\b/i, 1955, 9999],
    [/\b(internet|website|e-?mail|mobile phone|smartphone|online|software|app)s?\b/i, 1990, 9999],
    [/\b(drone|social media|cryptocurrenc(?:y|ies)|artificial intelligence)s?\b/i, 2005, 9999],
    [/\b(orbital|lunar base|mars colony|fusion reactor|android)s?\b/i, 2050, 9999],
    [/\b(serf|serfdom|tallage|liege lord|fief|manor court)s?\b/i, 0, 1799], [/\b(guildhall|alderman|aldermen)s?\b/i, 0, 1899]
  ];
  /* Reference price used only to show what the demo provider's requests would have cost with a small paid model (US dollars per million tokens;
     the list price of the cheapest current Claude model on 2026-12-01). Real costs are always the ones the server reports. */
  var SIM_PRICE = { input: 0.10, output: 0.50 };

  /* ---------- small helpers ---------- */

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function now() { return ai.clock(); }
  function monthOf(d) { return d.toISOString().slice(0, 7); }
  function tokens(text) { return Math.ceil(String(text || '').length / 4); }
  function round6(x) { return Math.round(x * 1e6) / 1e6; }
  function numOr(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function keep(list, good) { for (var i = list.length - 1; i >= 0; i--) if (!good(list[i])) list.splice(i, 1); }

  /* Clean one piece of text from a provider. Returns the text, '' when it was empty and optional, or null when it must be refused. */
  function cleanText(v, max, required) {
    if (v === undefined || v === null) return required ? null : '';
    if (typeof v !== 'string') return null;
    var t = v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return required ? null : '';
    if (/[<>]/.test(t) || /https?:|www\./i.test(t)) return null;          // no markup, no links
    if (t.length > max * 2) return null;                                  // far too long: something is off
    if (t.length > max) { t = t.slice(0, max); var sp = t.lastIndexOf(' '); if (sp > max * 0.6) t = t.slice(0, sp); t = t.replace(/[\s,;:]+$/, '') + '\u2026'; }
    var m, re = /\{([^{}]*)\}/g;
    while ((m = re.exec(t))) if (PLACEHOLDERS.indexOf(m[1]) < 0) return null;   // only the names the engine can fill in
    if (/[{}]/.test(t.replace(/\{[a-z]+\}/g, ''))) return null;
    return t;
  }
  function uses(texts, name) { return texts.some(function (t) { return t && t.indexOf('{' + name + '}') >= 0; }); }

  /* ---------- state ---------- */

  /* A waiting event must have the shape the validator gives it. A save is a text the player can edit or receive from someone else,
     so what is read back from it is checked again before the engine builds anything from it. */
  function soundEffects(list) {
    return Array.isArray(list) && list.length <= LIMITS.effects && list.every(function (e) { return isObj(e) && own(TIERS, e.what) && SIZES.indexOf(e.size) >= 0 && (e.dir === 'gain' || e.dir === 'loss'); });
  }
  function sound(e) {
    return isObj(e) && typeof e.title === 'string' && typeof e.text === 'string' && typeof e.from === 'number' && typeof e.to === 'number' && typeof e.made === 'number' &&
      Array.isArray(e.options) && e.options.length >= LIMITS.options[0] && e.options.length <= LIMITS.options[1] &&
      e.options.every(function (o) {
        return isObj(o) && typeof o.label === 'string' && typeof o.text === 'string' && (o.cost === null || o.cost === undefined || SIZES.indexOf(o.cost) >= 0) && soundEffects(o.effects) &&
          (o.remember === undefined || typeof o.remember === 'string') &&
          (o.risk === undefined || (isObj(o.risk) && typeof o.risk.chance === 'number' && o.risk.chance > 0 && o.risk.chance < 1 && typeof o.risk.text === 'string' && soundEffects(o.risk.effects)));
      }) &&
      (e.continues === undefined || (typeof e.continues === 'number' && e.continues > 0)) &&
      (e.needs === undefined || (isObj(e.needs) && (e.needs.trades === undefined || Array.isArray(e.needs.trades)))) &&
      (e.person === undefined || (isObj(e.person) && (typeof e.person.id === 'number' || (typeof e.person.name === 'string' && typeof e.person.role === 'string'))));
  }

  function fresh() {
    return {
      v: 1, on: true,
      set: { freq: 'normal', story: 'alternative', memory: true, cap: 5 },
      q: [], seq: 1, last: null, shown: 0,
      mem: { facts: [], people: [], recent: [] },
      log: [], spent: { m: monthOf(now()), usd: 0, sim: 0, calls: 0, all: 0 }
    };
  }
  /* Repairs an s.ai that came from an older build or a hand-edited save. Never creates one. */
  function ensure(s) {
    var a = s && s.ai;
    if (!isObj(a)) { if (s && s.ai !== undefined) delete s.ai; return null; }
    var f = fresh();
    a.v = 1; a.on = a.on !== false;
    if (!isObj(a.set)) a.set = f.set;
    if (!FREQ[a.set.freq]) a.set.freq = 'normal';
    if (STORIES.indexOf(a.set.story) < 0) a.set.story = 'alternative';
    a.set.memory = a.set.memory !== false;
    if (CAPS.indexOf(a.set.cap) < 0) a.set.cap = 5;
    if (!Array.isArray(a.q)) a.q = [];
    keep(a.q, sound); if (a.q.length > LIMITS.queue) a.q.length = LIMITS.queue;
    if (typeof a.seq !== 'number' || !isFinite(a.seq) || a.seq < 1) a.seq = 1;
    if (typeof a.last !== 'number') a.last = null;
    if (typeof a.shown !== 'number') a.shown = 0;
    if (!isObj(a.mem)) a.mem = f.mem;
    ['facts', 'people', 'recent'].forEach(function (k) { if (!Array.isArray(a.mem[k])) a.mem[k] = []; });
    keep(a.mem.facts, function (f) { if (!isObj(f) || typeof f.t !== 'string' || !f.t) return false; f.y = numOr(f.y, 0); f.g = numOr(f.g, 1); f.k = f.k === 'fact' ? 'fact' : 'choice'; if (f.t.length > 200) f.t = f.t.slice(0, 200);
      if (typeof f.id === 'number' && isFinite(f.id) && f.id > 0 && f.id % 1 === 0) { f.th = f.th === 1 ? 1 : 0; f.c = clamp(Math.round(numOr(f.c, 1)), 1, LIMITS.chapters); if (f.id >= a.seq) a.seq = f.id + 1; } else { delete f.id; delete f.th; delete f.c; }
      return true; });
    keep(a.mem.people, function (p) {
      if (!isObj(p) || typeof p.id !== 'number' || typeof p.name !== 'string' || !p.name) return false;
      if (p.name.length > 40) p.name = p.name.slice(0, 40);
      p.role = typeof p.role === 'string' ? p.role.slice(0, 60) : ''; p.bond = clamp(numOr(p.bond, 0), -100, 100); p.met = numOr(p.met, 0); p.last = numOr(p.last, p.met);
      if (p.gone !== undefined) p.gone = !!p.gone;
      return true;
    });
    keep(a.mem.recent, function (t) { return typeof t === 'string'; });
    if (!Array.isArray(a.log)) a.log = [];
    keep(a.log, function (r) {
      if (!isObj(r)) return false;
      r.src = typeof r.src === 'string' ? r.src.slice(0, 20) : ''; r.ok = !!r.ok; r.n = numOr(r.n, 0); r.rej = numOr(r.rej, 0); r.y = numOr(r.y, 0);
      ['in', 'out', 'usd', 'sim'].forEach(function (k) { if (r[k] !== undefined) r[k] = numOr(r[k], 0); });
      if (r.model !== undefined) r.model = String(r.model).slice(0, 40);
      r.why = typeof r.why === 'string' ? r.why.slice(0, 300) : ''; r.t = typeof r.t === 'string' ? r.t.slice(0, 30) : '';
      return true;
    });
    if (!isObj(a.spent)) a.spent = f.spent;
    ['usd', 'sim', 'calls', 'all'].forEach(function (k) { if (typeof a.spent[k] !== 'number' || !isFinite(a.spent[k]) || a.spent[k] < 0) a.spent[k] = 0; });
    if (typeof a.spent.m !== 'string') a.spent.m = f.spent.m;
    return a;
  }
  /* '' when the AI can be used in this game, otherwise the reason shown to the player. */
  function available(s) {
    if (!s) return 'Start a game first.';
    if (s.daily) return 'The daily challenge is the same for everyone, so the AI stays out of it.';
    return '';
  }
  function active(s) { var a = s && s.ai; return !!(a && a.on && !s.daily); }
  function enable(s, on) {
    if (on) {
      if (available(s)) return false;
      if (!ensure(s)) s.ai = fresh();
      s.ai.on = true;
    } else if (ensure(s)) s.ai.on = false;
    return true;
  }
  function setOption(s, key, value) {
    var a = ensure(s); if (!a) return false;
    if (key === 'freq' && FREQ[value]) a.set.freq = value;
    else if (key === 'story' && STORIES.indexOf(value) >= 0) a.set.story = value;
    else if (key === 'memory') a.set.memory = !!value;
    else if (key === 'cap' && CAPS.indexOf(Number(value)) >= 0) a.set.cap = Number(value);
    else return false;
    return true;
  }
  /* Forget what the AI remembers and what it had prepared; settings and the spending record stay. */
  function forget(s) { var a = ensure(s); if (!a) return false; a.q = []; a.mem = { facts: [], people: [], recent: [] }; return true; }

  /* ---------- memory: plain facts written by the engine, never by the AI directly ---------- */

  /* chapter: set when the note starts or carries on a story (1 for the first chapter). A note that is not the last chapter stays open,
     so the provider can be asked to write the next one; see threadsOf. */
  function remember(s, kind, text, chapter) {
    var a = ensure(s); if (!a || !a.set.memory) return;
    var t = cleanText(text, 160, true); if (!t) return;
    var facts = a.mem.facts, f = { y: s.year, g: s.gen, k: kind === 'fact' ? 'fact' : 'choice', t: t };
    if (kind === 'fact' && chapter > 0 && chapter < LIMITS.chapters) { f.id = a.seq++; f.th = 1; f.c = chapter; }
    facts.push(f);
    var choices = facts.filter(function (f) { return f.k === 'choice'; }).length;
    while (facts.length > LIMITS.facts || choices > LIMITS.choices) {
      var i = -1;
      if (choices > LIMITS.choices) { for (var k = 0; k < facts.length; k++) if (facts[k].k === 'choice') { i = k; break; } choices--; }
      facts.splice(i < 0 ? 0 : i, 1);
    }
  }
  /* Stories of this head of house that are still open: a note an answered event left behind, not yet carried on. */
  function threadsOf(s) { var a = s.ai; return a ? a.mem.facts.filter(function (f) { return f.th === 1 && f.id && f.g === s.gen; }) : []; }
  function threadById(s, id) { var t = threadsOf(s); for (var i = 0; i < t.length; i++) if (t[i].id === id) return t[i]; return null; }
  function personById(a, id) { for (var i = 0; i < a.mem.people.length; i++) if (a.mem.people[i].id === id) return a.mem.people[i]; return null; }
  function addPerson(s, name, role) {
    var a = s.ai, people = a.mem.people;
    for (var i = 0; i < people.length; i++) if (people[i].name === name && !people[i].gone) { people[i].last = s.year; return people[i]; }
    var p = { id: a.seq++, name: name, role: role, bond: 0, met: s.year, last: s.year };
    people.push(p);
    if (people.length > LIMITS.people) {
      /* make room: someone no longer alive first, otherwise whoever the family has not dealt with for longest (never the newcomer) */
      var drop = -1;
      for (var k = 0; k < people.length - 1; k++) {
        if (drop < 0) { drop = k; continue; }
        var x = people[k], d = people[drop];
        if ((x.gone && !d.gone) || (!!x.gone === !!d.gone && x.last < d.last)) drop = k;
      }
      people.splice(drop, 1);
    }
    return p;
  }
  /* People the family met long ago are no longer alive; waiting events that are too old or belong to a dead head of house are dropped. */
  function tidy(s) {
    var a = s.ai;
    a.mem.people.forEach(function (p) { if (!p.gone && s.year - p.met > LIMITS.personLife) p.gone = true; });
    a.mem.facts.forEach(function (f) { if (f.th === 1 && s.year - f.y > LIMITS.threadLife) f.th = 0; });
    a.q = a.q.filter(function (e) { return usable(s, e); });
  }
  function usable(s, e) {
    if (s.year - e.made > LIMITS.eventLife) return false;
    if (e.to < H.dy(s)) return false;
    if (e.bound && e.gen !== s.gen) return false;
    if (e.person && e.person.id) { var p = personById(s.ai, e.person.id); if (!p || p.gone) return false; }
    if (e.continues !== undefined && !threadById(s, e.continues)) return false;     // a chapter needs the story it carries on
    return true;
  }

  /* ---------- validation: a proposal becomes a clean event, or a reason ---------- */

  function parse(raw) {
    if (typeof raw === 'string') {
      if (raw.length > LIMITS.rawChars) return { why: 'the answer is too long' };
      var t = raw.trim().replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/, '');
      var i = t.search(/[[{]/); if (i < 0) return { why: 'the answer holds no JSON' };
      var open = t.charAt(i), j = t.lastIndexOf(open === '{' ? '}' : ']'); if (j < i) return { why: 'the answer holds no JSON' };
      try { raw = JSON.parse(t.slice(i, j + 1)); } catch (e) { return { why: 'the answer is not valid JSON' }; }
    }
    var list = Array.isArray(raw) ? raw : isObj(raw) && Array.isArray(raw.events) ? raw.events : null;
    if (!list) return { why: 'the answer holds no list of events' };
    return { list: list };
  }

  function vEffects(list, hasPerson, flags) {
    if (list === undefined || list === null) return [];
    if (!Array.isArray(list)) return 'effects must be a list';
    if (list.length > LIMITS.effects) return 'too many effects in one outcome';
    var out = [], seen = {};
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!isObj(e)) return 'an effect is not an object';
      if (!own(TIERS, e.what)) return 'unknown effect "' + String(e.what).slice(0, 20) + '"';
      if (e.dir !== 'gain' && e.dir !== 'loss') return 'an effect needs dir "gain" or "loss"';
      if (SIZES.indexOf(e.size) < 0) return 'an effect needs size small, medium or large';
      if (e.what === 'xp' && e.dir === 'loss') return 'skill cannot be taken away';
      if (e.what === 'bond' && !hasPerson) { flags.droppedBond = true; continue; }   // nobody to change the standing with: drop this one effect, keep the story
      if (seen[e.what]) return 'the same effect twice in one outcome';
      seen[e.what] = true;
      if (e.what === 'rival') flags.rival = true;
      out.push({ what: e.what, dir: e.dir, size: e.size });
    }
    return out;
  }
  function worth(effects) { return effects.reduce(function (t, e) { return t + (e.dir === 'gain' ? 1 : -1) * POINTS[e.what][e.size]; }, 0); }
  function losses(effects) { return effects.reduce(function (t, e) { return t + (e.dir === 'loss' ? POINTS[e.what][e.size] : 0); }, 0); }

  function vEvent(s, r, used) {
    if (!isObj(r)) return 'not an object';
    var a = s.ai, dev = H.dy(s), texts = [];
    var title = cleanText(r.title, LIMITS.title, true), text = cleanText(r.text, LIMITS.text, true);
    if (!title) return 'the title is missing or not allowed';
    if (!text) return 'the text is missing or not allowed';
    texts.push(title, text);
    var ev = { title: title, text: text, kind: KINDS.indexOf(r.kind) >= 0 ? r.kind : 'personal' };
    ev.art = ARTS.indexOf(r.art) >= 0 ? r.art : KIND_ART[ev.kind];

    /* when it may happen (development years) */
    var from = r.from === undefined || r.from === null ? dev - 30 : r.from, to = r.to === undefined || r.to === null ? dev + 60 : r.to;
    if (typeof from !== 'number' || typeof to !== 'number' || !isFinite(from) || !isFinite(to)) return 'the years are not numbers';
    from = Math.round(clamp(from, 0, 9999)); to = Math.round(clamp(to, 0, 9999));
    if (from > to) return 'the first year is after the last';
    if (to < dev) return 'its time has already passed';
    if (from > dev + LIMITS.ahead) return 'it starts too far in the future';

    /* who is in it */
    var person = null;
    if (r.person !== undefined && r.person !== null) {
      if (!isObj(r.person)) return 'the person is not an object';
      if (r.person.id !== undefined) {
        var known = typeof r.person.id === 'number' ? personById(a, r.person.id) : null;
        if (!known) return 'it names a person the family never met';
        if (known.gone) return 'it brings back a person who is no longer alive';
        person = { id: known.id };
      } else {
        var pn = cleanText(r.person.name, LIMITS.personName, true), pr = cleanText(r.person.role, LIMITS.personRole, true);
        if (!pn || !pr || /[{}]/.test(pn + pr)) return 'the person needs a plain name and a role';
        person = { name: pn, role: pr };
      }
    }
    if (person) ev.person = person;

    /* a later chapter of a story the family has begun */
    if (r.continues !== undefined && r.continues !== null) {
      var th = typeof r.continues === 'number' ? threadById(s, r.continues) : null;
      if (!th) return 'it continues a story the family does not have';
      if ((used || []).indexOf(th.id) >= 0 || a.q.some(function (q) { return q.continues === th.id; })) return 'another story already continues it';
      ev.continues = th.id;
    }

    /* conditions on the household */
    var needs = {}, n = isObj(r.needs) ? r.needs : {};
    if (r.needs !== undefined && r.needs !== null && !isObj(r.needs)) return 'needs must be an object';
    ['spouse', 'child', 'adultChild'].forEach(function (k) { if (typeof n[k] === 'boolean') needs[k] = n[k]; });
    ['minRank', 'maxRank'].forEach(function (k) { if (typeof n[k] === 'number' && isFinite(n[k])) needs[k] = Math.round(clamp(n[k], 0, H.RANKS.length - 1)); });
    if (needs.minRank !== undefined && needs.maxRank !== undefined && needs.minRank > needs.maxRank) return 'the ranks contradict each other';
    if (n.trades !== undefined && n.trades !== null) {
      if (!Array.isArray(n.trades)) return 'trades must be a list';
      var tr = n.trades.filter(function (t, i, arr) { return typeof t === 'string' && own(H.TRADES, t) && arr.indexOf(t) === i; }).slice(0, 8);
      if (n.trades.length && !tr.length) return 'it asks for trades that do not exist';
      if (tr.length) needs.trades = tr;
    }

    /* the choices */
    if (!Array.isArray(r.options) || r.options.length < LIMITS.options[0] || r.options.length > LIMITS.options[1]) return 'it needs ' + LIMITS.options[0] + ' to ' + LIMITS.options[1] + ' options';
    var flags = {}, free = false, options = [];
    for (var i = 0; i < r.options.length; i++) {
      var o = r.options[i]; if (!isObj(o)) return 'an option is not an object';
      var label = cleanText(o.label, LIMITS.label, true), outcome = cleanText(o.text, LIMITS.outcome, true), mem = cleanText(o.remember, LIMITS.remember, false);
      if (!label) return 'an option has no usable label';
      if (!outcome) return 'an option does not say what happens';
      if (mem === null) return 'a memory note is not allowed';
      texts.push(label, outcome, mem);
      var cost = o.cost === undefined || o.cost === null || o.cost === '' || o.cost === 'none' ? null : o.cost;
      if (cost !== null && SIZES.indexOf(cost) < 0) return 'a cost must be small, medium or large';
      var eff = vEffects(o.effects, !!person, flags); if (typeof eff === 'string') return eff;
      var opt = { label: label, cost: cost, effects: eff, text: outcome };
      if (mem) opt.remember = mem;
      var value = worth(eff), sureLoss = losses(eff) + (cost ? POINTS.gold[cost] : 0), bigGain = eff.some(function (e) { return e.dir === 'gain' && e.size === 'large' && POINTS[e.what].large >= 3; });
      if (o.risk !== undefined && o.risk !== null) {
        if (!isObj(o.risk)) return 'a risk is not an object';
        var p = o.risk.chance; if (typeof p !== 'number' || !isFinite(p) || p < 0.05 || p > 0.75) return 'a risk needs a chance between 0.1 and 0.6';
        p = Math.round(clamp(p, LIMITS.risk[0], LIMITS.risk[1]) * 100) / 100;
        var bad = vEffects(o.risk.effects, !!person, flags); if (typeof bad === 'string') return bad;
        var rt = cleanText(o.risk.text, LIMITS.riskText, true); if (!rt) return 'a risk does not say what goes wrong';
        texts.push(rt);
        if (worth(bad) >= worth(eff) && !(worth(eff) === 0 && worth(bad) === 0 && cost)) return 'the bad outcome of a risk is no worse than the good one';
        if (losses(bad) + (cost ? POINTS.gold[cost] : 0) > LIMITS.maxLoss) return 'an outcome takes too much away';
        opt.risk = { chance: p, effects: bad, text: rt };
        value = (1 - p) * value + p * worth(bad);
      }
      if (cost) value -= POINTS.gold[cost];
      if (sureLoss > LIMITS.maxLoss) return 'an outcome takes too much away';
      if (value > LIMITS.maxValue) return 'an option gives too much for what it costs';
      if (bigGain && !cost && losses(eff) < 1 && !(opt.risk && opt.risk.chance >= 0.25 && worth(opt.risk.effects) < 0)) return 'a large reward needs a cost or a real risk';
      if (!cost) free = true;
      options.push(opt);
    }
    if (!free) return 'every option costs gold, so a poor family could not answer';
    ev.options = options;

    /* names the engine fills in, and what they require */
    if (uses(texts, 'person') && !person) return 'it mentions a person it does not define';
    if (uses(texts, 'spouse')) { if (needs.spouse === false) return 'it mentions a spouse it says must not exist'; needs.spouse = true; }
    if (uses(texts, 'rival') || flags.rival) needs.rival = true;
    ev.bound = ['personal', 'work', 'family', 'proposal'].indexOf(ev.kind) >= 0 || uses(texts, 'name') || uses(texts, 'spouse') || !!needs.trades || ev.continues !== undefined;

    /* words from the wrong age */
    var all = texts.join(' ');
    for (var k = 0; k < ANACHRONISMS.length; k++) {
      var A = ANACHRONISMS[k]; if (!A[0].test(all)) continue;
      if (A[2] < dev) return 'it speaks of something that belongs to an earlier age';
      from = Math.max(from, A[1]); to = Math.min(to, A[2]);
    }
    if (from > to || from > dev + LIMITS.ahead) return 'it speaks of something that does not exist in its own years';
    ev.from = from; ev.to = to;
    if (Object.keys(needs).length) ev.needs = needs;
    return ev;
  }

  /* Checks a provider's answer. Returns the clean events and the list of refusals; changes nothing in the save. */
  function validate(s, raw) {
    var a = ensure(s), out = { events: [], rejected: [] };
    if (!a) { out.rejected.push({ i: -1, why: 'the AI is not set up in this game' }); return out; }
    var p = parse(raw);
    if (!p.list) { out.rejected.push({ i: -1, why: p.why }); return out; }
    var taken = a.q.map(function (e) { return e.title.toLowerCase(); }).concat(a.mem.recent.map(function (t) { return String(t).toLowerCase(); })), used = [];
    p.list.slice(0, LIMITS.batch).forEach(function (r, i) {
      var ev; try { ev = vEvent(s, r, used); } catch (e) { ev = 'it could not be read'; }
      if (typeof ev === 'string') { out.rejected.push({ i: i, why: ev }); return; }
      if (taken.indexOf(ev.title.toLowerCase()) >= 0) { out.rejected.push({ i: i, why: 'the family has already seen this story' }); return; }
      taken.push(ev.title.toLowerCase());
      if (ev.continues !== undefined) used.push(ev.continues);
      out.events.push(ev);
    });
    if (p.list.length > LIMITS.batch) out.rejected.push({ i: LIMITS.batch, why: 'more events than one answer may hold' });
    return out;
  }
  function enqueue(s, events, src) {
    var a = s.ai, n = 0;
    events.forEach(function (ev) {
      if (a.q.length >= LIMITS.queue) return;
      ev.id = a.seq++; ev.made = s.year; ev.gen = s.gen; ev.src = src || 'fake';
      a.q.push(ev); n++;
    });
    return n;
  }

  /* ---------- the event the player sees ---------- */

  function fits(s, ev) {
    if (!usable(s, ev)) return false;
    var dev = H.dy(s), n = ev.needs || {};
    if (dev < ev.from || dev > ev.to) return false;
    if (n.spouse === true && !s.spouse) return false;
    if (n.spouse === false && s.spouse) return false;
    var young = s.kids.some(function (k) { return k.age < H.ADULT_AGE; }), grown = s.kids.some(function (k) { return k.age >= H.ADULT_AGE; });
    if (n.child === true && !young) return false;
    if (n.child === false && young) return false;
    if (n.adultChild === true && !grown) return false;
    if (n.adultChild === false && grown) return false;
    if (n.minRank !== undefined && s.rank < n.minRank) return false;
    if (n.maxRank !== undefined && s.rank > n.maxRank) return false;
    if (n.trades && n.trades.indexOf(s.p.trade) < 0) return false;
    if (n.rival && !s.rivals.length) return false;
    if (ev.continues !== undefined) { var th = threadById(s, ev.continues); if (!th || s.year <= th.y) return false; }      // never in the year the story began
    return true;
  }
  /* A chapter of a story the family has begun is told before a story that stands alone. */
  function ready(s) {
    var a = s.ai, first = -1;
    for (var i = 0; i < a.q.length; i++) if (fits(s, a.q[i])) { if (a.q[i].continues !== undefined) return i; if (first < 0) first = i; }
    return first;
  }

  function roll(s, e) {
    var R = TIERS[e.what][e.size], n = H.rint(R[0], R[1]);
    if (e.what === 'gold') n = H.esc(s, n);
    return { what: e.what, n: e.dir === 'gain' ? n : -n };
  }
  var MINUS = '\u2212';
  function sign(n) { return (n > 0 ? '+' : MINUS) + Math.abs(n); }
  function words(effs, names) {
    return effs.map(function (e) {
      if (e.what === 'gold') return sign(e.n) + ' gold';
      if (e.what === 'prestige') return sign(e.n) + ' prestige';
      if (e.what === 'health') return sign(e.n) + ' health';
      if (e.what === 'xp') return '+' + e.n + ' skill XP';
      if (e.what === 'rival') return 'House ' + names.rival + (e.n > 0 ? ' warms to you' : ' cools towards you');
      return names.person + (e.n > 0 ? ' will remember it kindly' : ' will hold it against you');
    });
  }
  function fill(text, names) { return String(text || '').replace(/\{([a-z]+)\}/g, function (m, k) { return own(names, k) && names[k] ? names[k] : m; }); }
  /* For memory: the names the player typed (and the spouse) stay as {name}, {house} and {spouse}, so what is remembered can be sent to a provider
     without them. recall() writes them back in when the player reads the notes. */
  var PRIVATE = { name: 1, house: 1, spouse: 1 };
  function fillPublic(text, names) { return String(text || '').replace(/\{([a-z]+)\}/g, function (m, k) { return !PRIVATE[k] && own(names, k) && names[k] ? names[k] : m; }); }
  function recall(s, fact) {
    var same = fact.g === s.gen, old = !same && s.ancestors && s.ancestors[fact.g - 1];
    return fill(fact.t, { name: same ? s.p.name : old && old.name ? old.name : 'a forebear', house: s.house, spouse: same && s.spouse ? s.spouse.name : 'the spouse' });
  }

  function make(s) {
    var a = s.ai; if (!active(s) || !ensure(s)) return null;
    var i = ready(s); if (i < 0) return null;
    var ev = a.q.splice(i, 1)[0];
    try { return build(s, a, ev); } catch (e) { return null; }      /* a story that cannot be told is dropped, never a stuck game */
  }
  function build(s, a, ev) {
    var person = ev.person ? (ev.person.id ? personById(a, ev.person.id) : addPerson(s, ev.person.name, ev.person.role)) : null;
    var rival = ev.needs && ev.needs.rival ? H.pick(s.rivals) : null;
    var loc = H.geo && s.geography ? H.geo.current(s) : null;
    var names = { name: s.p.name, house: s.house, spouse: s.spouse ? s.spouse.name : '', place: loc ? loc.name : H.PLACES[s.place].name,
      country: H.geo && s.geography ? H.geo.countryName(s.geography) : 'Aldermere', rival: rival ? rival.name : '', person: person ? person.name : '' };
    var rolls = [], options = ev.options.map(function (o, k) {
      var cost = o.cost ? H.esc(s, H.rint(TIERS.gold[o.cost][0], TIERS.gold[o.cost][1])) : 0;
      var eff = o.effects.map(function (e) { return roll(s, e); });
      var r = { cost: cost, eff: eff, text: fill(o.text, names), label: fill(o.label, names), note: fillPublic(o.label, names) };
      var parts = (cost ? [MINUS + cost + ' gold'] : []).concat(words(eff, names));
      if (o.risk) {
        r.risk = { p: o.risk.chance, eff: o.risk.effects.map(function (e) { return roll(s, e); }), text: fill(o.risk.text, names) };
        var w = words(r.risk.eff, names);
        parts.push('Risk (about ' + Math.round(o.risk.chance * 100) + '%): ' + (w.length ? w.join(', ') : 'it comes to nothing'));
      }
      if (o.remember) r.remember = fillPublic(o.remember, names);
      rolls.push(r);
      var opt = { k: 'o' + k, r: r.label, d: parts.join(' · ') };
      if (cost > s.gold) { opt.on = false; opt.why = 'Not enough gold (' + cost + ' needed)'; }
      return opt;
    });
    a.mem.recent.push(ev.title); if (a.mem.recent.length > LIMITS.recent) a.mem.recent.shift();
    return { title: fill(ev.title, names), text: fill(ev.text, names),
      data: { ai: 1, id: ev.id, cont: ev.continues || 0, kind: ev.kind, art: ev.art, src: ev.src, title: fillPublic(ev.title, names), rolls: rolls, rival: rival ? rival.id : null, person: person ? person.id : null, names: { rival: names.rival, person: names.person }, keys: options.map(function (o) { return o.k; }) },
      options: options };
  }

  function apply(s, effs, d) {
    var a = s.ai, done = [];
    effs.forEach(function (e) {
      var n = e.n;
      if (e.what === 'gold') { if (n < 0) n = -Math.min(-n, s.gold); s.gold += n; }
      else if (e.what === 'prestige') { if (n < 0) n = -Math.min(-n, s.prestige); n = H.addPres(s, n); }
      else if (e.what === 'health') { if (n < 0) n = -Math.min(-n, Math.max(0, s.p.health - LIMITS.healthFloor)); else n = Math.min(n, 100 - s.p.health); H.hurt(s, n); }
      else if (e.what === 'xp') { H.gainXp(s, s.p.trade, n); }
      else if (e.what === 'rival') { var rv = s.rivals.filter(function (x) { return x.id === d.rival; })[0]; if (!rv) return; rv.rel = clamp((rv.rel || 0) + (n > 0 ? 1 : -1), -3, 3); }
      else if (e.what === 'bond') { var p = a && personById(a, d.person); if (!p) return; p.bond = clamp(p.bond + n, -100, 100); p.last = s.year; }
      if (n !== 0 || e.what === 'xp') done.push({ what: e.what, n: n });
    });
    return done;
  }
  function resolve(s, i, d) {
    var a = ensure(s), o = d && Array.isArray(d.rolls) && d.rolls[i]; if (!isObj(o)) return;
    var cost = Math.max(0, numOr(o.cost, 0)), list = function (x) { return Array.isArray(x) ? x.filter(function (e) { return isObj(e) && own(TIERS, e.what) && typeof e.n === 'number' && isFinite(e.n); }) : []; };
    if (cost) s.gold = Math.max(0, s.gold - cost);
    var failed = isObj(o.risk) && H.r() < numOr(o.risk.p, 0);
    var done = apply(s, list(failed ? o.risk.eff : o.eff), d);
    var sum = done.reduce(function (t, e) { return t + (e.what === 'bond' || e.what === 'rival' ? 0 : e.n > 0 ? 1 : -1); }, 0) - (cost ? 1 : 0);
    var w = (cost ? [MINUS + cost + ' gold'] : []).concat(words(done.filter(function (e) { return e.what !== 'bond'; }), isObj(d.names) ? d.names : {}));
    var line = String(failed ? o.risk.text : o.text).replace(/[.\s]+$/, '');
    H.log(s, line + (w.length ? ': ' + w.join(', ') : '') + '.', failed || sum < 0 ? 'bad' : sum > 0 ? 'good' : 'n');
    if (a) {
      var parent = null;
      if (numOr(d.cont, 0) > 0) a.mem.facts.forEach(function (f) { if (f.id === d.cont) { parent = f; f.th = 0; } });      // the story moves on: its open note is closed
      a.last = s.year; a.shown++;
      remember(s, 'choice', String(d.title || 'An event') + ': ' + String(o.note || o.label || '') + (failed ? ' (it went badly)' : ''));
      if (typeof o.remember === 'string' && o.remember && !failed) remember(s, 'fact', o.remember, parent ? parent.c + 1 : 1);
    }
  }

  /* Registered so that Object.keys(H.EVENTS) does not list it: the engine's own random pick of an event never sees it,
     which keeps a game with the AI off identical, draw for draw, to Beta 0.7.1. It is only ever queued by the hook below. */
  Object.defineProperty(H.EVENTS, 'ai.event', { value: { make: make, resolve: resolve }, enumerable: false });

  H.hooks.events.push(function (s) {
    if (!active(s) || !ensure(s)) return;
    var a = s.ai, F = FREQ[a.set.freq];
    tidy(s);
    if (a.last !== null && s.year - a.last <= F.gap) return;
    if (ready(s) < 0) return;
    if (H.r() < F.p) s.evq.push('ai.event');
  });
  H.hooks.succeed.push(function (s) {
    if (!ensure(s)) return;
    s.ai.q = s.ai.q.filter(function (e) { return !e.bound; });
    if (s.ai.on) remember(s, 'fact', '{name} became head of the house in ' + s.year);
  });

  /* ---------- what a provider is told about the game ---------- */

  function band(v, cuts, names) { for (var i = 0; i < cuts.length; i++) if (v < cuts[i]) return names[i]; return names[cuts.length]; }
  /* Nothing the player typed is sent: the character, the house and the spouse travel as {name}, {house} and {spouse},
     and the engine fills them in when the event is shown. */
  function context(s, n) {
    var a = ensure(s) || fresh(), dev = H.dy(s), era = H.eraOf(s), geo = !!(H.geo && s.geography), loc = geo ? H.geo.current(s) : null;
    var home = H.politics && s.politics ? H.politics.home(s) : null, unit = H.esc(s, 10) / 10;
    var c = {
      v: 1, n: clamp(n || LIMITS.ask, 1, LIMITS.batch), story: a.set.story,
      year: s.year, dev: dev, era: { id: era.id, name: era.name },
      world: !geo ? 'classic' : s.epoch && s.epoch.mode === 'unique' ? 'own' : 'recorded',
      country: geo ? H.geo.countryName(s.geography) : 'Aldermere', place: loc ? loc.name : H.PLACES[s.place].name, placeKind: H.PLACES[s.place].kind,
      head: { age: s.p.age, sex: s.p.sex, trade: s.p.trade, tradeName: H.TRADES[s.p.trade].name, rank: s.rank, rankName: (H.rankAt ? H.rankAt(s, s.rank) : H.RANKS[s.rank]).name,
        health: band(s.p.health, [35, 70], ['poor', 'fair', 'good']), wealth: band(s.gold / unit, [30, 150, 600, 2500], ['poor', 'modest', 'comfortable', 'rich', 'very rich']), gen: s.gen },
      family: { spouse: !!s.spouse, children: s.kids.map(function (k) { return k.age; }).slice(0, 12) },
      state: { regime: home && H.politics.regimes[home.regime] ? H.politics.regimes[home.regime].name : null, office: s.politics && s.politics.office ? H.politics.officeName(s) : null,
        atWar: !!(H.beta && s.betaWorld && H.beta.homeConflict(s)), occupied: !!(H.conquest && H.conquest.occupied(s)) },
      rivals: s.rivals.map(function (r) { return { name: r.name, kind: r.kind, rel: r.rel || 0 }; }).slice(0, 5),
      trades: Object.keys(H.TRADES).filter(function (t) { return H.tradeAvailable(s, t); }),
      people: a.mem.people.filter(function (p) { return !p.gone; }).map(function (p) { return { id: p.id, name: p.name, role: p.role, bond: p.bond }; }),
      facts: a.set.memory ? a.mem.facts.slice(-12).map(function (f) { return f.y + ': ' + f.t; }) : [],
      threads: a.set.memory ? threadsOf(s).filter(function (f) { return !a.q.some(function (q) { return q.continues === f.id; }); }).slice(-LIMITS.threads).map(function (f) { return { id: f.id, note: f.t }; }) : [],
      avoid: a.mem.recent.concat(a.q.map(function (e) { return e.title; })).slice(-20)
    };
    return c;
  }

  /* ---------- providers, spending and the request itself ---------- */

  function budget(s) {
    var a = ensure(s); if (!a) return { month: monthOf(now()), usd: 0, cap: 0, left: 0 };
    var m = monthOf(now());
    if (a.spent.m !== m) { a.spent.m = m; a.spent.usd = 0; a.spent.sim = 0; a.spent.calls = 0; }
    return { month: m, usd: a.spent.usd, sim: a.spent.sim, calls: a.spent.calls, cap: a.set.cap, left: Math.max(0, round6(a.set.cap - a.spent.usd)) };
  }
  function note(s, row) {
    var a = s.ai; row.t = now().toISOString(); row.y = s.year;
    a.log.push(row); if (a.log.length > LIMITS.log) a.log.splice(0, a.log.length - LIMITS.log);
  }
  function fromReserve(s, n, why) {
    var res = ai.reserve ? ai.reserve.make(context(s, n), n, H.r) : [];
    var v = validate(s, res), added = enqueue(s, v.events, 'reserve');
    note(s, { src: 'reserve', ok: added > 0, n: added, rej: v.rejected.length, why: why || '' });
    return added;
  }
  /* Stories that could appear now. Stories that wait for a later year or for another household do not count: they must not stop the game asking for more. */
  function live(s) { var a = s.ai; return a.q.filter(function (e) { return fits(s, e); }).length; }
  /* When the queue is nearly full of stories that do not suit the household now, the oldest of those make room for a new batch. */
  function makeRoom(s, want) {
    var a = s.ai;
    while (a.q.length > LIMITS.queue - want) {
      var drop = -1;
      for (var i = 0; i < a.q.length; i++) if (!fits(s, a.q[i]) && !(a.q[i].continues !== undefined && usable(s, a.q[i]))) { drop = i; break; }
      if (drop < 0) break;
      a.q.splice(drop, 1);
    }
  }
  function wantsRefill(s) { return active(s) && !!ensure(s) && !flight && live(s) < LIMITS.low; }

  var flight = null;      // the s.ai a request is running for (never saved)
  /* Asks the provider for new events, checks them and stores the good ones. Resolves with a short report; never rejects.
     opts.provider: 'fake' (default) or a name registered in H.ai.providers; opts.n: how many to ask for. */
  function request(s, opts) {
    opts = opts || {};
    var a = ensure(s);
    if (!active(s) || !a) return Promise.resolve({ ok: false, why: 'off', added: 0 });
    if (flight) return Promise.resolve({ ok: false, why: 'busy', added: 0 });
    tidy(s); makeRoom(s, Math.min(opts.n || LIMITS.ask, LIMITS.queue));
    var room = LIMITS.queue - a.q.length, n = Math.min(opts.n || LIMITS.ask, room);
    if (n <= 0) return Promise.resolve({ ok: true, why: 'full', added: 0 });
    var name = opts.provider || ai.provider, P = ai.providers[name];
    if (!P) return Promise.resolve({ ok: false, why: 'no provider', added: fromReserve(s, Math.min(n, LIMITS.low), 'no provider called ' + name) });
    if (P.paid && budget(s).left <= 0) return Promise.resolve({ ok: false, why: 'cap', added: fromReserve(s, Math.min(n, LIMITS.low), 'the monthly limit is reached') });
    var ctx = context(s, n), job;
    flight = a;
    try { job = Promise.resolve(P.request(ctx, n)); } catch (e) { job = Promise.reject(e); }
    return job.then(function (res) {
      flight = null;
      if (s.ai !== a || !a.on) return { ok: false, why: 'stale', added: 0 };
      res = res || {};
      var usage = isObj(res.usage) ? res.usage : {}, tin = Math.max(0, Number(usage.input) || 0), tout = Math.max(0, Number(usage.output) || 0);
      var usd = P.paid ? Math.max(0, Number(res.usd) || 0) : 0, sim = P.paid ? 0 : round6((tin * SIM_PRICE.input + tout * SIM_PRICE.output) / 1e6);
      budget(s); a.spent.usd = round6(a.spent.usd + usd); a.spent.all = round6(a.spent.all + usd); a.spent.sim = round6(a.spent.sim + sim); a.spent.calls++;
      var v = validate(s, res.text !== undefined ? res.text : res.events), added = enqueue(s, v.events, name);
      note(s, { src: name, ok: added > 0, n: added, rej: v.rejected.length, 'in': tin, out: tout, usd: usd, sim: sim, model: typeof res.model === 'string' ? res.model.slice(0, 40) : '',
        why: v.rejected.length ? v.rejected.slice(0, 3).map(function (r) { return r.why; }).join('; ') : '' });
      if (!added && live(s) < LIMITS.low) added = fromReserve(s, LIMITS.low, 'the answer held nothing usable');
      return { ok: added > 0, why: '', added: added, rejected: v.rejected, usd: usd, sim: sim };
    }, function (err) {
      flight = null;
      if (s.ai !== a || !a.on) return { ok: false, why: 'stale', added: 0 };
      var why = String(err && err.message || err || 'no answer').slice(0, 120);
      note(s, { src: name, ok: false, n: 0, rej: 0, why: why });
      return { ok: false, why: why, added: live(s) < LIMITS.low ? fromReserve(s, LIMITS.low, 'the provider did not answer') : 0 };
    });
  }

  /* The demo provider: no network, no cost. It answers the way a model would (a JSON text plus token counts), built from the reserve stories,
     so the whole path (request, parse, validate, store, show) is the real one. */
  var fake = {
    paid: false, label: 'Demo provider (built in, no cost)',
    request: function (ctx, n) {
      var events = ai.reserve ? ai.reserve.make(ctx, n, H.r) : [];
      var text = JSON.stringify({ events: events });
      return Promise.resolve({ text: text, usage: { input: 900 + tokens(JSON.stringify(ctx)), output: tokens(text) }, model: 'demo' });
    }
  };

  var ai = H.ai = {
    VERSION: 1, KINDS: KINDS, ARTS: ARTS, SIZES: SIZES, STORIES: STORIES, FREQ: FREQ, FREQ_ORDER: FREQ_ORDER, CAPS: CAPS, TIERS: TIERS, POINTS: POINTS, LIMITS: LIMITS, SIM_PRICE: SIM_PRICE, PLACEHOLDERS: PLACEHOLDERS,
    clock: function () { return new Date(); },
    providers: { fake: fake }, provider: 'fake',
    fresh: fresh, ensure: ensure, available: available, active: active, enable: enable, set: setOption, forget: forget,
    remember: remember, threads: threadsOf, recall: recall, sound: sound, context: context, validate: validate, enqueue: enqueue, fits: fits, usable: usable, ready: ready, live: live,
    budget: budget, wantsRefill: wantsRefill, request: request, fromReserve: fromReserve, busy: function () { return !!flight; }, abandon: function () { flight = null; },
    cleanText: cleanText, worth: worth
  };
})(typeof window !== 'undefined' ? window : globalThis);
