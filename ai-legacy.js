/* Heirs of the World AI: Unlimited History, legacy aims (Heirs AI 9.0, Beta 0.17.0). Engine side, no browser APIs, loaded by the tests too.

   A legacy aim is a long goal for the house, meant to outlive the present head: rise to a rank, fill the treasury, stand first among
   the houses, win a county... The AI chronicler proposes up to three, once a generation, in the words of the family; the player takes
   one or two. What counts as reaching it, the deadline and the reward are the engine's:
   - every aim is one of a fixed list of kinds the engine can check from the game state; the target is kept inside a range the engine
     works out from where the family stands now (an answer outside it is brought back inside), and the deadline is one to three generations;
   - the reward is prestige from a table (more for a far target and a short deadline), paid by the engine when the check passes;
   - an aim not reached when its last generation ends simply lapses (no penalty); one may also be given up.
   The demo writer (and the game itself when the provider fails or every proposal is refused) offers plain aims of the same kinds.
   State: s.ai.legacy. With the AI off nothing here runs and no random number is drawn anywhere in this file. */
(function (root) {
  'use strict';
  var H = root.Heirs, ai = H && H.ai;
  if (!ai) return;

  var LIMITS = { active: 2, offers: 3, past: 12, title: 60, text: 240, gens: [1, 3] };
  var NAMES_OK = { name: 1, house: 1, place: 1, country: 1 };     /* the names an aim's words may leave for the engine to fill in */

  function maxLv(s) { var m = 0; Object.keys(s.p.lv || {}).forEach(function (t) { m = Math.max(m, s.p.lv[t] || 0); }); return m; }
  function propCount(s) { var n = 0; Object.keys(s.props || {}).forEach(function (k) { n += s.props[k] || 0; }); return n; }
  function fiefs(s) { return H.realmFiefs && s.realm ? H.realmFiefs(s) : 0; }
  function round(x, step) { return Math.max(step, Math.round(x / step) * step); }
  function rankName(s, n) { var R = H.rankAt ? H.rankAt(s, n) : H.RANKS[n]; return R ? R.name.toLowerCase() : 'rank ' + n; }
  function houseName(s, n) { var h = H.houseAt ? H.houseAt(s, n) : H.HOUSES[n]; return h ? h.name.toLowerCase() : 'a better house'; }

  /* Each kind: whether it can be offered now, the range of targets the engine allows, how far along the family is, and the words of the aim.
     'low' marks a kind where a smaller number is the harder target (a place among the houses). */
  var KINDS = {
    rank: { rw: 22, ok: function (s) { return s.rank < 4; }, range: function (s) { return [s.rank + 1, Math.min(4, s.rank + 2)]; },
      done: function (s, n) { return s.rank >= n; }, aim: function (s, n) { return 'Reach the rank of ' + rankName(s, n); } },
    wealth: { rw: 14, step: 50, ok: function () { return true; }, range: function (s) { return [round(Math.max(300, s.gold * 1.5), 50), round(Math.max(600, s.gold * 4), 50)]; },
      done: function (s, n) { return s.gold >= n; }, aim: function (s, n) { return 'Hold ' + n + ' gold at once'; } },
    home: { rw: 12, ok: function (s) { return s.houseLvl < H.HOUSES.length - 1; }, range: function (s) { return [s.houseLvl + 1, Math.min(H.HOUSES.length - 1, s.houseLvl + 2)]; },
      done: function (s, n) { return s.houseLvl >= n; }, aim: function (s, n) { return 'Live in a ' + houseName(s, n) + ' or better'; } },
    master: { rw: 16, ok: function (s) { return maxLv(s) < 5; }, range: function () { return [5, 5]; },
      done: function (s) { return maxLv(s) >= 5; }, aim: function () { return 'A head of the house masters a trade (level 5)'; } },
    first: { rw: 30, low: true, ok: function (s) { return H.myPlace(s) > 1; }, range: function (s) { return [1, Math.max(1, H.myPlace(s) - 1)]; },
      done: function (s, n) { return H.myPlace(s) <= n; }, aim: function (s, n) { return n === 1 ? 'Stand first among the houses of the region' : 'Stand among the first ' + n + ' houses of the region'; } },
    lands: { rw: 12, ok: function (s) { return s.rank >= 1; }, range: function (s) { var c = propCount(s); return [c + 1, c + 4]; },
      done: function (s, n) { return propCount(s) >= n; }, aim: function (s, n) { return 'Own ' + n + ' lands and rents'; } },
    council: { rw: 16, ok: function (s) { return !s.council && s.rank >= 1 && !!H.COUNCIL; }, range: function () { return [1, 1]; },
      done: function (s) { return s.council >= 1; }, aim: function () { return 'Win a seat among those who govern the town'; } },
    prestige: { rw: 14, step: 10, ok: function () { return true; }, range: function (s) { return [round(Math.max(60, s.prestige * 1.3), 10), round(Math.max(120, s.prestige * 2.2), 10)]; },
      done: function (s, n) { return s.prestige >= n; }, aim: function (s, n) { return 'Reach ' + n + ' prestige'; } },
    county: { rw: 30, ok: function (s) { return s.rank >= 4 && !!s.realm && fiefs(s) === 0; }, range: function () { return [1, 1]; },
      done: function (s) { return fiefs(s) >= 1; }, aim: function () { return 'Hold a county of your own'; } }
  };
  var ORDER = ['rank', 'wealth', 'first', 'home', 'master', 'lands', 'council', 'prestige', 'county'];
  var GEN_FACTOR = { 1: 1.3, 2: 1, 3: 0.8 };

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function int(v, lo, hi, d) { return typeof v === 'number' && isFinite(v) ? Math.round(Math.max(lo, Math.min(hi, v))) : d; }

  /* The target brought inside the engine's range (and to its round steps), the deadline to one to three generations, and the reward from the table. */
  function terms(s, kind, n, gens) {
    var K = KINDS[kind], r = K.range(s), lo = r[0], hi = Math.max(r[0], r[1]);
    var t = typeof n === 'number' && isFinite(n) ? n : (K.low ? hi : Math.round((lo + hi) / 2));
    t = Math.max(lo, Math.min(hi, t)); if (K.step) t = Math.max(lo, Math.min(hi, round(t, K.step)));
    t = Math.round(t);
    var g = int(gens, LIMITS.gens[0], LIMITS.gens[1], 2);
    var far = hi === lo ? 0 : K.low ? (hi - t) / (hi - lo) : (t - lo) / (hi - lo);
    return { n: t, gens: g, rw: Math.round(K.rw * (1 + 0.6 * far) * GEN_FACTOR[g]) };
  }
  /* The kinds the engine can offer now (not one already taken), with their ranges: what the chronicler is told. */
  function open(s) {
    var L = state(s), taken = L ? L.list.map(function (x) { return x.kind; }) : [];
    return ORDER.filter(function (k) { return taken.indexOf(k) < 0 && KINDS[k].ok(s); }).map(function (k) {
      var K = KINDS[k], r = K.range(s), hi = Math.max(r[0], r[1]), o = { kind: k, min: r[0], max: hi, aim: K.aim(s, K.low ? r[0] : hi) };
      if (!K.step && hi - r[0] <= 3) { o.steps = []; for (var n = r[0]; n <= hi; n++) o.steps.push({ n: n, aim: K.aim(s, n) }); }      /* what each target means, so the words can fit the one chosen */
      return o;
    });
  }

  function fresh() { return { v: 1, list: [], offers: null, asked: 0, past: [] }; }
  function goodAim(x) { return isObj(x) && KINDS[x.kind] && typeof x.title === 'string' && typeof x.text === 'string' && typeof x.n === 'number'; }
  function repairAim(x) { return { id: int(x.id, 0, 1e9, 0), kind: x.kind, n: int(x.n, 0, 1e9, 1), g0: int(x.g0, 1, 999, 1), gens: int(x.gens, 1, 3, 2), rw: int(x.rw, 0, 200, KINDS[x.kind].rw), title: x.title.slice(0, LIMITS.title + 1), text: x.text.slice(0, LIMITS.text + 1), y: int(x.y, 0, 99999, 0), src: typeof x.src === 'string' ? x.src.slice(0, 10) : 'fake' }; }
  function repair(a) {
    var L = a.legacy; if (!isObj(L)) L = a.legacy = fresh();
    L.v = 1; L.asked = int(L.asked, 0, 999, 0);
    L.list = (Array.isArray(L.list) ? L.list : []).filter(goodAim).map(repairAim).slice(0, LIMITS.active);
    if (L.offers !== null && !(isObj(L.offers) && Array.isArray(L.offers.items))) L.offers = null;
    if (L.offers) { L.offers.g = int(L.offers.g, 0, 999, 0); L.offers.items = L.offers.items.filter(goodAim).map(repairAim).slice(0, LIMITS.offers); L.offers.src = typeof L.offers.src === 'string' ? L.offers.src.slice(0, 10) : 'fake'; }
    L.past = (Array.isArray(L.past) ? L.past : []).filter(function (p) { return isObj(p) && typeof p.t === 'string'; }).map(function (p) { return { t: p.t.slice(0, 61), y: int(p.y, 0, 99999, 0), end: ['done', 'lapsed', 'dropped'].indexOf(p.end) >= 0 ? p.end : 'lapsed', rw: int(p.rw, 0, 999, 0) }; }).slice(-LIMITS.past);
    return L;
  }
  var checked = typeof WeakSet === 'function' ? new WeakSet() : null;
  function state(s) { var a = s && ai.ensure(s); if (!a) return null; if (!checked || !isObj(a.legacy) || !checked.has(a.legacy)) { repair(a); if (checked) checked.add(a.legacy); } return a.legacy; }

  function names(s) { return ai.will.names(s); }
  function words(s, x) { return { title: ai.fill(x.title, names(s)), text: ai.fill(x.text, names(s)), aim: KINDS[x.kind].aim(s, x.n) }; }
  function lastGen(x) { return x.g0 + x.gens - 1; }
  function deadline(s, x) { var left = lastGen(x) - s.gen; return left <= 0 ? 'in this generation' : left === 1 ? 'by the next generation' : 'within ' + (left + 1) + ' generations'; }

  /* ---------- the demo chronicler: plain aims of the same kinds ---------- */
  var DEMO = {
    rank: ['A higher name for {house}', 'The elders want the family counted among its betters before the line is much older. It will take work, good marriages and some luck.'],
    wealth: ['A treasury to be proud of', 'Money buys time, friends and safety. The house means to fill its chest, and to keep it full through bad years.'],
    first: ['First among the houses', 'The rival families have grown comfortable. {house} means to stand above them, and to be seen to.'],
    home: ['A home worthy of the name', 'The family wants a house that tells everyone in {place} who lives there.'],
    master: ['A master in the family', 'Someone of the blood should be the best at their craft, so that people come to {house} for it.'],
    lands: ['Land that stays', 'Fields and rents outlast any one life. The house wants more of them, held in its own name.'],
    council: ['A voice in the town', 'The decisions that matter are made among those who govern {place}. The family wants a seat at that table.'],
    prestige: ['A name people remember', 'The house wants to be spoken of with respect long after the present head is gone.'],
    county: ['A county of our own', 'Titles come and go, but land with a title stays. The family wants a county to call its own.']
  };
  function demo(ctx) {
    var kinds = (ctx.legacy && ctx.legacy.kinds || []).slice(), out = [], k0 = (ctx.year + (ctx.head && ctx.head.gen || 1)) % Math.max(1, kinds.length);
    kinds = kinds.slice(k0).concat(kinds.slice(0, k0));
    kinds.slice(0, LIMITS.offers).forEach(function (K, i) { var d = DEMO[K.kind]; if (d) out.push({ kind: K.kind, n: K.min === K.max ? K.min : Math.round((K.min + K.max) / 2), gens: [2, 1, 3][i % 3], title: d[0], text: d[1] }); });
    return { aims: out };
  }
  function fakeLegacy(ctx) { var r = demo(ctx), t = JSON.stringify(r); return { text: t, usage: { input: 700 + Math.ceil(JSON.stringify(ctx).length / 4), output: Math.ceil(t.length / 4) }, model: 'demo' }; }
  ai.providers.fake.legacy = fakeLegacy;

  /* ---------- reading the chronicler's answer ---------- */
  function parse(raw) {
    if (typeof raw === 'string') {
      var t = raw.trim().replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/, ''), i = t.indexOf('{'), j = t.lastIndexOf('}');
      if (i < 0 || j < i) return null;
      try { raw = JSON.parse(t.slice(i, j + 1)); } catch (e) { try { raw = JSON.parse(t.slice(i, j + 1).replace(/\r?\n|\r|\t/g, ' ')); } catch (e2) { return null; } }
    }
    if (isObj(raw) && isObj(raw.legacy)) raw = raw.legacy;
    return isObj(raw) && Array.isArray(raw.aims) ? raw.aims : null;
  }
  function wordsWhy(s, t) {
    if (/\d/.test(t)) return 'its words hold numbers (the game shows the target itself)';
    var m, re = /\{([^{}]*)\}/g; while ((m = re.exec(t))) if (!NAMES_OK[m[1]]) return 'it names someone the game cannot fill in';
    var era = ai.eraCheck(t, H.dy(s)); if (era) return era;
    return '';
  }
  /* { items, rejected }: the aims the engine accepts, with its own targets, deadlines and rewards. */
  function validate(s, raw) {
    var list = parse(raw), out = [], rejected = [];
    if (!list) return { items: [], rejected: [{ why: 'the answer holds no aims' }] };
    var allowed = open(s).map(function (k) { return k.kind; });
    list.slice(0, 6).forEach(function (x) {
      if (out.length >= LIMITS.offers) return;
      if (!isObj(x)) { rejected.push({ why: 'not an aim' }); return; }
      if (allowed.indexOf(x.kind) < 0) { rejected.push({ why: 'not a kind of aim the game can offer now' }); return; }
      if (out.some(function (o) { return o.kind === x.kind; })) { rejected.push({ why: 'the same kind twice' }); return; }
      var title = ai.cleanText(x.title, LIMITS.title, true), text = ai.cleanText(x.text, LIMITS.text, true);
      if (!title || !text) { rejected.push({ why: 'its words are missing or not allowed' }); return; }
      var why = wordsWhy(s, title) || wordsWhy(s, text); if (why) { rejected.push({ why: why }); return; }
      var T = terms(s, x.kind, x.n, x.gens);
      out.push({ kind: x.kind, n: T.n, gens: T.gens, rw: T.rw, title: title, text: text });
    });
    return { items: out, rejected: rejected };
  }

  /* ---------- asking, taking, checking ---------- */
  var flight = false;
  /* '' when the chronicler may be asked now, otherwise why not. Once a generation. */
  function canAsk(s) {
    if (!ai.active(s)) return 'Switch the Living World AI on first.';
    var L = state(s);
    if (L.list.length >= LIMITS.active) return 'Two aims at a time are enough for any house.';
    if (L.offers && L.offers.g === s.gen) return '';
    if (L.asked === s.gen) return 'The aims of this generation were already proposed. The next head may ask again.';
    if (!open(s).length) return 'There is nothing left the game can set as an aim right now.';
    if (flight) return 'The chronicler is busy.';
    return '';
  }
  function ask(s, opts) {
    var why = canAsk(s); if (why) return Promise.resolve({ ok: false, why: why });
    var L = state(s), a = s.ai;
    if (L.offers && L.offers.g === s.gen) return Promise.resolve({ ok: true, why: '', src: L.offers.src });
    var name = (opts && opts.provider) || ai.provider, P = ai.providers[name];
    if (P && typeof P.legacy !== 'function') P = null;
    if (P && P.paid && ai.budget(s).left <= 0) P = null;
    var ctx = ai.context(s, 1);
    ctx.legacy = { kinds: open(s).map(function (k) { var o = { kind: k.kind, min: k.min, max: k.max, aim: k.aim }; if (k.steps) o.steps = k.steps; return o; }), current: L.list.map(function (x) { return x.title; }), past: L.past.slice(-4).map(function (p) { return p.t; }) };
    L.asked = s.gen; flight = true;
    var src = P ? name : 'fake', job; try { job = Promise.resolve(P ? P.legacy(ctx) : fakeLegacy(ctx)); } catch (e) { job = Promise.reject(e); }
    return job.then(function (res) { return { res: res || {} }; }, function (err) { return { err: err }; }).then(function (x) {
      flight = false;
      if (s.ai !== a || !a.on) return { ok: false, why: 'stale' };
      var got = { items: [], rejected: [] }, refused = '';
      if (x.res) {
        got = validate(s, x.res.text !== undefined ? x.res.text : x.res.legacy);
        if (!got.items.length) refused = got.rejected[0] ? got.rejected[0].why : 'nothing usable';
        var usage = isObj(x.res.usage) ? x.res.usage : {}, tin = Math.max(0, Number(usage.input) || 0), tout = Math.max(0, Number(usage.output) || 0);
        var usd = P && P.paid ? Math.max(0, Number(x.res.usd) || 0) : 0, sim = P && P.paid ? 0 : Math.round(tin * ai.SIM_PRICE.input + tout * ai.SIM_PRICE.output) / 1e6;
        ai.budget(s); a.spent.usd = Math.round((a.spent.usd + usd) * 1e6) / 1e6; a.spent.all = Math.round((a.spent.all + usd) * 1e6) / 1e6; a.spent.sim = Math.round((a.spent.sim + sim) * 1e6) / 1e6; a.spent.calls++;
        ai.logRow(s, { src: src, ok: got.items.length > 0, n: got.items.length, rej: got.rejected.length, 'in': tin, out: tout, usd: usd, sim: sim, model: typeof x.res.model === 'string' ? x.res.model.slice(0, 40) : '', why: 'legacy' + (refused ? ': ' + refused : '') });
      } else ai.logRow(s, { src: src, ok: false, n: 0, rej: 0, why: 'legacy: ' + String(x.err && x.err.message || x.err || 'no answer').slice(0, 120) });
      if (!got.items.length) { got = validate(s, fakeLegacy(ctx).text); src = 'reserve'; }
      if (!got.items.length) return { ok: false, why: 'No aim could be proposed now.' };
      L.offers = { g: s.gen, src: src, items: got.items.map(function (it) { return { id: a.seq++, kind: it.kind, n: it.n, g0: s.gen, gens: it.gens, rw: it.rw, title: it.title, text: it.text, y: s.year, src: src }; }) };
      return { ok: true, why: '', src: src, refused: refused };
    });
  }
  /* The player takes one of the proposals. The engine re-checks it against the family as it stands now. */
  function take(s, id) {
    var L = state(s); if (!L || !ai.active(s)) return 'Switch the Living World AI on first.';
    if (L.list.length >= LIMITS.active) return 'Two aims at a time are enough for any house.';
    var o = L.offers && L.offers.items.filter(function (x) { return x.id === id; })[0];
    if (!o || L.offers.g !== s.gen) return 'That proposal is no longer on the table.';
    if (L.list.some(function (x) { return x.kind === o.kind; }) || !KINDS[o.kind].ok(s)) return 'That aim no longer fits the family.';
    if (KINDS[o.kind].done(s, o.n)) return 'The family already stands there: choose another aim.';
    L.offers.items = L.offers.items.filter(function (x) { return x !== o; });
    if (!L.offers.items.length || L.list.length + 1 >= LIMITS.active) L.offers = null;
    o.g0 = s.gen; o.y = s.year; L.list.push(o);
    var w = words(s, o);
    H.log(s, 'A legacy aim for the house: ' + w.title + ' (' + w.aim.charAt(0).toLowerCase() + w.aim.slice(1) + ', ' + deadline(s, o) + ').', 'n');
    ai.remember(s, 'fact', 'The house set itself an aim: ' + ai.fillPublic(o.title, names(s)).replace(/\.$/, ''));
    return '';
  }
  function close(s, L, x, end) {
    L.list = L.list.filter(function (y) { return y !== x; });
    L.past.push({ t: x.title.slice(0, 61), y: s.year, end: end, rw: end === 'done' ? x.rw : 0 }); if (L.past.length > LIMITS.past) L.past.splice(0, L.past.length - LIMITS.past);
  }
  function drop(s, id) {
    var L = state(s), x = L && L.list.filter(function (y) { return y.id === id; })[0]; if (!x) return false;
    close(s, L, x, 'dropped'); H.log(s, 'The house gave up its aim: ' + words(s, x).title + '.', 'n');
    return true;
  }
  /* Pays the aims the family has reached. Called every year and at a succession; also safe to call any time. */
  function check(s) {
    if (!s || !s.ai || !isObj(s.ai.legacy) || !ai.active(s)) return 0;
    var L = state(s), paid = 0;
    L.list.slice().forEach(function (x) {
      if (!KINDS[x.kind].done(s, x.n)) return;
      var w = words(s, x), p = H.addPres(s, x.rw); paid += p;
      close(s, L, x, 'done');
      H.log(s, 'Legacy aim reached: ' + w.title + '. +' + p + ' prestige.', 'milestone');
      H.notice(s, { title: 'A legacy fulfilled', text: w.title + '. ' + w.aim + ': reached in ' + s.year + ', ' + (s.gen === x.g0 ? 'by the head who set it' : (s.gen - x.g0 === 1 ? 'one generation' : (s.gen - x.g0) + ' generations') + ' after it was set') + '. The house gains ' + p + ' prestige.' });
      ai.remember(s, 'fact', 'The house reached its aim: ' + ai.fillPublic(x.title, names(s)).replace(/\.$/, ''));
    });
    return paid;
  }
  H.hooks.year.push(function (s) { if (s.ai && ai.active(s) && isObj(s.ai.legacy)) check(s); });
  /* At a succession: what was reached is paid, what ran out of generations lapses, the rest passes to the heir. */
  H.hooks.succeed.push(function (s) {
    if (!s.ai || !ai.active(s) || !isObj(s.ai.legacy)) return;
    check(s);
    var L = state(s);
    if (L.offers && L.offers.g !== s.gen) L.offers = null;
    L.list.slice().forEach(function (x) {
      if (s.gen > lastGen(x)) { close(s, L, x, 'lapsed'); H.log(s, 'The aim "' + words(s, x).title + '" lapsed with the generation that could have reached it.', 'n'); }
      else H.log(s, 'The heir takes up the aim of the house: ' + words(s, x).title + ' (' + deadline(s, x) + ').', 'n');
    });
  });

  /* what every request carries: the house's long aims, so stories may touch on them */
  ai.extras.push(function (s, c) {
    if (H.time && H.time.style) c.style = H.time.style(s);
    var L = s.ai && isObj(s.ai.legacy) ? state(s) : null; if (!L || !L.list.length) return;
    c.legacy = L.list.map(function (x) { return ai.fillPublic(x.title, { place: c.place, country: c.country }) + ': ' + KINDS[x.kind].aim(s, x.n).toLowerCase(); });
  });

  ai.legacy = { KINDS: KINDS, ORDER: ORDER, LIMITS: LIMITS, GEN_FACTOR: GEN_FACTOR, state: state, open: open, terms: terms, validate: validate, demo: demo, canAsk: canAsk, ask: ask, take: take, drop: drop, check: check, words: words, deadline: deadline, lastGen: lastGen,
    progress: function (s, x) { var K = KINDS[x.kind]; return K.done(s, x.n); }, busy: function () { return flight; }, abandon: function () { flight = false; } };
})(typeof window !== 'undefined' ? window : globalThis);
