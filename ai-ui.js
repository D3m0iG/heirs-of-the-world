/* Heirs of the World AI: interface for the AI Director (Beta 0.10.0). Browser only.
   Draws the Living World AI sheet, keeps the player's connection details in this browser (never in the save, so a save code
   can be shared safely), talks to the game server when one is configured, and asks for new stories in the background.
   game.js calls: HOTWAI.attach(api), HOTWAI.menuRow(S), HOTWAI.sheet(S, sheet), HOTWAI.click(a, v), HOTWAI.saved(S), HOTWAI.art(name). */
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
  function saved(s) {
    if (!api || !s || !AI.active(s) || !AI.wantsRefill(s)) return;
    var mark = s.house + ':' + s.gen + ':' + s.year;
    if (mark === lastAuto) return;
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
      out += section('Coming in later versions', row('ai-none', null, 'Free actions', 'Planned for Heirs AI 3.0', '', true));
      out += section('Spending', '<div class="field"><label for="ai-cap">Monthly AI spending limit</label><select id="ai-cap" name="ai-cap">' + AI.CAPS.map(function (c) { return '<option value="' + c + '"' + (a.set.cap === c ? ' selected' : '') + '>$' + c + '</option>'; }).join('') +
        '</select><p class="note">When the limit is reached the game carries on with its reserve stories. The demo provider costs nothing; its estimate shows what the same requests would cost with a small paid model.</p></div>' +
        row('ai-view', 'log', 'Request log', a.log.length ? a.log.length + ' recent requests' : 'Nothing asked yet') + row('ai-view', 'server', 'Game server', endpoint() ? 'Connected address set' : 'Not set up: the demo provider is used'));
    }
    return out + '</div>' + api.closeBtn();
  }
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
        '<div class="v10-menu-list">' + row('ai-talkto', p.id, 'Talk to ' + p.name, why || 'Uses one action this year', undefined, !!why) + '</div></section>';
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

  window.HOTWAI = { attach: function (a) { api = a; }, menuRow: menuRow, sheet: sheetHTML, click: click, saved: saved, art: art, endpoint: endpoint, providerName: providerName };
})();
