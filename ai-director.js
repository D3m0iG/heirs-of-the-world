/* Heirs of the World AI: the AI Director (Beta 0.13.0). Engine side, no browser APIs, loaded by the tests too.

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
  /* Heirs AI 2.0: what a character may be like, how two characters may be tied, and what the head of the house may talk about. */
  var TRAITS = ['honest', 'cunning', 'proud', 'generous', 'greedy', 'pious', 'ambitious', 'loyal', 'fearful', 'hot-tempered', 'kind', 'jealous', 'shrewd', 'reckless'];
  var KIN = ['parent', 'child', 'sibling', 'spouse', 'cousin', 'friend', 'rival', 'servant', 'master'];
  var TOPICS = ['news', 'favour', 'deal', 'mend', 'remind'];
  var STORIES = ['historical', 'alternative', 'fictional', 'free'];
  /* Heirs AI 7.0 (Game Master): an option may be a test of one of the head's qualities, decided by a twenty-sided die the engine rolls. */
  var SKILLS = ['might', 'wits', 'charm', 'craft', 'standing'];
  var DCS = { easy: 8, normal: 12, hard: 16, heroic: 20 };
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
    traits: 2, wants: 80, secret: 120, personNotes: 6, promises: 12, promiseText: 100, promiseYears: [1, 20],
    talks: 3,             // conversations per year (each also uses one of the year's actions)
    grudge: -30,          // below this bond a person grants nothing for free
    above: 2,             // a person this many ranks above the household grants no large gain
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
    [/\b(airlines?|airports?|air travel|airships?)\b/i, 1910, 9999], [/\b(tramways?|trams?|subway|underground railway)\b/i, 1860, 9999],
    [/\b(television|antibiotic|penicillin|jet)s?\b/i, 1940, 9999], [/\b(computer|satellite|microchip)s?\b/i, 1955, 9999],
    [/\b(internet|website|e-?mail|mobile phone|smartphone|online|software|app)s?\b/i, 1990, 9999],
    [/\b(start-?ups?|tech company|tech companies)\b/i, 1985, 9999],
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

  /* ---------- time (Heirs AI 4.0: prepared for Living Time, a planned 5.0) ----------
     Every AI feature asks these few functions about time instead of reading s.year and s.acts itself. Today they say what the game has
     always said (a year of two actions); when the engine gets a calendar of days and durations, only this table needs to change:
     - stamp(): when something happened. Memory notes, people's notes and promises carry it as "at" ({ y, q } today: year and season;
       later months, days, hours may be added). Older saves have only "y", and year() reads both.
     - period(): the span within which "once per ..." limits count (talks, wishes, a year of work on a project). A year today.
     - canAct() / spend(): whether the head of the house can do something now, and what doing it costs. One action today; later a
       duration by kind of deed ("talk", "wish", "project"), so the AI features never depend on the two turns a year.
     - DURATIONS: how long an event lasts. An AI event may carry one (validated and stored, not yet used by the engine). */
  var DURATIONS = ['moment', 'days', 'weeks', 'months', 'seasons', 'years'];
  var time = {
    UNIT: 'year', DURATIONS: DURATIONS,
    stamp: function (s) { return { y: s.year, q: H.seasonIdx ? H.seasonIdx(s) : 0 }; },
    sound: function (at) { return isObj(at) && typeof at.y === 'number' && isFinite(at.y) && (at.q === undefined || (typeof at.q === 'number' && at.q >= 0 && at.q < 12)); },
    year: function (at, dflt) { return isObj(at) && typeof at.y === 'number' ? at.y : typeof at === 'number' ? at : dflt; },
    label: function (at) { var y = time.year(at, 0), q = isObj(at) && typeof at.q === 'number' && H.SEASONS && H.SEASONS[at.q] ? H.SEASONS[at.q].short || H.SEASONS[at.q].name : ''; return (q ? q + ' ' : '') + y; },
    period: function (s) { return s.year; },
    /* 5.0: with the living calendar (world-time.js) a deed takes days instead of one of the year's actions */
    canAct: function (s, what) { if (s.phase !== 'year') return false; return H.time && H.time.living(s) ? s.acts >= Math.max(1, H.time.deed(s, what || 'talk')) : s.acts > 0; },
    actWhy: function (s, what) { return s.phase !== 'year' ? 'Finish what is happening first.' : H.time && H.time.living(s) ? 'Not enough days left this year (it takes ' + H.time.duration(H.time.deed(s, what || 'talk')) + ').' : 'You have used this year\'s actions.'; },
    spend: function (s, what) { if (H.time && H.time.living(s)) { var d = H.time.deed(s, what); s.acts -= d; if (H.time.spent) H.time.spent(s, d, what); } else s.acts--; return what; },
    costText: function (s, what) { return H.time && H.time.living(s) ? 'takes ' + H.time.duration(H.time.deed(s, what)) : 'uses one action'; }
  };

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
          (o.risk === undefined || (isObj(o.risk) && typeof o.risk.chance === 'number' && o.risk.chance > 0 && o.risk.chance < 1 && typeof o.risk.text === 'string' && soundEffects(o.risk.effects))) &&
          (o.test === undefined || (isObj(o.test) && SKILLS.indexOf(o.test.skill) >= 0 && own(DCS, o.test.dc) && typeof o.test.text === 'string' && soundEffects(o.test.effects)));
      }) &&
      (e.continues === undefined || (typeof e.continues === 'number' && e.continues > 0)) &&
      (e.duration === undefined || DURATIONS.indexOf(e.duration) >= 0) &&
      e.options.every(function (o) {
        return (o.promise === undefined || (isObj(o.promise) && typeof o.promise.text === 'string' && (o.promise.by === 'you' || o.promise.by === 'them') && typeof o.promise.years === 'number')) &&
          (o.keeps === undefined || typeof o.keeps === 'number') && (o.reveal === undefined || o.reveal === true);
      }) &&
      (e.needs === undefined || (isObj(e.needs) && (e.needs.trades === undefined || Array.isArray(e.needs.trades)) && (e.needs.tech === undefined || (Array.isArray(e.needs.tech) && e.needs.tech.every(function (t) { return typeof t === 'string'; }))))) &&
      (e.person === undefined || (isObj(e.person) && (typeof e.person.id === 'number' || (typeof e.person.name === 'string' && typeof e.person.role === 'string'))));
  }

  function fresh() {
    return {
      v: 1, on: true,
      set: { freq: 'normal', story: 'alternative', memory: true, cap: 5 },
      q: [], seq: 1, last: null, shown: 0,
      mem: { facts: [], people: [], recent: [], promises: [] }, talk: { y: 0, ids: [] },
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
    ['facts', 'people', 'recent', 'promises'].forEach(function (k) { if (!Array.isArray(a.mem[k])) a.mem[k] = []; });
    keep(a.mem.facts, function (f) { if (!isObj(f) || typeof f.t !== 'string' || !f.t) return false; f.y = numOr(f.y, 0); if (f.at !== undefined && !time.sound(f.at)) delete f.at; f.g = numOr(f.g, 1); f.k = f.k === 'fact' ? 'fact' : 'choice'; if (f.t.length > 200) f.t = f.t.slice(0, 200);
      if (typeof f.id === 'number' && isFinite(f.id) && f.id > 0 && f.id % 1 === 0) { f.th = f.th === 1 ? 1 : 0; f.c = clamp(Math.round(numOr(f.c, 1)), 1, LIMITS.chapters); if (f.leg === 1) f.leg = 1; else delete f.leg; if (f.id >= a.seq) a.seq = f.id + 1; } else { delete f.id; delete f.th; delete f.c; delete f.leg; }
      return true; });
    keep(a.mem.people, function (p) {
      if (!isObj(p) || typeof p.id !== 'number' || typeof p.name !== 'string' || !p.name) return false;
      if (p.name.length > 40) p.name = p.name.slice(0, 40);
      p.role = typeof p.role === 'string' ? p.role.slice(0, 60) : ''; p.bond = clamp(numOr(p.bond, 0), -100, 100); p.met = numOr(p.met, 0); p.last = numOr(p.last, p.met);
      if (p.gone !== undefined) p.gone = !!p.gone;
      repairPerson(p);
      if (p.id >= a.seq) a.seq = p.id + 1;
      return true;
    });
    keep(a.mem.promises, function (r) {
      if (!isObj(r) || typeof r.id !== 'number' || !isFinite(r.id) || typeof r.p !== 'number' || typeof r.t !== 'string' || !r.t) return false;
      r.t = r.t.slice(0, LIMITS.promiseText + 1); r.by = r.by === 'them' ? 'them' : 'you'; r.due = numOr(r.due, 0); r.y = numOr(r.y, 0);
      r.st = ['open', 'kept', 'broken', 'void'].indexOf(r.st) >= 0 ? r.st : 'void';
      if (r.at !== undefined && !time.sound(r.at)) delete r.at;
      if (r.id >= a.seq) a.seq = r.id + 1;
      return true;
    });
    if (a.mem.promises.length > LIMITS.promises) a.mem.promises.splice(0, a.mem.promises.length - LIMITS.promises);
    if (!isObj(a.talk) || typeof a.talk.y !== 'number' || !Array.isArray(a.talk.ids)) a.talk = { y: 0, ids: [] };
    a.talk.ids = a.talk.ids.filter(function (x) { return typeof x === 'number'; }).slice(0, LIMITS.talks);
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
  function forget(s) { var a = ensure(s); if (!a) return false; a.q = []; a.mem = { facts: [], people: [], recent: [], promises: [] }; return true; }

  /* ---------- memory: plain facts written by the engine, never by the AI directly ---------- */

  /* chapter: set when the note starts or carries on a story (1 for the first chapter). A note that is not the last chapter stays open,
     so the provider can be asked to write the next one; see threadsOf. */
  function remember(s, kind, text, chapter) {
    var a = ensure(s); if (!a || !a.set.memory) return;
    var t = cleanText(text, 160, true); if (!t) return;
    var facts = a.mem.facts, f = { y: s.year, at: time.stamp(s), g: s.gen, k: kind === 'fact' ? 'fact' : 'choice', t: t };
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
  /* Heirs AI 4.0: up to two stories a head of house leaves unfinished pass to the heir (leg: 1) and may still be carried on. */
  function threadsOf(s) { var a = s.ai; return a ? a.mem.facts.filter(function (f) { return f.th === 1 && f.id && (f.g === s.gen || (f.leg === 1 && f.g === s.gen - 1)); }) : []; }
  function threadById(s, id) { var t = threadsOf(s); for (var i = 0; i < t.length; i++) if (t[i].id === id) return t[i]; return null; }
  /* What a save may hold about a character (2.0). Anything else is dropped; a character from an older save simply has none of it. */
  function repairPerson(p) {
    p.traits = Array.isArray(p.traits) ? p.traits.filter(function (t, i, l) { return TRAITS.indexOf(t) >= 0 && l.indexOf(t) === i; }).slice(0, LIMITS.traits) : [];
    if (!p.traits.length) delete p.traits;
    if (typeof p.wants === 'string' && p.wants) p.wants = p.wants.slice(0, LIMITS.wants + 1); else delete p.wants;
    if (isObj(p.secret) && typeof p.secret.t === 'string' && p.secret.t) p.secret = { t: p.secret.t.slice(0, LIMITS.secret + 1), known: !!p.secret.known }; else delete p.secret;
    if (typeof p.rank === 'number' && isFinite(p.rank)) p.rank = Math.round(clamp(p.rank, 0, H.RANKS.length - 1)); else delete p.rank;
    if (isObj(p.kin) && typeof p.kin.id === 'number' && KIN.indexOf(p.kin.rel) >= 0 && p.kin.id !== p.id) p.kin = { id: p.kin.id, rel: p.kin.rel }; else delete p.kin;
    p.notes = Array.isArray(p.notes) ? p.notes.filter(function (n) { return isObj(n) && typeof n.t === 'string' && n.t; }).map(function (n) { var o = { y: numOr(n.y, 0), t: n.t.slice(0, 160) }; if (time.sound(n.at)) o.at = { y: n.at.y, q: n.at.q }; return o; }).slice(-LIMITS.personNotes) : [];
    if (!p.notes.length) delete p.notes;
  }
  function personNote(p, year, text, at) {
    var t = cleanText(text, 160, true); if (!t) return;
    var n = { y: year, t: t }; if (time.sound(at)) n.at = { y: at.y, q: at.q };
    p.notes = (p.notes || []).concat([n]).slice(-LIMITS.personNotes);
  }
  function promiseById(a, id) { for (var i = 0; i < a.mem.promises.length; i++) if (a.mem.promises[i].id === id) return a.mem.promises[i]; return null; }
  function openPromises(a) { return a.mem.promises.filter(function (r) { var p = personById(a, r.p); return r.st === 'open' && p && !p.gone; }); }
  function personById(a, id) { for (var i = 0; i < a.mem.people.length; i++) if (a.mem.people[i].id === id) return a.mem.people[i]; return null; }
  function addPerson(s, name, role, more) {
    var a = s.ai, people = a.mem.people;
    for (var i = 0; i < people.length; i++) if (people[i].name === name && !people[i].gone) { people[i].last = s.year; return people[i]; }
    var p = { id: a.seq++, name: name, role: role, bond: 0, met: s.year, last: s.year };
    if (more) {
      if (more.traits) p.traits = more.traits.slice(); if (more.wants) p.wants = more.wants; if (more.secret) p.secret = { t: more.secret, known: false };
      if (typeof more.rank === 'number') p.rank = more.rank;
      if (more.kin) { var k = personById(a, more.kin.id); if (k && !k.gone) p.kin = { id: k.id, rel: more.kin.rel }; }
    }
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
    /* promises: a person who is gone takes the promise with them; a promise past its year is broken, and a broken word of the family costs trust */
    a.mem.promises.forEach(function (r) {
      if (r.st !== 'open') return;
      var p = personById(a, r.p);
      if (!p || p.gone) { r.st = 'void'; return; }
      if (s.year <= r.due) return;
      r.st = 'broken';
      if (r.by === 'you') {
        p.bond = clamp(p.bond - TIERS.bond.medium[0], -100, 100);
        personNote(p, s.year, 'The family broke its word: ' + r.t);
        H.log(s, 'You did not keep your word to ' + p.name + ' (' + r.t.replace(/[.\s]+$/, '') + '). Trust is lost.', 'bad');
        remember(s, 'fact', '{name} broke a promise to ' + p.name + ': ' + r.t);
      } else {
        personNote(p, s.year, p.name + ' did not keep their word: ' + r.t);
        H.log(s, p.name + ' did not keep their word (' + r.t.replace(/[.\s]+$/, '') + ').', 'n');
        remember(s, 'fact', p.name + ' broke a promise to {name}: ' + r.t);
      }
    });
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

  /* ---------- the head's qualities (7.0): read from what the game already knows, nothing new is stored ---------- */
  var SKILL_TEXT = { might: 'strength and stamina', wits: 'learning and quick thinking', charm: 'how well people take to you', craft: 'skill in your trade', standing: 'rank and connections' };
  function quality(s, skill) {
    var p = s.p, lv = p.lv || {}, best = 0, has = function (t) { return (p.traits || []).indexOf(t) >= 0; }, q = 0;
    Object.keys(lv).forEach(function (t) { if (lv[t] > best) best = lv[t]; });
    if (skill === 'might') q = (p.health >= 80 ? 2 : p.health >= 60 ? 1 : p.health >= 40 ? 0 : -1) + (has('robust') ? 1 : 0) - (has('sickly') ? 1 : 0);
    else if (skill === 'wits') q = (best >= 5 ? 3 : best >= 3 ? 2 : best >= 1 ? 1 : 0) + (has('clever') ? 1 : 0);
    else if (skill === 'charm') q = (s.prestige >= 600 ? 2 : s.prestige >= 150 ? 1 : 0) + (s.rank >= 3 ? 1 : 0) + (has('ambitious') ? 1 : 0);
    else if (skill === 'craft') { var c = lv[p.trade] || 0; q = Math.floor(c / 2) + (c >= 5 ? 1 : 0); }
    else if (skill === 'standing') q = s.rank - 1;
    ai.qualityBonus.forEach(function (f) { q += f(s, skill) || 0; });     /* later blocks (8.0: spirits) */
    return Math.max(-3, Math.min(5, q));
  }
  /* The chance that d20 + quality reaches the difficulty (a natural 20 always succeeds, a natural 1 always fails). */
  function testChance(s, skill, dc) { var need = DCS[dc] !== undefined ? DCS[dc] : dc; return Math.max(0.05, Math.min(0.95, (21 - (need - quality(s, skill))) / 20)); }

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

  function vTraits(list) {
    if (list === undefined || list === null) return [];
    if (!Array.isArray(list)) return 'traits must be a list';
    var out = list.filter(function (t, i) { return TRAITS.indexOf(t) >= 0 && list.indexOf(t) === i; }).slice(0, LIMITS.traits);
    if (list.length && !out.length) return 'it gives a person traits the game does not know';
    return out;
  }
  function vEvent(s, r, used, talk) {
    if (!isObj(r)) return 'not an object';
    var a = s.ai, dev = H.dy(s), texts = [];
    var title = cleanText(r.title, LIMITS.title, true), text = cleanText(r.text, LIMITS.text, true);
    if (!title) return 'the title is missing or not allowed';
    if (!text) return 'the text is missing or not allowed';
    texts.push(title, text);
    var ev = { title: title, text: text, kind: KINDS.indexOf(r.kind) >= 0 ? r.kind : 'personal' };
    if (DURATIONS.indexOf(r.duration) >= 0) ev.duration = r.duration;        /* how long it lasts (see time above); kept for Living Time */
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
        if (!known.traits) { var kt = vTraits(r.person.traits); if (typeof kt !== 'string' && kt.length) person.traits = kt; }   /* a character from before 2.0 may be given a nature once */
      } else {
        var pn = cleanText(r.person.name, LIMITS.personName, true), pr = cleanText(r.person.role, LIMITS.personRole, true);
        if (!pn || !pr || /[{}]/.test(pn + pr)) return 'the person needs a plain name and a role';
        person = { name: pn, role: pr };
        var tr = vTraits(r.person.traits); if (typeof tr === 'string') return tr; if (tr.length) person.traits = tr;
        var wants = cleanText(r.person.wants, LIMITS.wants, false); if (wants === null) return 'what the person wants is not allowed'; if (wants) { person.wants = wants; texts.push(wants); }
        if (r.person.secret !== undefined && r.person.secret !== null) { var sec = cleanText(r.person.secret, LIMITS.secret, true); if (!sec) return 'the secret is not allowed'; person.secret = sec; texts.push(sec); }
        if (typeof r.person.rank === 'number' && isFinite(r.person.rank)) person.rank = Math.round(clamp(r.person.rank, 0, H.RANKS.length - 1));
        if (r.person.kin !== undefined && r.person.kin !== null) {
          if (!isObj(r.person.kin)) return 'kin must be an object';
          var kp = typeof r.person.kin.id === 'number' ? personById(a, r.person.kin.id) : null;
          if (!kp) return 'it ties a person to someone the family never met';
          if (kp.gone) return 'it ties a person to someone who is no longer alive';
          if (KIN.indexOf(r.person.kin.rel) < 0) return 'it names a kind of tie the game does not know';
          person.kin = { id: kp.id, rel: r.person.kin.rel };
        }
      }
    }
    if (person) ev.person = person;
    var who = person && person.id ? personById(a, person.id) : null, whoRank = who ? who.rank : person ? person.rank : undefined;
    if (talk) {
      if (!who || who.id !== talk.id) return 'a conversation must be with the person spoken to';
      ev.talk = talk.topic;
    }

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
      if (o.promise !== undefined && o.promise !== null) {
        if (!person) return 'a promise needs a person';
        if (!isObj(o.promise)) return 'a promise is not an object';
        var pt = cleanText(o.promise.text, LIMITS.promiseText, true); if (!pt) return 'a promise does not say what is promised';
        if (o.promise.by !== 'you' && o.promise.by !== 'them') return 'a promise must be made by "you" or "them"';
        var py = typeof o.promise.years === 'number' && isFinite(o.promise.years) ? o.promise.years : 5;
        opt.promise = { text: pt, by: o.promise.by, years: Math.round(clamp(py, LIMITS.promiseYears[0], LIMITS.promiseYears[1])) }; texts.push(pt);
      }
      if (o.keeps !== undefined && o.keeps !== null) {
        var kr = typeof o.keeps === 'number' ? promiseById(a, o.keeps) : null;
        if (!kr || kr.st !== 'open') return 'it settles a promise the family does not have';
        if (!who || kr.p !== who.id) return 'a promise can only be settled with the person it concerns';
        opt.keeps = kr.id;
      }
      if (o.reveal !== undefined && o.reveal !== null && o.reveal !== false) {
        if (o.reveal !== true) return 'reveal must be true';
        var hidden = who ? !!(who.secret && !who.secret.known) : !!(person && person.secret);
        if (!hidden) return 'it reveals a secret nobody keeps';
        opt.reveal = true;
      }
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
      if (o.test !== undefined && o.test !== null) {
        if (opt.risk) return 'an option has either a risk or a test, not both';
        if (!isObj(o.test)) return 'a test is not an object';
        if (SKILLS.indexOf(o.test.skill) < 0) return 'a test needs a skill: ' + SKILLS.join(', ');
        if (!own(DCS, o.test.dc)) return 'a test needs difficulty easy, normal, hard or heroic';
        var tf = vEffects(o.test.effects, !!person, flags); if (typeof tf === 'string') return tf;
        var tt = cleanText(o.test.text, LIMITS.riskText, true); if (!tt) return 'a test does not say what happens on failure';
        texts.push(tt);
        if (worth(tf) >= worth(eff) && !(worth(eff) === 0 && worth(tf) === 0 && cost)) return 'the failure of a test is no worse than its success';
        if (losses(tf) + (cost ? POINTS.gold[cost] : 0) > LIMITS.maxLoss) return 'an outcome takes too much away';
        var pf = 1 - testChance(s, o.test.skill, o.test.dc);
        opt.test = { skill: o.test.skill, dc: o.test.dc, effects: tf, text: tt };
        value = (1 - pf) * value + pf * worth(tf);
      }
      if (cost) value -= POINTS.gold[cost];
      if (sureLoss > LIMITS.maxLoss) return 'an outcome takes too much away';
      if (value > LIMITS.maxValue) return 'an option gives too much for what it costs';
      if (bigGain && !cost && losses(eff) < 1 && !(opt.risk && opt.risk.chance >= 0.25 && worth(opt.risk.effects) < 0) && !(opt.test && 1 - testChance(s, opt.test.skill, opt.test.dc) >= 0.25 && worth(opt.test.effects) < 0)) return 'a large reward needs a cost or a real risk';
      if (whoRank !== undefined && whoRank - s.rank >= LIMITS.above && opt.effects.concat(opt.risk ? opt.risk.effects : []).concat(opt.test ? opt.test.effects : []).some(function (x) { return x.dir === 'gain' && x.size === 'large' && x.what !== 'bond'; }))
        return 'a person far above the family does not grant large gains';
      if (who && who.bond < LIMITS.grudge && !cost && value > 0 && !opt.keeps) return 'someone who bears the family a grudge grants nothing for free';
      if (!cost) free = true;
      opt.value = value;
      options.push(opt);
    }
    if (!free) return 'every option costs gold, so a poor family could not answer';
    if (talk && talk.topic === 'deal' && !options.some(function (x) { return x.cost || losses(x.effects) > 0 || (x.risk && worth(x.risk.effects) < 0) || (x.test && worth(x.test.effects) < 0); }))
      return 'a deal needs something given in return';
    if (talk && talk.topic === 'remind' && !options.some(function (x) { return x.keeps; })) return 'a reminder of a promise must let the family settle it';
    options.forEach(function (x) { delete x.value; });
    ev.options = options;

    /* names the engine fills in, and what they require */
    if (uses(texts, 'person') && !person) return 'it mentions a person it does not define';
    if (uses(texts, 'spouse')) { if (needs.spouse === false) return 'it mentions a spouse it says must not exist'; needs.spouse = true; }
    if (uses(texts, 'rival') || flags.rival) needs.rival = true;
    ev.bound = ['personal', 'work', 'family', 'proposal'].indexOf(ev.kind) >= 0 || uses(texts, 'name') || uses(texts, 'spouse') || !!needs.trades || ev.continues !== undefined || options.some(function (x) { return x.keeps; });

    /* words from the wrong age */
    var all = texts.join(' ');
    for (var k = 0; k < ANACHRONISMS.length; k++) {
      var A = ANACHRONISMS[k]; if (!A[0].test(all)) continue;
      if (A[2] < dev) return 'it speaks of something that belongs to an earlier age';
      from = Math.max(from, A[1]); to = Math.min(to, A[2]);
    }
    if (from > to || from > dev + LIMITS.ahead) return 'it speaks of something that does not exist in its own years';
    if (ai.techNeeds) { var tn = ai.techNeeds(all); if (tn.length) needs.tech = tn; }      /* 4.0: shown only once this world's own simulation has discovered it */
    ev.from = from; ev.to = to;
    if (Object.keys(needs).length) ev.needs = needs;
    return ev;
  }

  /* Checks a provider's answer. Returns the clean events and the list of refusals; changes nothing in the save. */
  /* talk: { id, topic } when the answer is a conversation the player asked for (one event, with that person). */
  function validate(s, raw, talk, opts) {
    var a = ensure(s), out = { events: [], rejected: [] };
    if (!a) { out.rejected.push({ i: -1, why: 'the AI is not set up in this game' }); return out; }
    var p = parse(raw);
    if (!p.list) { out.rejected.push({ i: -1, why: p.why }); return out; }
    var taken = a.q.map(function (e) { return e.title.toLowerCase(); }).concat(a.mem.recent.map(function (t) { return String(t).toLowerCase(); })), used = [];
    p.list.slice(0, LIMITS.batch).forEach(function (r, i) {
      var ev; try { ev = vEvent(s, r, used, talk); } catch (e) { ev = 'it could not be read'; }
      if (typeof ev === 'string') { out.rejected.push({ i: i, why: ev }); return; }
      if (!talk && !(opts && opts.scene) && taken.indexOf(ev.title.toLowerCase()) >= 0) { out.rejected.push({ i: i, why: 'the family has already seen this story' }); return; }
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
    if (n.tech && ai.techKnown && !ai.techKnown(s, n.tech)) return false;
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
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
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
    var person = ev.person ? (ev.person.id ? personById(a, ev.person.id) : addPerson(s, ev.person.name, ev.person.role, ev.person)) : null;
    if (person && ev.person.id && !person.traits && ev.person.traits) person.traits = ev.person.traits.slice();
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
      if (o.test) {
        var mod = quality(s, o.test.skill), need = DCS[o.test.dc];
        r.test = { skill: o.test.skill, dc: need, mod: mod, eff: o.test.effects.map(function (e) { return roll(s, e); }), text: fill(o.test.text, names) };
        var tw = words(r.test.eff, names);
        parts.push('Test of ' + o.test.skill + ', difficulty ' + need + ': d20 ' + (mod >= 0 ? '+' : MINUS) + Math.abs(mod) + ' · about ' + Math.round(testChance(s, o.test.skill, o.test.dc) * 100) + '% · on failure: ' + (tw.length ? tw.join(', ') : 'nothing comes of it'));
      }
      if (o.remember) r.remember = fillPublic(o.remember, names);
      if (o.promise) { r.promise = { t: fillPublic(o.promise.text, names), by: o.promise.by, years: o.promise.years }; parts.push((o.promise.by === 'you' ? 'You promise: ' : names.person + ' promises: ') + fill(o.promise.text, names) + ' (within ' + o.promise.years + ' year' + (o.promise.years === 1 ? '' : 's') + ')'); }
      if (o.keeps) { r.keeps = o.keeps; parts.push('Settles a promise'); }
      if (o.reveal) { r.reveal = true; }
      rolls.push(r);
      var opt = { k: 'o' + k, r: r.label, d: parts.join(' · ') };
      if (cost > s.gold) { opt.on = false; opt.why = 'Not enough gold (' + cost + ' needed)'; }
      return opt;
    });
    a.mem.recent.push(ev.title); if (a.mem.recent.length > LIMITS.recent) a.mem.recent.shift();
    return { title: fill(ev.title, names), text: fill(ev.text, names),
      data: { ai: 1, id: ev.id, cont: ev.continues || 0, talk: ev.talk || '', duration: ev.duration || '', kind: ev.kind, art: ev.art, src: ev.src, title: fillPublic(ev.title, names), rolls: rolls, rival: rival ? rival.id : null, person: person ? person.id : null, names: { rival: names.rival, person: names.person }, keys: options.map(function (o) { return o.k; }) },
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
    var T = isObj(o.test) && SKILLS.indexOf(o.test.skill) >= 0 ? o.test : null, die = 0, failed;
    if (T) {                                                            /* 7.0: the die decides */
      die = H.rint(1, 20); var mod = clamp(numOr(T.mod, 0), -3, 5), need = clamp(numOr(T.dc, 12), 2, 30);
      failed = !(die === 20 || (die !== 1 && die + mod >= need));
      H.notice(s, { type: 'dice', skill: T.skill, roll: die, mod: mod, dc: need, ok: !failed, title: String(d.title || 'A test'), text: String(failed ? T.text : o.text) });
    } else failed = isObj(o.risk) && H.r() < numOr(o.risk.p, 0);
    var done = apply(s, list(failed ? (T ? T.eff : o.risk.eff) : o.eff), d);
    var sum = done.reduce(function (t, e) { return t + (e.what === 'bond' || e.what === 'rival' ? 0 : e.n > 0 ? 1 : -1); }, 0) - (cost ? 1 : 0);
    var w = (cost ? [MINUS + cost + ' gold'] : []).concat(words(done.filter(function (e) { return e.what !== 'bond'; }), isObj(d.names) ? d.names : {}));
    var line = (T ? cap(T.skill) + ' test, d20 ' + die + (T.mod >= 0 ? ' + ' : ' \u2212 ') + Math.abs(T.mod) + ' against ' + T.dc + ': ' + (failed ? 'failed' : 'succeeded') + '. ' : '') + String(failed ? (T ? T.text : o.risk.text) : o.text).replace(/[.\s]+$/, '');
    H.log(s, line + (w.length ? ': ' + w.join(', ') : '') + '.', failed || sum < 0 ? 'bad' : sum > 0 ? 'good' : 'n');
    if (a) {
      var parent = null;
      if (numOr(d.cont, 0) > 0) a.mem.facts.forEach(function (f) { if (f.id === d.cont) { parent = f; f.th = 0; } });      // the story moves on: its open note is closed
      if (!d.talk && !d.adv) a.last = s.year;
      a.shown++;
      var who = numOr(d.person, 0) > 0 ? personById(a, d.person) : null;
      if (who) {
        who.last = s.year;
        personNote(who, s.year, String(d.title || 'A meeting') + ': ' + String(o.note || o.label || '') + (failed ? ' (it went badly)' : ''), time.stamp(s));
        if (!failed && isObj(o.promise) && typeof o.promise.t === 'string') {
          a.mem.promises.push({ id: a.seq++, p: who.id, t: o.promise.t, by: o.promise.by === 'them' ? 'them' : 'you', y: s.year, at: time.stamp(s), due: s.year + clamp(numOr(o.promise.years, 5), 1, 20), st: 'open' });
          if (a.mem.promises.length > LIMITS.promises) { var old = a.mem.promises.findIndex(function (x) { return x.st !== 'open'; }); a.mem.promises.splice(old < 0 ? 0 : old, 1); }
        }
        if (!failed && numOr(o.keeps, 0) > 0) {
          var kr = promiseById(a, o.keeps);
          if (kr && kr.st === 'open' && kr.p === who.id) { kr.st = 'kept'; if (kr.by === 'you') { who.bond = clamp(who.bond + TIERS.bond.small[0], -100, 100); H.log(s, 'You kept your word to ' + who.name + '.', 'good'); } }
        }
        if (!failed && o.reveal === true && who.secret && !who.secret.known) { who.secret.known = true; remember(s, 'fact', 'The family learned the secret of ' + who.name + ': ' + who.secret.t); }
      }
      remember(s, 'choice', String(d.title || 'An event') + ': ' + String(o.note || o.label || '') + (failed ? ' (it went badly)' : ''));
      if (typeof o.remember === 'string' && o.remember && !failed) remember(s, 'fact', o.remember, parent ? parent.c + 1 : 1);
      if (d.adv && ai.onScene) ai.onScene(s, d, o, failed);          /* 6.0: an adventure moves on to its next scene */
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
  /* 5.0: with the living calendar the game master may interrupt the days the player lets pass (a week, a month) with a story that is ready. */
  if (H.time) H.time.waiters.push(function (s, days) {
    if (!active(s) || !ensure(s) || s.phase !== 'year') return;
    var a = s.ai, F = FREQ[a.set.freq];
    tidy(s);
    if (a.last !== null && s.year - a.last <= F.gap) return;
    if (ready(s) < 0 || H.r() >= Math.min(0.9, F.p * days / H.time.SEASON)) return;
    var built = make(s); if (!built) return;
    built.id = 'ai.event'; built.act = true; built.data.paused = H.time.dateText(s);
    s.event = built; s.phase = 'event';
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
  /* Each character as the provider sees it. Notes (what this person lived through with the family) are sent for the six the family dealt with
     most recently, so the provider can let them remember; a person knows only their own notes (the prompt says so). */
  function people(a, s) {
    var alive = a.mem.people.filter(function (p) { return !p.gone; });
    var recent = alive.slice().sort(function (x, y) { return y.last - x.last; }).slice(0, 6).map(function (p) { return p.id; });
    return alive.map(function (p) {
      var o = { id: p.id, name: p.name, role: p.role, bond: p.bond };
      if (p.traits) o.traits = p.traits;
      if (p.wants) o.wants = p.wants;
      if (typeof p.rank === 'number') o.rank = p.rank;
      if (p.kin) o.kin = p.kin;
      if (p.secret) { o.secret = p.secret.t; o.known = p.secret.known; }
      if (a.set.memory && p.notes && recent.indexOf(p.id) >= 0) o.notes = p.notes.slice(-2).map(function (n) { return n.y + ': ' + n.t.slice(0, 100); });
      return o;
    });
  }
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
      people: people(a, s),
      promises: openPromises(a).slice(-8).map(function (r) { return { id: r.id, person: r.p, text: r.t, by: r.by, due: r.due }; }),
      facts: a.set.memory ? a.mem.facts.slice(-12).map(function (f) { return f.y + ': ' + f.t; }) : [],
      threads: a.set.memory ? threadsOf(s).filter(function (f) { return !a.q.some(function (q) { return q.continues === f.id; }); }).slice(-LIMITS.threads).map(function (f) { return f.g === s.gen ? { id: f.id, note: f.t } : { id: f.id, note: f.t.replace(/\{name\}/g, 'the late head of the house'), inherited: true }; }) : [],
      avoid: a.mem.recent.concat(a.q.map(function (e) { return e.title; })).slice(-20)
    };
    c.qualities = {}; SKILLS.forEach(function (k) { c.qualities[k] = quality(s, k); });       /* 7.0: the head's bonus for tests */
    ai.extras.forEach(function (f) { f(s, c); });      /* later blocks (Free Will) add what the provider should know of their state */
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

  /* ---------- conversations (Heirs AI 2.0) ---------- */

  /* '' when the head of the house may talk to this person now (about this topic), otherwise the reason. */
  function canTalk(s, id, topic) {
    var a = ensure(s);
    if (!a || !active(s)) return 'Switch the AI on first.';
    if (!time.canAct(s, 'talk')) return time.actWhy(s, 'talk');
    var p = personById(a, id);
    if (!p) return 'The family does not know this person.';
    if (p.gone) return p.name + ' is no longer alive.';
    if (a.talk.y === time.period(s) && a.talk.ids.indexOf(id) >= 0) return 'You have already spoken with ' + p.name + ' this year.';
    if (a.talk.y === time.period(s) && a.talk.ids.length >= LIMITS.talks) return 'No more conversations this year.';
    if (topic !== undefined) {
      if (TOPICS.indexOf(topic) < 0) return 'That is not something to talk about.';
      if (topic === 'mend' && p.bond >= 0) return p.name + ' holds nothing against your family.';
      if (topic === 'remind' && !openPromises(a).some(function (r) { return r.p === id && r.by === 'them'; })) return p.name + ' owes your family no promise.';
    }
    if (flight) return 'A request is already running.';
    return '';
  }
  /* Asks for one conversation and shows it at once, as an event of the year (it uses one action, like other deeds). If the provider fails
     or its answer breaks the rules, the demo tells one. Resolves with { ok, why, src }; never rejects. */
  function talk(s, id, topic, opts) {
    opts = opts || {};
    var why = canTalk(s, id, topic);
    if (why) return Promise.resolve({ ok: false, why: why });
    var a = s.ai, name = opts.provider || ai.provider, P = ai.providers[name], spec = { id: id, topic: topic };
    if (P && P.paid && budget(s).left <= 0) P = null;
    var ctx = context(s, 1), job; ctx.talk = spec;
    flight = a;
    try { job = P ? Promise.resolve(P.request(ctx, 1)) : Promise.reject(new Error('the monthly limit is reached')); } catch (e) { job = Promise.reject(e); }
    return job.then(function (res) { return { res: res || {} }; }, function (err) { return { err: err }; }).then(function (x) {
      flight = null;
      if (s.ai !== a || !a.on || !time.canAct(s, 'talk')) return { ok: false, why: 'stale' };
      var ev = null, src = name, refused = '';
      if (x.res) {
        var usage = isObj(x.res.usage) ? x.res.usage : {}, tin = Math.max(0, Number(usage.input) || 0), tout = Math.max(0, Number(usage.output) || 0);
        var usd = P.paid ? Math.max(0, Number(x.res.usd) || 0) : 0, sim = P.paid ? 0 : round6((tin * SIM_PRICE.input + tout * SIM_PRICE.output) / 1e6);
        budget(s); a.spent.usd = round6(a.spent.usd + usd); a.spent.all = round6(a.spent.all + usd); a.spent.sim = round6(a.spent.sim + sim); a.spent.calls++;
        var v = validate(s, x.res.text !== undefined ? x.res.text : x.res.events, spec); ev = v.events[0] || null;
        refused = v.rejected.length ? v.rejected[0].why : '';
        note(s, { src: name, ok: !!ev, n: ev ? 1 : 0, rej: v.rejected.length, 'in': tin, out: tout, usd: usd, sim: sim, model: typeof x.res.model === 'string' ? x.res.model.slice(0, 40) : '', why: 'conversation' + (refused ? ': ' + refused : '') });
      } else note(s, { src: name, ok: false, n: 0, rej: 0, why: 'conversation: ' + String(x.err && x.err.message || x.err || 'no answer').slice(0, 120) });
      if (!ev && ai.reserve && ai.reserve.talk) {
        var demo = ai.reserve.talk(ctx, H.r), v2 = demo ? validate(s, [demo], spec) : null;
        ev = v2 && v2.events[0] || null; src = 'reserve';
      }
      if (!ev) return { ok: false, why: 'no conversation could be told' + (refused ? ' (' + refused + ')' : '') };
      ev.id = a.seq++; ev.made = s.year; ev.gen = s.gen; ev.src = src;
      var built = build(s, a, ev); built.id = 'ai.event'; built.act = true;
      time.spend(s, 'talk'); if (a.talk.y !== time.period(s)) a.talk = { y: time.period(s), ids: [] }; a.talk.ids.push(id);
      s.event = built; s.phase = 'event';
      return { ok: true, why: '', src: src };
    });
  }

  /* The demo provider: no network, no cost. It answers the way a model would (a JSON text plus token counts), built from the reserve stories,
     so the whole path (request, parse, validate, store, show) is the real one. */
  var fake = {
    paid: false, label: 'Demo provider (built in, no cost)',
    request: function (ctx, n) {
      var events = !ai.reserve ? [] : ctx.talk ? [ai.reserve.talk(ctx, H.r)].filter(Boolean) : ai.reserve.make(ctx, n, H.r);
      var text = JSON.stringify({ events: events });
      return Promise.resolve({ text: text, usage: { input: 900 + tokens(JSON.stringify(ctx)), output: tokens(text) }, model: 'demo' });
    }
  };

  /* '' when a text fits the development year, otherwise the reason (used by Free Will, Heirs AI 3.0). */
  function eraCheck(text, dev) {
    for (var k = 0; k < ANACHRONISMS.length; k++) {
      var A = ANACHRONISMS[k]; if (!A[0].test(text)) continue;
      if (A[2] < dev) return 'it speaks of something that belongs to an earlier age';
      if (A[1] > dev) return 'it speaks of something that does not exist yet';
    }
    return '';
  }

  var ai = H.ai = {
    VERSION: 1, TRAITS: TRAITS, KIN: KIN, TOPICS: TOPICS, KINDS: KINDS, ARTS: ARTS, SIZES: SIZES, STORIES: STORIES, FREQ: FREQ, FREQ_ORDER: FREQ_ORDER, CAPS: CAPS, TIERS: TIERS, POINTS: POINTS, LIMITS: LIMITS, SIM_PRICE: SIM_PRICE, PLACEHOLDERS: PLACEHOLDERS,
    clock: function () { return new Date(); },
    providers: { fake: fake }, provider: 'fake', extras: [], qualityBonus: [], SKILLS: SKILLS, DCS: DCS, SKILL_TEXT: SKILL_TEXT, quality: quality, testChance: testChance, time: time, DURATIONS: DURATIONS,
    fresh: fresh, ensure: ensure, available: available, active: active, enable: enable, set: setOption, forget: forget,
    remember: remember, threads: threadsOf, promises: function (s) { return s && s.ai ? openPromises(s.ai) : []; }, person: function (s, id) { return s.ai ? personById(s.ai, id) : null; }, canTalk: canTalk, talk: talk, recall: recall, sound: sound, context: context, validate: validate, enqueue: enqueue, fits: fits, usable: usable, ready: ready, live: live,
    budget: budget, wantsRefill: wantsRefill, request: request, fromReserve: fromReserve, busy: function () { return !!flight; }, abandon: function () { flight = null; },
    build: function (s, ev) { return build(s, s.ai, ev); }, logRow: function (s, row) { note(s, row); },
    cleanText: cleanText, worth: worth, eraCheck: eraCheck, fill: fill, fillPublic: fillPublic
  };
  if (H.time && typeof H.time.qualityHook === 'function') ai.qualityBonus.push(H.time.qualityHook);      /* 8.0: spirits, hunger and energy */
})(typeof window !== 'undefined' ? window : globalThis);
