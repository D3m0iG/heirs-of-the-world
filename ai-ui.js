/* Heirs of the World AI: interface for the AI Director (Beta 0.15.0). Browser only.
   Draws the Living World AI sheet, keeps the player's connection details in this browser (never in the save, so a save code
   can be shared safely), talks to the game server when one is configured, and asks for new stories in the background.
   game.js calls: HOTWAI.attach(api), HOTWAI.menuRow(S), HOTWAI.lifeRow(S), HOTWAI.sheet(S, sheet), HOTWAI.click(a, v), HOTWAI.saved(S), HOTWAI.art(name). */
(function () {
  'use strict';
  if (typeof document === 'undefined' || typeof window === 'undefined' || !window.Heirs || !window.Heirs.ai) return;
  var H = window.Heirs, AI = H.ai;
  var api = null;          // { S(), save(), render(), open(sheet), sheet(), h(text), closeBtn(label), key }
  var lastAuto = '';       // one automatic request per game year at most
  var TIMEOUT = 45000;

  /* ---------- this browser's connection details ---------- */
  function ls(name, value) {
    var k = (api ? api.key : 'heirs-of-the-world-ai-v1') + '-ai-' + name;
    try { if (value === undefined) return localStorage.getItem(k) || ''; if (value === '') localStorage.removeItem(k); else localStorage.setItem(k, value); } catch (e) { /* private mode: nothing is kept */ }
    return value || '';
  }
  function endpoint() {
    var e = ls('endpoint') || (window.HOTW_AI_CONFIG && window.HOTW_AI_CONFIG.endpoint) || '';
    e = String(e).trim().replace(/\/+$/, '');
    return /^https:\/\/[a-z0-9.-]+(:\d+)?(\/[\w\-./]*)?$/i.test(e) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(e) ? e : '';
  }
  function playerId() {
    var id = ls('id');
    if (!/^[a-z0-9]{16,40}$/.test(id)) {
      var a = new Uint8Array(12), out = '';
      try { window.crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
      for (var k = 0; k < a.length; k++) out += ('0' + a[k].toString(16)).slice(-2);
      id = ls('id', out);
    }
    return id;
  }
  function providerName() { return endpoint() && ls('provider') !== 'fake' ? 'server' : 'fake'; }

  /* ---------- the game server (the Cloudflare Worker in server/) ---------- */
  function call(path, body) {
    var url = endpoint();
    if (!url) return Promise.reject(new Error('no server is set up'));
    if (navigator.onLine === false) return Promise.reject(new Error('this device is offline'));
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT);
    var opt = { method: body ? 'POST' : 'GET', headers: { 'x-hotw-player': playerId() }, cache: 'no-store' };
    var code = ls('code'); if (code) opt.headers['x-hotw-code'] = code;
    if (body) { opt.headers['content-type'] = 'application/json'; opt.body = JSON.stringify(body); }
    if (ctl) opt.signal = ctl.signal;
    return fetch(url + path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        clearTimeout(timer);
        if (!r.ok) throw new Error(j && typeof j.error === 'string' ? j.error : 'the server answered ' + r.status);
        return j;
      });
    }, function (e) { clearTimeout(timer); throw new Error(e && e.name === 'AbortError' ? 'the server took too long to answer' : 'the server could not be reached'); });
  }
  AI.providers.server = {
    paid: true, label: 'Game server',
    request: function (ctx, n) {
      return call('/v1/events', { v: 1, n: n, ctx: ctx }).then(function (j) { return { events: j.events, usage: j.usage, usd: j.usd, model: j.model }; });
    },
    /* Heirs AI 3.0: one wish, read by the model behind the server */
    wish: function (ctx) {
      return call('/v1/wish', { v: 1, ctx: ctx }).then(function (j) { return { wish: j.wish, usage: j.usage, usd: j.usd, model: j.model }; });
    },
    /* Heirs AI 4.0: an entry of the chronicle or a life, written by the model behind the server */
    adventure: function (ctx) {
      return call('/v1/adventure', { v: 1, ctx: ctx }).then(function (j) { return { adventure: j.adventure, usage: j.usage, usd: j.usd, model: j.model }; });
    },
    legacy: function (ctx) {
      return call('/v1/legacy', { v: 1, ctx: ctx }).then(function (j) { return { legacy: j.legacy, usage: j.usage, usd: j.usd, model: j.model }; });
    },
    chronicle: function (ctx) {
      return call('/v1/chronicle', { v: 1, ctx: ctx }).then(function (j) { return { chronicle: j.chronicle, usage: j.usage, usd: j.usd, model: j.model }; });
    }
  };

  /* ---------- asking for stories ---------- */
  var lastFail = 0, RETRY = 60000;   // after the server fails, the game waits a minute before asking it again by itself
  function ask(s, manual) {
    var name = providerName();
    if (name === 'server' && !manual && Date.now() - lastFail < RETRY) {
      if (AI.live(s) < AI.LIMITS.low && AI.fromReserve(s, AI.LIMITS.low, 'waiting before asking the server again')) api.save();
      return Promise.resolve({ ok: false, why: 'waiting', added: 0 });
    }
    return AI.request(s, { provider: name }).then(function (r) {
      if (name === 'server' && !r.ok && r.why && ['full', 'busy', 'off', 'stale'].indexOf(r.why) < 0) lastFail = Date.now();
      if (!api || api.S() !== s) return r;
      api.save();
      var sh = api.sheet();
      if (sh && sh.type === 'ai' && (!sh.view || sh.view === 'log')) api.render();
      return r;
    });
  }
  var lastWriteFail = 0;
  /* Heirs AI 4.0: entries of the chronicle and lives waiting to be written are written in the background, one at a time. */
  function writeNext(s) {
    if (!AI.world || !AI.world.wantsWriting(s) || AI.busy()) return;
    var name = providerName();
    if (name === 'server' && Date.now() - lastWriteFail < RETRY) name = 'fake';
    AI.world.write(s, { provider: name }).then(function (r) {
      if (name === 'server' && r.src === 'reserve' && !r.refused) lastWriteFail = Date.now();
      if (!api || api.S() !== s) return;
      api.save();
      var sh = api.sheet(); if (sh && sh.type === 'ai' && (sh.view === 'annals' || sh.view === 'lives')) api.render();
    });
  }
  /* 6.0: after a scene is answered, the next scene of the adventure is asked for and shown by itself */
  function advNext(s) {
    AI.adv.next(s, { provider: providerName() }).then(function (r) {
      if (!api || api.S() !== s) return;
      api.save(); api.render();
    });
  }
  function saved(s) {
    if (!api || !s || !AI.active(s)) return;
    if (AI.adv && AI.adv.wantsNext(s)) { advNext(s); return; }
    if (!AI.wantsRefill(s)) { writeNext(s); return; }
    var mark = s.house + ':' + s.gen + ':' + s.year;
    if (mark === lastAuto) { writeNext(s); return; }
    lastAuto = mark;
    ask(s);
  }

  /* ---------- drawing ---------- */
  function money(x) { x = Number(x) || 0; return '$' + (x > 0 && x < 0.1 ? x.toFixed(4) : x.toFixed(2)); }
  function row(a, v, name, detail, mark, disabled) {
    var h = api.h;
    return '<button type="button" class="row" data-a="' + a + '"' + (v !== null && v !== undefined ? ' data-v="' + h(v) + '"' : '') + (mark === '✓' ? ' aria-pressed="true"' : mark === '' ? ' aria-pressed="false"' : '') + (disabled ? ' disabled' : '') +
      '><span class="rt"><span class="rn">' + h(name) + '</span>' + (detail ? '<span class="rd">' + h(detail) + '</span>' : '') + '</span><span class="go" aria-hidden="true">' + (mark === undefined ? '›' : mark) + '</span></button>';
  }
  function section(title, body) { return '<section class="v10-menu-section"><h3 class="v10-menu-heading">' + api.h(title) + '</h3><div class="v10-menu-list">' + body + '</div></section>'; }
  function msg(sheet) { return sheet.msg ? '<p class="note k-' + (sheet.bad ? 'bad' : 'good') + '" role="status">' + api.h(sheet.msg) + '</p>' : ''; }
  var FREQ_TEXT = { reduced: ['Rare', 'Roughly once in twelve years'], normal: ['Normal', 'Roughly once in six or seven years'], high: ['Frequent', 'Roughly once in three or four years'], veryhigh: ['Very frequent', 'Roughly every other year'] };
  var STORY_TEXT = { historical: ['Historical', 'Grounded stories that fit the age; nothing far-fetched'], alternative: ['Alternative history', 'The age as it might have been: plausible, but not bound to the history books'],
    fictional: ['Fictional', 'Invented people and places take a larger part'], free: ['Free', 'The widest range of stories, always inside the rules of the game'] };

  function menuRow(S) {
    if (!api || !S) return '';
    var a = AI.ensure(S), why = AI.available(S);
    return row('ai-open', null, 'Living World AI: ' + (why ? 'not available' : a && a.on ? 'on' : 'off'), why || (a && a.on ? 'An AI game master invents new events · ' + AI.live(S) + ' ready' : 'Let an AI game master invent new events for your dynasty'));
  }

  function mainView(S, sheet) {
    var h = api.h, a = AI.ensure(S), why = AI.available(S), on = !!(a && a.on && !why), out = '';
    out += '<h2 id="sheet-title">Living World AI</h2><p class="v10-sheetnote">An AI game master invents events that nobody wrote in advance. It only proposes: the rules of the game decide what is possible, what it costs and what you gain.</p>';
    if (why) return out + '<p class="warn">' + h(why) + '</p>' + api.closeBtn();
    var P = AI.providers[providerName()], b = a ? AI.budget(S) : null;
    if (a) {
      out += '<dl class="kv" style="margin:8px 0 14px"><dt>Status</dt><dd>' + (on ? 'On' : 'Off') + '</dd><dt>Stories from</dt><dd>' + h(P.label) + '</dd><dt>Ready to appear</dt><dd>' + AI.live(S) + '</dd><dt>AI events so far</dt><dd>' + a.shown + '</dd>' +
        '<dt>Spent this month</dt><dd>' + money(b.usd) + ' of ' + money(b.cap) + '</dd>' + (b.sim > 0 ? '<dt>Demo estimate</dt><dd>' + money(b.sim) + ' this month</dd>' : '') + '</dl>';
    }
    out += msg(sheet) + '<div class="v10-menu">';
    out += section('Game master', row('ai-toggle', null, 'Living World AI: ' + (on ? 'on' : 'off'), on ? 'Tap to switch it off. The game then plays exactly as it does without AI.' : 'Tap to switch it on for this dynasty.', undefined));
    if (a) {
      out += section('How often', AI.FREQ_ORDER.map(function (id) { return row('ai-freq', id, FREQ_TEXT[id][0], FREQ_TEXT[id][1], a.set.freq === id ? '✓' : ''); }).join(''));
      out += section('Kind of story', AI.STORIES.map(function (id) { return row('ai-story', id, STORY_TEXT[id][0], STORY_TEXT[id][1], a.set.story === id ? '✓' : ''); }).join(''));
      out += section('Memory', row('ai-memtoggle', null, 'Persistent memory: ' + (a.set.memory ? 'on' : 'off'), 'What your family chose and whom it met shapes later stories') +
        row('ai-view', 'memory', 'What the AI remembers', a.mem.facts.length + ' notes · ' + a.mem.people.filter(function (p) { return !p.gone; }).length + ' people' + (AI.threads(S).length ? ' · ' + AI.threads(S).length + ' open stor' + (AI.threads(S).length === 1 ? 'y' : 'ies') : '')));
      var alive = a.mem.people.filter(function (p) { return !p.gone; }).length;
      out += section('People', row('ai-view', 'people', 'People your family knows', alive ? alive + ' ' + (alive === 1 ? 'person' : 'people') + ' · talk to them, keep your promises' : 'Nobody yet: people appear in AI events'));
      out += section('Free will', row('ai-view', 'will', 'What do you want to do?', willLine(S)) + (L9 ? row('ai-view', 'story', 'The story of the house', storyLine(S)) : ''));
      if (AI.world) { var Wd = AI.world.state(S), waiting = AI.world.pending(S);
        out += section('Living world', row('ai-view', 'annals', 'Chronicle of the world', Wd.annals.length ? Wd.annals.length + ' entries · every ' + AI.world.LIMITS.annalYears + ' years' : 'The first entry is written after ' + AI.world.LIMITS.annalYears + ' years of play') +
          row('ai-view', 'lives', 'Lives of the house', Wd.lives.length ? Wd.lives.length + ' ' + (Wd.lives.length === 1 ? 'life' : 'lives') + ' written' : 'Written when a head of the house dies') + (waiting ? row('ai-writenow', null, 'Write what is waiting now', waiting + ' waiting · normally written by itself', undefined, AI.world.busy()) : '')); }
      out += section('Spending', '<div class="field"><label for="ai-cap">Monthly AI spending limit</label><select id="ai-cap" name="ai-cap">' + AI.CAPS.map(function (c) { return '<option value="' + c + '"' + (a.set.cap === c ? ' selected' : '') + '>$' + c + '</option>'; }).join('') +
        '</select><p class="note">When the limit is reached the game carries on with its reserve stories. The demo provider costs nothing; its estimate shows what the same requests would cost with a small paid model.</p></div>' +
        row('ai-view', 'log', 'Request log', a.log.length ? a.log.length + ' recent requests' : 'Nothing asked yet') + row('ai-view', 'server', 'Game server', endpoint() ? 'Connected address set' : 'Not set up: the demo provider is used'));
    }
    return out + '</div>' + api.closeBtn();
  }
  function cap1(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function bondWord(n) { return n >= 40 ? 'a close friend' : n >= 10 ? 'well disposed' : n <= -40 ? 'an enemy' : n <= -10 ? 'ill disposed' : 'an acquaintance'; }
  function memoryView(S, sheet) {
    var h = api.h, a = AI.ensure(S), people = a.mem.people.filter(function (p) { return !p.gone; }), facts = a.mem.facts.slice().reverse();
    return '<h2 id="sheet-title">What the AI remembers</h2><p class="v10-sheetnote">Written by the game itself each time an AI event is resolved. This is all the AI is told about your past.</p>' + msg(sheet) +
      '<h3 class="v10-menu-heading">People</h3>' + (people.length ? '<dl class="kv">' + people.map(function (p) { return '<dt>' + h(p.name) + '</dt><dd>' + h(p.role) + ', ' + bondWord(p.bond) + ' (met ' + p.met + ')' + (p.notes ? ' · ' + p.notes.length + ' memories' : '') + '</dd>'; }).join('') + '</dl>' + row('ai-view', 'people', 'See them and talk to them', '') : '<p class="small muted">Nobody yet.</p>') +
      '<h3 class="v10-menu-heading" style="margin-top:14px">Notes</h3>' + (facts.length ? facts.map(function (f) { return '<p class="entry">' + f.y + ' · ' + h(AI.recall(S, f)) + (f.th === 1 ? ' <span class="small muted">· story still open</span>' : '') + '</p>'; }).join('') : '<p class="small muted">Nothing yet.</p>') +
      '<div class="sep" style="margin:14px 0"></div>' + row('ai-view', 'forget', 'Forget everything', 'Clears these notes, the people and the stories waiting to appear') + row('ai-view', '', 'Back', '');
  }
  /* ---------- people and conversations (Heirs AI 2.0) ---------- */
  var TOPIC_TEXT = { news: ['Catch up', 'Hear what they have seen and heard lately'], favour: ['Ask a favour', 'Ask for help; how they answer depends on how they feel about you'],
    deal: ['Propose a bargain', 'Trade or negotiate; something must be given in return'], mend: ['Make peace', 'Try to put right the bad blood between you'], remind: ['Remind them of a promise', 'They gave your family their word'] };
  function promiseLine(S, r) {
    var p = AI.person(S, r.p), who = p ? p.name : 'someone';
    return (r.by === 'you' ? 'You promised ' + who + ': ' : who + ' promised you: ') + AI.recall(S, { t: r.t, g: S.gen }) + ' (by ' + r.due + ')';
  }
  function peopleView(S, sheet) {
    var h = api.h, a = AI.ensure(S), people = a.mem.people.filter(function (p) { return !p.gone; }).sort(function (x, y) { return y.last - x.last; });
    var out = '<h2 id="sheet-title">People your family knows</h2><p class="v10-sheetnote">Each has a character of their own and remembers what happened between you. Talking to someone uses one of the year\'s actions.</p>' + msg(sheet);
    if (!people.length) return out + '<p class="small muted">Nobody yet. People appear in the AI\'s events, and stay in your family\'s memory.</p>' + row('ai-view', '', 'Back', '');
    out += people.map(function (p) {
      var kin = p.kin && AI.person(S, p.kin.id), why = AI.canTalk(S, p.id), owed = AI.promises(S).filter(function (r) { return r.p === p.id; });
      return '<section class="v10-menu-section"><h3 class="v10-menu-heading">' + h(p.name) + '</h3><p class="entry">' + h(p.role) + ' · ' + bondWord(p.bond) + ' · met ' + p.met +
        (p.traits ? '<br><span class="small">Nature: ' + h(p.traits.join(', ')) + '</span>' : '') + (p.wants ? '<br><span class="small">Wants: ' + h(AI.recall(S, { t: p.wants, g: S.gen })) + '</span>' : '') +
        (kin ? '<br><span class="small">' + h(p.kin.rel.charAt(0).toUpperCase() + p.kin.rel.slice(1)) + ' of ' + h(kin.name) + (kin.gone ? ' (no longer alive)' : '') + '</span>' : '') +
        (p.secret && p.secret.known ? '<br><span class="small">Secret, now known: ' + h(AI.recall(S, { t: p.secret.t, g: S.gen })) + '</span>' : p.secret ? '<br><span class="small muted">Seems to be hiding something</span>' : '') +
        owed.map(function (r) { return '<br><span class="small">' + h(promiseLine(S, r)) + '</span>'; }).join('') + '</p>' +
        '<div class="v10-menu-list">' + row('ai-talkto', p.id, 'Talk to ' + p.name, why || cap1(AI.time.costText(S, 'talk')), undefined, !!why) + '</div></section>';
    }).join('');
    var all = a.mem.promises.slice().reverse().filter(function (r) { return r.st !== 'open'; }).slice(0, 6);
    if (all.length) out += '<h3 class="v10-menu-heading" style="margin-top:14px">Promises settled</h3>' + all.map(function (r) { return '<p class="entry small">' + h(promiseLine(S, r)) + ' · ' + ({ kept: 'kept', broken: 'broken', 'void': 'no longer matters' })[r.st] + '</p>'; }).join('');
    return out + '<div class="sep" style="margin:14px 0"></div>' + row('ai-view', '', 'Back', '');
  }
  function talkView(S, sheet) {
    var h = api.h, id = Number(sheet.id), p = AI.person(S, id);
    if (!p) return '<h2 id="sheet-title">Nobody there</h2>' + row('ai-view', 'people', 'Back', '');
    var why = AI.canTalk(S, id);
    var out = '<h2 id="sheet-title">Talk to ' + h(p.name) + '</h2><p class="v10-sheetnote">' + h(p.role) + ', ' + bondWord(p.bond) + (p.traits ? ', ' + h(p.traits.join(' and ')) : '') + '. What would you like to talk about?</p>' + msg(sheet);
    if (why) return out + '<p class="warn">' + h(why) + '</p>' + row('ai-view', 'people', 'Back', '');
    out += '<div class="v10-menu-list">' + AI.TOPICS.map(function (t) { var w = AI.canTalk(S, id, t); return w && t !== 'news' && t !== 'favour' && t !== 'deal' ? '' : row('ai-talk', id + ':' + t, TOPIC_TEXT[t][0], w || TOPIC_TEXT[t][1], undefined, !!w); }).join('') + '</div>';
    return out + '<div class="sep" style="margin:14px 0"></div>' + row('ai-view', 'people', 'Back', '');
  }
  /* ---------- free will (Heirs AI 3.0) ---------- */
  var W = AI.will, draft = '';
  function willLine(S) {
    var w = W && W.state(S); if (!w) return 'Choose an ambition or say it in your own words';
    var n = w.projects.length, o = w.orgs.length;
    return (n ? n + ' project' + (n === 1 ? '' : 's') + ' under way' : 'Choose an ambition or say it in your own words') + (o ? ' · ' + o + ' business' + (o === 1 ? '' : 'es') + ', works or foundations' : '');
  }
  function lifeRow(S) {
    if (!api || !S || !W || !AI.active(S)) return '';
    var adv = H.time && H.time.style && H.time.style(S) === 'adventure' && AI.adv ? advSection(S) : '';
    return (adv ? '<section class="card compact ai-will-card ai-adv-card">' + adv + '</section>' : '') + '<section class="card compact ai-will-card">' + row('ai-will', null, 'What do you want to do?', willLine(S) + ' · the game decides what it takes') + (AI.legacy ? row('ai-view', 'story', 'The story of the house', storyLine(S)) : '') + '</section>';
  }
  function fillN(S, t) { return AI.fill(t, W.names(S)); }
  var REASON_TEXT = { era: 'Not of this age', impossible: 'Impossible', unsupported: 'Not something your family can do in this game', manipulation: 'Set aside', unclear: 'Not clear' };
  var RISK_TEXT = { low: 'low risk', medium: 'some risk', high: 'high risk' };
  function bar(at, of) { return '<div class="k7-meter" aria-hidden="true"><i style="width:' + Math.round(at / of * 100) + '%"></i></div>'; }
  function willView(S, sheet) {
    var h = api.h, w = W.state(S);
    var out = '<h2 id="sheet-title">What do you want to do?</h2><p class="v10-sheetnote">Choose an ambition, or say it in your own words. The game master proposes; the rules of the game decide what is possible, what it costs and how long it takes. Nothing can simply be granted.</p>' + msg(sheet);
    if (!w || !AI.active(S)) return out + '<p class="warn">Switch the Living World AI on first.</p>' + row('ai-view', '', 'Back', '');
    var left = W.left(S), demo = providerName() === 'fake';
    out += '<section class="v10-menu-section"><h3 class="v10-menu-heading">In your own words</h3><div class="field"><label for="ai-wish">What does your family want to do?</label>' +
      '<textarea id="ai-wish" rows="3" maxlength="' + W.LIMITS.wish[1] + '" placeholder="For example: found a school for the children of the town" autocomplete="off">' + h(draft) + '</textarea>' +
      '<p class="note">' + left + ' of ' + W.LIMITS.wishes + ' wishes left this year. ' + (demo ? 'The demo provider only recognises simple words; the game server reads wishes properly.' : 'What you write is sent to the AI server; the names of your character, house and spouse are left out.') + '</p></div>' +
      '<button type="button" class="primary" data-a="ai-wish"' + (left && !W.busy() ? '' : ' disabled') + '>' + (W.busy() ? 'Asking…' : left ? 'Ask the game master' : 'No wishes left this year') + '</button>' +
      (w.offer ? row('ai-view', 'offer', 'The game master\'s last answer', '“' + w.offer.wish + '”') : '') + '</section>';
    if (w.projects.length) {
      var canWork = H.listActions(S).some(function (a) { return a.id === 'aiproject' && a.on; });
      out += section('Projects under way', w.projects.map(function (p) {
        var Z = W.SIZE[p.size], done = p.at * Z.per + p.step, all = p.stages.length * Z.per;
        return '<div class="entry"><b>' + h(fillN(S, p.title)) + '</b><br><span class="small">Stage ' + (p.at + 1) + ' of ' + p.stages.length + ': ' + h(fillN(S, p.stages[p.at].n)) + ' · ' + RISK_TEXT[p.risk] + ' · about ' + Math.round(W.chance(S, p) * 100) + '% a year</span>' + bar(done, all) + '</div>';
      }).join('') + row('ai-go', 'aiproject', 'Work on a project', canWork ? (H.time && H.time.living(S) ? 'Takes a month or more, and the year\'s cost' : 'Uses one action and the year\'s cost') : 'Not now: already worked on this year, or no time or gold left', undefined, !canWork) +
        w.projects.map(function (p) { var t = fillN(S, p.title); return row('ai-dropask', p.id, 'Give up ' + (/^(A|An|The) /.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t), 'What was spent is lost', undefined); }).join(''));
    }
    if (w.orgs.length) out += section('Your businesses, works and foundations', w.orgs.map(function (o) { return '<p class="entry"><b>' + h(fillN(S, o.name)) + '</b> · since ' + o.y + '<br><span class="small">' + h(W.gives(S, o.kind, o.size).filter(function (t) { return / a year$/.test(t); }).join(' · ') || 'Carries the name of your house') + '</span></p>'; }).join(''));
    if (AI.adv) out += advSection(S);
    if (AI.SKILLS) out += '<section class="v10-menu-section"><h3 class="v10-menu-heading">Your qualities</h3><p class="small muted">Added to a twenty-sided die when a choice is a test. They come from your health, trades, prestige, rank and traits.</p><dl class="kv">' + AI.SKILLS.map(function (k) { var q = AI.quality(S, k); return '<dt>' + api.h(k.charAt(0).toUpperCase() + k.slice(1)) + '</dt><dd>' + (q >= 0 ? '+' : '\u2212') + Math.abs(q) + ' · ' + api.h(AI.SKILL_TEXT[k]) + '</dd>'; }).join('') + '</dl></section>';
    W.paths(S).forEach(function (P) {
      var rows = P.actions.map(function (a) { return row('ai-go', a.id, a.name, a.on ? a.det : (a.why || a.det), undefined, !a.on); }).join('') +
        P.kinds.map(function (k) { return row('ai-plan', k, 'Plan ' + ({ venture: 'a business', works: 'a public work', foundation: 'a foundation', expedition: 'an expedition', study: 'a study or great work', cause: 'a cause' })[k], W.KIND_TEXT[k]); }).join('');
      if (rows) out += '<section class="v10-menu-section"><h3 class="v10-menu-heading">' + h(P.name) + '</h3><p class="small muted">' + h(P.text) + '</p><div class="v10-menu-list">' + rows + '</div></section>';
    });
    if (w.done.length) out += '<h3 class="v10-menu-heading" style="margin-top:14px">Earlier projects</h3>' + w.done.slice().reverse().map(function (d) { return '<p class="entry small">' + d.y + ' · ' + h(fillN(S, d.t)) + ' · ' + ({ done: 'finished', failed: 'collapsed', dropped: 'given up' })[d.st] + '</p>'; }).join('');
    return out + '<div class="sep" style="margin:14px 0"></div>' + row('ai-close', null, 'Close', '');
  }
  function offerView(S, sheet) {
    var h = api.h, w = W.state(S), o = w && w.offer;
    if (!o || o.y !== AI.time.period(S)) return '<h2 id="sheet-title">No answer waiting</h2>' + row('ai-view', 'will', 'Back', '');
    var out = '<h2 id="sheet-title">The game master answers</h2>' + (o.wish ? '<p class="small muted">You asked: “' + h(o.wish) + '”</p>' : '') + msg(sheet) + '<p>' + h(fillN(S, o.reply)) + '</p>' +
      (o.adapted ? '<p class="note">Adapted to the age: ' + h(fillN(S, o.adapted)) + '</p>' : '');
    if (o.verdict === 'refuse') return out + '<p class="warn">' + h(REASON_TEXT[o.reason] || 'Not possible') + '</p>' + row('ai-view', 'will', 'Try something else', '');
    if (o.verdict === 'action') {
      var a = H.listActions(S).filter(function (x) { return x.id === o.action; })[0];
      if (!a) return out + '<p class="warn">That is not possible right now.</p>' + row('ai-view', 'will', 'Back', '');
      return out + '<div class="v10-menu-list">' + row('ai-go', a.id, a.name, a.on ? a.det : (a.why || a.det), undefined, !a.on) + '</div>' + row('ai-view', 'will', 'Back', '');
    }
    var p = o.plan, size = W.sizesFor(p).indexOf(sheet.id) >= 0 ? sheet.id : p.size, q = JSON.parse(JSON.stringify(p)); q.size = size;
    var T = W.terms(S, q, w), stages = W.SIZE[size].stages, kept = p.stages.length <= stages ? p.stages : p.stages.slice(0, stages - 1).concat([p.stages[p.stages.length - 1]]);
    out += '<article class="card"><h3>' + h(fillN(S, p.title)) + '</h3><p class="small">' + h(fillN(S, p.goal)) + '</p><p class="small muted">' + h(W.KIND_TEXT[p.kind].charAt(0).toUpperCase() + W.KIND_TEXT[p.kind].slice(1)) + (p.org ? ' · will be known as ' + h(fillN(S, p.org)) : '') + '</p></article>';
    out += section('How ambitious', W.sizesFor(p).map(function (z) { var y = W.SIZE[z].stages * W.SIZE[z].per; return row('ai-size', z, z.charAt(0).toUpperCase() + z.slice(1), y + ' years of work · ' + W.SIZE[z].stages + ' stages', z === size ? '✓' : ''); }).join(''));
    out += '<dl class="kv" style="margin:10px 0"><dt>To begin</dt><dd>' + T.start + ' gold and ' + (H.time && H.time.living(S) ? H.time.duration(H.time.deed(S, 'project')) : 'one action') + '</dd><dt>Each year of work</dt><dd>' + T.step + ' gold and ' + (H.time && H.time.living(S) ? { small: 'a month', medium: 'two months', large: 'three months' }[size] : 'one action') + '</dd><dt>Years of work</dt><dd>' + T.years + ' (one step a year at most)</dd>' +
      '<dt>Chance each year</dt><dd>about ' + Math.round(T.chance * 100) + '% (' + RISK_TEXT[p.risk] + ')' + (p.trade ? ', better with skill as ' + h(H.TRADES[p.trade].name.toLowerCase()) : '') + '</dd><dt>When finished</dt><dd>' + h(T.gives.join(' · ')) + '</dd>' +
      '<dt>If it goes badly</dt><dd>' + ({ low: 'that year\'s gold is lost', medium: 'that year\'s gold and some prestige are lost', high: 'that year\'s gold, some prestige and some health are lost' })[p.risk] + '; three setbacks in a row and it collapses</dd></dl>';
    out += '<h3 class="v10-menu-heading">Stages</h3>' + kept.map(function (x, i) { return '<p class="entry small"><b>' + (i + 1) + '. ' + h(fillN(S, x.n)) + '</b>' + (x.t ? ' · ' + h(fillN(S, x.t)) : '') + '</p>'; }).join('');
    if (T.needs.length) out += '<p class="warn">' + T.needs.map(h).join('<br>') + '</p>';
    return out + '<button type="button" class="primary" data-a="ai-begin" data-v="' + size + '"' + (T.needs.length ? ' disabled' : '') + '>Begin this project</button>' + row('ai-view', 'will', 'Not now', '');
  }
  /* ---------- adventures (Heirs AI 6.0) ---------- */
  var advMsg = '';
  function advBox(S) {
    var h = api.h, m = advMsg; advMsg = '';
    return '<div class="v10-menu-section" style="margin-top:12px"><div class="field"><label for="ai-advtext">Or do something else</label><textarea id="ai-advtext" rows="2" maxlength="' + W.LIMITS.wish[1] + '" placeholder="Write what you do, in your own words" autocomplete="off"></textarea>' +
      (m ? '<p class="note k-bad" role="status">' + h(m) + '</p>' : '<p class="note">The game master decides what comes of it in the next scene.</p>') + '</div>' +
      '<div class="two"><button type="button" class="ghost" data-a="ai-advact">Do it</button><button type="button" class="ghost" data-a="ai-advgive">Give up the adventure</button></div></div>';
  }
  function advSection(S) {
    var h = api.h, v = AI.adv.state(S), out = '';
    if (v.cur) out += '<p class="entry"><b>' + h(fillN(S, v.cur.title)) + '</b><br><span class="small">Scene ' + Math.min(v.cur.at + 1, v.cur.of) + ' of ' + v.cur.of + (v.cur.wait ? ' · the next scene is being prepared' : '') + '</span></p>' + (v.cur.wait && !AI.adv.busy() ? row('ai-advcont', null, 'Continue the adventure', 'Ask the game master for the next scene') : '');
    else out += AI.adv.ORDER.map(function (k) { var K = AI.adv.KINDS[k], why = AI.adv.can(S, k), cost = H.time && H.time.living(S) ? H.time.duration(H.time.deed(S, 'adv_' + k)) + ' a scene' : 'one action for the whole adventure'; return row('ai-advgo', k, K.name, why || fillN(S, K.text) + ' · ' + K.scenes + ' scenes · ' + cost, undefined, !!why); }).join('');
    if (v.done.length) out += '<p class="small muted" style="margin-top:6px">Earlier: ' + v.done.slice(-3).reverse().map(function (d) { return h(fillN(S, d.t)) + ' (' + d.y + ')'; }).join(' · ') + '</p>';
    return '<section class="v10-menu-section"><h3 class="v10-menu-heading">Adventures</h3><p class="small muted">Set out yourself: the AI game master writes each scene from what you choose or do.</p><div class="v10-menu-list">' + out + '</div></section>';
  }
  /* ---------- Unlimited History (Heirs AI 9.0): the story of the house in one place, and its legacy aims ---------- */
  var L9 = AI.legacy, END_TEXT = { done: 'reached', lapsed: 'lapsed', dropped: 'given up' }, SRC9 = { server: 'proposed by the AI chronicler', reserve: 'proposed by the game (the AI could not)', fake: 'proposed by the demo chronicler' };
  function storyLine(S) {
    var L = L9 && L9.state(S); if (!L) return 'Aims, adventures, works, chronicle and people';
    var n = L.list.length;
    return (n ? n + ' legacy aim' + (n === 1 ? '' : 's') : 'No legacy aim yet') + ' · adventures, works, chronicle and people';
  }
  function aimHTML(S, x, act) {
    var h = api.h, w = L9.words(S, x);
    return '<p class="entry"><b>' + h(w.title) + '</b><br><span class="small">' + h(w.text) + '</span><br><span class="small"><b>' + h(w.aim) + '</b> · ' + h(L9.deadline(S, x)) + ' · +' + x.rw + ' prestige</span></p>' + (act || '');
  }
  function legacySection(S) {
    var h = api.h, L = L9.state(S), why = L9.canAsk(S), out = '';
    out += L.list.length ? L.list.map(function (x) { return aimHTML(S, x); }).join('') : '<p class="small muted">No aim yet. Once a generation the chronicler proposes long aims for the house; the game decides what counts, the deadline and the reward.</p>';
    if (L.offers && L.offers.g === S.gen && L.offers.items.length) out += row('ai-view', 'legacy', 'See the proposed aims', L.offers.items.length + ' waiting · ' + (SRC9[L.offers.src] || 'proposed'));
    else out += row('ai-legask', null, L9.busy() ? 'Asking the chronicler…' : 'Ask the chronicler for aims', why || 'Up to three proposals; take one or two', undefined, !!why || L9.busy());
    if (L.past.length) out += '<p class="small muted" style="margin-top:6px">Earlier: ' + L.past.slice(-4).reverse().map(function (p) { return h(AI.fill(p.t, W.names(S))) + ' (' + END_TEXT[p.end] + ', ' + p.y + ')'; }).join(' · ') + '</p>';
    return section('Legacy aims', out);
  }
  function storyView(S, sheet) {
    var h = api.h, a = AI.ensure(S), out = '<h2 id="sheet-title">The story of the house</h2><p class="v10-sheetnote">Everything the AI game master tells about House ' + h(S.house) + ', in one place: the aims that outlive one head, the adventures, the works, the chronicle and the people. The rules of the game decide every number.</p>' + msg(sheet);
    if (!a || !AI.active(S)) return out + '<p class="warn">Switch the Living World AI on first.</p>' + api.closeBtn();
    var style = H.time && H.time.style ? H.time.style(S) : 'strategy';
    out += '<dl class="kv" style="margin:8px 0 14px"><dt>Generation</dt><dd>' + S.gen + ' · since ' + (S.start || '') + '</dd><dt>Way of playing</dt><dd>' + h(H.time && H.time.STYLES ? H.time.STYLES[style].name : 'Strategy') + '</dd>' +
      (AI.SKILLS ? '<dt>Qualities</dt><dd>' + AI.SKILLS.map(function (k) { var q = AI.quality(S, k); return h(k) + ' ' + (q >= 0 ? '+' : '\u2212') + Math.abs(q); }).join(' · ') + '</dd>' : '') + '</dl>';
    out += '<div class="v10-menu">';
    if (L9) out += legacySection(S);
    if (AI.adv) out += advSection(S);
    var w = W && W.state(S);
    if (w) out += section('Works and projects', row('ai-view', 'will', 'What do you want to do?', willLine(S)) + (w.done.length ? '<p class="small muted" style="margin-top:6px">Finished: ' + w.done.filter(function (d) { return d.st === 'done'; }).slice(-3).reverse().map(function (d) { return h(fillN(S, d.t)) + ' (' + d.y + ')'; }).join(' · ') + '</p>' : ''));
    if (AI.world) {
      var Wd = AI.world.state(S), last = Wd.annals[Wd.annals.length - 1], life = Wd.lives[Wd.lives.length - 1];
      out += section('Chronicle', (last ? '<p class="entry small"><b>' + h(AI.world.read(S, last, false).t) + '</b> · ' + last.y0 + '\u2013' + last.y1 + '</p>' : '') + row('ai-view', 'annals', 'Chronicle of the world', Wd.annals.length ? Wd.annals.length + ' entries' : 'The first entry is written after ' + AI.world.LIMITS.annalYears + ' years') +
        (life ? '<p class="entry small"><b>' + h(AI.world.read(S, life, true).t) + '</b></p>' : '') + row('ai-view', 'lives', 'Lives of the house', Wd.lives.length ? Wd.lives.length + ' written' : 'Written when a head of the house dies'));
    }
    var people = a.mem.people.filter(function (p) { return !p.gone; }).sort(function (x, y) { return Math.abs(y.bond) - Math.abs(x.bond); }), owed = AI.promises(S).length;
    out += section('People', (people.length ? '<p class="small">' + people.slice(0, 4).map(function (p) { return h(p.name) + ' (' + bondWord(p.bond) + ')'; }).join(' · ') + '</p>' : '') + row('ai-view', 'people', 'People your family knows', (people.length ? people.length + ' known' : 'Nobody yet') + (owed ? ' · ' + owed + ' promise' + (owed === 1 ? '' : 's') + ' open' : '')));
    return out + '</div>' + api.closeBtn();
  }
  function legacyView(S, sheet) {
    var h = api.h, L = L9.state(S), out = '<h2 id="sheet-title">Aims for the house</h2><p class="v10-sheetnote">The chronicler proposes; the game sets the target from where your family stands, the deadline (one to three generations) and the prestige it brings. An aim not reached in time simply lapses.</p>' + msg(sheet);
    var items = L.offers && L.offers.g === S.gen ? L.offers.items : [];
    if (!items.length) return out + '<p class="small muted">Nothing is proposed right now.</p>' + row('ai-view', 'story', 'Back', '');
    out += '<p class="small muted">' + h(SRC9[L.offers.src] || 'Proposed') + ' · you may hold ' + L9.LIMITS.active + ' aims at a time (now ' + L.list.length + ')</p>';
    out += '<div class="v10-menu">' + section('Proposals', items.map(function (x) { return aimHTML(S, x, row('ai-legtake', x.id, 'Take up this aim', '', undefined, L.list.length >= L9.LIMITS.active)); }).join('')) + '</div>';
    return out + '<div class="sep" style="margin:14px 0"></div>' + row('ai-view', 'story', 'Back', '');
  }
  function dropView(S, sheet) {
    var w = W.state(S), p = w && w.projects.filter(function (x) { return x.id === Number(sheet.id); })[0];
    if (!p) return '<h2 id="sheet-title">Nothing to give up</h2>' + row('ai-view', 'will', 'Back', '');
    return '<h2 id="sheet-title">Give up ' + api.h(fillN(S, p.title)) + '?</h2><p>Everything spent on it so far is lost. This cannot be undone.</p>' +
      '<button type="button" class="primary" data-a="ai-drop" data-v="' + p.id + '">Give it up</button><button type="button" class="ghost" data-a="ai-view" data-v="will">Keep going</button>';
  }
  /* ---------- the living world (Heirs AI 4.0) ---------- */
  var SRC_TEXT = { server: 'written by the AI', reserve: 'written by the game (the AI could not)', fake: 'written by the demo provider' };
  function entryHTML(S, e, life) {
    var h = api.h, r = AI.world.read(S, e, life);
    return '<article class="card" style="margin:8px 0"><p class="small muted">' + e.y0 + '\u2013' + e.y1 + ' · ' + h(SRC_TEXT[e.src] || 'written') + '</p><h3>' + h(r.t) + '</h3><p>' + h(r.x || r.sum) + '</p>' + (r.x ? '' : '<p class="small muted">Only the summary is kept of older entries.</p>') + '</article>';
  }
  function annalsView(S, sheet) {
    var h = api.h, w = AI.world.state(S), out = '<h2 id="sheet-title">Chronicle of the world</h2><p class="v10-sheetnote">Every ' + AI.world.LIMITS.annalYears + ' years the AI puts into words what the game recorded: the regimes, treaties and inventions of the world, the rival houses, and your family. It only narrates: the game\'s own simulation decides what happens.</p>' + msg(sheet);
    if (AI.world.pending(S)) out += '<p class="note">' + AI.world.pending(S) + ' waiting to be written.</p>';
    out += w.annals.length ? w.annals.slice().reverse().map(function (e) { return entryHTML(S, e, false); }).join('') : '<p class="small muted">Nothing yet. The first entry is written after ' + AI.world.LIMITS.annalYears + ' years of play with the AI on.</p>';
    var hs = S.rivals.filter(function (r) { return w.houses[r.name]; });
    if (hs.length) out += '<h3 class="v10-menu-heading" style="margin-top:14px">The rival houses</h3>' + hs.map(function (r) { var x = w.houses[r.name]; return '<p class="entry"><b>House ' + h(r.name) + '</b> · ' + h(x.traits.join(', ')) + '<br>Wants ' + h(x.aim.charAt(0).toLowerCase() + x.aim.slice(1)) + '</p>'; }).join('');
    return out + '<div class="sep" style="margin:14px 0"></div>' + row('ai-view', '', 'Back', '');
  }
  function livesView(S, sheet) {
    var w = AI.world.state(S), out = '<h2 id="sheet-title">Lives of the house</h2><p class="v10-sheetnote">When a head of the house dies, the AI writes their life from the game\'s own record: years, trade, standing, family and what the AI remembers of them.</p>' + msg(sheet);
    if (AI.world.pending(S)) out += '<p class="note">' + AI.world.pending(S) + ' waiting to be written.</p>';
    out += w.lives.length ? w.lives.slice().reverse().map(function (e) { return entryHTML(S, e, true); }).join('') : '<p class="small muted">Nothing yet. A life is written when a head of the house dies with the AI on.</p>';
    return out + '<div class="sep" style="margin:14px 0"></div>' + row('ai-view', '', 'Back', '');
  }
  function forgetView(S) {
    return '<h2 id="sheet-title">Forget everything?</h2><p>The notes, the people your family has met and the stories waiting to appear will be erased. Your settings and the game itself are not touched. This cannot be undone.</p>' +
      '<button type="button" class="primary" data-a="ai-forget">Erase the AI memory</button>' + '<button type="button" class="ghost" data-a="ai-view" data-v="memory">Keep it</button>';
  }
  function logView(S, sheet) {
    var h = api.h, a = AI.ensure(S), rows = a.log.slice().reverse();
    var names = { fake: 'Demo', server: 'Server', reserve: 'Reserve' };
    return '<h2 id="sheet-title">Request log</h2><p class="v10-sheetnote">Every time the game asked for stories: where they came from, how many passed the rules, and what it cost.</p>' + msg(sheet) +
      (rows.length ? rows.map(function (r) {
        var when = ''; try { when = new Date(r.t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { when = String(r.t || '').slice(0, 16); }
        var cost = r.src === 'server' ? money(r.usd) : r.src === 'fake' ? 'free (estimate ' + money(r.sim) + ')' : 'free';
        return '<p class="entry k-' + (r.ok ? 'n' : 'bad') + '"><b>' + h(when) + ' · ' + h(names[r.src] || r.src) + '</b> · year ' + r.y + ' · ' + r.n + ' accepted' + (r.rej ? ', ' + r.rej + ' refused' : '') +
          (r['in'] ? ' · ' + r['in'] + ' + ' + r.out + ' tokens' : '') + ' · ' + cost + (r.why ? '<br><span class="small muted">' + h(r.why) + '</span>' : '') + '</p>';
      }).join('') : '<p class="small muted">Nothing asked yet.</p>') +
      '<div class="sep" style="margin:14px 0"></div>' + row('ai-ask', null, 'Ask for new stories now', AI.busy() ? 'A request is running…' : 'Normally the game asks by itself when few are left', undefined, AI.busy()) + row('ai-view', '', 'Back', '');
  }
  function serverView(S, sheet) {
    var h = api.h, url = endpoint(), use = providerName();
    return '<h2 id="sheet-title">Game server</h2><p class="v10-sheetnote">The server keeps the AI key out of the game and enforces the spending limits. Until one is set up, the built-in demo provider is used and nothing is sent anywhere.</p>' + msg(sheet) +
      '<div class="field"><label for="ai-endpoint">Server address</label><input type="text" id="ai-endpoint" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://…workers.dev" value="' + h(ls('endpoint') || (window.HOTW_AI_CONFIG && window.HOTW_AI_CONFIG.endpoint) || '') + '"></div>' +
      '<div class="field" style="margin-top:10px"><label for="ai-code">Access code</label><input type="text" id="ai-code" autocomplete="off" spellcheck="false" value="' + h(ls('code')) + '"><p class="note">Kept in this browser only. It is not part of your save, so a save code can be shared safely.</p></div>' +
      '<div class="two" style="margin-top:10px"><button type="button" class="ghost" data-a="ai-server-save">Save</button><button type="button" class="ghost" data-a="ai-test"' + (url ? '' : ' disabled') + '>Test connection</button></div>' +
      '<div class="v10-menu" style="margin-top:14px">' + section('Stories come from', row('ai-provider', 'server', 'Game server', url ? 'Real AI model; costs count towards your monthly limit' : 'Set a server address first', use === 'server' ? '✓' : '', !url) +
        row('ai-provider', 'fake', 'Demo provider', 'Built in, no cost, no network', use === 'fake' ? '✓' : '')) + '</div>' +
      '<p class="note">What is sent to the server: the year and age, the country and town, your character\'s trade, rank, age and family situation, the houses around you, and the notes under “What the AI remembers”. The names you typed (your character, your house) are never sent: the game writes them into the story afterwards.</p>' +
      row('ai-view', '', 'Back', '');
  }
  function sheetHTML(S, sheet) {
    if (!api || !S) return '';
    var a = AI.ensure(S), v = a ? sheet.view : '';
    if (L9 && (v === 'story' || v === 'legacy')) return v === 'story' ? storyView(S, sheet) : legacyView(S, sheet);
    if (AI.world && (v === 'annals' || v === 'lives')) return v === 'annals' ? annalsView(S, sheet) : livesView(S, sheet);
    if (W && (v === 'will' || v === 'offer' || v === 'drop')) return v === 'will' ? willView(S, sheet) : v === 'offer' ? offerView(S, sheet) : dropView(S, sheet);
    return v === 'people' ? peopleView(S, sheet) : v === 'talk' ? talkView(S, sheet) : v === 'memory' ? memoryView(S, sheet) : v === 'forget' ? forgetView(S) : v === 'log' ? logView(S, sheet) : v === 'server' ? serverView(S, sheet) : mainView(S, sheet);
  }

  /* ---------- taps ---------- */
  function open(view, text, bad, id) { var o = { type: 'ai' }; if (view) o.view = view; if (id !== undefined) o.id = id; if (text) { o.msg = text; o.bad = !!bad; } api.open(o); }
  function click(a, v) {
    var S = api && api.S(); if (!S) return;
    if (a === 'ai-open') { open(''); return; }
    if (a === 'ai-view') { open(v || ''); return; }
    if (a === 'ai-talkto') { open('talk', '', false, Number(v)); return; }
    if (a === 'ai-talk') {
      var parts = String(v).split(':'), pid = Number(parts[0]), topic = parts[1];
      var w = AI.canTalk(S, pid, topic); if (w) { open('talk', w, true, pid); return; }
      open('talk', 'Talking…', false, pid);
      AI.talk(S, pid, topic, { provider: providerName() }).then(function (r) {
        if (!api || api.S() !== S) return;
        api.save();
        if (r.ok) { api.open(null); return; }      /* the conversation is now the year's event and shows by itself */
        var sh = api.sheet(); if (sh && sh.type === 'ai') open('talk', 'The conversation could not take place (' + r.why + ').', true, pid);
      });
      return;
    }
    if (a === 'ai-writenow') {
      if (!AI.world || !AI.world.pending(S)) { open('', 'Nothing is waiting to be written.'); return; }
      open('annals', 'Writing…');
      AI.world.write(S, { provider: providerName() }).then(function (r) {
        if (!api || api.S() !== S) return;
        api.save(); var sh = api.sheet(); if (!sh || sh.type !== 'ai') return;
        open(r.kind === 'life' ? 'lives' : 'annals', r.ok ? (r.src === 'reserve' ? 'Written by the game itself: the AI\'s text could not be used' + (r.refused ? ' (' + r.refused + ')' : '') + '.' : 'Written.') : 'Nothing could be written (' + r.why + ').', !r.ok);
      });
      return;
    }
    if (a === 'ai-advgo') {
      open('will', 'Setting out…');
      AI.adv.start(S, v, { provider: providerName() }).then(function (r) {
        if (!api || api.S() !== S) return;
        api.save();
        if (r.ok) { api.open(null); return; }
        var sh = api.sheet(); if (sh && sh.type === 'ai') open('will', r.why, true);
      });
      return;
    }
    if (a === 'ai-advcont') { api.open(null); advNext(S); return; }
    if (a === 'ai-advact') {
      var tb = document.getElementById('ai-advtext'), r = AI.adv.act(S, tb ? tb.value : '');
      if (!r.ok) { advMsg = r.why; api.render(); return; }
      api.save(); api.render(); advNext(S);
      return;
    }
    if (a === 'ai-advgive') { AI.adv.give(S); api.save(); api.open(null); return; }
    if (a === 'ai-will') { open('will'); return; }
    if (a === 'ai-legask') {
      open('story', 'Asking the chronicler…');
      L9.ask(S, { provider: providerName() }).then(function (r) {
        if (!api || api.S() !== S) return;
        api.save();
        if (r.ok) open('legacy', r.src === 'reserve' ? 'The AI could not answer, so the game proposes these.' : ''); else if (r.why !== 'stale') open('story', r.why, true);
      });
      return;
    }
    if (a === 'ai-legtake') { var lw = L9.take(S, Number(v)); if (lw) { open('legacy', lw, true); return; } api.save(); open('story', 'The house has a new aim.'); return; }
    if (a === 'ai-close') { api.open(null); return; }
    if (a === 'ai-wish') {
      var box = document.getElementById('ai-wish'), text = box ? box.value : '';
      draft = String(text || '').slice(0, W.LIMITS.wish[1]);
      open('will', 'The game master is thinking…');
      W.ask(S, draft, { provider: providerName() }).then(function (r) {
        if (!api || api.S() !== S) return;
        api.save();
        var sh = api.sheet(); if (!sh || sh.type !== 'ai') return;
        if (r.ok) { draft = ''; open('offer'); return; }
        open('will', r.why === 'stale' ? 'The game moved on before the answer came.' : r.why, true);
      });
      return;
    }
    if (a === 'ai-plan') { var why = W.plan(S, v); if (why) { open('will', why, true); return; } api.save(); open('offer'); return; }
    if (a === 'ai-size') { open('offer', '', false, v); return; }
    if (a === 'ai-begin') {
      var no = W.begin(S, v);
      if (no) { open('offer', no, true, v); return; }
      api.save(); open('will', 'The project has begun. Work on it each year from your actions (Life) or from here.');
      return;
    }
    if (a === 'ai-dropask') { open('drop', '', false, Number(v)); return; }
    if (a === 'ai-drop') { if (W.drop(S, Number(v))) api.save(); open('will', 'The project was given up.'); return; }
    if (a === 'ai-go') {
      var act = H.listActions(S).filter(function (x) { return x.id === v; })[0];
      if (!act) { open('will', 'That is not possible right now.', true); return; }
      if (!act.on) { open('will', act.why || 'Not possible right now.', true); return; }
      if (act.choice) { api.open({ type: 'choice', id: v }); return; }
      if (H.act(S, v)) api.save();
      api.open(null);
      return;
    }
    if (a === 'ai-toggle') {
      var on = !AI.active(S);
      if (!AI.enable(S, on)) { open('', AI.available(S), true); return; }
      lastAuto = '';      /* saving lets the game ask for stories at once (see saved) */
      api.save(); open('', on ? 'The AI game master is on. New stories are being prepared.' : 'The AI game master is off.');
      return;
    }
    if (a === 'ai-freq') { if (AI.set(S, 'freq', v)) api.save(); open(''); return; }
    if (a === 'ai-story') { if (AI.set(S, 'story', v)) api.save(); open(''); return; }
    if (a === 'ai-memtoggle') { var m = AI.ensure(S); if (m && AI.set(S, 'memory', !m.set.memory)) api.save(); open(''); return; }
    if (a === 'ai-forget') { AI.forget(S); lastAuto = ''; api.save(); open('memory', 'The AI memory was erased.'); return; }
    if (a === 'ai-ask') {
      if (!AI.active(S)) { open('log', 'Switch the AI on first.', true); return; }
      open('log', 'Asking for new stories…');
      ask(S, true).then(function (r) {
        if (!api || api.S() !== S) return;
        var sh = api.sheet(); if (!sh || sh.type !== 'ai') return;
        open('log', r.why === 'full' ? 'Enough stories are ready already.' : r.why === 'busy' ? 'A request is already running.' : r.ok ? r.added + ' new ' + (r.added === 1 ? 'story is' : 'stories are') + ' ready.' : 'The request did not work (' + (r.why || 'no answer') + ').' + (r.added ? ' ' + r.added + ' reserve ' + (r.added === 1 ? 'story was' : 'stories were') + ' used instead.' : ''), !r.ok);
      });
      return;
    }
    if (a === 'ai-server-save') {
      var e = document.getElementById('ai-endpoint'), c = document.getElementById('ai-code');
      var raw = e ? e.value.trim() : ''; lastFail = 0; ls('endpoint', raw); ls('code', c ? c.value.trim().slice(0, 80) : '');
      if (raw && !endpoint()) { ls('endpoint', ''); open('server', 'That address is not valid. It must start with https://', true); return; }
      open('server', raw ? 'Saved in this browser.' : 'Server address cleared. The demo provider is used.');
      return;
    }
    if (a === 'ai-provider') { ls('provider', v === 'fake' ? 'fake' : ''); open('server'); return; }
    if (a === 'ai-test') {
      open('server', 'Testing…');
      call('/v1/status').then(function (j) {
        var sh = api.sheet(); if (!sh || sh.type !== 'ai' || sh.view !== 'server') return;
        open('server', 'The server answered' + (j && j.model ? ': model ' + String(j.model).slice(0, 40) : '') + (j && j.budget ? '. Spent this month: ' + money(j.budget.spent) + ' of ' + money(j.budget.cap) : '') + '.');
      }, function (err) { var sh = api.sheet(); if (!sh || sh.type !== 'ai' || sh.view !== 'server') return; open('server', 'No luck: ' + err.message + '.', true); });
      return;
    }
  }
  document.addEventListener('change', function (ev) {
    if (!api || !ev.target || ev.target.id !== 'ai-cap') return;
    var S = api.S(); if (S && AI.set(S, 'cap', Number(ev.target.value))) { api.save(); open(''); }
  });

  /* Which existing painted picture goes with an AI event (the AI may only pick from the pictures the game already has). */
  function art(name) {
    var kinds = { birth: 1, marriage: 1, harvest: 1, trade: 1, illness: 1, war: 1, crown: 1, death: 1 };
    var modern = { marriage: 'weddingFeast', illness: 'fever', flood: 'flood', festival: 'festival' };
    return { kind: kinds[name] ? name : 'general', visual: modern[name] || '' };
  }

  window.HOTWAI = { attach: function (a) { api = a; }, menuRow: menuRow, lifeRow: lifeRow, storyLine: storyLine, advBox: advBox, sheet: sheetHTML, click: click, saved: saved, art: art, endpoint: endpoint, providerName: providerName };
})();
