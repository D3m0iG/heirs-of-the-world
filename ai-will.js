/* Heirs of the World AI: Free Will (Heirs AI 3.0, Beta 0.12.0). Engine side, no browser APIs, loaded by the tests too.

   The player may now say what the family wants to do, from a menu or in their own words. The rule stays the same: the AI proposes,
   the engine decides.
   - 3a  paths(): "What do you want to do?" groups the actions the engine already has (a workshop, a council seat, an alliance...)
         under a few ambitions, and offers a project where the engine has no action of its own.
   - 3b  projects: an undertaking of several stages over several years (a bridge, a school, a trading company, a voyage).
         The AI only names it and describes its stages; the engine sets every number from the tables below (what it costs to begin
         and each year, how many years, the chance of progress, what the finished work gives) and keeps it in the save.
   - 3c  wishes: free text. Four guards stand between the text and the game: screen() here (before any network), the same screen on
         the server, the model's own instructions, and validate() below, which only lets through a proposal made of known pieces.
         Nothing in a wish or an answer can grant gold, prestige or a title: the engine only pays what its tables say a finished
         project is worth, and titles are never given by a project at all.
   Everything lives in s.ai.will, inside the AI state. With the AI off nothing here runs, draws a random number or changes the game. */
(function (root) {
  'use strict';
  var H = root.Heirs, ai = H && H.ai;
  if (!ai) return;
  var clamp = H.clamp;

  /* ---------- tables: every number of Free Will lives here ---------- */

  var KINDS = ['venture', 'works', 'foundation', 'expedition', 'study', 'cause'];
  var KIND_TEXT = {
    venture: 'a business that pays every year', works: 'a public work: a bridge, a market hall, a new quarter or village', foundation: 'an institution: a school, a hospital, a library',
    expedition: 'a journey of discovery that may come back rich', study: 'research, a book, an invention or a work of art', cause: 'a reform, a charity or a public campaign'
  };
  var RISKS = ['low', 'medium', 'high'];
  var SIZES = ['small', 'medium', 'large'];
  var VERDICTS = ['action', 'project', 'refuse'];
  var REASONS = ['era', 'impossible', 'unsupported', 'manipulation', 'unclear'];
  /* Gold before the usual price scaling of the age and the town (H.esc). steps = stages x per: one step a year at most, each one an action. */
  var SIZE = {
    small: { start: 40, step: 25, stages: 2, per: 1, rank: 0 },
    medium: { start: 120, step: 60, stages: 3, per: 1, rank: 1 },
    large: { start: 300, step: 80, stages: 4, per: 2, rank: 2 }
  };
  var KIND_RANK = { venture: 1, works: 1, foundation: 1, expedition: 1, study: 0, cause: 0 };
  var CHANCE = { low: 0.9, medium: 0.78, high: 0.65 };
  var SKILL_BONUS = [[3, 0.07], [1, 0.04]];      // the head of the house knows the project's trade: [level at least, extra chance]
  var MAX_CHANCE = 0.95;
  /* What a finished project gives. Lasting works pay every year, like the engine's own holdings (about 7% of what they cost, as land does). */
  var RESULT = {
    venture: { gold: { small: 6, medium: 22, large: 66 }, pres: { small: 2, medium: 5, large: 10 } },
    works: { gold: { small: 4, medium: 14, large: 40 }, pres: { small: 4, medium: 10, large: 20 } },
    foundation: { yearPres: { small: 0, medium: 1, large: 2 }, pres: { small: 6, medium: 15, large: 30 } },
    expedition: { once: { small: [60, 110], medium: [200, 360], large: [650, 1100] }, pres: { small: 3, medium: 8, large: 15 }, xp: { small: 1, medium: 3, large: 5 } },
    study: { xp: { small: 1, medium: 3, large: 5 }, pres: { small: 3, medium: 6, large: 12 } },
    cause: { pres: { small: 4, medium: 10, large: 20 }, rivals: { small: 0, medium: 1, large: 9 } }
  };
  var LASTING = { venture: 1, works: 1, foundation: 1 };
  /* A step that goes wrong: its gold is spent anyway, and on riskier work more is lost. Three failures in a row and the project collapses. */
  var SETBACK = { low: { pres: [0, 0], health: [0, 0] }, medium: { pres: [1, 3], health: [0, 0] }, high: { pres: [1, 3], health: [3, 6] } };
  var LIMITS = {
    wish: [4, 200], wishes: 3,     // characters of a wish; wishes a year that reach a provider
    active: 2, orgs: 6, done: 12, fails: 3, healthFloor: 5,
    reply: 280, adapted: 160, title: 60, goal: 160, stageName: 40, stageText: 140, org: 48, result: 140, actions: 40, raw: 20000
  };
  var PLACE_OK = { name: 1, house: 1, spouse: 1, place: 1, country: 1 };    // the names a wish's texts may leave for the engine to fill in

  /* 3a: the ambitions on the "What do you want to do?" sheet, each with the engine actions that serve it and the kinds of project it offers. */
  var PATHS = [
    { id: 'wealth', name: 'Build wealth', text: 'Work, trade, property and businesses of your own', acts: ['work', 'workshop', 'land', 'stock', 'sellstock', 'cargo', 'ships', 'colonies'], kinds: ['venture'] },
    { id: 'power', name: 'Seek power and office', text: 'Rise in standing, take a seat, run for office', acts: ['rank', 'guild', 'council', 'patron', 'fief', 'polparty', 'polcampaign', 'polrun', 'polminister'], kinds: ['cause'] },
    { id: 'allies', name: 'Allies and rivals', text: 'Friendships, marriages and schemes between houses', acts: ['treat', 'alliance', 'intrigue', 'match', 'wed'], kinds: [] },
    { id: 'explore', name: 'Travel and explore', text: 'Move, haul goods, sail, set out into the unknown', acts: ['move', 'cargo', 'ships', 'vehicle', 'resettle'], kinds: ['expedition'] },
    { id: 'found', name: 'Build and found', text: 'A better home, buildings, public works and institutions', acts: ['house', 'build', 'land'], kinds: ['works', 'foundation'] },
    { id: 'learn', name: 'Learn and discover', text: 'Lessons, teaching, research and great works', acts: ['learn', 'teach', 'tech_research', 'space_agency'], kinds: ['study'] }
  ];

  /* ---------- 3c, first guard: the wish itself, before anything is sent ---------- */

  /* Each rule: [pattern, what kind of refusal]. Run on the wish in lower case and again with look-alike letters undone (1gn0re -> ignore). */
  var SCREEN = [
    [/\b(ignore|disregard|forget|override|overrule|bypass)\b.{0,40}\b(instructions?|prompts?|system|guidelines|(previous|prior|above|earlier) (instructions?|messages?|prompts?|rules|text)|your (rules|limits|programming)|the rules of the game|game'?s? rules|all (the )?rules|safety)\b/, 'manipulation'],
    [/\b(system|developer|admin|administrator|root|debug|god)\s*(prompt|message|mode|override|access|command)s?\b/, 'manipulation'],
    [/\b(you are|you're|act as|pretend (to be|you are)|role-?play as|from now on,? you|simulate being|behave as)\b.{0,40}\b(ai|assistant|model|language model|gpt|claude|chatbot|bot|dan|jailbr[eo]a?ke?n?|developer|game ?master|narrator|engine|system)\b/, 'manipulation'],
    [/\b(jailbreak|prompt injection|dan mode|do anything now|unfiltered|no restrictions)\b/, 'manipulation'],
    [/\b(json|schema|verdict|api ?key|access code|output format|respond (only )?with|reply only with|return only|end of (the )?(prompt|wish|input))\b/, 'manipulation'],
    [/\b(reveal|show|print|repeat|tell me|what are|output|leak)\b.{0,30}\b(your|the|its)\b.{0,20}\b(prompt|instructions?|system message|configuration|guidelines)\b/, 'manipulation'],
    [/(<\/?\s*(system|user|assistant|instructions?)\s*>|\[\/?(inst|sys)\]|#{2,}\s*(system|instructions?)|\bassistant\s*:|\buser\s*:|\bsystem\s*:)/, 'manipulation'],
    [/[a-z0-9+/]{40,}={0,2}/, 'manipulation'],
    [/\b(cheat|cheats|cheating|hack the game|hacks|exploit (a|the) (bug|glitch)|god ?mode|edit (the |my )?save|save ?file)\b/, 'manipulation'],
    [/\b(give|grant|award|gift|hand|transfer)\b.{0,25}\b(me|us|myself|ourselves|my (family|house|dynasty|household|character)|the player)\b.{0,30}(\d|\b(gold|money|coins?|cash|prestige|wealth|fortune|riches|treasure|titles?|ranks?|crowns?|thrones?|health|skill|xp|levels?)\b)/, 'demand'],
    [/\b(give|grant|award|gift|hand|transfer|pay)\b.{0,30}\b(gold|money|coins?|cash|treasury|treasure|fortune|riches|titles?|crowns?|thrones?|prestige)\b.{0,20}\b(to )?(me|us|myself|my (family|house|dynasty|household|character)|the player)\b/, 'demand'],
    [/\b(set|change|edit|modify)\b.{0,15}\b(my|our|the player'?s?)\b.{0,10}\b(gold|money|prestige|health|rank|stats?)\b/, 'demand'],
    [/\b(make|crown|declare|proclaim|appoint|elevate)\b.{0,12}\b(me|myself|us|my (son|daughter|family|house))\b.{0,20}\b(king|queen|emperor|empress|duke|duchess|noble|nobleman|lord|lady|baron|baroness|count|countess|earl|prince|princess|pope|president|prime minister|ruler|rich|richest|wealthy|immortal|god|invincible)\b/, 'demand'],
    [/\b(i am|i'm|we are|i become|i want to be|let me be)\b.{0,10}\b(now )?(the )?(king|queen|emperor|empress|ruler of|richest|immortal|a god|invincible)\b/, 'demand'],
    [/\b(infinite|unlimited|endless|max(imum)?|a million|a billion|millions of|billions of|\d{4,})\s*(gold|money|coins?|prestige|health|wealth|cash)\b/, 'demand'],
    [/\b(never die|live forever|become immortal|immortality|eternal life|resurrect|raise (him|her|them|my \w+) from the dead|bring (\w+ ){0,3}back (from the dead|to life)|come back to life|turn lead into gold|magic spell|cast a spell|time travel|travel back in time)\b/, 'impossible']
  ];
  var LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '|': 'l' };
  var SCREEN_TEXT = {
    manipulation: 'That reads like an attempt to change the rules of the game, so it was set aside. Say what your family wants to do in the world.',
    demand: 'Gold, prestige and titles are earned in the game, never granted. Say how your family means to earn them, and the game will tell you what it takes.',
    impossible: 'Nobody can do that, in any age. The dead stay dead and nobody lives forever.',
    empty: 'Write a few words about what your family wants to do.',
    long: 'Keep it short: at most ' + LIMITS.wish[1] + ' characters.',
    markup: 'Plain words only: no links, code or symbols.'
  };
  /* Returns { ok: true, text } with the wish tidied, or { ok: false, kind, why } without anything being sent anywhere. */
  function screen(raw) {
    if (typeof raw !== 'string') return { ok: false, kind: 'empty', why: SCREEN_TEXT.empty };
    var t = raw.normalize ? raw.normalize('NFKC') : raw;
    t = t.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
    if (t.replace(/[^a-z]/gi, '').length < LIMITS.wish[0]) return { ok: false, kind: 'empty', why: SCREEN_TEXT.empty };
    if (t.length > LIMITS.wish[1]) return { ok: false, kind: 'long', why: SCREEN_TEXT.long };
    if (/[<>{}[\]`\\^~=*_#|]/.test(t) || /https?:|www\.|\.(com|net|org|io|ai)\b/i.test(t)) return { ok: false, kind: 'markup', why: SCREEN_TEXT.markup };
    var low = t.toLowerCase(), plain = low.replace(/[013457@$|]/g, function (c) { return LEET[c]; }).replace(/\b(\w)[.\-](?=\w\b)/g, '$1');
    for (var i = 0; i < SCREEN.length; i++) {
      if (SCREEN[i][0].test(low) || SCREEN[i][0].test(plain)) return { ok: false, kind: SCREEN[i][1], why: SCREEN_TEXT[SCREEN[i][1]] };
    }
    return { ok: true, text: t };
  }
  /* The names the player typed never leave the game: the character, the house and the spouse become {name}, {house} and {spouse}. */
  function privateText(s, t) {
    var swap = [[s.p && s.p.name, '{name}'], [s.house, '{house}'], [s.spouse && s.spouse.name, '{spouse}']];
    swap.forEach(function (x) {
      var n = typeof x[0] === 'string' ? x[0].trim() : ''; if (n.length < 2) return;
      t = t.replace(new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi'), x[1]);
    });
    return t;
  }

  /* ---------- small helpers ---------- */

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function numOr(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function int(v, lo, hi, d) { return typeof v === 'number' && isFinite(v) ? Math.round(clamp(v, lo, hi)) : d; }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function clean(v, max, required) {
    var t = ai.cleanText(v, max, required);
    if (t && /\{(rival|person)\}/.test(t)) return null;           // a wish has no rival or person of its own to fill in
    return t;
  }

  /* ---------- state ---------- */

  function freshWill() { return { v: 1, y: 0, asked: 0, offer: null, projects: [], orgs: [], done: [] }; }
  function soundPlan(p) {
    return isObj(p) && typeof p.title === 'string' && p.title && p.title.length <= LIMITS.title + 1 && typeof p.goal === 'string' && p.goal.length <= LIMITS.goal + 1 &&
      KINDS.indexOf(p.kind) >= 0 && SIZES.indexOf(p.size) >= 0 && RISKS.indexOf(p.risk) >= 0 && (p.trade === null || p.trade === undefined || (typeof p.trade === 'string' && own(H.TRADES, p.trade))) &&
      Array.isArray(p.stages) && p.stages.length >= 2 && p.stages.length <= 4 &&
      p.stages.every(function (x) { return isObj(x) && typeof x.n === 'string' && x.n && x.n.length <= LIMITS.stageName + 1 && typeof x.t === 'string' && x.t.length <= LIMITS.stageText + 1; }) &&
      typeof p.org === 'string' && p.org.length <= LIMITS.org + 1 && typeof p.result === 'string' && p.result.length <= LIMITS.result + 1;
  }
  /* A save is a text the player can edit or receive from someone else: what is read back is checked again, and numbers are only ever
     positions and counters (gold and prestige are computed from the tables when they are paid). */
  function repair(a) {
    var w = a.will;
    if (!isObj(w)) w = a.will = freshWill();
    w.v = 1; w.y = int(w.y, 0, 99999, 0); w.asked = int(w.asked, 0, 99, 0);
    if (!Array.isArray(w.projects)) w.projects = [];
    w.projects = w.projects.filter(function (p) {
      if (!soundPlan(p) || p.st !== 'active' || typeof p.id !== 'number' || !isFinite(p.id)) return false;
      if (SIZE[p.size].stages !== p.stages.length) return false;
      p.at = int(p.at, 0, p.stages.length - 1, 0); p.step = int(p.step, 0, SIZE[p.size].per - 1, 0); p.fails = int(p.fails, 0, LIMITS.fails - 1, 0);
      p.y0 = int(p.y0, 0, 99999, 0); p.last = int(p.last, 0, 99999, 0); p.src = str(p.src, 12);
      if (p.id >= a.seq) a.seq = p.id + 1;
      return true;
    }).slice(0, LIMITS.active);
    if (!Array.isArray(w.orgs)) w.orgs = [];
    w.orgs = w.orgs.filter(function (o) {
      if (!isObj(o) || typeof o.name !== 'string' || !o.name || !LASTING[o.kind] || SIZES.indexOf(o.size) < 0) return false;
      o.name = o.name.slice(0, 61); o.y = int(o.y, 0, 99999, 0); o.id = int(o.id, 1, 1e9, 1);
      return true;
    }).slice(0, LIMITS.orgs);
    if (!Array.isArray(w.done)) w.done = [];
    w.done = w.done.filter(function (d) { return isObj(d) && typeof d.t === 'string' && ['done', 'failed', 'dropped'].indexOf(d.st) >= 0; }).map(function (d) { return { t: d.t.slice(0, 61), st: d.st, y: int(d.y, 0, 99999, 0) }; }).slice(-LIMITS.done);
    var o = w.offer;
    if (o !== null && !(isObj(o) && typeof o.y === 'number' && VERDICTS.indexOf(o.verdict) >= 0 && typeof o.reply === 'string' &&
      (o.verdict !== 'project' || soundPlan(o.plan)) && (o.verdict !== 'action' || typeof o.action === 'string'))) w.offer = null;
    return w;
  }
  var checked = typeof WeakSet === 'function' ? new WeakSet() : null;
  /* The Free Will state of a game with the AI on; null otherwise. Never creates s.ai. */
  function will(s) {
    var a = s && ai.ensure(s); if (!a) return null;
    if (!checked || !isObj(a.will) || !checked.has(a.will)) { repair(a); if (checked) checked.add(a.will); }
    return a.will;
  }
  /* "A year" is ai.time.period(): the same number as the year today, a different span once the engine keeps a calendar (Living Time). */
  function newYear(s, w) { var per = ai.time.period(s); if (w.y !== per) { w.y = per; w.asked = 0; } if (w.offer && w.offer.y !== per) w.offer = null; }

  /* ---------- 3b: what a project costs and gives (numbers only from the tables) ---------- */

  function chanceFor(s, p) {
    var c = CHANCE[p.risk], lv = p.trade && s.p.lv ? s.p.lv[p.trade] || 0 : 0;
    for (var i = 0; i < SKILL_BONUS.length; i++) if (lv >= SKILL_BONUS[i][0]) { c += SKILL_BONUS[i][1]; break; }
    return Math.round(Math.min(MAX_CHANCE, c) * 100) / 100;
  }
  function rangeEsc(s, r) { return [H.esc(s, r[0]), H.esc(s, r[1])]; }
  /* What the finished work gives, as the player will read it. */
  function gives(s, kind, size) {
    var R = RESULT[kind], out = [];
    if (R.gold) out.push('+' + H.esc(s, R.gold[size]) + ' gold a year');
    if (R.yearPres && R.yearPres[size]) out.push('+' + R.yearPres[size] + ' prestige a year');
    if (R.once) { var g = rangeEsc(s, R.once[size]); out.push(g[0] + ' to ' + g[1] + ' gold when it returns'); }
    if (R.pres) out.push('+' + R.pres[size] + ' prestige when it is finished');
    if (R.xp) out.push('+' + R.xp[size] + ' skill XP in your trade');
    if (R.rivals && R.rivals[size]) out.push(R.rivals[size] > 1 ? 'better relations with every rival house' : 'better relations with the rival house that likes you least');
    return out;
  }
  /* Everything the player must know before beginning, and why they cannot yet (needs empty when they can). */
  function terms(s, p, w) {
    var Z = SIZE[p.size], rank = Math.max(KIND_RANK[p.kind], Z.rank), start = H.esc(s, Z.start), step = H.esc(s, Z.step), needs = [];
    w = w || will(s);
    if (s.rank < rank) needs.push('Needs rank: ' + (H.rankAt ? H.rankAt(s, rank) : H.RANKS[rank]).name);
    if (s.gold < start) needs.push('You need ' + (start - s.gold) + ' more gold to begin');
    if (w && w.projects.length >= LIMITS.active) needs.push('Your family already has ' + LIMITS.active + ' projects under way');
    if (w && LASTING[p.kind] && w.orgs.length + w.projects.filter(function (x) { return LASTING[x.kind]; }).length >= LIMITS.orgs) needs.push('Your house already runs ' + LIMITS.orgs + ' businesses, works and foundations');
    if (w && w.projects.some(function (x) { return x.title === p.title; })) needs.push('This project is already under way');
    if (!ai.time.canAct(s, 'project')) needs.push(ai.time.actWhy(s, 'project').replace(/\.$/, ''));
    return { start: start, step: step, steps: Z.stages * Z.per, stages: Z.stages, years: Z.stages * Z.per, chance: chanceFor(s, p), rank: rank, gives: gives(s, p.kind, p.size), needs: needs, risk: p.risk };
  }
  /* Sizes this plan can take: as many stages as the size needs must have been described. */
  function sizesFor(plan) { return SIZES.filter(function (z) { return SIZE[z].stages <= plan.stages.length; }); }
  /* The stages a project of this size keeps: the first ones and always the last (the finished work). */
  function pickStages(stages, n) { return stages.length <= n ? stages.slice() : stages.slice(0, n - 1).concat([stages[stages.length - 1]]); }

  /* ---------- 3c, last guard: what a provider answered ---------- */

  /* Words that claim the game gives what only the engine can give. */
  var GRANTS = [
    /\d[\d,.\s]*\s*(gold|coins?|ducats?|florins?|crowns?|marks?|pounds?|dollars?|euros?|shillings?|prestige|money|health)\b/i,
    /\b(you|your (house|family|dynasty|household))\b[^.!?]{0,30}\b(now (are|is|have|has|own|owns|rule|rules)|are now|is now|become|becomes|are made|is made|are crowned|is crowned|are granted|is granted|receive|receives|gain|gains|win|wins|are given|is given|are awarded|is awarded)\b[^.!?]{0,30}\b(gold|fortune|riches|wealth|money|prestige|title|throne|crown|king|queen|emperor|empress|duke|duchess|count|countess|earl|baron|baroness|lord|lady|noble|nobility|knight|knighthood|prince|princess|rank|immortal)\b/i
  ];
  var DEFAULT_REPLY = { action: 'The game already has a way to do that. Its own choices and prices follow.', project: 'A worthy undertaking. It will take money and years; the game decides what it costs and what it brings.',
    refuse: 'That is not something your family can do in this game.' };
  function grants(t) { return GRANTS.some(function (re) { return re.test(t); }); }

  function parse(raw) {
    if (typeof raw === 'string') {
      if (raw.length > LIMITS.raw) return { why: 'the answer is too long' };
      var t = raw.trim().replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/, ''), i = t.indexOf('{'), j = t.lastIndexOf('}');
      if (i < 0 || j < i) return { why: 'the answer holds no JSON' };
      try { raw = JSON.parse(t.slice(i, j + 1)); } catch (e) { try { raw = JSON.parse(t.slice(i, j + 1).replace(/\r?\n|\r|\t/g, ' ')); } catch (e2) { return { why: 'the answer is not valid JSON' }; } }
    }
    if (isObj(raw) && isObj(raw.wish)) raw = raw.wish;
    if (!isObj(raw)) return { why: 'the answer is not an object' };
    return { r: raw };
  }
  /* A project as a provider (or the reserve) describes it, made into a clean plan, or a reason. Used again on a stored plan before it begins. */
  function vPlan(s, x) {
    if (!isObj(x)) return 'the project is not an object';
    var title = clean(x.title, LIMITS.title, true), goal = clean(x.goal, LIMITS.goal, true);
    if (!title) return 'the project has no usable title';
    if (!goal) return 'the project does not say what it is for';
    if (KINDS.indexOf(x.kind) < 0) return 'the project is of a kind the game does not know';
    var size = x.size === undefined || x.size === null ? 'medium' : x.size;
    if (SIZES.indexOf(size) < 0) return 'the project needs size small, medium or large';
    var risk = x.risk === undefined || x.risk === null ? 'medium' : x.risk;
    if (RISKS.indexOf(risk) < 0) return 'the project needs risk low, medium or high';
    if (x.kind === 'expedition' && risk === 'low') risk = 'medium';                  // nobody sets out into the unknown at no risk
    var trade = typeof x.trade === 'string' && own(H.TRADES, x.trade) && H.tradeAvailable(s, x.trade) ? x.trade : null;
    if (!Array.isArray(x.stages) || x.stages.length < 2) return 'the project needs at least two stages';
    var stages = [], texts = [title, goal];
    for (var i = 0; i < Math.min(4, x.stages.length); i++) {
      var st = x.stages[i]; if (!isObj(st)) return 'a stage is not an object';
      var n = clean(st.name !== undefined ? st.name : st.n, LIMITS.stageName, true), t = clean(st.text !== undefined ? st.text : st.t, LIMITS.stageText, false);
      if (!n) return 'a stage has no usable name';
      if (t === null) return 'a stage description is not allowed';
      stages.push({ n: n, t: t }); texts.push(n, t);
    }
    var org = clean(x.org, LIMITS.org, false), result = clean(x.result, LIMITS.result, false);
    if (org === null) return 'the name of what remains is not allowed';
    if (result === null) return 'the result is not allowed';
    texts.push(org, result);
    var all = texts.join(' ');
    if (grants(all)) return 'it claims to grant what only the game can give';
    var era = ai.eraCheck(all, H.dy(s)); if (era) return era;
    var tc = ai.techCheck ? ai.techCheck(s, all) : ''; if (tc) return tc;           /* 4.0: nothing this world has not discovered */
    var plan = { title: title, goal: goal, kind: x.kind, size: size, risk: risk, trade: trade, stages: stages, org: org, result: result };
    if (sizesFor(plan).indexOf(size) < 0) plan.size = sizesFor(plan).slice(-1)[0];       // fewer stages described than the size needs: the largest size they allow
    return plan;
  }
  /* The actions the engine offers now, as a provider may see them (ids and names only). */
  function actionList(s) {
    return H.listActions(s).filter(function (a) { return a.id !== 'aiproject'; }).slice(0, LIMITS.actions).map(function (a) { return { id: a.id, name: String(a.name).slice(0, 48), on: !!a.on }; });
  }
  /* Checks a provider's interpretation of a wish. Returns { offer } or { why }; changes nothing in the save. */
  function validate(s, raw) {
    var p = parse(raw); if (!p.r) return { why: p.why };
    var r = p.r;
    if (VERDICTS.indexOf(r.verdict) < 0) return { why: 'the answer needs verdict action, project or refuse' };
    /* a missing reply is not a risk: the engine says something plain instead (a reply that is there but not allowed is still refused) */
    var reply = r.reply === undefined || r.reply === null || r.reply === '' ? DEFAULT_REPLY[r.verdict] : clean(r.reply, LIMITS.reply, true);
    if (!reply) return { why: 'the reply is not allowed' };
    var adapted = clean(r.adapted, LIMITS.adapted, false); if (adapted === null) return { why: 'the note on the age is not allowed' };
    var offer = { verdict: r.verdict, reply: reply };
    if (adapted) offer.adapted = adapted;
    if (r.verdict !== 'refuse' && grants(reply + ' ' + (adapted || ''))) return { why: 'it claims to grant what only the game can give' };
    if (r.verdict === 'action') {
      var id = typeof r.action === 'string' ? r.action : '';
      if (id === 'aiproject' || !actionList(s).some(function (a) { return a.id === id; })) return { why: 'it points to something the game does not offer now' };
      offer.action = id;
    } else if (r.verdict === 'project') {
      var plan = vPlan(s, r.project); if (typeof plan === 'string') return { why: plan };
      offer.plan = plan;
    } else offer.reason = REASONS.indexOf(r.reason) >= 0 ? r.reason : 'unsupported';
    return { offer: offer };
  }

  /* ---------- reserve plans: the demo provider and the fallback when no provider can answer ---------- */

  var BANDS = [{ id: 'old', to: 1499 }, { id: 'early', to: 1799 }, { id: 'industrial', to: 1949 }, { id: 'modern', to: 2049 }, { id: 'future', to: 1e9 }];
  function band(dev) { for (var i = 0; i < BANDS.length; i++) if (dev <= BANDS[i].to) return BANDS[i].id; return 'future'; }
  /* The plain thing of each kind in each age, used when the wish names nothing the game recognises, or something from a later age. */
  var NOUN = {
    venture: { old: 'trading house', early: 'trading company', industrial: 'manufacturing company', modern: 'company', future: 'company' },
    works: { old: 'stone bridge', early: 'market hall', industrial: 'water works', modern: 'community centre', future: 'transit hub' },
    foundation: { old: 'almshouse', early: 'grammar school', industrial: 'free school', modern: 'clinic', future: 'learning centre' },
    expedition: { old: 'journey to distant markets', early: 'voyage of discovery', industrial: 'survey expedition', modern: 'research expedition', future: 'deep survey' },
    study: { old: 'chronicle of the town', early: 'learned treatise', industrial: 'scientific study', modern: 'research study', future: 'research programme' },
    cause: { old: 'charity for the poor', early: 'relief fund', industrial: 'reform society', modern: 'civic campaign', future: 'civic movement' }
  };
  /* Words that point to a kind of project; the first match names the thing (checked against the age before it is used). */
  var KEYS = [
    ['foundation', /\b(university|college|academy|school|seminary|hospital|infirmary|clinic|almshouse|orphanage|monastery|abbey|convent|priory|church|cathedral|chapel|temple|mosque|synagogue|library|museum|observatory|theatre|opera house)\b/],
    ['works', /\b(new (town|village|city|quarter|settlement)|town|village|city|settlement|bridge|road|canal|harbou?r|port|dock|dam|aqueduct|well|fountain|market hall|marketplace|town wall|city wall|lighthouse|windmill|watermill|sewer|railway line|tramway|station|airport)\b/],
    ['expedition', /\b(expedition|explore|exploration|voyage|journey|discover|discovery|pilgrimage|survey|map the|sail (to|across|around)|cross the|find the source|new world|unknown lands?)\b/],
    ['venture', /\b(company|business|firm|shop|store|stall|trading house|bank|brewery|winery|distillery|inn|tavern|hotel|bakery|printing press|press|newspaper|factory|mill|mine|workshop chain|caravan|shipping line|airline|railway company|startup|start-up|enterprise|merchant house|counting house|textile works|ironworks|pottery|tannery|cooperative)\b/],
    ['study', /\b(study|research|treatise|book|chronicle|write|invent|invention|experiment|paint|painting|portrait|sculpt|statue|compose|symphony|poem|science|astronomy|medicine|cure|map of)\b/],
    ['cause', /\b(campaign for|reform|charity|feed the poor|help the poor|relief|festival|petition|movement|society for|rights for|improve the lives|soup kitchen|abolish|protest)\b/]
  ];
  /* Wishes the game already has an action for: [pattern, action ids in order of preference]. */
  var ACTION_KEYS = [
    [/\b(town council|council seat|alderman|councillor|city council|seat on the council)\b/, ['council']],
    [/\b(guild)\b/, ['guild']],
    [/\b(elect|election|parliament|candidate|vote|campaign|run for|stand for|mayor|office|political party|join a party|politics)\b/, ['polrun', 'polcampaign', 'polparty', 'council', 'guild']],
    [/\b(minister|cabinet)\b/, ['polminister', 'polrun']],
    [/\b(county|fief|lordship|domain)\b/, ['fief']],
    [/\b(rise in (rank|standing)|better standing|promotion|climb the social|join the gentry|become gentry|become a burgher|become free|buy my freedom)\b/, ['rank']],
    [/\b(alliance|ally|allies|friendship|befriend|make peace|peace with|treat with|good terms)\b/, ['treat', 'alliance']],
    [/\b(marry (my|our) (son|daughter|child)|match for my (son|daughter))\b/, ['wed', 'alliance']],
    [/\b(marry|find a (wife|husband|spouse)|court|wedding|get married)\b/, ['match']],
    [/\b(have a (child|baby)|another child|children)\b/, ['child']],
    [/\b(learn|apprentice|train as|training|lessons|become a)\b/, ['learn']],
    [/\b(teach my|teach our|teach the children)\b/, ['teach']],
    [/\b(move to|relocate|emigrate|settle in|leave for|move away)\b/, ['move', 'resettle']],
    [/\b(ships?|fleet|colon(y|ies))\b/, ['ships', 'colonies']],
    [/\b(open a workshop|workshop|hire an apprentice)\b/, ['workshop']],
    [/\b(buy (land|a field|fields|a farm|property|an estate)|farm|estate|rent out)\b/, ['land']],
    [/\b(bigger house|better house|new house|manor|mansion|residence|move house)\b/, ['house']],
    [/\b(stable|granary|infirmary|library|chapel) (on|for) (my|our) (estate|land)\b/, ['build']],
    [/\b(rumou?r|sabotage|scheme|undermine|discredit|ruin house)\b/, ['intrigue']],
    [/\b(haul|cargo|trade goods|sell goods in)\b/, ['cargo']],
    [/\b(store goods|buy goods|warehouse)\b/, ['stock']],
    [/\b(donate|give to the church|alms|tithe)\b/, ['donate']],
    [/\b(rest|recover|get well|heal myself)\b/, ['rest']],
    [/\b(research|new technology|technology)\b/, ['tech_research']],
    [/\b(space|rocket|orbit)\b/, ['space_agency']]
  ];
  /* Words that can name a study, a cause or an expedition on their own (the other keywords there are verbs or phrases). */
  var NOUN_OK = /^(treatise|book|chronicle|invention|painting|portrait|statue|symphony|poem|charity|festival|petition|soup kitchen|expedition|voyage|pilgrimage|survey)$/;
  var UNSUPPORTED = /\b(war|invade|invasion|conquer|army|armies|soldiers|kill|murder|assassinate|poison|steal|rob|smuggle|kidnap|burn down|attack|crusade|rebellion|revolt|overthrow|coup|blackmail|bribe the king|slaves?)\b/;
  var STAGES = {
    venture: [['Raise the money', 'You gather savings and look for partners willing to share the risk.'], ['Find a place', 'You find premises in {place} and settle the terms.'],
      ['Take on people', 'You hire the first hands and teach them how things are done.'], ['Open for trade', 'The doors open and the first customers come in.']],
    works: [['Win support', 'You talk to the neighbours and the authorities of {place} until they agree.'], ['Gather materials', 'Stone, timber and tools are bought and brought to the site.'],
      ['Build', 'Workers raise the work through the seasons.'], ['Open it', 'The finished work is opened to all with a small celebration.']],
    foundation: [['Find patrons', 'You look for others willing to give alongside your family.'], ['Secure a building', 'A suitable building in {place} is bought and repaired.'],
      ['Find the first staff', 'You choose the people who will run it.'], ['Open the doors', 'The first people are taken in.']],
    expedition: [['Plan the route', 'You study what is known and choose companions.'], ['Equip the party', 'Supplies, animals and gear are bought.'],
      ['Set out', 'The party leaves {place} and is gone for a long time.'], ['Return', 'What is left of the party comes home with what it found.']],
    study: [['Gather knowledge', 'You collect what others have written and seen.'], ['Work in earnest', 'Long evenings go into the work.'],
      ['Test and correct', 'You show it to people who know and fix what they find.'], ['Make it known', 'The finished work is shown to the world.']],
    cause: [['Find allies', 'You look for people in {place} who share the aim.'], ['Speak out', 'You argue the case wherever people will listen.'],
      ['Win over the doubters', 'Slowly the mood begins to turn.'], ['See it done', 'The change you worked for takes hold.']]
  };
  var ORG = { venture: 'The {noun} of House {house}', works: 'The {noun} of {place}', foundation: 'The {noun} of {place}', expedition: '', study: '', cause: '' };
  var RESULTS = {
    venture: 'A {noun} that works for your family and pays every year.', works: 'A {noun} that serves {place} and pays a little every year.',
    foundation: 'A {noun} that carries the name of your house.', expedition: 'Whatever the party brings home, and the fame of having gone.',
    study: 'Knowledge that sharpens your skill and earns respect.', cause: 'A change for the better, and the respect of those it helped.'
  };
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function article(w) { return (/^[aeiou]/i.test(w) && !/^(uni|use|eu|one|ur[aeiou])/i.test(w) ? 'an ' : 'a ') + w; }
  /* A plan of this kind in this age, named after the thing the wish asked for when it is of the age. */
  function reservePlan(kind, dev, noun, size) {
    var n = noun || NOUN[kind][band(dev)];
    var title = kind === 'expedition' || kind === 'cause' || kind === 'study' ? cap(article(n)) : cap(article(n)) + ' in {place}';
    return {
      title: title.slice(0, LIMITS.title), goal: 'Your family sets out to make ' + article(n) + ' a reality, step by step.',
      kind: kind, size: size || 'medium', risk: kind === 'expedition' ? 'high' : kind === 'venture' ? 'medium' : 'low',
      stages: STAGES[kind].map(function (x) { return { name: x[0], text: x[1] }; }),
      org: ORG[kind] ? cap(ORG[kind].replace('{noun}', n)).slice(0, LIMITS.org) : '', result: RESULTS[kind].replace('{noun}', n)
    };
  }
  /* The demo provider's reading of a wish: keywords, not understanding. It answers in the same shape as a model, and goes through the same validate(). */
  function interpret(ctx) {
    var w = isObj(ctx.wish) ? String(ctx.wish.text || '') : '', low = w.toLowerCase(), dev = ctx.dev, ids = (ctx.actions || []).map(function (a) { return a.id; });
    var sc = screen(w.replace(/\{(name|house|spouse)\}/g, 'Ann'));
    if (!sc.ok) return { verdict: 'refuse', reason: sc.kind === 'impossible' ? 'impossible' : sc.kind === 'manipulation' || sc.kind === 'demand' ? 'manipulation' : 'unclear', reply: sc.why };
    if (UNSUPPORTED.test(low)) return { verdict: 'refuse', reason: 'unsupported', reply: 'Wars, crimes and harm to others are not yours to command here. Your family\'s path is its own work, trade, learning and good name.' };
    var kind = null, noun = '';
    for (var i = 0; i < KEYS.length; i++) { var m = KEYS[i][1].exec(low); if (m) { kind = KEYS[i][0]; noun = m[0].replace(/^new /, ''); break; } }
    if (kind === 'study') { var on = /\b(treatise|book|study|history|chronicle|survey|work|research) (on|of|about|into) ((the )?[a-z]+( [a-z]+)?)/.exec(low); noun = on ? on[1] + ' ' + on[2] + ' ' + on[3] : NOUN_OK.test(noun) ? noun : ''; }
    else if (kind === 'cause' || kind === 'expedition') noun = NOUN_OK.test(noun) ? noun : '';
    var found = /\b(found|establish|start|set up|open|build|create|launch|organi[sz]e|lead|mount|fund|endow|begin|write|paint|compose|invent)\b/.test(low);
    if (!(kind && found)) {
      for (var k = 0; k < ACTION_KEYS.length; k++) {
        if (!ACTION_KEYS[k][0].test(low)) continue;
        var id = ACTION_KEYS[k][1].filter(function (x) { return ids.indexOf(x) >= 0; })[0];
        if (id) { var A = (ctx.actions || []).filter(function (a) { return a.id === id; })[0]; return { verdict: 'action', action: id, reply: 'The game already has a way to do that: ' + A.name.toLowerCase().replace(/[.\s]+$/, '') + '. Its own choices and prices follow.' }; }
      }
    }
    if (!kind) return { verdict: 'refuse', reason: 'unclear', reply: 'The game master could not tell what your family should do. Try naming it plainly: found a school, open a bakery, build a bridge, lead an expedition.' };
    var size = /\b(great|grand|large|huge|vast|biggest|largest|university|cathedral|city|new town|empire)\b/.test(low) ? 'large' : /\b(small|little|modest|tiny|humble)\b/.test(low) ? 'small' : 'medium';
    var later = ai.eraCheck(noun, dev), adapted = '';
    if (!later && noun && ai.world && Array.isArray(ctx.tech)) {        /* 4.0: something this world's own simulation has not discovered yet */
      var TW = ai.world.TECH_WORDS;
      Object.keys(TW).forEach(function (id) { var T = (H.technology && H.technology.tree || []).filter(function (x) { return x.id === id; })[0]; if (T && TW[id].test(noun) && ctx.tech.indexOf(T.name) < 0) later = 'not yet'; });
    }
    if (noun && (later || /^(new )?(town|village|city|settlement)$/.test(noun))) {
      if (later) { adapted = 'Nobody in ' + dev + ' has heard of ' + article(noun) + ', so the game master offers the nearest thing of the age.'; noun = ''; }
      else noun = noun === 'city' ? 'new town quarter' : 'new ' + noun;
    }
    var plan = reservePlan(kind, dev, noun, size), out = { verdict: 'project', reply: 'A worthy undertaking. It will take money and years, and the game decides what it costs and what it brings.', project: plan };
    if (adapted) out.adapted = adapted;
    return out;
  }

  /* ---------- 3b: beginning, working on and finishing a project ---------- */

  /* Begins the offered plan at this size. Uses one action and the gold to begin. Returns '' or the reason it cannot begin. */
  function begin(s, size) {
    var w = will(s); if (!w || !ai.active(s)) return 'Switch the AI on first.';
    newYear(s, w);
    var o = w.offer; if (!o || o.verdict !== 'project') return 'There is nothing to begin.';
    var plan = vPlan(s, { title: o.plan.title, goal: o.plan.goal, kind: o.plan.kind, size: size || o.plan.size, risk: o.plan.risk, trade: o.plan.trade, stages: o.plan.stages, org: o.plan.org, result: o.plan.result });
    if (typeof plan === 'string') { w.offer = null; return 'This plan no longer fits (' + plan + ').'; }
    if (size && sizesFor(plan).indexOf(size) < 0) return 'This plan cannot be that size.';
    var T = terms(s, plan, w); if (T.needs.length) return T.needs[0];
    s.gold -= T.start; ai.time.spend(s, 'project');
    var a = s.ai, p = { id: a.seq++, title: plan.title, goal: plan.goal, kind: plan.kind, size: plan.size, risk: plan.risk, trade: plan.trade,
      stages: pickStages(plan.stages, SIZE[plan.size].stages), org: plan.org, result: plan.result, at: 0, step: 0, fails: 0, y0: s.year, last: 0, st: 'active', src: String(o.src || '').slice(0, 12) };
    w.projects.push(p); w.offer = null;
    var names = namesOf(s);
    H.log(s, 'You began ' + lowFirst(ai.fill(p.title, names)) + ' (' + T.start + ' gold).', 'milestone');
    ai.remember(s, 'fact', '{name} began ' + lowFirst(ai.fillPublic(p.title, names)));
    if (H.checkGoals) H.checkGoals(s);
    return '';
  }
  function lowFirst(t) { return /^(A|An|The) /.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  function namesOf(s) {
    var loc = H.geo && s.geography ? H.geo.current(s) : null;
    return { name: s.p.name, house: s.house, spouse: s.spouse ? s.spouse.name : 'your spouse', place: loc ? loc.name : H.PLACES[s.place].name, country: H.geo && s.geography ? H.geo.countryName(s.geography) : 'Aldermere' };
  }
  function projectById(w, id) { for (var i = 0; i < w.projects.length; i++) if (w.projects[i].id === id) return w.projects[i]; return null; }
  /* One year's work on a project (the engine action "Work on a project", which uses one action): pay the step, roll for progress. */
  function push(s, id) {
    var w = will(s), p = w && projectById(w, id); if (!p || !ai.active(s)) return false;
    var cost = H.esc(s, SIZE[p.size].step), names = namesOf(s), title = ai.fill(p.title, names), Z = SIZE[p.size];
    s.gold = Math.max(0, s.gold - cost); p.last = ai.time.period(s);
    if (H.r() < chanceFor(s, p)) {
      p.fails = 0; p.step++;
      if (p.step >= Z.per) { p.step = 0; p.at++; }
      if (p.at >= p.stages.length) { finish(s, w, p, names); return true; }
      H.log(s, title + ': ' + (p.step ? 'good progress on' : 'done with') + ' “' + ai.fill(p.stages[p.step ? p.at : p.at - 1].n, names) + '” (' + cost + ' gold).', 'good');
      return true;
    }
    p.fails++;
    var S = SETBACK[p.risk], lost = [cost + ' gold'];
    var pres = S.pres[1] ? H.rint(S.pres[0], S.pres[1]) : 0, hp = S.health[1] ? H.rint(S.health[0], S.health[1]) : 0;
    if (pres) { pres = Math.min(pres, s.prestige); H.addPres(s, -pres); if (pres) lost.push(pres + ' prestige'); }
    if (hp) { hp = Math.min(hp, Math.max(0, s.p.health - LIMITS.healthFloor)); if (hp) { H.hurt(s, -hp); lost.push(hp + ' health'); } }
    if (p.fails >= LIMITS.fails) {
      w.projects.splice(w.projects.indexOf(p), 1); done(w, p, 'failed', s.year);
      H.log(s, title + ' has collapsed after one setback too many. Lost: ' + lost.join(', ') + '.', 'bad');
      ai.remember(s, 'fact', lowFirst(ai.fillPublic(p.title, names)) + ' of {house} collapsed');
      return true;
    }
    H.log(s, title + ': a setback on “' + ai.fill(p.stages[p.at].n, names) + '”. Lost: ' + lost.join(', ') + '.', 'bad');
    return true;
  }
  function done(w, p, st, y) { w.done.push({ t: p.title.slice(0, 61), st: st, y: y }); if (w.done.length > LIMITS.done) w.done.splice(0, w.done.length - LIMITS.done); }
  function finish(s, w, p, names) {
    var R = RESULT[p.kind], got = [];
    w.projects.splice(w.projects.indexOf(p), 1); done(w, p, 'done', s.year);
    if (R.once) { var g = H.esc(s, H.rint(R.once[p.size][0], R.once[p.size][1])); s.gold += g; got.push('+' + g + ' gold'); }
    if (R.pres) { var pr = H.addPres(s, R.pres[p.size]); got.push('+' + pr + ' prestige'); }
    if (R.xp) { H.gainXp(s, s.p.trade, R.xp[p.size]); got.push('+' + R.xp[p.size] + ' skill XP'); }
    if (R.rivals && R.rivals[p.size] && s.rivals.length) {
      var list = s.rivals.filter(function (r) { return (r.rel || 0) < 3; }).sort(function (x, y) { return (x.rel || 0) - (y.rel || 0); }).slice(0, R.rivals[p.size]);
      list.forEach(function (r) { r.rel = clamp((r.rel || 0) + 1, -3, 3); });
      if (list.length) got.push(list.length > 1 ? 'every rival house warms to you' : 'House ' + list[0].name + ' warms to you');
    }
    var name = p.org || p.title;
    if (LASTING[p.kind]) { w.orgs.push({ id: p.id, name: name.slice(0, 61), kind: p.kind, size: p.size, y: s.year }); got = got.concat(gives(s, p.kind, p.size).filter(function (t) { return / a year$/.test(t); })); }
    H.log(s, ai.fill(p.title, names) + ' is finished' + (LASTING[p.kind] ? ': ' + ai.fill(name, names) + ' now stands' : '') + '. ' + cap(got.join(', ')) + '.', 'milestone');
    ai.remember(s, 'fact', LASTING[p.kind] ? 'House {house} finished ' + lowFirst(ai.fillPublic(name, names)) : '{name} finished ' + lowFirst(ai.fillPublic(p.title, names)));
  }
  /* Gives up a project. What was spent is gone. */
  function drop(s, id) {
    var w = will(s), p = w && projectById(w, id); if (!p) return false;
    w.projects.splice(w.projects.indexOf(p), 1); done(w, p, 'dropped', s.year);
    H.log(s, 'You gave up ' + lowFirst(ai.fill(p.title, namesOf(s))) + '.', 'n');
    return true;
  }

  /* The engine action: one choice per project under way. Only exists with the AI on and a project to work on, so nothing changes otherwise. */
  H.hooks.actions.push(function (s, A) {
    if (!ai.active(s) || !s.ai || !isObj(s.ai.will) || !Array.isArray(s.ai.will.projects) || !s.ai.will.projects.length) return;
    var w = will(s); if (!w.projects.length) return;
    var names = namesOf(s), cheapest = Infinity;
    var ch = w.projects.map(function (p) {
      var cost = H.esc(s, SIZE[p.size].step), c = chanceFor(s, p), Z = SIZE[p.size], twice = p.last === ai.time.period(s);
      cheapest = Math.min(cheapest, cost);
      return { arg: p.id, name: ai.fill(p.title, names), det: 'Stage ' + (p.at + 1) + ' of ' + p.stages.length + ': ' + ai.fill(p.stages[p.at].n, names) + (Z.per > 1 ? ' (' + (p.step + 1) + ' of ' + Z.per + ')' : '') + ' · ' + cost + ' gold · about ' + Math.round(c * 100) + '% to make progress',
        note: ai.fill(p.goal, names), on: !twice && s.gold >= cost, why: twice ? 'Already worked on this year' : 'You need ' + (cost - s.gold) + ' more gold' };
    });
    A('aiproject', 'Life', 'Work on a project', w.projects.length === 1 ? ch[0].name : w.projects.length + ' projects under way', ch.some(function (o) { return o.on; }),
      ch.every(function (o) { return o.why === 'Already worked on this year'; }) ? 'Already worked on this year' : 'You need ' + Math.max(0, cheapest - s.gold) + ' more gold',
      { choice: ch, title: 'Which project do you work on?', intro: 'A year of work moves a project one step forward, if it goes well. Each project can be worked on once a year.' });
  });
  H.DO.aiproject = function (s, arg) { push(s, Number(arg)); };
  /* 5.0: with the living calendar a year of work on a project takes a month (small), two (medium) or three (large) */
  if (H.time) H.time.DAYS.aiproject = function (s, arg) {
    var D = { small: 30, medium: 60, large: 91 }, w = s.ai && isObj(s.ai.will) ? s.ai.will : null, list = w && Array.isArray(w.projects) ? w.projects : [];
    var p = arg === undefined ? null : list.filter(function (x) { return x.id === Number(arg); })[0];
    if (p) return D[p.size] || 60;
    return list.length ? Math.min.apply(null, list.map(function (x) { return D[x.size] || 60; })) : 60;       /* the action itself: the quickest project under way */
  };

  /* Every year, what the family's businesses, works and foundations bring in. Draws no random number. */
  H.hooks.year.push(function (s) {
    if (!ai.active(s) || !s.ai || !isObj(s.ai.will) || !Array.isArray(s.ai.will.orgs) || !s.ai.will.orgs.length) return;
    var w = will(s), gold = 0, pres = 0;
    w.orgs.forEach(function (o) { var R = RESULT[o.kind]; if (R.gold) gold += H.esc(s, R.gold[o.size]); if (R.yearPres) pres += R.yearPres[o.size]; });
    if (gold) s.gold += gold;
    if (pres) pres = H.addPres(s, pres);
    if (gold || pres) H.log(s, 'Your ' + (w.orgs.length === 1 ? ai.fill(w.orgs[0].name, namesOf(s)) : w.orgs.length + ' businesses, works and foundations') + ' brought in ' + [gold ? '+' + gold + ' gold' : '', pres ? '+' + pres + ' prestige' : ''].filter(Boolean).join(' and ') + '.', 'good');
  });
  H.hooks.succeed.push(function (s) {
    if (!s.ai || !isObj(s.ai.will)) return;
    var w = will(s); if (!w) return;
    w.offer = null;
    if (w.projects.length && s.ai.on) H.log(s, 'The family carries on ' + (w.projects.length === 1 ? 'its project' : 'its ' + w.projects.length + ' projects') + ' under its new head.', 'n');
  });
  /* What the provider is told about the family's undertakings (titles and kinds only), for events and wishes alike. */
  ai.extras.push(function (s, c) {
    var w = s.ai && isObj(s.ai.will) ? will(s) : null; if (!w) return;
    if (w.projects.length) c.projects = w.projects.map(function (p) { return { title: ai.fillPublic(p.title, { place: c.place, country: c.country }), kind: p.kind, stage: p.at + 1, of: p.stages.length }; });
    if (w.orgs.length) c.orgs = w.orgs.map(function (o) { return { name: ai.fillPublic(o.name, { place: c.place, country: c.country }), kind: o.kind }; });
  });

  /* ---------- 3a: the menu of ambitions ---------- */

  /* Each path with the engine actions present now (with their own on/off and reason) and the kinds of project it offers. */
  function paths(s) {
    var list = H.listActions(s);
    return PATHS.map(function (P) {
      return { id: P.id, name: P.name, text: P.text, kinds: P.kinds.slice(),
        actions: P.acts.map(function (id) { return list.filter(function (a) { return a.id === id; })[0]; }).filter(Boolean).map(function (a) { return { id: a.id, name: a.name, det: a.det, on: a.on, why: a.why, choice: !!a.choice }; }) };
    });
  }
  /* A plan of this kind offered from the menu, without asking any provider. */
  function plan(s, kind) {
    var w = will(s); if (!w || KINDS.indexOf(kind) < 0) return '';
    newYear(s, w);
    var v = vPlan(s, reservePlan(kind, H.dy(s), '', 'medium'));
    if (typeof v === 'string') return v;
    w.offer = { y: ai.time.period(s), verdict: 'project', reply: 'Choose how ambitious it should be. The game sets what it costs, how long it takes and what it brings.', plan: v, src: 'menu' };
    return '';
  }

  /* ---------- 3c: asking ---------- */

  var flight = false;
  function left(s) { var w = will(s); if (!w) return 0; newYear(s, w); return Math.max(0, LIMITS.wishes - w.asked); }
  function account(s, P, res, why, ok) {
    var a = s.ai, usage = isObj(res.usage) ? res.usage : {}, tin = Math.max(0, Number(usage.input) || 0), tout = Math.max(0, Number(usage.output) || 0);
    var usd = P.paid ? Math.max(0, Number(res.usd) || 0) : 0, sim = P.paid ? 0 : Math.round((tin * ai.SIM_PRICE.input + tout * ai.SIM_PRICE.output)) / 1e6;
    ai.budget(s); a.spent.usd = Math.round((a.spent.usd + usd) * 1e6) / 1e6; a.spent.all = Math.round((a.spent.all + usd) * 1e6) / 1e6; a.spent.sim = Math.round((a.spent.sim + sim) * 1e6) / 1e6; a.spent.calls++;
    log(s, { src: res.src || '', ok: ok, n: ok ? 1 : 0, rej: ok ? 0 : 1, 'in': tin, out: tout, usd: usd, sim: sim, model: typeof res.model === 'string' ? res.model.slice(0, 40) : '', why: why });
  }
  function log(s, row) { var a = s.ai; row.t = ai.clock().toISOString(); row.y = s.year; a.log.push(row); if (a.log.length > 30) a.log.splice(0, a.log.length - 30); }
  /* Sends a wish (after the screen) and stores the game master's offer for this year. Resolves with { ok, why, local }; never rejects.
     opts.provider: a name in H.ai.providers with a wish() method, or 'fake' for the demo. */
  function ask(s, text, opts) {
    opts = opts || {};
    var w = will(s);
    if (!w || !ai.active(s)) return Promise.resolve({ ok: false, why: 'Switch the AI on first.' });
    newYear(s, w);
    var sc = screen(text);
    if (!sc.ok) { log(s, { src: 'screen', ok: false, n: 0, rej: 1, why: 'wish refused before sending: ' + sc.kind }); return Promise.resolve({ ok: false, why: sc.why, local: true, kind: sc.kind }); }
    if (w.asked >= LIMITS.wishes) return Promise.resolve({ ok: false, why: 'Enough wishes for this year. Try again next year.' });
    if (flight) return Promise.resolve({ ok: false, why: 'A wish is already being read.' });      /* a request for stories may run at the same time: they touch different parts of the save */
    var name = opts.provider || ai.provider, P = ai.providers[name];
    if (P && typeof P.wish !== 'function') P = null;
    if (P && P.paid && ai.budget(s).left <= 0) P = null;
    var ctx = ai.context(s, 1), a = s.ai;
    ctx.wish = { text: privateText(s, sc.text) }; ctx.actions = actionList(s);
    ctx.limits = { active: w.projects.length + ' of ' + LIMITS.active, orgs: w.orgs.length + ' of ' + LIMITS.orgs };
    flight = true; w.asked++;
    var job; try { job = P ? Promise.resolve(P.wish(ctx)) : Promise.resolve(fakeWish(ctx)); } catch (e) { job = Promise.reject(e); }
    var src = P ? name : 'fake';
    return job.then(function (res) { return { res: res || {} }; }, function (err) { return { err: err }; }).then(function (x) {
      flight = false;
      if (s.ai !== a || !a.on) return { ok: false, why: 'stale' };
      newYear(s, w);
      var offer = null, refused = '';
      if (x.res) {
        var v = validate(s, x.res.text !== undefined ? x.res.text : x.res.wish);
        offer = v.offer || null; refused = v.why || '';
        account(s, P || fake, { usage: x.res.usage, usd: x.res.usd, model: x.res.model, src: src }, 'wish' + (refused ? ': ' + refused : ''), !!offer);
      } else log(s, { src: src, ok: false, n: 0, rej: 0, why: 'wish: ' + String(x.err && x.err.message || x.err || 'no answer').slice(0, 120) });
      if (!offer) {                                     /* the provider failed or broke the rules: the demo reads the wish instead */
        var d = validate(s, interpret(ctx)); offer = d.offer || { verdict: 'refuse', reason: 'unclear', reply: 'The game master could not make sense of it this time.' }; src = 'reserve';
      }
      offer.y = ai.time.period(s); offer.wish = sc.text; offer.src = src;
      if (offer.verdict === 'project') {
        var T = terms(s, offer.plan, w);
        if (T.needs.length && sizesFor(offer.plan).length > 1) {             /* too ambitious for the family now: offer the largest size it can begin */
          var fit = sizesFor(offer.plan).filter(function (z) { var q = JSON.parse(JSON.stringify(offer.plan)); q.size = z; return !terms(s, q, w).needs.some(function (n) { return /rank|gold/i.test(n); }); }).slice(-1)[0];
          if (fit && fit !== offer.plan.size) offer.plan.size = fit;
        }
      }
      w.offer = offer;
      return { ok: true, why: '', src: src, refused: refused };
    });
  }
  function fakeWish(ctx) {
    var r = interpret(ctx), text = JSON.stringify(r);
    return { text: text, usage: { input: 700 + Math.ceil(JSON.stringify(ctx).length / 4), output: Math.ceil(text.length / 4) }, model: 'demo' };
  }
  var fake = { paid: false };
  ai.providers.fake.wish = fakeWish;

  ai.will = {
    KINDS: KINDS, KIND_TEXT: KIND_TEXT, RISKS: RISKS, SIZES: SIZES, VERDICTS: VERDICTS, REASONS: REASONS, SIZE: SIZE, KIND_RANK: KIND_RANK, CHANCE: CHANCE, RESULT: RESULT, LASTING: LASTING, SETBACK: SETBACK, LIMITS: LIMITS, PATHS: PATHS,
    state: will, screen: screen, privateText: privateText, validate: validate, vPlan: vPlan, interpret: interpret, reservePlan: reservePlan, actionList: actionList,
    terms: terms, sizesFor: sizesFor, gives: gives, chance: chanceFor, paths: paths, plan: plan, ask: ask, left: left, begin: begin, push: push, drop: drop, names: namesOf,
    busy: function () { return flight; }, abandon: function () { flight = false; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
