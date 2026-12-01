/* Heirs of the World AI: Adventure Mode (Heirs AI 6.0 and 7.0, Beta 0.15.0). Engine side, no browser APIs, loaded by the tests too.

   An adventure is a short story in scenes (three to five) that the head of the house sets out on: exploring the town and its
   surroundings, looking into a rumour, a journey, seeking someone out, an errand. The AI game master writes one scene at a time,
   after seeing what the player chose (or did in their own words) in the scene before. Each scene is an ordinary AI event: the same
   validator, the same engine-owned numbers (sizes rolled from the tables), the same risks and, from 7.0, tests with a die.
   - Starting one uses one of the year's actions (classic year) or the days of its first scene (living calendar); later scenes take
     days with the living calendar and nothing more in the classic year. Two adventures a year at most (they cost provider requests).
   - Instead of picking an option, the player may write what the head does (screened like a wish); the next scene follows from it.
   - The demo provider tells hand-written scenes, so the whole path works without a server and whenever it fails.
   State: s.ai.adv. With the AI off nothing here runs. */
(function (root) {
  'use strict';
  var H = root.Heirs, ai = H && H.ai;
  if (!ai) return;

  var KINDS = {
    explore: { name: 'Explore', text: 'The streets, fields and roads around {place}', scenes: 3, days: 1 },
    rumour: { name: 'Look into a rumour', text: 'Something people whisper about in {place}', scenes: 4, days: 2 },
    journey: { name: 'Make a journey', text: 'A few days on the road, and what happens there', scenes: 4, days: 7 },
    encounter: { name: 'Seek someone out', text: 'Find a person worth knowing, or one of the people your family knows', scenes: 3, days: 1 },
    errand: { name: 'Do an errand', text: 'A task for someone that turns out more interesting than it looked', scenes: 3, days: 3 }
  };
  var ORDER = ['explore', 'rumour', 'journey', 'encounter', 'errand'];
  var LIMITS = { perYear: 2, adventureYear: 4, done: 12, notes: 6, title: 60, goal: 160, note: 120 };
  if (H.time) ORDER.forEach(function (k) { H.time.DEEDS['adv_' + k] = KINDS[k].days; });

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function int(v, lo, hi, d) { return typeof v === 'number' && isFinite(v) ? Math.round(Math.max(lo, Math.min(hi, v))) : d; }

  function fresh() { return { v: 1, y: 0, n: 0, cur: null, done: [] }; }
  function repair(a) {
    var v = a.adv; if (!isObj(v)) v = a.adv = fresh();
    v.v = 1; v.y = int(v.y, 0, 99999, 0); v.n = int(v.n, 0, 99, 0);
    var c = v.cur;
    if (c !== null && !(isObj(c) && KINDS[c.kind] && typeof c.title === 'string' && typeof c.id === 'number' && Array.isArray(c.notes))) v.cur = null;
    else if (c) { c.at = int(c.at, 0, 9, 0); c.of = int(c.of, 2, 5, KINDS[c.kind].scenes); c.notes = c.notes.filter(function (x) { return isObj(x) && typeof x.t === 'string'; }).slice(-LIMITS.notes).map(function (x) { return { t: x.t.slice(0, 61), c: String(x.c || '').slice(0, LIMITS.note + 1) }; }); c.wait = !!c.wait; c.action = typeof c.action === 'string' ? c.action.slice(0, 200) : ''; c.goal = typeof c.goal === 'string' ? c.goal.slice(0, 161) : ''; }
    if (!Array.isArray(v.done)) v.done = [];
    v.done = v.done.filter(function (d) { return isObj(d) && typeof d.t === 'string'; }).map(function (d) { return { t: d.t.slice(0, 61), y: int(d.y, 0, 99999, 0), k: KINDS[d.k] ? d.k : 'explore', end: ['done', 'cut'].indexOf(d.end) >= 0 ? d.end : 'done' }; }).slice(-LIMITS.done);
    return v;
  }
  var checked = typeof WeakSet === 'function' ? new WeakSet() : null;
  function state(s) { var a = s && ai.ensure(s); if (!a) return null; if (!checked || !isObj(a.adv) || !checked.has(a.adv)) { repair(a); if (checked) checked.add(a.adv); } return a.adv; }
  function newYear(s, v) { var per = ai.time.period(s); if (v.y !== per) { v.y = per; v.n = 0; } }

  /* 9.0: the Adventure way of playing allows four adventures a year instead of two */
  function perYear(s) { return H.time && H.time.style && H.time.style(s) === 'adventure' ? LIMITS.adventureYear : LIMITS.perYear; }
  /* '' when the head may set out on this kind of adventure now, otherwise why not. */
  function can(s, kind) {
    if (!ai.active(s)) return 'Switch the Living World AI on first.';
    var v = state(s); newYear(s, v);
    if (kind !== undefined && !KINDS[kind]) return 'There is no such adventure.';
    if (v.cur) return 'An adventure is already under way.';
    var most = perYear(s); if (v.n >= most) return (most === 4 ? 'Four' : 'Two') + ' adventures a year are enough. Try again next year.';
    if (flight) return 'The game master is busy.';
    var what = H.time && H.time.living(s) ? 'adv_' + (kind || 'explore') : 'adventure';
    if (!ai.time.canAct(s, what)) return ai.time.actWhy(s, what);
    return '';
  }

  /* ---------- the demo game master: plain scenes that pass the same checks ---------- */
  var G = 'gain', L = 'loss', fx = function (w, d, z) { return { what: w, dir: d, size: z }; };
  var DEMO = {
    open: [
      { title: 'Setting out', text: 'You leave home in {place} with a little money and more curiosity. Before long the road forks, and both ways have something to recommend them.',
        options: [{ label: 'Take the busy road', effects: [fx('xp', G, 'small')], text: 'You took the busy road and learned a good deal from the people on it' }, { label: 'Take the quiet path', effects: [fx('health', G, 'small')], text: 'You took the quiet path and walked it in peace' }] },
      { title: 'A first clue', text: 'Someone in {place} tells you, a little too eagerly, where to look first. It might be a help or a trap.',
        options: [{ label: 'Follow the advice', effects: [fx('prestige', G, 'small')], risk: { chance: 0.3, effects: [fx('gold', L, 'small')], text: 'The advice was bait, and it cost you' }, text: 'The advice was sound' }, { label: 'Find your own way', effects: [], text: 'You trusted your own judgement and went on' }] }
    ],
    middle: [
      { title: 'Trouble on the way', text: 'Things do not go as planned. A delay, a quarrel, a closed door: you have to decide how much you want this.',
        options: [{ label: 'Push on regardless', effects: [fx('xp', G, 'small')], test: { skill: 'might', dc: 'normal', effects: [fx('health', L, 'small')], text: 'Pushing on wore you down' }, text: 'You pushed on and it paid off' }, { label: 'Pay your way past it', cost: 'small', effects: [fx('prestige', G, 'small')], text: 'A little money smoothed the way' }, { label: 'Wait and watch', effects: [], text: 'You waited, and the moment passed' }] },
      { title: 'An unexpected helper', text: 'A stranger offers to help, for reasons of their own. They seem to know more than they say.',
        options: [{ label: 'Accept the help', effects: [fx('xp', G, 'small')], text: 'The stranger\'s help was real' }, { label: 'Talk them into telling all', effects: [fx('prestige', G, 'small'), fx('xp', G, 'small')], test: { skill: 'charm', dc: 'hard', effects: [fx('prestige', L, 'small')], text: 'The stranger saw through you and left' }, text: 'Charmed, the stranger told you everything' }, { label: 'Politely decline', effects: [fx('prestige', G, 'small')], text: 'You went on alone, and were thought the more of for it' }] }
    ],
    end: [
      { title: 'The end of the road', text: 'At last you find what you came for, or something close to it. What you do now decides how this is remembered.',
        options: [{ label: 'Share what you found', effects: [fx('prestige', G, 'medium')], text: 'You shared it, and {place} talked of your house kindly' }, { label: 'Keep it for the family', effects: [fx('gold', G, 'small')], text: 'You kept it, and the family was a little richer' }, { label: 'Leave it be', effects: [fx('health', G, 'small')], text: 'You left it be and came home content' }] },
      { title: 'Home again', text: 'You come back to {place} tired and changed. The story will be told at the table for a long time.',
        options: [{ label: 'Tell it well', effects: [fx('prestige', G, 'small')], text: 'You told it well, and it grew in the telling' }, { label: 'Keep quiet about it', effects: [fx('xp', G, 'small')], text: 'You kept it to yourself and thought it over' }] }
    ]
  };
  var TITLES = { explore: 'A walk beyond {place}', rumour: 'The rumour in {place}', journey: 'A journey from {place}', encounter: 'A meeting in {place}', errand: 'An errand for a neighbour' };
  function demo(ctx) {
    var A = ctx.adv, stage = A.n === 0 ? 'open' : A.n >= A.of - 1 ? 'end' : 'middle', list = DEMO[stage], pick = list[(A.n + A.title.length) % list.length];
    var scene = JSON.parse(JSON.stringify(pick)); scene.kind = 'encounter'; scene.from = ctx.dev; scene.to = ctx.dev + 5;
    if (A.action) scene.text = 'You decide to ' + A.action.replace(/^(i|we) (want to |will |would like to )?/i, '').replace(/[.!]+$/, '') + '. ' + scene.text;
    if (scene.text.length > 420) scene.text = scene.text.slice(0, 410).replace(/\s+\S*$/, '') + '…';
    return { title: A.n === 0 ? TITLES[A.kind] : A.title, end: stage === 'end', scene: scene };
  }
  function fakeAdventure(ctx) { var r = demo(ctx), t = JSON.stringify(r); return { text: t, usage: { input: 900 + Math.ceil(JSON.stringify(ctx).length / 4), output: Math.ceil(t.length / 4) }, model: 'demo' }; }
  ai.providers.fake.adventure = fakeAdventure;

  /* ---------- reading the game master's answer ---------- */
  function parse(raw) {
    if (typeof raw === 'string') {
      var t = raw.trim().replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/, ''), i = t.indexOf('{'), j = t.lastIndexOf('}');
      if (i < 0 || j < i) return null;
      try { raw = JSON.parse(t.slice(i, j + 1)); } catch (e) { try { raw = JSON.parse(t.slice(i, j + 1).replace(/\r?\n|\r|\t/g, ' ')); } catch (e2) { return null; } }
    }
    if (isObj(raw) && isObj(raw.adventure) && raw.adventure.scene) raw = raw.adventure;
    return isObj(raw) && isObj(raw.scene) ? raw : null;
  }
  /* { ev, title, end } or { why }. The scene must fit the household now (no waiting for a later year or an invention). */
  function check(s, raw, cur) {
    var r = parse(raw); if (!r) return { why: 'the answer holds no scene' };
    var sc = r.scene; sc.from = H.dy(s); sc.to = H.dy(s) + 10;      /* a scene happens now: its years are the game's (0.17.0: real scenes gave calendar years and were refused) */
    delete sc.continues; delete sc.needs;
    var v = ai.validate(s, [sc], null, { scene: true }); if (!v.events.length) return { why: v.rejected[0] ? v.rejected[0].why : 'the scene was refused' };
    var ev = v.events[0], dev = H.dy(s);
    if (ev.from > dev || ev.to < dev) return { why: 'the scene does not belong to this year' };
    if (ev.needs && ev.needs.tech && ai.techKnown && !ai.techKnown(s, ev.needs.tech)) return { why: 'the scene needs an invention this world does not have' };
    if (ev.needs && ev.needs.spouse && !s.spouse) return { why: 'the scene needs a spouse' };
    var title = cur.at === 0 ? ai.cleanText(r.title, LIMITS.title, false) : cur.title;
    return { ev: ev, title: title || cur.title, end: r.end === true };
  }

  /* ---------- the adventure ---------- */
  var flight = false;
  function costWhat(s, kind) { return H.time && H.time.living(s) ? 'adv_' + kind : 'adventure'; }
  /* Sets out. Uses an action (classic) or the first scene's days (living), then asks for the first scene. */
  function start(s, kind, opts) {
    var why = can(s, kind); if (why) return Promise.resolve({ ok: false, why: why });
    var v = state(s), a = s.ai, goal = '';
    if (opts && opts.goal) { var sc = ai.will.screen(opts.goal); if (!sc.ok) return Promise.resolve({ ok: false, why: sc.why, local: true }); goal = ai.will.privateText(s, sc.text); }
    ai.time.spend(s, costWhat(s, kind)); v.n++;
    v.cur = { id: a.seq++, kind: kind, title: KINDS[kind].text.replace('{place}', 'home'), goal: goal, at: 0, of: KINDS[kind].scenes, notes: [], wait: true, action: '', y: s.year };
    ai.remember(s, 'choice', 'Set out: ' + KINDS[kind].name.toLowerCase());
    return next(s, opts, true);
  }
  function wantsNext(s) { var v = s && s.ai && isObj(s.ai.adv) ? state(s) : null; return !!(v && v.cur && v.cur.wait && s.phase === 'year' && ai.active(s) && !flight); }
  /* Asks for the next scene and shows it. A scene after the first takes days with the living calendar; without them the adventure ends early. */
  function next(s, opts, first) {
    opts = opts || {};
    var v = state(s), cur = v && v.cur;
    if (!cur || !cur.wait) return Promise.resolve({ ok: false, why: 'nothing waits' });
    if (flight) return Promise.resolve({ ok: false, why: 'busy' });
    if (!first && H.time && H.time.living(s)) {
      if (!ai.time.canAct(s, costWhat(s, cur.kind))) { finish(s, v, 'cut'); return Promise.resolve({ ok: false, why: 'The year ran out before the adventure could go on.' }); }
      ai.time.spend(s, costWhat(s, cur.kind));
    }
    var name = opts.provider || ai.provider, P = ai.providers[name];
    if (P && typeof P.adventure !== 'function') P = null;
    if (P && P.paid && ai.budget(s).left <= 0) P = null;
    var ctx = ai.context(s, 1), a = s.ai;
    ctx.adv = { kind: cur.kind, title: cur.title, goal: cur.goal, n: cur.at, of: cur.of, story: cur.notes.slice(), action: cur.action };
    flight = true;
    var src = P ? name : 'fake', job; try { job = Promise.resolve(P ? P.adventure(ctx) : fakeAdventure(ctx)); } catch (e) { job = Promise.reject(e); }
    return job.then(function (res) { return { res: res || {} }; }, function (err) { return { err: err }; }).then(function (x) {
      flight = false;
      if (s.ai !== a || !a.on || v.cur !== cur || s.phase !== 'year') return { ok: false, why: 'stale' };
      var got = null, refused = '';
      if (x.res) {
        got = check(s, x.res.text !== undefined ? x.res.text : x.res.adventure, cur); if (!got.ev) { refused = got.why; got = null; }
        var usage = isObj(x.res.usage) ? x.res.usage : {}, tin = Math.max(0, Number(usage.input) || 0), tout = Math.max(0, Number(usage.output) || 0);
        var usd = P && P.paid ? Math.max(0, Number(x.res.usd) || 0) : 0, sim = P && P.paid ? 0 : Math.round(tin * ai.SIM_PRICE.input + tout * ai.SIM_PRICE.output) / 1e6;
        ai.budget(s); a.spent.usd = Math.round((a.spent.usd + usd) * 1e6) / 1e6; a.spent.all = Math.round((a.spent.all + usd) * 1e6) / 1e6; a.spent.sim = Math.round((a.spent.sim + sim) * 1e6) / 1e6; a.spent.calls++;
        ai.logRow(s, { src: src, ok: !!got, n: got ? 1 : 0, rej: got ? 0 : 1, 'in': tin, out: tout, usd: usd, sim: sim, model: typeof x.res.model === 'string' ? x.res.model.slice(0, 40) : '', why: 'adventure' + (refused ? ': ' + refused : '') });
      } else ai.logRow(s, { src: src, ok: false, n: 0, rej: 0, why: 'adventure: ' + String(x.err && x.err.message || x.err || 'no answer').slice(0, 120) });
      if (!got) { got = check(s, fakeAdventure(ctx).text, cur); src = 'reserve'; }
      if (!got || !got.ev) { finish(s, v, 'cut'); return { ok: false, why: 'the adventure could not go on' + (refused ? ' (' + refused + ')' : '') }; }
      if (cur.at === 0 && got.title) cur.title = got.title;
      cur.wait = false; cur.action = ''; cur.last = got.end || cur.at + 1 >= cur.of;
      var ev = got.ev; ev.id = a.seq++; ev.made = s.year; ev.gen = s.gen; ev.src = src;
      var built = ai.build(s, ev); built.id = 'ai.event'; built.act = true;
      built.data.adv = cur.id; built.data.scene = (cur.at + 1) + ' of ' + cur.of; built.data.advTitle = ai.fill(cur.title, ai.will.names(s));
      s.event = built; s.phase = 'event';
      return { ok: true, why: '', src: src, refused: refused };
    });
  }
  function finish(s, v, how) {
    var cur = v.cur; if (!cur) return;
    v.done.push({ t: cur.title.slice(0, 61), y: s.year, k: cur.kind, end: how }); if (v.done.length > LIMITS.done) v.done.splice(0, v.done.length - LIMITS.done);
    v.cur = null;
    var names = ai.will.names(s), title = ai.fill(cur.title, names);
    H.log(s, how === 'cut' ? 'The adventure "' + title + '" ended before its time.' : 'The adventure "' + title + '" is over.', 'n');
    ai.remember(s, 'fact', '{name} went on an adventure: ' + ai.fillPublic(cur.title, names).replace(/\.$/, '') + (cur.notes.length ? ' (' + cur.notes[cur.notes.length - 1].c.replace(/\.$/, '') + ')' : ''));
  }
  /* Called by the AI event when a scene is answered. */
  ai.onScene = function (s, d, o, failed) {
    var v = state(s), cur = v && v.cur; if (!cur || cur.id !== d.adv) return;
    cur.notes.push({ t: String(d.title || '').slice(0, 60), c: String(failed ? (o.test ? o.test.text : o.risk ? o.risk.text : o.text) : o.text || o.label || '').slice(0, LIMITS.note) });
    if (cur.notes.length > LIMITS.notes) cur.notes.shift();
    cur.at++;
    if (cur.last || cur.at >= cur.of) finish(s, v, 'done'); else cur.wait = true;
  };
  /* Instead of an option: the player writes what the head does. The scene is left without its effects; the next scene follows from the deed. */
  function act(s, text) {
    var v = state(s), cur = v && v.cur;
    if (!cur || s.phase !== 'event' || !s.event || !s.event.data || s.event.data.adv !== cur.id) return { ok: false, why: 'There is no scene to act in.' };
    var sc = ai.will.screen(text); if (!sc.ok) return { ok: false, why: sc.why, local: true };
    var t = ai.will.privateText(s, sc.text);
    cur.notes.push({ t: String(s.event.data.title || '').slice(0, 60), c: 'Instead, {name} chose to ' + t.slice(0, 100) }); if (cur.notes.length > LIMITS.notes) cur.notes.shift();
    cur.at++; s.event = null; s.phase = 'year';
    if (cur.last || cur.at >= cur.of) { cur.of = Math.min(5, cur.at + 1); }        /* a deed of one's own on the last scene earns one more scene to see what came of it */
    cur.wait = true; cur.action = t;
    return { ok: true };
  }
  function give(s) { var v = state(s); if (!v || !v.cur) return false; finish(s, v, 'cut'); if (s.phase === 'event' && s.event && s.event.data && s.event.data.adv) { s.event = null; s.phase = 'year'; } return true; }

  /* what every request carries: the adventure under way and the last ones */
  ai.extras.push(function (s, c) { var v = s.ai && isObj(s.ai.adv) ? state(s) : null; if (!v) return; if (v.done.length) c.adventures = v.done.slice(-3).map(function (d) { return ai.fillPublic(d.t, { place: c.place, country: c.country }); }); });

  ai.adv = { KINDS: KINDS, ORDER: ORDER, LIMITS: LIMITS, state: state, can: can, perYear: perYear, start: start, next: next, wantsNext: wantsNext, act: act, give: give, check: check, demo: demo, busy: function () { return flight; }, abandon: function () { flight = false; } };
})(typeof window !== 'undefined' ? window : globalThis);
