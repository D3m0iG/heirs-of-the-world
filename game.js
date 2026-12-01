
/* Heirs of the World: interface. Draws the game state and handles taps. */
(function () {
  'use strict';
  var H = window.Heirs, Art = H.Art;
  var KEY = 'heirs-of-the-world-ai-v1'; // AI line: its own save slot, never read or write Heirs of the World (v1) or Aldermere saves

  var S = null;            // game state (plain JSON from core.js)
  var tab = 'life';
  var sheet = null;        // sheet opened by the player: {type, ...}
  var mark = 0;            // S.n at the start of the player's last step, so we can show what happened
  var sug = H.suggestion();
  sug.origin = 'serf'; sug.diff = 'normal'; sug.perks = []; sug.mode = 'free'; sug.scenario = 'standard'; sug.arms = H.randomArms();
  var nameTouched = false;
  var geoCountry = 'PT', geoBirth = 'pt-sacavem';
  function geoOptions(list){return list.slice(0,150).map(function(p){return '<option value="'+h(p.id)+'"'+(p.id===geoBirth?' selected':'')+'>'+h(p.name+' · '+p.region)+'</option>';}).join('');}
  var startCareer='laborer';
  /* 0.7: every new game is a world of its own unless the player asks for the recorded timeline. The world is rolled here so the dates can be shown before starting. */
  function rollWorld(){return Math.floor(Math.random()*2147483647)+1;}
  var worldHistory='unique', worldSeed=rollWorld();
  function ownWorld(){return worldHistory==='unique'&&sug.mode!=='daily'&&geoCountry!=='legacy'&&!!H.geo.create(geoCountry,geoBirth);}
  function worldCode(seed){var t=(seed>>>0).toString(36).toUpperCase();return ('000000'+t).slice(-6).replace(/(...)(...)/,'$1-$2');}
  function scnYear(id){var C=H.SCENARIOS[id]||H.SCENARIOS.standard;if(!ownWorld())return C.year;return H.epoch.create(worldSeed,H.geo.countryName(H.geo.create(geoCountry,geoBirth)),C.year).start;}
  function worldLine(){
    if(sug.mode==='daily'||geoCountry==='legacy')return 'Aldermere keeps its own classic calendar.';
    if(worldHistory!=='unique')return 'Every age arrives in the year of the history books, in every country alike.';
    var C=H.SCENARIOS[sug.scenario]||H.SCENARIOS.standard,g=H.geo.create(geoCountry,geoBirth);if(!g)return 'Choose a birthplace to see this world.';
    var y=scnYear(sug.scenario),d=y-C.year;
    return 'World '+worldCode(worldSeed)+': '+H.geo.countryName(g)+' reaches '+scnParts(C)[0].replace(/^The /,'the ')+' in '+y+(d===0?', as in the history books.':', '+Math.abs(d)+' years '+(d<0?'earlier':'later')+' than in the history books.');
  }
  function refreshWorld(){
    H.SCENARIO_ORDER.forEach(function(id){var el=document.querySelector('label[for="sc-'+id+'"] i');if(el)el.textContent=String(scnYear(id));});
    var wl=document.getElementById('world-line');if(wl)wl.textContent=worldLine();
    var wr=document.getElementById('world-roll');if(wr)wr.hidden=!ownWorld();
    var wf=document.getElementById('world-fields');if(wf)wf.classList.toggle('is-legacy',geoCountry==='legacy');
    var sd=document.getElementById('scn-desc');if(sd)sd.textContent=scnDesc();
    refreshDynastyPreview();
  }
  function careerOptions(){
    var p=H.geo.resolve(geoCountry,geoBirth),list=H.startCareers(sug.scenario,p?p.slot:(H.ORIGINS[sug.origin]||H.ORIGINS.serf).place);
    if(list.indexOf(startCareer)<0)startCareer='laborer';
    return list.map(function(id){var t=H.TRADES[id];return '<option value="'+h(id)+'"'+(id===startCareer?' selected':'')+'>'+h(t.name)+'</option>';}).join('');
  }
  function scnParts(C) { var m = /^(.*?),?\s*(\d{4})$/.exec(C.name); return m ? [m[1], m[2]] : [C.name, String(C.year || '')]; }
  function scnDesc() { var C = H.SCENARIOS[sug.scenario] || H.SCENARIOS.standard; return ownWorld() ? scnParts(C)[0] + ', ' + scnYear(sug.scenario) + ' in this world: ' + (C.own || C.text) : C.name + ': ' + C.text; }
  /* 0.4.3: errors on the New game screen appear in the page (role=alert) instead of window.alert */
  function startError(msg, focusId) {
    var el = document.getElementById('start-error'); if (!el) return;
    el.textContent = msg || ''; el.hidden = !msg;
    ['geo-birth', 'geo-query'].forEach(function (id) { var f = document.getElementById(id); if (!f) return; if (msg && id === focusId) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid'); });
    if (msg && focusId) { var t = document.getElementById(focusId); if (t) { t.focus(); if (t.scrollIntoView) t.scrollIntoView({ block: 'center' }); } }
  }
  function careerFields(){
    var options=careerOptions();
    return '<fieldset id="career-fields" class="field free-only"'+(!options?' hidden':'')+'><legend>Starting career</legend><label for="start-career">Your initial qualification</label><select name="career" id="start-career">'+options+'</select><p class="note">Start at skill level 1 in your chosen profession. Further education costs gold and actions.</p></fieldset>';
  }
  function originInfo(id){
    var O=H.ORIGINS[id],modern=(H.SCENARIOS[sug.scenario]||H.SCENARIOS.standard).year>=1800;
    var names={serf:['Working-class family','Modest savings and freedom to work.'],craftsman:['Skilled family','Additional savings and a family trade.'],gentleman:['Educated family','More savings and social standing.']};
    return modern&&names[id]?names[id]:[O.name,O.text.replace(/Hollowford|Stonebridge/g,'your starting settlement')];
  }
  function refreshCareers(){
    var el=document.getElementById('career-fields'),sel=document.getElementById('start-career');if(!el||!sel)return;
    var options=careerOptions();el.hidden=!options;sel.innerHTML=options;sel.disabled=!options;
    var so=document.getElementById('fs-origin');if(so)so.textContent=originInfo(sug.origin)[0];
    H.ORIGIN_ORDER.forEach(function(id){var label=document.querySelector('label[for="or-'+id+'"]');if(!label)return;var pair=originInfo(id);label.querySelector('b').textContent=pair[0];label.querySelector('span').textContent=pair[1];});
  }
  function dynastyPreview(){
    var p=H.geo.resolve(geoCountry,geoBirth),sc=H.SCENARIOS[sug.scenario]||H.SCENARIOS.standard;
    return 'House '+(sug.house||'—')+' · '+(sug.mode==='daily'?'Daily challenge · 1250':(p?p.name+' · '+H.geo.countryName(H.geo.create(geoCountry,geoBirth)):geoCountry==='legacy'?'Aldermere':'Choose a birthplace')+' · '+scnYear(sug.scenario));
  }
  function refreshDynastyPreview(){var el=document.getElementById('dynasty-preview');if(el)el.textContent=dynastyPreview();}
  function geoFields(){
    var list = H.geo.list(geoCountry);if(geoBirth&&!list.slice(0,150).some(function(p){return p.id===geoBirth;})){var selected=H.geo.resolve(geoCountry,geoBirth);if(selected)list=[selected].concat(list.filter(function(p){return p.id!==geoBirth;}));}
    return '<fieldset class="field free-only"><legend>Real-world origin</legend><label for="geo-country">Country</label><select id="geo-country" name="geo-country">'+H.geo.options().concat([{id:'legacy',name:'Aldermere (classic)'}]).map(function(c){return '<option value="'+h(c.id)+'"'+(geoCountry===c.id?' selected':'')+'>'+h(c.name)+'</option>';}).join('')+'</select><label for="geo-query">Search by town or region</label><input id="geo-query" type="search" autocomplete="off" placeholder="Manchester, Sacavém…"><label for="geo-birth">Birthplace</label><select id="geo-birth" name="geo-birth"'+(!list.length?' disabled':'')+'>'+geoOptions(list)+'</select><p class="note">Fourteen origins across six continents. Search by locality or region. Modern place names are geographic references, not proof of their existence in the chosen year. Political history is simulated. Daily challenges use classic Aldermere.</p></fieldset>';
  }
  var v5Pane = {family:'household',estate:'residence',realm:'map',chron:'history'};
  var v5Locked = {};
  var v5Actions = [];
  var grp = 'Life', showLocked = false;
  var lastFocus = null;

  var app = document.getElementById('app');
  var veil = document.getElementById('veil');
  var sheetEl = document.getElementById('sheet');

  function h(x) {
    return String(x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; })
      /* 0.4.3: amounts the engine writes as plain text ("2428 gold") are shown with thousands separators like the rest of the interface */
      .replace(/(^|[^\d,.])(\d{4,})(?![\d,])(?=\s*(?:gold|residents|prestige|people)\b)/gi, function (m, pre, n) { return pre + num(n); });
  }
  /* 0.4.3: the build name shown in the menu comes from the page title (index.html is the single place to change it) */
  function buildName() { var m = /Beta\s+[\w.]+/.exec(document.title || ''); return m ? m[0] : ''; }
  /* 0.4.3: long cards become collapsible. rules(title, index) returns null (leave as is) or {open, note}; note is a string or a function(bodyElement) */
  function v8Fold(html, rules) {
    var t = document.createElement('template'); t.innerHTML = html;
    [].slice.call(t.content.querySelectorAll('section.card')).forEach(function (sec, i) {
      var hd = sec.firstElementChild; if (!hd || !/^H[23]$/.test(hd.tagName)) return;
      var r = rules(hd.textContent.trim(), i); if (!r) return;
      var rest = [].slice.call(sec.childNodes).filter(function (n) { return n !== hd; });
      var body = document.createElement('div'); body.className = 'fold-body'; rest.forEach(function (n) { body.appendChild(n); });
      var note = typeof r.note === 'function' ? r.note(body) : (r.note || '');
      var d = document.createElement('details'); d.className = 'fold'; if (r.open) d.setAttribute('open', '');
      var sm = document.createElement('summary'); sm.appendChild(hd); if (note) { var sp = document.createElement('small'); sp.textContent = note; sm.appendChild(sp); }
      d.appendChild(sm); d.appendChild(body); sec.classList.add('fold-card'); sec.appendChild(d);
    });
    return t.innerHTML;
  }
  function foldCount(sel, one, many) { return function (b) { var n = b.querySelectorAll(sel).length; return n + ' ' + (n === 1 ? one : many); }; }
  function lc(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* ---------- saving (this browser only) ---------- */
  var saveFailed = false;
  function save() { v83PinRoster(false); noteBest(); noteMeta(); noteDaily(); try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; } catch (e) { saveFailed = true; /* the game goes on, but the player is warned (see render) */ } if (window.HOTWAI) window.HOTWAI.saved(S); /* 0.8.1: the AI Director may ask for new stories in the background */ }
  function load() {
    try { var t = localStorage.getItem(KEY); if (!t) return null; var o = JSON.parse(t); return H.valid(o) ? o : null; }
    catch (e) { return null; }
  }
  function bestScore() { try { return Number(localStorage.getItem(KEY + '-best')) || 0; } catch (e) { return 0; } }
  function metaLoad() { try { var m = JSON.parse(localStorage.getItem(KEY + '-meta')); if (m && Array.isArray(m.done)) return m; } catch (e) { /* none yet */ } return { done: [] }; }
  function noteMeta() {
    if (!S) return;
    try {
      var m = metaLoad(), ch = false;
      H.achievements(S).forEach(function (a) { if (a.done && m.done.indexOf(a.id) < 0) { m.done.push(a.id); ch = true; } });
      if (ch) localStorage.setItem(KEY + '-meta', JSON.stringify(m));
    } catch (e) { /* light convenience only */ }
  }
  function today() { return new Date().toISOString().slice(0, 10); }
  function dailyLoad() { try { var d = JSON.parse(localStorage.getItem(KEY + '-daily')); if (d && d.date === today()) return d; } catch (e) { /* none */ } return { date: today(), best: 0 }; }
  function noteDaily() {
    if (!S || !S.daily) return;
    try { var d = dailyLoad(); if (S.daily === d.date && S.prestige > d.best) { d.best = S.prestige; localStorage.setItem(KEY + '-daily', JSON.stringify(d)); } } catch (e) { /* light convenience only */ }
  }
  function noteBest() { try { if (S && S.prestige > bestScore()) localStorage.setItem(KEY + '-best', String(S.prestige)); } catch (e) { /* light convenience only */ } }
  function wipe() { try { localStorage.removeItem(KEY); } catch (e) { /* nothing to remove */ } }

  /* ---------- save code: export and import ---------- */
  function encodeSave() { return 'HOTW1:' + btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
  function decodeSave(text) {
    var t = String(text || '').trim();
    if (!t) return null;
    try {
      if (t.charAt(0) !== '{') { t = t.replace(/^HOTW1:/, '').replace(/\s+/g, ''); t = decodeURIComponent(escape(atob(t))); }
      var o = JSON.parse(t);
      return H.valid(o) ? o : null;
    } catch (e) { return null; }
  }

  /* ---------- small pieces ---------- */
  function starPts(cx, cy, R, r) { var pts = []; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1)); } return pts.join(' '); }
  function symSVG(sym, c) {
    var newCharge = window.HOA11.charge(sym,c); if(newCharge) return newCharge;
    var f = ' fill="' + c + '"';
    if (sym === 'star') return '<polygon points="' + starPts(20, 23, 10, 4.2) + '"' + f + '/>';
    if (sym === 'tower') return '<rect x="14" y="19" width="12" height="14"' + f + '/><rect x="14" y="14" width="3.6" height="5"' + f + '/><rect x="18.2" y="14" width="3.6" height="5"' + f + '/><rect x="22.4" y="14" width="3.6" height="5"' + f + '/>';
    if (sym === 'tree') return '<circle cx="20" cy="19" r="8"' + f + '/><rect x="18.4" y="24" width="3.2" height="9"' + f + '/>';
    if (sym === 'sword') return '<rect x="19" y="10" width="2" height="19"' + f + '/><rect x="14" y="27" width="12" height="2.6"' + f + '/><circle cx="20" cy="33" r="2"' + f + '/>';
    if (sym === 'wheat') return '<rect x="19.2" y="14" width="1.6" height="19"' + f + '/>' + [16, 21, 26].map(function (y) { return '<ellipse cx="16.5" cy="' + y + '" rx="1.8" ry="3.4" transform="rotate(-25 16.5 ' + y + ')"' + f + '/><ellipse cx="23.5" cy="' + y + '" rx="1.8" ry="3.4" transform="rotate(25 23.5 ' + y + ')"' + f + '/>'; }).join('');
    if (sym === 'ship') return '<path d="M11 26 H29 L26 32 H14 Z"' + f + '/><rect x="19.4" y="12" width="1.6" height="14"' + f + '/><path d="M21.6 13 L28 24 H21.6 Z"' + f + '/>';
    if (sym === 'moon') return '<path d="M26 12 A12 12 0 1 0 26 34 A11 11 0 0 1 26 12 Z"' + f + '/>';
    return '<rect x="18" y="12" width="4" height="21"' + f + '/><rect x="12" y="18" width="16" height="4"' + f + '/>';
  }
  function armsSVG(a, rank, big) { return window.HOA11.arms(a,rank,big,symSVG); }
  function armsPicker(a) { return window.HOA11.picker(a,symSVG); }
  var illustratedPortraits = [{"sex":"m","age":30,"status":0,"skin":1,"hair":2,"trade":"farmer","crown":0,"src":HOA_ASSETS[20]},{"sex":"m","age":33,"status":0,"skin":5,"hair":0,"trade":"smith","crown":0,"src":HOA_ASSETS[21]},{"sex":"m","age":30,"status":2,"skin":1,"hair":0,"trade":"","crown":1,"src":HOA_ASSETS[22]},{"sex":"m","age":37,"status":2,"skin":0,"hair":4,"trade":"","crown":0,"src":HOA_ASSETS[23]},{"sex":"f","age":27,"status":0,"skin":0,"hair":5,"trade":"farmer","crown":0,"src":HOA_ASSETS[24]},{"sex":"f","age":29,"status":0,"skin":5,"hair":0,"trade":"smith","crown":0,"src":HOA_ASSETS[25]},{"sex":"f","age":30,"status":2,"skin":2,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[26]},{"sex":"f","age":31,"status":2,"skin":0,"hair":4,"trade":"","crown":0,"src":HOA_ASSETS[27]},{"sex":"m","age":9,"status":0,"skin":0,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[28]},{"sex":"m","age":9,"status":0,"skin":3,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[29]},{"sex":"f","age":9,"status":0,"skin":2,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[30]},{"sex":"f","age":9,"status":1,"skin":0,"hair":4,"trade":"","crown":0,"src":HOA_ASSETS[31]},{"sex":"m","age":66,"status":0,"skin":2,"hair":2,"trade":"farmer","crown":0,"src":HOA_ASSETS[32]},{"sex":"m","age":65,"status":2,"skin":1,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[33]},{"sex":"f","age":65,"status":0,"skin":1,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[34]},{"sex":"f","age":65,"status":2,"skin":0,"hair":4,"trade":"","crown":0,"src":HOA_ASSETS[35]},{"sex":"m","age":30,"status":2,"skin":1,"hair":0,"trade":"","crown":1,"src":HOA_ASSETS[36]},{"sex":"m","age":36,"status":1,"skin":2,"hair":2,"trade":"soldier","crown":0,"src":HOA_ASSETS[37]},{"sex":"m","age":31,"status":0,"skin":2,"hair":1,"trade":"farmer","crown":0,"src":HOA_ASSETS[38]},{"sex":"m","age":36,"status":1,"skin":2,"hair":1,"trade":"merchant","crown":0,"src":HOA_ASSETS[39]},{"sex":"m","age":59,"status":1,"skin":1,"hair":1,"trade":"scribe","crown":0,"src":HOA_ASSETS[40]},{"sex":"f","age":28,"status":2,"skin":1,"hair":1,"trade":"","crown":1,"src":HOA_ASSETS[41]},{"sex":"f","age":30,"status":1,"skin":0,"hair":5,"trade":"soldier","crown":0,"src":HOA_ASSETS[42]},{"sex":"f","age":28,"status":0,"skin":2,"hair":1,"trade":"farmer","crown":0,"src":HOA_ASSETS[43]},{"sex":"f","age":30,"status":1,"skin":1,"hair":0,"trade":"merchant","crown":0,"src":HOA_ASSETS[44]},{"sex":"f","age":33,"status":1,"skin":0,"hair":4,"trade":"scribe","crown":0,"src":HOA_ASSETS[45]},{"sex":"m","age":8,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[46]},{"sex":"f","age":8,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[47]},{"sex":"m","age":19,"status":0,"skin":1,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[48]},{"sex":"m","age":36,"status":1,"skin":2,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[49]},{"sex":"m","age":52,"status":1,"skin":1,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[50]},{"sex":"m","age":68,"status":2,"skin":1,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[51]},{"sex":"f","age":8,"status":0,"skin":2,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[52]},{"sex":"m","age":8,"status":0,"skin":0,"hair":4,"trade":"","crown":0,"src":HOA_ASSETS[53]},{"src":HOA_ASSETS[54],"sex":"m","age":8,"skin":1,"hair":2,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[55],"sex":"m","age":20,"skin":1,"hair":2,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[56],"sex":"m","age":37,"skin":1,"hair":2,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[57],"sex":"m","age":67,"skin":1,"hair":2,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[58],"sex":"m","age":8,"skin":5,"hair":0,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[59],"sex":"m","age":20,"skin":5,"hair":0,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[60],"sex":"m","age":37,"skin":5,"hair":0,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[61],"sex":"m","age":67,"skin":5,"hair":0,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[62],"sex":"f","age":8,"skin":0,"hair":5,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[63],"sex":"f","age":20,"skin":0,"hair":5,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[64],"sex":"f","age":37,"skin":0,"hair":5,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[65],"sex":"f","age":67,"skin":0,"hair":5,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[66],"sex":"f","age":8,"skin":2,"hair":1,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[67],"sex":"f","age":20,"skin":2,"hair":1,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[68],"sex":"f","age":37,"skin":2,"hair":1,"status":0,"trade":"","crown":0},{"src":HOA_ASSETS[69],"sex":"f","age":67,"skin":2,"hair":1,"status":0,"trade":"","crown":0},{"sex":"m","age":8,"skin":0,"hair":4,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[70]},{"sex":"m","age":20,"skin":0,"hair":4,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[71]},{"sex":"m","age":37,"skin":0,"hair":4,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[72]},{"sex":"m","age":67,"skin":0,"hair":4,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[73]},{"sex":"m","age":8,"skin":2,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[74]},{"sex":"m","age":20,"skin":2,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[75]},{"sex":"m","age":37,"skin":2,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[76]},{"sex":"m","age":67,"skin":2,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[77]},{"sex":"f","age":8,"skin":0,"hair":4,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[78]},{"sex":"f","age":20,"skin":0,"hair":4,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[79]},{"sex":"f","age":37,"skin":0,"hair":4,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[80]},{"sex":"f","age":67,"skin":0,"hair":4,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[81]},{"sex":"f","age":8,"skin":5,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[82]},{"sex":"f","age":20,"skin":5,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[83]},{"sex":"f","age":37,"skin":5,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[84]},{"sex":"f","age":67,"skin":5,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[85]},{"sex":"m","age":8,"skin":1,"hair":1,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[86]},{"sex":"m","age":20,"skin":1,"hair":1,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[87]},{"sex":"m","age":37,"skin":1,"hair":1,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[88]},{"sex":"m","age":67,"skin":1,"hair":1,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[89]},{"sex":"m","age":8,"skin":0,"hair":5,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[90]},{"sex":"m","age":20,"skin":0,"hair":5,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[91]},{"sex":"m","age":37,"skin":0,"hair":5,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[92]},{"sex":"m","age":67,"skin":0,"hair":5,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[93]},{"sex":"f","age":8,"skin":1,"hair":2,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[94]},{"sex":"f","age":20,"skin":1,"hair":2,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[95]},{"sex":"f","age":37,"skin":1,"hair":2,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[96]},{"sex":"f","age":67,"skin":1,"hair":2,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[97]},{"sex":"f","age":8,"skin":2,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[98]},{"sex":"f","age":20,"skin":2,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[99]},{"sex":"f","age":37,"skin":2,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[100]},{"sex":"f","age":67,"skin":2,"hair":0,"status":0,"trade":"","crown":0,"src":HOA_ASSETS[101]},{"sex":"m","age":8,"status":0,"skin":2,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[102]},{"sex":"m","age":20,"status":0,"skin":2,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[103]},{"sex":"m","age":37,"status":0,"skin":2,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[104]},{"sex":"m","age":67,"status":0,"skin":2,"hair":1,"trade":"","crown":0,"src":HOA_ASSETS[105]},{"sex":"m","age":8,"status":0,"skin":4,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[106]},{"sex":"m","age":20,"status":0,"skin":4,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[107]},{"sex":"m","age":37,"status":0,"skin":4,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[108]},{"sex":"m","age":67,"status":0,"skin":4,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[109]},{"sex":"f","age":8,"status":0,"skin":1,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[110]},{"sex":"f","age":20,"status":0,"skin":1,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[111]},{"sex":"f","age":37,"status":0,"skin":1,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[112]},{"sex":"f","age":67,"status":0,"skin":1,"hair":0,"trade":"","crown":0,"src":HOA_ASSETS[113]},{"sex":"f","age":8,"status":0,"skin":2,"hair":3,"trade":"","crown":0,"src":HOA_ASSETS[114]},{"sex":"f","age":20,"status":0,"skin":2,"hair":3,"trade":"","crown":0,"src":HOA_ASSETS[115]},{"sex":"f","age":37,"status":0,"skin":2,"hair":3,"trade":"","crown":0,"src":HOA_ASSETS[116]},{"sex":"f","age":67,"status":0,"skin":2,"hair":3,"trade":"","crown":0,"src":HOA_ASSETS[117]},{"sex":"m","age":8,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[118]},{"sex":"m","age":16,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[119]},{"sex":"m","age":24,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[120]},{"sex":"m","age":36,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[121]},{"sex":"m","age":55,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[122]},{"sex":"m","age":72,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[123]},{"sex":"f","age":8,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[124]},{"sex":"f","age":16,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[125]},{"sex":"f","age":24,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[126]},{"sex":"f","age":36,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[127]},{"sex":"f","age":55,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[128]},{"sex":"f","age":72,"status":0,"skin":1,"hair":2,"trade":"","crown":0,"src":HOA_ASSETS[129]}];
  var v8Identities = [{"id":"m-chestnut","sex":"m","skin":1,"hair":2,"eyes":2,"stages":[34,35,35,36,36,37],"exact":true,"intermediate":[1,4]},{"id":"m-darkcurl","sex":"m","skin":5,"hair":0,"eyes":2,"stages":[38,39,39,40,40,41],"exact":true,"intermediate":[1,4]},{"id":"f-copper","sex":"f","skin":0,"hair":5,"eyes":1,"stages":[42,43,43,44,44,45],"exact":true,"intermediate":[1,4]},{"id":"f-chestnut","sex":"f","skin":2,"hair":1,"eyes":2,"stages":[46,47,47,48,48,49],"exact":true,"intermediate":[1,4]},{"id":"m-gold","sex":"m","skin":0,"hair":4,"eyes":0,"stages":[50,51,51,52,52,53],"exact":true,"intermediate":[1,4]},{"id":"m-ebony","sex":"m","skin":2,"hair":0,"eyes":2,"stages":[54,55,55,56,56,57],"exact":true,"royal":16,"intermediate":[1,4]},{"id":"f-gold","sex":"f","skin":0,"hair":4,"eyes":0,"stages":[58,59,59,60,60,61],"exact":true,"intermediate":[1,4]},{"id":"f-darkcurl","sex":"f","skin":5,"hair":0,"eyes":2,"stages":[62,63,63,64,64,65],"exact":true,"intermediate":[1,4]},{"id":"m-hazel","sex":"m","skin":1,"hair":1,"eyes":2,"stages":[66,67,67,68,68,69],"exact":true,"intermediate":[1,4]},{"id":"m-copper","sex":"m","skin":0,"hair":5,"eyes":1,"stages":[70,71,71,72,72,73],"exact":true,"intermediate":[1,4]},{"id":"f-hazel","sex":"f","skin":1,"hair":2,"eyes":2,"stages":[74,75,75,76,76,77],"exact":true,"intermediate":[1,4]},{"id":"f-ebony","sex":"f","skin":2,"hair":0,"eyes":2,"stages":[78,79,79,80,80,81],"exact":true,"intermediate":[1,4]},{"id":"m-walnut","sex":"m","skin":2,"hair":1,"eyes":2,"stages":[82,83,83,84,84,85],"exact":true,"label":"Walnut","intermediate":[1,4]},{"id":"m-coil","sex":"m","skin":4,"hair":0,"eyes":2,"stages":[86,87,87,88,88,89],"exact":true,"label":"Short dark curls","intermediate":[1,4]},{"id":"f-slate","sex":"f","skin":1,"hair":0,"eyes":3,"stages":[90,91,91,92,92,93],"exact":true,"label":"Slate eyes","intermediate":[1,4]},{"id":"f-auburn","sex":"f","skin":2,"hair":3,"eyes":2,"stages":[94,95,95,96,96,97],"exact":true,"label":"Auburn curls","intermediate":[1,4]},{"id":"m-bramble","sex":"m","skin":1,"hair":2,"eyes":2,"stages":[98,99,100,101,102,103],"exact":false,"label":"Bramble","intermediate":[]},{"id":"f-marigold","sex":"f","skin":1,"hair":2,"eyes":2,"stages":[104,105,106,107,108,109],"exact":false,"label":"Marigold","intermediate":[]}];

  /* V8 visual identity: stable from original name, sex and inherited genome. */
  var v8Stages=[{name:'Child',age:8,range:'0–12'},{name:'Teen',age:16,range:'13–17'},{name:'Young adult',age:24,range:'18–26'},{name:'Adult',age:37,range:'27–44'},{name:'Mature',age:50,range:'45–56'},{name:'Elder',age:67,range:'57+'}];
  function v8Genome(p){var g=p.gen&&typeof p.gen==='object'?p.gen:p.g&&typeof p.g==='object'?p.g:{};return g;}
  function v83Key(p){
    var g=v8Genome(p),keys=['skin','hair','eyes','style','nose','jaw'];
    return (p.sex==='f'?'f':'m')+'|'+String(p.name||'').trim().toLowerCase()+'|'+keys.map(function(k){return typeof g[k]==='number'?g[k]:'?';}).join(',');
  }
  function v83Pick(p,legacy){
    var sex=p.sex==='f'?'f':'m',g=v8Genome(p),key=v83Key(p),best=null,score=Infinity;
    (legacy?v8Identities.slice(0,12):v8Identities).forEach(function(q){if(q.sex!==sex)return;
      var d=typeof g.skin==='number'?Math.abs(q.skin-g.skin)*2.1:0;
      if(typeof g.hair==='number'){var family=function(n){return n<=2?'dark':n===4?'blond':'red';};d+=q.hair===g.hair?0:family(q.hair)===family(g.hair)?1.1:3.3;}
      if(typeof g.eyes==='number')d+=q.eyes===g.eyes?0:0.35;
      d+=(H.hash(key+'|'+q.id)%1000)/1000*1.6;
      if(d<score){score=d;best=q;}
    });return best;
  }
  function v8Identity(p){
    var key=v83Key(p),r=S&&S.visualRoster,assigned=r&&r[key],found=v8Identities.find(function(q){return q.id===assigned&&q.sex===(p.sex==='f'?'f':'m');});
    return found||v83Pick(p,false);
  }
  function v83PinRoster(legacy){
    if(!S)return;
    if(!S.visualRoster||typeof S.visualRoster!=='object'||Array.isArray(S.visualRoster))S.visualRoster={};
    var r=S.visualRoster;
    function pin(p){if(!p||!p.name)return;var k=v83Key(p);if(!v8Identities.some(function(q){return q.id===r[k]&&q.sex===(p.sex==='f'?'f':'m');}))r[k]=v83Pick(p,legacy).id;}
    pin(S.p);pin(S.spouse);
    ['kids','grand','ancestors','suitors','offers'].forEach(function(k){(S[k]||[]).forEach(function(p){pin(p);pin(p.spouse);});});
  }
  function v8AgeStage(age){return age<13?0:age<18?1:age<27?2:age<45?3:age<57?4:5;}
  function v84Treatment(id,stage){return (id.intermediate||[]).indexOf(stage)>=0?' v84-intermediate v84-stage-'+stage:'';}
  function illustratedPortrait(p,o){var id=v8Identity(p),stage=v8AgeStage(Number(p.age)||0);return illustratedPortraits[id.stages[stage]];}
  function v8Title(p,o){if(typeof o.title==='number')return o.title;if(S&&p===S.p&&S.realm)return S.realm.title||0;return typeof p.title==='number'?p.title:0;}
  var v8Trades={farmer:['Wheat','#658550','✦'],smith:['Smithing','#7a8188','⚒'],merchant:['Trade','#875780','◆'],innkeeper:['Innkeeping','#9a683b','✧'],soldier:['Military','#934744','⚔'],cleric:['Clergy','#958363','✝'],scribe:['Letters','#4b7192','✎'],physician:['Medicine','#477d6c','✚'],mason:['Masonry','#857460','▦'],navigator:['Navigation','#3c7895','✥']};

  var v83GarmentSeq=0;
  var v85Garments = {"farmer":HOA_ASSETS[130],"smith":HOA_ASSETS[131],"merchant":HOA_ASSETS[132],"innkeeper":HOA_ASSETS[133],"soldier":HOA_ASSETS[134],"cleric":HOA_ASSETS[135],"scribe":HOA_ASSETS[136],"physician":HOA_ASSETS[137],"mason":HOA_ASSETS[138],"navigator":HOA_ASSETS[139],"noble":HOA_ASSETS[140],"royal":HOA_ASSETS[141]};
  function v85GarmentKey(trade,rank,title){return title>=4?'royal':(title>0||rank>=3)?'noble':v85Garments[trade]?trade:null;}
var v86Anchors={"35":[64,147,137,134],"36":[65,147,145,134],"37":[60,150,137,137],"39":[60,140,145,137],"40":[55,148,142,137],"41":[59,146,149,136],"43":[67,157,140,150],"44":[67,154,141,147],"45":[58,158,140,146],"47":[65,156,141,147],"48":[65,159,142,148],"49":[60,158,142,146],"51":[62,144,140,135],"52":[62,147,145,136],"53":[55,151,140,138],"55":[61,154,141,140],"56":[61,151,141,140],"57":[56,151,143,138],"59":[67,161,141,150],"60":[67,161,142,151],"61":[59,161,139,150],"63":[64,159,140,152],"64":[64,157,140,150],"65":[57,158,142,147],"67":[63,147,142,136],"68":[63,146,142,137],"69":[58,147,141,136],"71":[63,146,142,135],"72":[60,148,143,135],"73":[58,149,140,136],"75":[65,159,141,150],"76":[65,156,141,147],"77":[58,158,140,147],"79":[65,159,142,151],"80":[63,159,142,150],"81":[57,161,139,148],"83":[60,147,142,137],"84":[61,147,144,137],"85":[57,152,145,138],"87":[61,147,143,137],"88":[60,144,145,132],"89":[57,153,144,139],"91":[66,157,141,148],"92":[65,156,141,147],"93":[58,159,139,148],"95":[66,158,141,148],"96":[64,159,140,149],"97":[57,161,140,149],"99":[61,173,144,157],"100":[60,170,142,153],"101":[61,170,144,152],"102":[57,166,142,146],"103":[57,166,145,146],"105":[65,170,142,165],"106":[65,169,142,162],"107":[65,169,142,162],"108":[60,166,141,154],"109":[59,168,141,156]},v86Source={"farmer":[91,3,179,3],"smith":[93,4,181,3],"merchant":[92,2,179,3],"innkeeper":[91,2,178,2],"soldier":[90,2,179,2],"cleric":[94,2,181,2],"scribe":[94,2,176,2],"physician":[93,2,176,2],"mason":[93,2,178,2],"navigator":[94,2,185,2],"noble":[94,2,179,2],"royal":[94,2,182,2]},v86Sizes={"35":[300,300],"36":[300,300],"37":[300,300],"39":[300,300],"40":[300,300],"41":[300,300],"43":[300,300],"44":[300,300],"45":[300,300],"47":[300,300],"48":[300,300],"49":[300,300],"51":[300,300],"52":[300,300],"53":[300,300],"55":[300,300],"56":[300,300],"57":[300,300],"59":[300,300],"60":[300,300],"61":[300,300],"63":[300,300],"64":[300,300],"65":[300,300],"67":[299,300],"68":[299,300],"69":[300,300],"71":[300,300],"72":[300,300],"73":[300,299],"75":[300,300],"76":[300,300],"77":[300,299],"79":[299,300],"80":[299,300],"81":[300,300],"83":[288,288],"84":[288,288],"85":[288,288],"87":[288,288],"88":[288,288],"89":[288,288],"91":[288,288],"92":[288,288],"93":[288,288],"95":[288,288],"96":[288,288],"97":[288,288],"99":[220,250],"100":[220,250],"101":[220,250],"102":[220,250],"103":[220,250],"105":[220,250],"106":[220,250],"107":[220,250],"108":[220,250],"109":[220,250]};
  var v863CleanBases={"35":HOA_ASSETS[142],"36":HOA_ASSETS[143],"37":HOA_ASSETS[144],"39":HOA_ASSETS[145],"40":HOA_ASSETS[146],"41":HOA_ASSETS[147],"43":HOA_ASSETS[148],"44":HOA_ASSETS[149],"45":HOA_ASSETS[150],"47":HOA_ASSETS[151],"48":HOA_ASSETS[152],"49":HOA_ASSETS[153],"51":HOA_ASSETS[154],"52":HOA_ASSETS[155],"53":HOA_ASSETS[156],"55":HOA_ASSETS[157],"56":HOA_ASSETS[158],"57":HOA_ASSETS[159],"59":HOA_ASSETS[160],"60":HOA_ASSETS[161],"61":HOA_ASSETS[162],"63":HOA_ASSETS[163],"64":HOA_ASSETS[164],"65":HOA_ASSETS[165],"67":HOA_ASSETS[166],"68":HOA_ASSETS[167],"69":HOA_ASSETS[168],"71":HOA_ASSETS[169],"72":HOA_ASSETS[170],"73":HOA_ASSETS[171],"75":HOA_ASSETS[172],"76":HOA_ASSETS[173],"77":HOA_ASSETS[174],"79":HOA_ASSETS[175],"80":HOA_ASSETS[176],"81":HOA_ASSETS[177],"83":HOA_ASSETS[178],"84":HOA_ASSETS[179],"85":HOA_ASSETS[180],"87":HOA_ASSETS[181],"88":HOA_ASSETS[182],"89":HOA_ASSETS[183],"91":HOA_ASSETS[184],"92":HOA_ASSETS[185],"93":HOA_ASSETS[186],"95":HOA_ASSETS[187],"96":HOA_ASSETS[188],"97":HOA_ASSETS[189],"99":HOA_ASSETS[190],"100":HOA_ASSETS[191],"101":HOA_ASSETS[192],"102":HOA_ASSETS[193],"103":HOA_ASSETS[194],"105":HOA_ASSETS[195],"106":HOA_ASSETS[196],"107":HOA_ASSETS[197],"108":HOA_ASSETS[198],"109":HOA_ASSETS[199]};
  function v82Garment(trade,rank,title,stage,index){
    if(stage===0)return '';
    var k=v85GarmentKey(trade,rank,title), a=v86Anchors[index], b=v86Source[k], dim=v86Sizes[index];
    if(!k||!a||!b||!dim)return '';
    var sx=(a[2]-a[0])/(b[2]-b[0]),sy=sx*.88,sh=(a[3]-a[1]-sy*(b[3]-b[1]))/(b[2]-b[0]);
    var matrix=[sx,sh,0,sy,a[0]-sx*b[0],a[1]-sh*b[0]-sy*b[1]].map(function(n){return n.toFixed(5);}).join(' ');
    return '<span class="v86-fit" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+dim[0]+' '+dim[1]+'" preserveAspectRatio="xMidYMid slice" focusable="false"><g transform="scale('+dim[0]/200+' '+dim[1]/200+')"><image href="'+v85Garments[k]+'" width="270" height="170" preserveAspectRatio="none" transform="matrix('+matrix+')"/></g></svg></span>';
  }
  function v82Wardrobe(p,rank,trade){
    if(Number(p.age)<13)return '';
    var actual=trade||p.trade;
    if(S&&H.modernSociety(S)&&(!p.died||devAt(p.died)>=1800)){
      var era=modernPortraitEra(p),year=devAt(p.died||S.year),labels={industrial_worker:'Industrial workwear',industrial_formal:'Period formalwear',formal:'Formal suit',military:'Military uniform',casual:'Everyday clothing',technical:'Technical workwear',medical:'Medical coat',astronaut:'Space suit'};
      var current=modernClothingKey(actual,rank,v8Title(p,{}),era),examples=[],seen={};
      Object.keys(H.TRADES).forEach(function(k){var t=H.TRADES[k];if(t.from>year)return;var style=modernClothingKey(k,0,0,era);if(seen[style])return;seen[style]=true;examples.push({trade:k,style:style});});
      if(!seen[current])examples.unshift({trade:actual,style:current,rank:rank,title:v8Title(p,{})});
      return '<section class="v8-timeline v82-wardrobe"><h3>Wardrobe</h3><div class="v85-wardrobe-current">Current clothing: <b>'+h(labels[current])+'</b></div><div class="v8-age-grid">'+examples.map(function(c){return '<div class="v8-age">'+portrait(p,{small:true,trade:c.trade,rank:c.rank||0,title:c.title||0,preview:true})+'<span>'+h(labels[c.style])+'</span></div>';}).join('')+'</div><p class="small muted">Illustrative profession styles for this era. Previews never change gameplay or the character’s identity.</p></section>';
    }
    var choices=[{name:'Everyday',trade:'farmer',rank:0,title:0},{name:'Military',trade:'soldier',rank:0,title:0},{name:'Nobility',trade:'',rank:3,title:0},{name:'Royal',trade:'',rank:4,title:4}];
    function tiles(list){return '<div class="v8-age-grid">'+list.map(function(c){return '<div class="v8-age">'+portrait(p,{small:true,trade:c.trade,rank:c.rank,title:c.title,preview:true})+'<span>'+h(c.name)+'</span></div>';}).join('')+'</div>';}
    var jobs=Object.keys(v8Trades).map(function(k){return {name:H.TRADES[k]?H.TRADES[k].name:v8Trades[k][0],trade:k,rank:0,title:0};});
    var titles=[{name:'Commoner',trade:actual,rank:1,title:0},{name:'Noble',trade:actual,rank:3,title:0}];
    for(var i=1;i<=4;i++)if(H.TITLES[i])titles.push({name:H.TITLES[i][p.sex==='f'?'f':'m'],trade:actual,rank:4,title:i});
    return '<section class="v8-timeline v82-wardrobe"><h3>Wardrobe &amp; regalia</h3><div class="v85-wardrobe-current">Current clothing: <b>'+h(v85GarmentKey(actual,rank,v8Title(p,{}))?(v85GarmentKey(actual,rank,v8Title(p,{}))==='royal'?'Royal regalia':v85GarmentKey(actual,rank,v8Title(p,{}))==='noble'?'Noble attire':H.TRADES[actual]?H.TRADES[actual].name:'Everyday'):'Original portrait')+'</b></div>'+tiles(choices)+'<details class="v83-wardrobe-details"><summary>All profession styles</summary>'+tiles(jobs)+'</details><details class="v83-wardrobe-details"><summary>Titles &amp; regalia</summary>'+tiles(titles)+'</details><p class="small muted">Illustrated clothing is individually fitted to each portrait and clipped inside its frame. The four previews and expanded collections show the same face; previews never change gameplay. Children retain their original clothes.</p></section>';
  }
  var v83Filter='all',v84AgeFilter='all';
  function v83Gallery(){
    var names={'m-chestnut':'Chestnut','m-darkcurl':'Dark curls','m-gold':'Golden hair','m-ebony':'Raven hair','m-hazel':'Hazel','m-copper':'Copper hair','f-copper':'Copper braid','f-chestnut':'Chestnut braid','f-gold':'Golden braid','f-darkcurl':'Dark curls','f-hazel':'Hazel','f-ebony':'Raven hair'};
    var shown=v8Identities.filter(function(q){return v83Filter==='all'||q.sex===v83Filter;});
    function tile(q,idx,i,label){var approx=(q.intermediate||[]).indexOf(i)>=0;return '<div class="v8-age'+v84Treatment(q,i)+'"><img loading="lazy" src="'+illustratedPortraits[idx].src+'" alt="'+h(label+' – '+v8Stages[i].name)+'"><span>'+v8Stages[i].name+'</span><small>'+v8Stages[i].range+'</small>'+(approx?'<small class="v84-derived">Approx.</small>':'')+'</div>';}
    return '<h2 id="sheet-title">Portrait gallery</h2><p class="note">'+v8Identities.length+' illustrated identities · six life stages · '+shown.length+' shown. Some intermediate ages are visually adapted from existing art.</p><div class="v83-filter" role="group" aria-label="Filter by sex">'+[['all','All'],['m','Men'],['f','Women']].map(function(a){return '<button class="ghost" data-a="v83filter" data-v="'+a[0]+'" aria-pressed="'+(v83Filter===a[0])+'">'+a[1]+'</button>';}).join('')+'</div><div class="v84-ages" role="group" aria-label="Filter by age">'+[['all','All ages']].concat(v8Stages.map(function(st,i){return [String(i),st.name];})).map(function(a){return '<button class="ghost" data-a="v84age" data-v="'+a[0]+'" aria-pressed="'+(v84AgeFilter===a[0])+'">'+a[1]+'</button>';}).join('')+'</div>'+ (v84AgeFilter==='all'?['m','f'].filter(function(sex){return v83Filter==='all'||sex===v83Filter;}).map(function(sex){return '<h3>'+ (sex==='m'?'Male identities':'Female identities')+'</h3>'+shown.filter(function(q){return q.sex===sex;}).map(function(q){var label=q.label||names[q.id]||q.id;return '<section class="v8-timeline v83-gallery"><h3>'+h(label)+'</h3><div class="v8-age-grid v84-six">'+q.stages.map(function(idx,i){return tile(q,idx,i,label);}).join('')+'</div></section>';}).join('');}).join(''):'<div class="v84-results">'+shown.map(function(q){var i=Number(v84AgeFilter),label=q.label||names[q.id]||q.id;return '<section class="v8-timeline v83-gallery"><h3>'+h(label)+'</h3>'+tile(q,q.stages[i],i,label)+'</section>';}).join('')+'</div>')+'<button type="button" class="ghost" data-a="menu">Back to menu</button>';
  }

  
  function v87SVG(kind, female){
    if(kind==='necklace') return '<svg viewBox="0 0 120 70" aria-hidden="true"><path d="M22 12 Q60 58 98 12" fill="none" stroke="#cfaa48" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="43" r="10" fill="#ccad54" stroke="#f8e6b6" stroke-width="2"/><path d="M60 34 L64 43 L60 52 L56 43 Z" fill="#66c7ff"/></svg>';
    if(kind==='chain') return '<svg viewBox="0 0 140 90" aria-hidden="true"><path d="M22 18 Q46 34 58 58" fill="none" stroke="#d4b053" stroke-width="6"/><path d="M118 18 Q94 34 82 58" fill="none" stroke="#d4b053" stroke-width="6"/><path d="M50 58 H90" stroke="#d4b053" stroke-width="6"/><circle cx="70" cy="58" r="11" fill="#c6932e" stroke="#f6e3b2" stroke-width="2"/><circle cx="70" cy="58" r="4" fill="#c93f51"/></svg>';
    if(kind==='brooch-cross') return '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#c89a36" stroke="#f5e3af" stroke-width="2"/><rect x="14" y="8" width="4" height="16" fill="#f7efda"/><rect x="9" y="13" width="14" height="4" fill="#f7efda"/></svg>';
    if(kind==='brooch-compass') return '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#bd9340" stroke="#f0ddb2" stroke-width="2"/><path d="M16 6 L19 16 L16 26 L13 16 Z" fill="#9fd9ff"/><path d="M6 16 L16 13 L26 16 L16 19 Z" fill="#f9f3e4"/></svg>';
    if(kind==='brooch-book') return '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="7" width="22" height="18" rx="3" fill="#d4b060" stroke="#f4e4ba" stroke-width="2"/><path d="M16 7 V25" stroke="#8a6522" stroke-width="2"/><path d="M9 12 H13 M19 12 H23 M9 16 H13 M19 16 H23" stroke="#8a6522" stroke-width="1.5"/></svg>';
    if(kind==='brooch-hammer') return '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#c08c41" stroke="#f2ddb3" stroke-width="2"/><path d="M10 11 H20 V15 H17 V23 H14 V15 H10 Z" fill="#f0e6d2"/><path d="M18 10 H23 V16 H18" fill="#f0e6d2"/></svg>';
    if(kind==='brooch-sword') return '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#b88d38" stroke="#f4e4b5" stroke-width="2"/><path d="M15 8 H17 V20 H15 Z M11 18 H21 V21 H11 Z M14 21 H18 V25 H14 Z" fill="#e8edf4"/></svg>';
    if(kind==='medal') return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 4 H15 L17 10 H15 Z" fill="#4b83c9"/><path d="M17 4 H22 L20 10 H18 Z" fill="#c94f5d"/><circle cx="16" cy="19" r="9" fill="#d4ad48" stroke="#f5e7bc" stroke-width="2"/><circle cx="16" cy="19" r="3" fill="#fff2cc"/></svg>';
    if(kind==='earring') return '<svg viewBox="0 0 20 28" aria-hidden="true"><circle cx="10" cy="7" r="3.2" fill="#d8b24d"/><path d="M10 10 V18" stroke="#f4e6bc" stroke-width="2"/><circle cx="10" cy="21" r="4" fill="#78d0ff"/></svg>';
    return '';
  }
  function v87Accessories(p,o,stage,trade,rank,title){
    if(stage<2) return '';
    var female=(p.sex==='f');
    var out='';
    if(title>=4){ out += '<span class="v87-acc v87-chain">'+v87SVG('chain',female)+'</span>'; }
    else if(title>0 || rank>=3){ out += '<span class="v87-acc v87-necklace">'+v87SVG('necklace',female)+'</span>'; }
    else if(['merchant','innkeeper','physician','scribe','navigator'].indexOf(trade)>=0){ out += '<span class="v87-acc v87-necklace">'+v87SVG('necklace',female)+'</span>'; }
    if(female && (title>0 || rank>=2 || ['merchant','innkeeper'].indexOf(trade)>=0)){
      out += '<span class="v87-acc v87-earrings-left">'+v87SVG('earring',true)+'</span><span class="v87-acc v87-earrings-right">'+v87SVG('earring',true)+'</span>';
    }
    var bro='';
    if(trade==='cleric') bro='brooch-cross';
    else if(trade==='navigator') bro='brooch-compass';
    else if(trade==='scribe' || trade==='physician') bro='brooch-book';
    else if(trade==='smith' || trade==='mason') bro='brooch-hammer';
    else if(trade==='soldier') bro='brooch-sword';
    else if(title>=4 || rank>=3) bro='medal';
    if(bro){
      if(bro==='medal') out += '<span class="v87-acc v87-medal">'+v87SVG('medal',female)+'</span>';
      else out += '<span class="v87-acc v87-brooch">'+v87SVG(bro,female)+'</span>';
    }
    return out;
  }
/* 0.7: the age a past calendar year belonged to in this save's world (ancestors are drawn in the clothes of their own age) */
  function devAt(y){return S&&S.epoch&&H.epoch&&H.epoch.unique(S)?H.epoch.of(S,S.epoch.home,y):y;}
function modernPortraitEra(p){
    var year=p&&Number.isFinite(p.died)?p.died:S&&S.year;
    return H.eraOf({year:devAt(year||1800)}).id;
  }
  function modernClothingKey(trade,rank,title,era){
    var industrial=era==='industrial';
    var technical=['engineer','mechanic','aircraft_mechanic','electrician','laborer','robotics_engineer','train_driver','smith','mason'];
    var professional=['merchant','industrialist','banker','lawyer','politician','civil_servant','scribe','accountant','tech_entrepreneur','programmer','ai_specialist'];
    if(industrial)return title>0||rank>=3||professional.includes(trade)||trade==='physician'?'industrial_formal':'industrial_worker';
    if(trade==='astronaut'&&['postwar','global','automation','spaceage'].includes(era))return 'astronaut';
    if(['soldier','officer','military_officer'].includes(trade))return 'military';
    if(['physician','scientist','researcher'].includes(trade))return 'medical';
    if(technical.includes(trade)||trade==='pilot'||trade==='aerospace_engineer')return era==='modern'?'industrial_worker':'technical';
    if(title>0||rank>=3||professional.includes(trade)||era==='modern')return 'formal';
    return 'casual';
  }
  function modernGarment(trade,stage,index,rank,title,era){
    var a=v86Anchors[index],dim=v86Sizes[index],all=window.HOTWVisual&&window.HOTWVisual.custom.garments;
    if(stage===0||!a||!dim||!v863CleanBases[index]||!all)return '';
    var item=all[modernClothingKey(trade,rank,title,era)];
    if(!item||!item.src||!item.anchor)return '';
    var b=item.anchor,sx=(a[2]-a[0])/(b[2]-b[0]),sy=sx*.88,sh=(a[3]-a[1]-sy*(b[3]-b[1]))/(b[2]-b[0]);
    var matrix=[sx,sh,0,sy,a[0]-sx*b[0],a[1]-sh*b[0]-sy*b[1]].map(function(n){return n.toFixed(5);}).join(' ');
    return '<span class="v86-fit hotw-painted-garment" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+dim[0]+' '+dim[1]+'" preserveAspectRatio="xMidYMid slice" focusable="false"><g transform="scale('+dim[0]/200+' '+dim[1]/200+')"><image href="'+item.src+'" width="270" height="170" preserveAspectRatio="none" transform="matrix('+matrix+')"/></g></svg></span>';
  }
  function portrait(p,o){
    o=o||{};var id=v8Identity(p),stage=v8AgeStage(Number(p.age)||0),q=illustratedPortrait(p,o),rank=Number(o.rank||0),title=v8Title(p,o),trade=o.preview?o.trade:(o.trade||p.trade),job=v8Trades[trade];
    var portraitIndex=illustratedPortraits.indexOf(q),modern=S&&H.modernSociety(S)&&(!p.died||devAt(p.died)>=1800), garment=modern?modernGarment(trade,stage,portraitIndex,rank,title,modernPortraitEra(p)):v82Garment(trade,rank,title,stage,portraitIndex), portraitSrc=garment&&v863CleanBases[portraitIndex]?v863CleanBases[portraitIndex]:q.src;
    var royal=title===4;
    if(modern&&!job&&H.TRADES[trade])job=[H.TRADES[trade].name,'#668ba6','◆'];
    var mark=royal?'♛':title===3?'♜':title===2?'✦':title===1?'◆':rank>=4?'◇':rank===3?'✧':rank===2?'◆':'';
    var rankName=title&&H.TITLES[title]?H.TITLES[title][p.sex==='f'?'f':'m']:H.RANKS[rank]?H.rankAt(S,rank).name:'';
    var badge=job&&stage>0?'<span class="v8-profession" style="--v8-job:'+job[1]+'" title="'+h(H.TRADES[trade]?H.TRADES[trade].name:job[0])+'" aria-hidden="true">'+job[2]+'</span>':'';
    var crest=mark?'<span class="v8-rank" title="'+h(rankName)+'" aria-hidden="true">'+mark+'</span>':'';
    return '<span class="v8-portrait-wrap rank-'+Math.min(4,Math.max(0,rank))+(royal?' v8-royal':'')+v84Treatment(id,stage)+'" data-identity="'+id.id+'" data-age-stage="'+stage+'"><img class="por illustrated'+(o.small?' sm':'')+'" src="'+portraitSrc+'" alt="Portrait of '+h(p.name)+'" decoding="async" data-portrait-index="'+illustratedPortraits.indexOf(q)+'">' +garment+badge+crest+'</span>';
  }
  function v8Timeline(p){var id=v8Identity(p),current=v8AgeStage(Number(p.age)||0);return '<section class="v8-timeline"><h3>Portrait through the years</h3><div class="v8-age-grid v84-six">'+v8Stages.map(function(st,i){var approx=(id.intermediate||[]).indexOf(i)>=0;return '<div class="v8-age'+(i===current?' current':'')+v84Treatment(id,i)+'"><img alt="'+h(st.name)+' portrait of '+h(p.name)+'" src="'+illustratedPortraits[id.stages[i]].src+'" decoding="async"><span>'+st.name+'</span><small>'+st.range+'</small>'+(i===current?'<small class="v83-current">Current</small>':'')+(approx?'<small class="v84-derived">Approx.</small>':'')+'</div>';}).join('')+'</div><p class="small muted">'+((id.intermediate||[]).length?'The teen and mature stages are adapted from the original illustrations.':'Six illustrated age portraits; resemblance is approximate.')+'</p></section>';}

  function sceneCanvas(eraId) {
    if(window.HOTWVisual) return window.HOTWVisual.scene(eraId,S&&S.place,false);
    return '<canvas class="scene" role="img" aria-label="' + (H.ERAS.some(function (x) { return x.id === eraId; }) ? 'Scene from the ' + h(eraId) + ' era' : 'Illustration') + '" data-art="scene" data-spec="' + h(JSON.stringify({ era: eraId })) + '"></canvas>';
  }
  function houseCanvas(level, name) {
    return '<canvas class="house-art" role="img" aria-label="' + h(name) + '" data-art="house" data-spec="' + h(JSON.stringify({ level: level })) + '"></canvas>';
  }
  function traitChips(list) {
    return (list || []).map(function (t) { return '<span class="chip ' + (t === 'sickly' ? 'red' : 'green') + '">' + h(H.TRAITS[t].name) + '</span>'; }).join('');
  }
  function healthBar(v) {
    return '<div class="bar' + (v < 30 ? ' low' : '') + '" role="img" aria-label="Health ' + Math.round(v) + ' of 100"><i style="width:' + Math.max(0, Math.min(100, v)) + '%"></i></div>';
  }
  function officeChips() {
    var o = '';
    if(S.politics&&S.politics.office)o+='<span class="chip gold">'+h(H.politics.officeName(S,S.politics.office))+'</span>';
    if(H.technology.governor(S))o+='<span class="chip gold">Governor of Mars</span>';
    if(S.globalPower&&S.globalPower.federation&&S.globalPower.federation.player)o+='<span class="chip gold">Federal President</span>';
    if (S.council&&H.politics.allowsFeudal(S)) o += '<span class="chip gold">' + h(H.councilName(S)) + '</span>';
    if (S.guild) o += '<span class="chip gold">' + h(H.GUILD_RANKS[S.guild.lvl].name) + ', ' + h(lc(H.TRADES[S.guild.trade].name)) + 's</span>';
    return o;
  }
  function talentList(p) {
    var out = [];
    Object.keys(p.talents || {}).forEach(function (t) {
      p.talents[t].forEach(function (id) {
        var o = null; H.TALENT_TIERS.forEach(function (T) { T.opts.forEach(function (x) { if (x.id === id) o = x; }); });
        if (o) out.push('<li><b>' + h(H.TRADES[t].name) + ' · ' + h(o.name) + ':</b> ' + h(o.text) + '</li>');
      });
    });
    return out.length ? '<h2 class="sh" style="margin-top:10px">Talents</h2><ul class="small">' + out.join('') + '</ul>' : '';
  }
  /* 0.13.0 (Living Time): the words for what is left of the year, in actions or in days (world-time.js) */
  function liv() { return !!(H.time && S && H.time.living(S)); }
  function noTime() { return H.time && S ? H.time.noneText(S) : noTime(); }
  function timeRow() {
    if (!liv()) return '';
    var on = S.phase === 'year' && S.acts > 0;
    var nd = H.time.needs ? H.time.needs(S) : null, bar = function (k, label, v, bad) { return '<div class="v16-need"><span>' + label + ' <small>' + h(H.time.needWord(k, v)) + '</small></span><div class="k7-meter' + (bad ? ' v16-bad' : '') + '"><i style="width:' + Math.round(v) + '%"></i></div></div>'; };
    return '<section class="card compact v13-time"><div class="v13-date"><b>' + h(H.time.dateText(S)) + '</b><small>' + h(S.acts + ' day' + (S.acts === 1 ? '' : 's') + ' left this year · ' + H.season(S).name.toLowerCase()) + '</small></div>' +
      (nd ? '<div class="v16-needs">' + bar('energy', 'Energy', nd.energy, nd.energy < 20) + bar('hunger', 'Hunger', nd.hunger, nd.hunger >= 60) + bar('spirits', 'Spirits', nd.spirits, nd.spirits <= 25) + '</div>' : '') +
      '<div class="v13-wait" role="group" aria-label="Let time pass"><span class="v13-label">Let pass</span>' + ['day', 'week', 'month'].map(function (k) { return '<button type="button" class="ghost small" data-a="twait" data-v="' + k + '" aria-label="Wait a ' + k + '"' + (on ? '' : ' disabled') + '>1 ' + k + '</button>'; }).join('') + '</div></section>';
  }
  function pips() {
    if (liv()) return '';
    var out = '';
    for (var i = 0; i < H.ACTS_PER_YEAR; i++) out += '<i' + (i < S.acts ? '' : ' class="off"') + '></i>';
    return '<span class="pips" aria-hidden="true">' + out + '</span>';
  }
  function standRank(st) { return { yeoman: 1, burgher: 2, gentry: 3, noble: 4 }[st] || 1; }
  function relName(k, par) { return (k.sex === 'f' ? 'daughter' : 'son'); }
  function timeline(year) {
    var ini = H.START_YEAR, fin = Math.max(H.END_YEAR, Math.ceil(year / 100) * 100), tot = fin - ini;
    var segs = H.ERAS.map(function (e, i) {
      var to = i + 1 < H.ERAS.length ? H.ERAS[i + 1].from : fin;
      return '<span class="era-' + e.id + '" style="flex:' + (to - e.from) + ';border-right:2px solid var(--line)"></span>';
    }).join('');
    var pct = Math.max(0, Math.min(100, (year - ini) / tot * 100)).toFixed(1);
    var own = !!(S && H.epoch && H.epoch.unique(S));
    return '<div class="timeline" role="img" aria-label="' + (own ? 'Timeline of the ages: your country is in ' + h(H.eraOf(S).name) : 'Timeline: it is ' + year + ', the game runs from ' + ini + ' to ' + fin) + '">' + segs + '<i style="left:calc(' + pct + '% - 2px)"></i></div>';
  }

  /* ---------- main screens ---------- */

  function perkFields() {
    var done = metaLoad().done.filter(function (id) { return H.PERKS[id]; });
    if (!done.length) return '<p class="note">Earn achievements to unlock founder perks for later houses.</p>';
    var slots = H.perkSlots(done.length);
    return '<fieldset class="field" id="perks"><legend>Founder perks (choose up to ' + slots + ')</legend><div class="opts">' + done.map(function (id) {
      var P = H.PERKS[id];
      return '<input type="checkbox" name="perk" id="pk-' + id + '" value="' + id + '"' + (sug.perks.indexOf(id) >= 0 ? ' checked' : '') + '><label for="pk-' + id + '"><b>' + h(P.name) + '</b><span>' + h(P.text) + '</span></label>'; }).join('') + '</div></fieldset>';
  }
  function startHTML() {
    return '<header class="cover"><p class="tag">A dynasty through the ages</p><h1>Heirs of the World</h1>' +
      '<p class="motto">Every dynasty begins somewhere.</p></header>' +
      sceneCanvas('landed') +
      '<main class="pad stack" style="padding-top:14px">' +
        '<p>You are sixteen, with modest savings and a rented home appropriate to your era. ' +
          'Work, learn a trade, marry, raise children and grow old. When you die, one of your children or grandchildren inherits the house, part of the gold and what you taught them. ' +
          'Choose one of sixteen starting ages, from the first kingdoms to the digital world, and play on beyond them. Every new game is a world of its own: ages arrive earlier or later than in the history books, and no two worlds are alike. Choose your own path through family, work, politics and science.</p>' +
        '<form class="form' + (sug.mode === 'daily' ? ' daily' : '') + '" id="f-start" novalidate>' +
          geoFields() +
          '<div class="two">' +
            '<div class="field"><label for="in-name">Name</label><input type="text" id="in-name" maxlength="20" autocomplete="off" value="' + h(sug.name) + '"></div>' +
            '<div class="field"><label for="in-house">House</label><input type="text" id="in-house" maxlength="24" autocomplete="off" value="' + h(sug.house) + '"></div>' +
          '</div>' +
          '<fieldset class="field"><legend>You are</legend><div class="radios">' +
            '<input type="radio" name="sex" id="in-m" value="m"' + (sug.sex === 'm' ? ' checked' : '') + '><label for="in-m">A young man</label>' +
            '<input type="radio" name="sex" id="in-f" value="f"' + (sug.sex === 'f' ? ' checked' : '') + '><label for="in-f">A young woman</label>' +
          '</div></fieldset>' +
          '<fieldset class="field"><legend>Game</legend><div class="opts">' +
            '<input type="radio" name="mode" id="md-free" value="free"' + (sug.mode === 'free' ? ' checked' : '') + '><label for="md-free"><b>Your own game</b><span>Choose the age, your origin and the difficulty.</span></label>' +
            '<input type="radio" name="mode" id="md-daily" value="daily"' + (sug.mode === 'daily' ? ' checked' : '') + '><label for="md-daily"><b>Daily challenge</b><span>Same random events for everyone today (' + today() + '). Serf, standard rules. ' + (dailyLoad().best ? 'Your best today: ' + num(dailyLoad().best) + '.' : 'Compare your prestige with friends.') + '</span></label></div></fieldset>' +
          '<fieldset class="field free-only' + (geoCountry === 'legacy' ? ' is-legacy' : '') + '" id="world-fields"><legend>World history</legend><div class="opts">' +
            '<input type="radio" name="hist" id="hi-unique" value="unique"' + (worldHistory === 'unique' ? ' checked' : '') + '><label for="hi-unique"><b>A world of its own</b><span>Ages arrive earlier or later than in the history books, and some countries lead while others lag. No two worlds are alike.</span></label>' +
            '<input type="radio" name="hist" id="hi-recorded" value="recorded"' + (worldHistory === 'recorded' ? ' checked' : '') + '><label for="hi-recorded"><b>Recorded history</b><span>Every age arrives in the year of the history books, everywhere. The game as it was before Beta 0.7.</span></label></div>' +
            '<p class="note" id="world-line" aria-live="polite">' + h(worldLine()) + '</p><button type="button" class="linkbtn" id="world-roll" data-a="worldroll"' + (ownWorld() ? '' : ' hidden') + '>Roll another world</button></fieldset>' +
          '<fieldset class="field free-only"><legend>Choose your starting age</legend><div class="opts scn-grid">' + H.SCENARIO_ORDER.map(function (id) {
            var C = H.SCENARIOS[id], parts = scnParts(C);
            return '<input type="radio" name="scn" id="sc-' + id + '" value="' + id + '"' + (sug.scenario === id ? ' checked' : '') + '><label for="sc-' + id + '"><i>' + scnYear(id) + '</i><b>' + h(parts[0]) + '</b><span>' + h(C.text) + '</span></label>'; }).join('') + '</div><p class="note scn-desc" id="scn-desc" aria-live="polite">' + h(scnDesc()) + '</p></fieldset>' +
          careerFields() +
          '<details class="fold fold-field"><summary><b>Your coat of arms</b><small>colours and symbol</small></summary><fieldset class="field"><legend>Your coat of arms</legend>' + armsPicker(sug.arms) + '</fieldset></details>' +
          '<details class="fold fold-field free-only"><summary><b>Social origin</b><small id="fs-origin">' + h(originInfo(sug.origin)[0]) + '</small></summary><fieldset class="field"><legend>Social origin</legend><div class="opts">' + H.ORIGIN_ORDER.map(function (id) {
            var O = H.ORIGINS[id];
            return '<input type="radio" name="origin" id="or-' + id + '" value="' + id + '"' + (sug.origin === id ? ' checked' : '') + '><label for="or-' + id + '"><b>' + h(originInfo(id)[0]) + '</b><span>' + h(originInfo(id)[1]) + '</span></label>'; }).join('') + '</div></fieldset></details>' +
          '<details class="fold fold-field free-only"><summary><b>Difficulty</b><small id="fs-diff">' + h((H.DIFF[sug.diff] || H.DIFF.normal).name) + '</small></summary><fieldset class="field"><legend>Difficulty</legend><div class="opts">' + H.DIFF_ORDER.map(function (id) {
            var D = H.DIFF[id];
            return '<input type="radio" name="diff" id="df-' + id + '" value="' + id + '"' + (sug.diff === id ? ' checked' : '') + '><label for="df-' + id + '"><b>' + h(D.name) + '</b><span>' + h(D.text) + '</span></label>'; }).join('') + '</div></fieldset></details>' +
          (H.time && H.time.STYLE_ORDER ? '<details class="fold fold-field free-only"><summary><b>How you play</b><small id="fs-style">' + h(H.time.STYLES[sug.style || 'strategy'].name) + '</small></summary><fieldset class="field"><legend>How you play</legend><div class="opts">' + H.time.STYLE_ORDER.map(function (id) {
            var St = H.time.STYLES[id];
            return '<input type="radio" name="style" id="st-' + id + '" value="' + id + '"' + ((sug.style || 'strategy') === id ? ' checked' : '') + '><label for="st-' + id + '"><b>' + h(St.name) + '</b><span>' + h(St.text) + (id === 'adventure' ? ' Switch the Living World AI on in the Menu for adventures.' : '') + '</span></label>'; }).join('') + '</div><p class="note">You can change it later in the Menu.</p></fieldset></details>' : '') +
          '<div class="free-only">' + perkFields() + '</div>' +
          '<div class="card" style="border-color:#a68b55;padding:12px"><p class="tag">Your legacy starts here</p><p id="dynasty-preview" aria-live="polite" style="font-weight:600">'+h(dynastyPreview())+'</p><p class="small muted">Careers unlock as the ages advance. Modern political systems are still in development.</p></div>' +
          '<p class="form-error" id="start-error" role="alert" hidden></p>' +
          '<button class="primary" type="submit">Found your dynasty</button>' +
        '</form>' +
        '<div><button class="linkbtn" type="button" data-a="reroll">Pick other names</button> <button class="linkbtn" type="button" data-a="rules">How it works</button> <button class="linkbtn" type="button" data-a="loadsheet">Load a save code</button></div>' +
        (bestScore() ? '<p class="note">Best prestige on this device: ' + num(bestScore()) + '</p>' : '') +
      '</main>';
  }

  function topHTML() {
    var e = H.eraOf(S), big = tab === 'realm';
    return '<header class="top era-' + e.id + '">' +
      '<div class="top-bar"><span>' + h(e.name) + '</span><button type="button" data-a="menu" aria-haspopup="dialog">Menu</button></div>' +
      sceneCanvas(e.id) +
      '<div class="top-main' + (big ? '' : ' slim') + '"><div class="hd"><button type="button" class="armsbtn" data-a="armsheet" aria-label="Coat of arms">' + armsSVG(S.arms, S.rank) + '</button><div><span class="yr">' + S.year + '</span> <span class="sub">Gen ' + S.gen + ' · House ' + h(S.house) + '</span></div></div>' +
      '<div class="pr">' + num(S.prestige) + ' prestige <small>#' + H.myPlace(S) + ' of ' + (S.rivals.length + 1) + '</small></div></div>' +
      '</header>';
  }

  function hintHTML() {
    var t = H.nextTip(S);
    if (!t) return '';
    var tx = t.id === 'acts' && liv() ? 'With the living calendar each deed takes its own time, from a day to half a year. Spend the days of the year as you like, let time pass, then end the year.' : t.text;
    return '<div class="hint" role="note"><p><b>Tip.</b> ' + h(tx) + '</p><button type="button" data-a="tip" data-v="' + t.id + '">Got it</button></div>';
  }
  function recentHTML() {
    var cnt = Math.min(S.n - mark, 4);
    if (cnt <= 0) return '';
    var items = S.log.slice(-cnt).map(function (l) { return '<p class="k-' + h(l.k) + '">' + h(l.t) + '</p>'; });
    /* 0.4.3: with several new entries only the latest shows; tapping it opens the rest (keeps the decisions near the top). */
    if (items.length < 2) return '<div class="recent" aria-live="polite">' + items.join('') + '</div>';
    return '<div class="recent" aria-live="polite"><details class="recent-more"><summary>' + items[items.length - 1] + '<span class="recent-count" aria-hidden="true">+' + (items.length - 1) + ' earlier</span></summary>' + items.slice(0, -1).reverse().join('') + '</details></div>';
  }

  function tradePicker() {
    var known = H.knownTrades(S);
    if (known.length < 2) return '';
    return '<section class="sec"><h2 class="sh">Your trade</h2><div class="trades" role="group" aria-label="Your trade">' +
      known.map(function (t) { return '<button type="button" data-a="trade" data-v="' + t + '" aria-pressed="' + (S.p.trade === t) + '">' + h(H.TRADES[t].name) + ' ' + (S.p.lv[t] || 0) + '</button>'; }).join('') +
      '</div></section>';
  }

  function actionRow(a) {
    var det = a.on ? a.det : (a.why || a.det);
    return '<button type="button" class="row" data-a="act" data-v="' + a.id + '"' + (a.on ? '' : ' disabled') + '>' +
      '<span class="rt"><span class="rn">' + h(a.name) + '</span><span class="rd">' + h(det) + '</span></span>' +
      '<span class="go" aria-hidden="true">' + (a.choice ? '…' : '›') + '</span></button>';
  }

  function v5Count(g) { return v5Actions.filter(function(a){return a.grp===g && a.on;}).length; }
  function v5HUD() {
    var goals=H.goalList(S), total=(S.goals||[]).length, max=H.ACTS_PER_YEAR+(S.staff&&S.staff.steward?1:0);
    return '<div class="v5-hud" aria-label="House resources">'+
      '<div class="v5-stat" title="Your family\'s private gold. Public money is separate: see Realm › State › State budget."><span class="v5-symbol coin">◉</span><span><b>'+num(S.gold)+'</b><small>Family gold</small></span></div>'+
      '<div class="v5-stat"><span class="v5-symbol">'+(H.season(S).short==='Summer'?'☀':'❄')+'</span><span><b>'+h(liv()?H.time.shortDate(S):H.season(S).short)+'</b><small>'+(liv()?'Date':'Season')+'</small></span></div>'+
      '<div class="v5-stat"><span class="v5-symbol">⌛</span><span><b>'+(liv()?S.acts+' d':S.acts+'/'+max)+'</b><small>'+(liv()?'Days left':'Actions left')+'</small></span></div>'+
      '<button class="v5-stat v5-goals" type="button" data-a="goals"><span class="v5-symbol">✦</span><span><b>'+goals.filter(function(g){return g.done;}).length+'/'+total+'</b><small>Goals</small></span><span aria-hidden="true">›</span></button></div>';
  }
  function v5Year() {
    var pv=H.yearPreview(S), p=S.p;
    return '<div class="cta"><div class="cta-in"><button class="primary" type="button" data-a="year">'+(liv()?'End the year':'Pass the year')+'<small>'+(S.acts>0?(H.time?H.time.unusedText(S,S.acts):S.acts+' unused')+' · ':'')+'<span class="'+(pv.net<0?'k-bad':'k-good')+'">'+(pv.net>=0?'+':'−')+num(Math.abs(pv.net))+' gold</span> · age '+p.age+' → '+(p.age+1)+'</small></button></div></div>';
  }
  function v5ActionArt(a) {
    var icons={work:'work',learn:'learn',rest:'rest',donate:'church',match:'heart',child:'heart',teach:'learn',destiny:'learn',wed:'heart',adopt:'heart',house:'property',land:'property',workshop:'work',relic:'standing',move:'horse',build:'property',stock:'coins',sellstock:'coins',cargo:'coins',staff:'generic',rank:'standing',guild:'standing',council:'standing',alliance:'heart',intrigue:'sword',treat:'heart',fief:'property',title:'crown',army:'sword',court:'crown',governor:'standing',campaign:'sword',war:'sword',claim:'crown',feast:'generic',tribute:'coins',patron:'standing',post:'learn',diplomacy:'heart',intel:'sword',ships:'horse',colonies:'property',bank:'coins'};
    return icons[a.id] || ({Life:'work',Family:'heart',Property:'property',Standing:'standing',Crown:'crown'}[a.grp]||'generic');
  }
  function v5Tile(a) {
    var det=a.on?a.det:(a.why||a.det), art=v5ActionArt(a);
    return '<button type="button" class="row v5-action" data-a="act" data-v="'+h(a.id)+'" data-artkind="'+art+'" style="--tile-icon:var(--i-'+art+')"'+(a.on?'':' disabled')+'>'+ 
      '<span class="v5-art" aria-hidden="true"><i></i><span>◆</span></span><span class="v5-tilebody"><span class="rn">'+h(a.name)+'</span><span class="rd">'+h(det)+'</span><span class="v5-actionfoot">'+(a.on?(H.time?H.time.label(S,a):'1 action'):'Locked')+'<span aria-hidden="true">'+(a.choice?'…':'›')+'</span></span></span></button>';
  }
  function v5ActionPanel(g) {
    var list=v5Actions.filter(function(a){return a.grp===g;}), open=list.filter(function(a){return a.on;}), locked=list.filter(function(a){return !a.on;});
    var title={Life:'Choose your next action',Family:'Family decisions',Property:'Manage your estate',Standing:'Influence and standing',Crown:'Royal decisions'}[g];
    return '<section class="sec v5-actionpanel"><h2 class="sh">'+title+'</h2><p class="v5-subline">'+open.length+' available · '+h(H.time?H.time.leftText(S):S.acts+' actions remaining this year')+'</p>'+(open.length?'<div class="v5-actiongrid">'+open.map(v5Tile).join('')+'</div>':'<div class="v5-empty">'+(S.acts<=0?(liv()?'No days left. End the year to continue.':'All actions used. Pass the year to continue.'):'No decisions available here yet.')+'</div>')+(locked.length?'<button type="button" class="ghost v5-lock" data-a="v5lock" data-v="'+g+'" aria-expanded="'+!!v5Locked[g]+'">'+(v5Locked[g]?'Hide':'Show')+' locked decisions ('+locked.length+') '+(v5Locked[g]?'−':'+')+'</button>'+(v5Locked[g]?'<div class="v5-actiongrid">'+locked.map(v5Tile).join('')+'</div>':''):'')+'</section>';
  }
  function v5PageTitle(title,sub) {return '<div class="v5-pagehead"><span class="v5-kicker">HOUSE '+h(S.house)+'</span><h2>'+title+'</h2><p>'+sub+'</p></div>';}
  function lifeHTML() {
    var p=S.p,rk=H.rankAt(S,S.rank);
    return '<main class="pad stack tight v5-life">'+
      '<section class="card compact v5-hero"><div class="person">'+portrait(p,{trade:p.trade,rank:S.rank,small:true})+
      '<div class="pbody"><span class="v5-kicker">CURRENT HEIR · GEN '+S.gen+'</span><div class="pname">'+h(p.name)+', '+p.age+'</div>'+ 
      '<div class="small muted">'+h(rk.name)+' · '+h(H.placeOf(S).name)+'</div><div class="v5-trade">'+h(H.TRADES[p.trade].name)+' · '+h(H.gradeName(p.lv[p.trade]||0))+'</div>'+ 
      '<div class="hp-row">'+healthBar(p.health)+'<span class="small">'+p.health+'</span></div>'+ 
      '<div class="chips">'+traitChips(p.traits)+(p.apt?'<span class="chip gold">Gift: '+h(H.TRADES[p.apt].name)+'</span>':'')+officeChips()+'</div></div></div><button class="v8-profile-link" data-a="dynprofile" data-v="self" type="button">Profile <span>›</span></button></section>'+ 
      (S.realm&&S.realm.war?'<div class="warbar" role="note"><b>At war.</b> '+h(H.realmWarText(S))+'</div>':'')+recentHTML()+(S.v9Last?'<button class="ghost v9-summary-link" data-a="v9last">Annual review · '+S.v9Last.year+' ›</button>':'')+tradePicker()+timeRow()+(window.HOTWAI&&window.HOTWAI.lifeRow?window.HOTWAI.lifeRow(S):'')+v5ActionPanel('Life')+hintHTML()+'</main>';
  }
  function v5Subnav(items,active) {
    return '<div class="v5-subnav" role="group" aria-label="Subsections">'+items.map(function(x){return '<button type="button" data-a="v5pane" data-v="'+x[0]+'" aria-pressed="'+(active===x[0])+'">'+x[1]+(x[2]!==undefined?' <span class="v5-count">'+x[2]+'</span>':'')+'</button>';}).join('')+'</div>';
  }
  function v5Parts(html) {
    var t=document.createElement('template');t.innerHTML=html;var main=t.content.querySelector('main');
    return Array.from(main.children).map(function(el,i){var title=el.querySelector('h2.sh,h3');return {title:title?title.textContent:'',html:el.outerHTML,first:i===0};});
  }
  function v5Sections(parts,filter) {return parts.filter(filter).map(function(p){return p.html;}).join('');}

  /* V6: presentation only; no new state fields or changes to inheritance rules. */
  function dynMembers(){
    var a=[{key:'self',p:S.p,role:'Head of house',rank:S.rank}];
    if(S.spouse)a.push({key:'spouse',p:S.spouse,role:'Spouse',rank:standRank(S.spouse.standing)});
    S.kids.forEach(function(k){a.push({key:'kid:'+k.id,p:k,role:k.sex==='f'?'Daughter':'Son',rank:S.rank,kind:'kid'});if(k.spouse)a.push({key:'inlaw:'+k.id,p:k.spouse,role:'Spouse of '+k.name,rank:standRank(k.spouse.standing)});});
    S.grand.forEach(function(k){a.push({key:'grand:'+k.id,p:k,role:(k.sex==='f'?'Granddaughter':'Grandson')+' · '+(k.parName||'family line'),rank:S.rank,kind:'grand'});});
    S.ancestors.forEach(function(k,i){a.push({key:'anc:'+i,p:Object.assign({},k,{gen:k.g}),role:'Past ruler · Gen '+k.gen,rank:k.rank,ancestor:k});});
    return a;
  }
  function dynFind(key){return dynMembers().filter(function(m){return m.key===key;})[0];}
  function dynEligible(m){return m.kind&&H.listHeirs(S).some(function(e){return e.id===m.p.id;});}
  function dynTrade(p){return p.trade||Object.keys(p.lv||{}).filter(function(t){return H.TRADES[t]&&p.lv[t]>0;}).sort(function(a,b){return p.lv[b]-p.lv[a];})[0];}
  function dynCard(m){if(!m)return '';var p=m.p,t=dynTrade(p),elig=m.kind?(dynEligible(m)?'<span class="dyn-eligible">◆ Eligible heir</span>':'<span class="dyn-excluded">Not in succession</span>'):'';
    return '<button type="button" class="dyn-person'+(m.key==='self'?' dyn-current':'')+'" data-a="dynprofile" data-v="'+h(m.key)+'">'+portrait(p,{rank:m.rank,trade:t})+'<span><b>'+h(p.name)+'</b><span class="dyn-role" style="display:block">'+h(m.role)+' · '+p.age+'</span>'+elig+'<span class="dyn-more" style="display:block">View profile ›</span></span></button>';}
  function dynGroup(title,keys){return '<section class="sec dyn-section"><h2 class="sh">'+h(title)+'</h2>'+(keys.length?'<div class="dyn-grid">'+keys.map(function(k){return dynCard(dynFind(k));}).join('')+'</div>':'<div class="dyn-empty">No members yet.</div>')+'</section>';}
  function dynHousehold(){var heirs=H.listHeirs(S);return '<div class="dyn-banner">'+armsSVG(S.arms,S.rank)+'<div style="flex:1;min-width:0"><h3>House '+h(S.house)+'</h3><p>Generation '+S.gen+' · '+h(H.placeOf(S).name)+'</p><div class="dyn-counts"><div><b>'+S.kids.length+'</b><small>Children</small></div><div><b>'+S.grand.length+'</b><small>Grandchildren</small></div><div><b>'+heirs.length+'</b><small>Eligible heirs</small></div></div></div></div>'+dynGroup('Heads of the household',S.spouse?['self','spouse']:['self'])+(!S.spouse?'<button type="button" class="row" data-a="v5pane" data-v="marriage"><span class="rt"><span class="rn">Seek a spouse</span><span class="rd">Explore available matches</span></span><span class="go">›</span></button>':'')+dynGroup('Children',S.kids.map(function(k){return 'kid:'+k.id;}))+(S.kids.some(function(k){return k.spouse;})?dynGroup('Children’s spouses',S.kids.filter(function(k){return k.spouse;}).map(function(k){return 'inlaw:'+k.id;})):'')+(S.grand.length?dynGroup('Grandchildren',S.grand.map(function(k){return 'grand:'+k.id;})):'');}
  function dynTree(){var hist=S.ancestors.map(function(k,i){return dynCard(dynFind('anc:'+i));}).join('<div class="dyn-line"></div>');var branches=S.kids.map(function(k){var kids=S.grand.filter(function(g){return g.par===k.id;});return '<div class="dyn-branch">'+dynCard(dynFind('kid:'+k.id))+(k.spouse?'<h4>Married to</h4>'+dynCard(dynFind('inlaw:'+k.id)):'')+(kids.length?'<div class="dyn-desc"><h4>Their children</h4>'+kids.map(function(g){return dynCard(dynFind('grand:'+g.id));}).join('')+'</div>':'')+'</div>';}).join('');var missing=S.grand.filter(function(g){return !S.kids.some(function(k){return k.id===g.par;});});var parents={};missing.forEach(function(g){(parents[g.par]||(parents[g.par]=[])).push(g);});Object.keys(parents).forEach(function(k){var group=parents[k];branches+='<div class="dyn-branch"><h4>'+h(group[0].parName||'Parent not recorded')+' · deceased</h4><div class="dyn-desc">'+group.map(function(g){return dynCard(dynFind('grand:'+g.id));}).join('')+'</div></div>';});return '<section class="dyn-tree"><h2 class="sh" style="text-align:center">The line of House '+h(S.house)+'</h2><p class="dyn-caption">Tap any portrait to explore their story.</p>'+(hist?'<div class="dyn-history">'+hist+'</div><div class="dyn-line"></div><p class="dyn-caption">Line of succession · not necessarily direct parentage</p>':'<p class="dyn-caption">Your story begins here.</p>')+'<div class="dyn-pair">'+dynCard(dynFind('self'))+(S.spouse?dynCard(dynFind('spouse')):'')+'</div>'+(branches?'<div class="dyn-line"></div><div class="dyn-branches">'+branches+'</div>':'<p class="dyn-caption">No descendants yet.</p>')+'</section><p class="dyn-legend">Past rulers and the current household are shown. Earlier collateral branches are not retained by the original game.</p>';}
  function dynActionChoices(m){var p=m.p;if(m.kind!=='kid')return '';var out=[];v5Actions.filter(function(a){return a.choice&&a.grp==='Family';}).forEach(function(a){var opts=a.choice.filter(function(o){if(a.id==='teach')return String(o.arg)===String(p.id);if(a.id==='destiny')return String(o.arg).split(':')[0]===String(p.id);if(a.id==='wed')return (S.offers||[]).some(function(x){return x.kid===p.id&&String(x.id)===String(o.arg);});return false;});if(opts.length)out.push('<button type="button" class="row" data-a="dynfilter" data-v="'+h(a.id+'|'+m.key)+'"'+(a.on&&opts.some(function(o){return o.on;})?'':' disabled')+'><span class="rt"><span class="rn">'+h(a.name)+'</span><span class="rd">'+h(a.on?a.det:(a.why||a.det))+'</span></span><span class="go">›</span></button>');});return out.length?'<div class="dyn-detail"><h3>Decisions</h3><div class="list" style="margin-top:7px">'+out.join('')+'</div></div>':'';}
  function dynProfile(){var m=dynFind(sheet.id);if(!m)return closeBtn();var p=m.p,t=dynTrade(p),a=m.ancestor,lv=a?(a.trade?[[a.trade,a.lv]]:[]):Object.keys(p.lv||{}).filter(function(t){return H.TRADES[t]&&(p.lv[t]>0||t===p.trade);}).map(function(t){return [t,p.lv[t]];});var rows=[['Relationship',m.role],['Age',p.age+' years'],['Born',a?a.born:S.year-p.age]];if(a){rows.push(['Died',a.died],['Gold at death',num(a.gold)],['Residence',H.PLACES[a.place]?H.PLACES[a.place].name:'Unknown']);}if(p.standing&&H.STAND[p.standing])rows.push(['Standing',H.STAND[p.standing].label]);if(p.destiny)rows.push(['Path',H.DESTINIES[p.destiny]?H.DESTINIES[p.destiny].name:p.destiny]);if(p.role&&H.ROLES[p.role])rows.push(['Office',H.ROLES[p.role].name]);if(p.spouse)rows.push(['Spouse',p.spouse.name]);if(m.kind==='kid')rows.push(['Children',S.grand.filter(function(g){return g.par===p.id;}).length]);if(m.kind)rows.push(['Succession',dynEligible(m)?'Eligible heir':'Not eligible']);return '<p class="pre">House '+h(S.house)+' · Character profile</p><div class="dyn-profile"><div class="person">'+portrait(p,{rank:m.rank,trade:t})+'<div class="pbody"><h2 id="sheet-title">'+h(p.name)+'</h2><p class="dyn-relationship">'+h(m.role)+'</p><p class="small muted">'+(t?h(H.TRADES[t].name):'No recorded trade')+'</p><div class="chips">'+traitChips(p.traits)+(p.apt&&H.TRADES[p.apt]?'<span class="chip gold">Gift: '+h(H.TRADES[p.apt].name)+'</span>':'')+'</div>'+(typeof p.health==='number'?'<div class="hp-row">'+healthBar(p.health)+'<span>'+Math.round(p.health)+'</span></div>':'')+'</div></div><dl class="kv">'+rows.map(function(r){return '<dt>'+h(r[0])+'</dt><dd>'+h(r[1])+'</dd>';}).join('')+'</dl>'+(lv.length?'<div class="dyn-detail"><h3>Trades and skills</h3><dl class="kv">'+lv.map(function(r){return '<dt>'+h(H.TRADES[r[0]].name)+'</dt><dd>Level '+r[1]+'</dd>';}).join('')+'</dl></div>':'')+((p.traits||[]).length?'<div class="dyn-detail"><h3>Traits</h3>'+p.traits.map(function(t){return '<p class="small"><b>'+h(H.TRAITS[t].name)+':</b> '+h(H.TRAITS[t].text)+'</p>';}).join('')+'</div>':'')+(m.key==='self'?talentList(p):'')+'</div>'+v8Timeline(p)+v82Wardrobe(p,m.rank,t)+dynActionChoices(m)+closeBtn();}
  function dynMatchCards(){var a=v5Actions.find(function(a){return a.id==='match';}),w=v5Actions.find(function(a){return a.id==='wed';});function cards(action,people){if(!action||!action.choice||!people.length)return '<div class="dyn-empty">No offers currently available.</div>';return people.map(function(p){var o=action.choice.find(function(o){return String(o.arg)===String(p.id);});if(!o)return '';var enabled=action.on&&o.on;return '<article class="card dyn-match"><div class="person">'+portrait(p,{rank:standRank(p.standing)})+'<div class="pbody"><h3>'+h(p.name)+', '+p.age+'</h3><p class="small muted">'+h(H.STAND[p.standing].label)+'</p><div class="chips">'+traitChips(p.traits)+'</div><p class="small">'+h(o.det)+'</p></div></div>'+(action.id==='wed'?'<p class="dyn-focus">'+h(o.name)+'</p>':'')+(o.note?'<p class="small muted">'+h(o.note)+'</p>':'')+(!enabled?'<p class="small k-bad">'+h(!action.on?(action.why||'Unavailable'):(o.why||'Unavailable'))+'</p>':'')+'<button type="button" class="primary" data-a="dynmatch" data-v="'+h(action.id+'|'+p.id)+'"'+(enabled?'':' disabled')+'>'+(action.id==='wed'?'Review proposal':'Review match')+'</button></article>';}).join('');}return '<section class="sec"><h2 class="sh">Your marriage</h2>'+(S.spouse?'<div class="dyn-grid">'+dynCard(dynFind('self'))+dynCard(dynFind('spouse'))+'</div>':cards(a,S.suitors))+'</section><section class="sec"><h2 class="sh">Marriage proposals for children</h2>'+cards(w,S.offers||[])+'</section>';}
  function dynConfirm(){var a=H.listActions(S).find(function(a){return a.id===sheet.id;});var o=a&&a.choice&&a.choice.find(function(o){return String(o.arg)===String(sheet.arg);});if(!o)return '<h2 id="sheet-title">Offer no longer available</h2>'+closeBtn();var p=(a.id==='match'?S.suitors:S.offers).find(function(p){return String(p.id)===String(o.arg);});return '<p class="pre">Marriage decision</p><h2 id="sheet-title">'+h(o.name)+'</h2><div class="card dyn-choice">'+(p?'<div class="person">'+portrait(p,{rank:standRank(p.standing)})+'<div class="pbody"><h3>'+h(p.name)+'</h3><p>'+h(o.det)+'</p><div class="chips">'+traitChips(p.traits)+'</div></div></div>':'<p>'+h(o.det)+'</p>')+'<p class="small muted">'+h(o.note||'')+'</p>'+confirmWhy(a,o)+'<button class="primary" type="button" data-a="pick" data-v="'+h(o.arg)+'"'+(a.on&&o.on?'':' disabled aria-describedby="confirm-why"')+'>Confirm '+(a.id==='match'?'courtship':'marriage')+'</button></div>'+closeBtn('Cancel');}
  function dynHeir(e,forced){var pt=e.part,p=e.person;return '<article class="heir dyn-heir"><div class="person">'+portrait(p,{rank:S.rank,trade:dynTrade(p)})+'<div class="pbody"><h3>'+h(e.name)+', '+e.age+'</h3><p class="dyn-relationship">'+h(e.kind==='kid'?(e.sex==='f'?'Daughter':'Son'):'Grandchild of '+e.parent)+'</p><div class="chips">'+traitChips(e.traits)+(e.apt?'<span class="chip gold">Gift: '+h(H.TRADES[e.apt].name)+'</span>':'')+'</div><p class="small muted">'+(e.knows.length?h(e.knows.join(', ')):'No trade learned yet')+'</p></div></div><div class="dyn-forecast"><div><small>Inherited gold</small><b>'+num(pt.gold)+'</b></div><div><small>Heriot</small><b>'+num(pt.heriot)+'</b></div><div><small>Guardian years</small><b>'+pt.tutela+'</b></div><div><small>Age at succession</small><b>'+Math.max(e.age,H.ADULT_AGE)+'</b></div></div><p class="small muted">Inherits the '+h(H.houseOf(S).short)+'.'+(pt.tutela?' Guardian cost: '+num(pt.tutor)+' gold.':'')+(pt.sibs?' Siblings retain '+num(pt.sibs)+' gold.':'')+(pt.church?' Church receives '+num(pt.church)+' gold.':'')+(e.spouse?' Spouse: '+h(e.spouse)+'.':'')+(e.kids?' Children: '+e.kids+'.':'')+(e.studying?' At the Studium.':'')+'</p>'+(forced?'<button type="button" class="primary" data-a="heir" data-v="'+e.id+'">Continue as '+h(e.name)+'</button>':'<button type="button" class="ghost" data-a="dynprofile" data-v="'+h(e.kind+':'+e.id)+'">View profile</button>')+'</article>';}
  function dynSuccession(){var w=H.WILLS[S.will],heirs=H.listHeirs(S);return '<section class="dyn-summary"><h3>Last will and testament</h3><p><b>'+h(w.name)+'</b></p><p class="small muted">'+h(w.text)+'</p><button type="button" class="ghost dyn-cardlink" data-a="will">Change the will ›</button></section><section class="sec"><h2 class="sh">Eligible heirs · '+heirs.length+'</h2><p class="small muted">Estimated inheritance if succession happened now. The final choice is made upon death.</p>'+(heirs.length?'<div class="dyn-heirs">'+heirs.map(function(e){return dynHeir(e,false);}).join('')+'</div>':'<div class="dyn-empty">No eligible heirs. Your house is at risk of ending.</div>')+'</section><button class="row" type="button" data-a="legacy"><span class="rt"><span class="rn">House legacy</span><span class="rd">Achievements and past generations</span></span><span class="go">›</span></button>';}
  function dynFamily(p){var opts=[['household','Household'],['tree','Family tree'],['marriage','Marriage'],['succession','Succession'],['actions','Actions']];return '<main class="pad stack v5-other">'+v5PageTitle('Your dynasty','Bloodline, marriages and the future of your house.')+'<nav class="dyn-nav" aria-label="Dynasty sections">'+opts.map(function(x){return '<button type="button" data-a="v5pane" data-v="'+x[0]+'" aria-pressed="'+(p===x[0])+'">'+x[1]+(x[0]==='actions'?'<span>'+v5Count('Family')+' available</span>':x[0]==='marriage'&&(S.offers||[]).length?'<span>'+S.offers.length+' proposals</span>':'')+'</button>';}).join('')+'</nav>'+(p==='tree'?dynTree():p==='marriage'?dynMatchCards():p==='succession'?dynSuccession():p==='actions'?v5ActionPanel('Family'):dynHousehold())+'</main>';}


  /* V7 presentation layer. All costs, permissions and mutations remain in H. */
  var k7ArtId=0;
  function eraAssetArt(kind){
    var homes=/^modernhome[0-5]$/.test(kind),vehicle=H.VEHICLES.find(function(v){return v.id===kind;}),prop=H.PROPS.find(function(p){return p.id===kind&&p.from;});
    if(!homes&&!vehicle&&!prop)return '';
    var z='<rect width="320" height="160" fill="#a5bec7"/><path d="M0 105L56 80 110 99 170 74 226 91 320 79V160H0Z" fill="#849d96"/><rect y="125" width="320" height="35" fill="#656d68"/><path d="M0 151H320" stroke="#ded2a6" stroke-dasharray="18 10" stroke-width="2"/>';
    function building(x,y,w,ht,col,glass){var a='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+ht+'" fill="'+col+'" stroke="#35454a" stroke-width="2"/><path d="M'+(x+w)+' '+y+'l14 -8v'+ht+'l-14 8Z" fill="#596b70"/>';for(var yy=y+10;yy<y+ht-12;yy+=14)for(var xx=x+8;xx<x+w-8;xx+=15)a+='<rect x="'+xx+'" y="'+yy+'" width="8" height="9" fill="'+(glass?'#537d99':'#f1d7a0')+'"/>';return a+'<rect x="'+(x+w/2-5)+'" y="'+(y+ht-15)+'" width="10" height="15" fill="#43555b"/>';}
    if(homes){var n=Number(kind.slice(-1));var w=65+n*25,ht=34+n*11,x=(320-w)/2,y=125-ht;z+=building(x,y,w,ht,n>3?'#d1dce0':'#c6ad91',n>3);if(n<4)z+='<path d="M'+(x-8)+' '+y+'l'+(w/2+8)+' -22 '+(w/2+8)+' 22Z" fill="#875a4f" stroke="#594542" stroke-width="2"/>';if(n>=3)z+=building(35,91,40,34,'#c7c7b9',false);}
    else if(prop){var tall=['office_block','skyscraper','tech_company'].indexOf(kind)>=0;z+=building(55,tall?50:77,82,tall?75:48,'#a5a9a7',tall)+building(145,tall?18:66,104,tall?107:59,tall?'#9fb5c5':'#bfa58c',tall);if(kind==='factory'||kind==='rail_depot')z+='<rect x="231" y="33" width="12" height="70" fill="#80594f"/><path d="M237 30q-14-14 3-19" fill="none" stroke="#d7dfdc" stroke-width="8" opacity=".8"/>';}
    else if(vehicle){if(kind==='horse'||kind==='carriage'){z+='<g fill="#80513b" stroke="#4a392e" stroke-width="3"><ellipse cx="145" cy="96" rx="39" ry="17"/><path d="M112 98L104 126M136 108L132 126M165 103L174 126M177 91L187 66 200 70 197 86 178 99" fill="none" stroke-width="8"/><path d="M110 91L94 78 87 98" fill="none"/></g>';if(kind==='carriage')z+='<rect x="24" y="79" width="66" height="33" rx="5" fill="#a18455"/><circle cx="40" cy="119" r="13" fill="#544639"/><circle cx="79" cy="119" r="13" fill="#544639"/>';}
    else if(kind==='bicycle'){z+='<g stroke="#344c54" stroke-width="4" fill="none"><circle cx="112" cy="111" r="24"/><circle cx="205" cy="111" r="24"/><path d="M112 111L141 72 169 111H112M141 72L190 72 205 111M141 72L133 62H123M190 72L187 59 199 58"/></g>';}
    else{var col=kind==='electric_car'?'#659ba2':kind==='autonomous_car'?'#c2cbd8':'#a86247';z+='<path d="M72 105L89 87 113 81 133 63H187L213 84 243 92 252 118H67Z" fill="'+col+'" stroke="#38484e" stroke-width="3"/><path d="M125 83L140 69H182L199 83Z" fill="#c4d7de"/><circle cx="109" cy="118" r="17" fill="#32383c"/><circle cx="218" cy="118" r="17" fill="#32383c"/><circle cx="109" cy="118" r="7" fill="#a6b0b4"/><circle cx="218" cy="118" r="7" fill="#a6b0b4"/>';}}
    return '<svg class="k7-art" viewBox="0 0 320 160" aria-hidden="true" style="display:block;width:100%;height:auto">'+z+'</svg>';
  }
  function k7Art(kind) {var local=S&&H.PLACE_ORDER.indexOf(kind)>=0&&H.living?H.living.place(S,kind):null;return window.HOTWVisual?window.HOTWVisual.card(kind,S?H.eraOf(S).id:'landed',local?local.population:undefined):'';}
  function k7Action(id){return v5Actions.find(function(a){return a.id===id;});}
  function k7Button(id,label,arg){var a=k7Action(id),o=arg===undefined?null:a&&a.choice&&a.choice.find(function(o){return String(o.arg)===String(arg);});if(!a||(arg!==undefined&&!o))return '';var on=a.on&&(!o||o.on),det=on?(o?o.det:a.det):(S.acts<=0?noTime():((o&&o.why)||a.why||a.det));return '<button type="button" class="primary small" data-a="'+(o?'k7confirm':'act')+'" data-v="'+h(o?id+'|'+arg:id)+'"'+(on?'':' disabled')+'>'+h(label||a.name)+'<small>'+h(det||'')+'</small></button>';}
  function k7Card(kind,name,caption,body,button,extra){return '<article class="card k7-card '+(extra||'')+'">'+k7Art(kind)+'<div class="k7-body"><span class="k7-label">'+h(caption)+'</span><h3>'+h(name)+'</h3>'+body+(button||'')+'</div></article>';}
  function k7Nav(nav,p){return v5Subnav(nav,p).replace('class="v5-subnav"','class="v5-subnav k7-nav"');}
  function k7Residence(parts){var x=H.houseOf(S),p=H.yearPreview(S),n=H.houseAt(S,S.houseLvl+1);var out=k7Card(x.art||x.id,x.name,'Current residence · '+H.placeOf(S).name,'<div class="k7-progress" aria-label="Residence tier '+(S.houseLvl+1)+' of '+H.HOUSES.length+'">'+H.HOUSES.map(function(a,i){return '<i class="'+(i<=S.houseLvl?'on':'')+'"></i>';}).join('')+'</div><div class="k7-stats"><div><b>'+x.kids+'</b><small>Children</small></div><div><b>+'+x.health+'</b><small>Health/year</small></div><div><b>'+p.cost+'</b><small>Household/year</small></div></div><p class="muted">'+h(H.placeOf(S).text)+'</p>','','k7-current');if(n)out+=k7Card(n.art||n.id,n.name,'Next upgrade','<p>+ '+(n.health-x.health)+' health/year · room for '+n.kids+' children</p><p class="muted">Requires '+h(H.rankAt(S,n.rank).name)+'</p>',k7Button('house','Upgrade residence'),'k7-current');out+='<section class="sec"><h2 class="sh">Residence progression</h2><div class="k7-grid">'+H.HOUSES.map(function(a,i){a=H.houseAt(S,i);return k7Card(a.art||a.id,a.name,i===S.houseLvl?'Current':i<S.houseLvl?'Earlier tier':'Future tier','<p class="muted">'+a.kids+' children · +'+a.health+' health/year</p>','');}).join('')+'</div></section>'+v5Sections(parts,function(p){return p.title==='Household';})+k7Button('staff','Manage household staff')+k7Button('move','Move to another town');return out;}
  function k7Buildings(){return '<section class="sec"><h2 class="sh">Estate buildings</h2><div class="k7-grid">'+H.BUILDING_ORDER.map(function(id){var b=H.BUILDINGS[id],done=S.builds&&S.builds[id];return k7Card(id,b.name,done?'Built':'Not built','<p>'+h(b.text)+'</p>',done?'':k7Button('build','Build',id));}).join('')+'</div></section><section class="sec"><h2 class="sh">Income properties</h2><div class="k7-grid">'+H.PROPS.filter(function(p){return H.propertyAvailable(S,p);}).map(function(p){var n=S.props[p.id]||0;return k7Card(p.id,p.name,n+' / '+p.max+' owned','<p class="muted">'+(n?'+ '+H.esc(S,p.rent)*n+' gold/year (base rent)':'Not owned')+'</p>',k7Button('land','Purchase',p.id));}).join('')+'</div></section>';}
  function k7Finance(parts){var p=H.yearPreview(S);return '<section class="card"><h2 class="sh">Annual balance</h2><div class="k7-fin"><div><small>Family gold</small><b>'+num(S.gold)+'</b></div><div class="'+(p.net<0?'neg':'')+'"><small>Net/year</small><b>'+(p.net>=0?'+':'−')+num(Math.abs(p.net))+'</b></div><div><small>Rents/year</small><b>+'+num(p.rent)+'</b></div><div class="neg"><small>Household/year</small><b>−'+num(p.cost)+'</b></div></div><p class="k7-panelnote">Forecast from the game engine; excludes discretionary actions and random events.</p></section>'+v5Sections(parts,function(x){return ['Yearly accounts','The bank','Holdings'].indexOf(x.title)>=0;})+k7Button('bank','Banking');}
  function k7Business(parts){var icons={grain:'❧',wool:'◉',iron:'⚒',cloth:'▧',wine:'♜',spice:'✿'};return '<section class="card"><h2 class="sh">Market prices</h2><div class="k7-market">'+Object.keys(H.GOODS).filter(function(g){return H.GOODS[g].from<=H.dy(S);}).map(function(g){var m=S.mkt[g]||1,w=H.priceWord(m);return '<div class="k7-marketitem"><span class="k7-goods">'+icons[g]+'</span><b>'+h(g.charAt(0).toUpperCase()+g.slice(1))+'</b><span class="'+(w==='cheap'?'k-good':w==='dear'?'k-bad':'muted')+'">'+h(w)+' ×'+m.toFixed(2)+'</span><div class="k7-meter"><i style="width:'+Math.min(100,m*50)+'%"></i></div></div>';}).join('')+'</div><p class="k7-panelnote">Bars compare the current price multiplier (×1 = half the scale).</p></section>'+v5Sections(parts,function(x){return ['Market','Workshop','Ships and colonies'].indexOf(x.title)>=0;})+'<section class="k7-actionlist">'+['stock','sellstock','cargo','workshop','ships','colonies'].map(function(id){return k7Button(id);}).join('')+'</section>';}
  function k7Collection(parts){return k7Card('relic','Family treasures','Heirlooms','<p class="muted">'+S.relics.length+' collected · passed to your heir</p>',k7Button('relic','Commission an heirloom'),'k7-current')+v5Sections(parts,function(x){return x.title==='Heirlooms';});}
  function k7Places(){return '<section class="sec"><h2 class="sh">Explore the towns</h2><div class="k7-places">'+H.PLACE_ORDER.map(function(id){var p=H.PLACES[id];return '<button class="row k7-place" data-a="town" data-v="'+id+'">'+k7Art(id)+'<span class="rt"><span class="rn">'+h(p.name)+(id===S.place?' · Here':'')+'</span><span class="rd">'+h(H.living.place(S,id)?H.living.kind(H.living.place(S,id))+' · '+num(H.living.place(S,id).population)+' residents':p.kind)+' · '+(id===S.place?'Your home':distanceLabel(S.place,id))+'</span></span><span class="go">›</span></button>';}).join('')+'</div></section>';}
  function k7Terrain(map,continental){return window.HOA11.terrain(map,continental);}
  function k7Transport(){var v=H.vehicleOf(S),out='<section class="card"><h2 class="sh">Dynasty transport</h2><p class="muted">Own one vehicle. It passes to your heir and reduces relocation costs. Maintenance is included in yearly accounts.</p></section>';
    if(v)out+=k7Card(v.id,v.name,'Current transport','<p>'+Math.round(v.discount*100)+'% lower relocation base cost · '+H.esc(S,v.maintenance)+' gold/year maintenance.</p>',k7Button('vehicle','Sell vehicle','sell'),'k7-current');
    out+='<section class="sec"><h2 class="sh">Available transport</h2><div class="k7-grid">'+H.VEHICLES.filter(function(x){return x.from<=H.dy(S)&&(!v||x.id!==v.id);}).map(function(x){return k7Card(x.id,x.name,'Available from '+H.whenText(S,x.from),'<p>'+Math.round(x.discount*100)+'% lower relocation base cost · '+H.esc(S,x.maintenance)+' gold/year</p>',k7Button('vehicle',v?'Trade in':'Purchase',x.id));}).join('')+'</div></section>';return out;}
  function k7Estate(p){var parts=v5Parts(estateHTML()),nav=[['residence','Residence'],['buildings','Buildings'],['transport','Transport'],['finances','Finances'],['business','Business'],['collection','Collection'],['actions','Actions',v5Count('Property')]];var content=p==='buildings'?k7Buildings():p==='transport'?k7Transport():p==='finances'?k7Finance(parts):p==='business'?k7Business(parts):p==='collection'?k7Collection(parts):p==='actions'?v5ActionPanel('Property'):k7Residence(parts);return '<main class="pad stack v5-other">'+v5PageTitle('Your Estate','Build and invest in your dynasty across the ages.')+k7Nav(nav,p)+content+'</main>';}
  function geoRealmName(){return H.geo.normalize(S.geography)?H.geo.countryName(S.geography):'Aldermere';}
  function worldReference(){
    var data=window.HOTW_MAP,m=H.world.model(S.geography);if(!data||!m)return '';
    var origin=H.geo.birthplace(S.geography),p=H.geo.current(S);
    var world='<svg viewBox="-180 -85 360 175" role="img" aria-label="World reference map" style="display:block;width:100%;background:#213b49;border-radius:8px"><path d="'+data.world+'" fill="#879783" stroke="#adbaa0" stroke-width=".5"/><circle cx="'+p.lon+'" cy="'+(-p.lat)+'" r="4" fill="#e8c473" stroke="#fff1d2" stroke-width="1"/><circle cx="'+p.lon+'" cy="'+(-p.lat)+'" r="9" stroke="#e8c473" stroke-width="1" fill="none"/></svg>';
    return '<section class="card"><h2 class="sh">World atlas</h2>'+world+'<p class="small muted">Current location: '+h(p.name)+' · birthplace: '+h(origin.name)+'. Simplified modern reference geography; not the historical political map.</p></section>';
  }
  function worldTerritoryPanel(){
    var m=H.world.model(S.geography),data=window.HOTW_MAP;if(!m||!data)return '';
    var colors={me:'#efca73',crown:'#87af94',valdrenne:'#bd8883',korvath:'#95a9d2',ostmar:'#c5a27c'};
    var rows=H.PROV_ORDER.map(function(id){return m.territories[id];});
    var minX=Math.min.apply(null,rows.map(function(t){return t.lon;}))-3,maxX=Math.max.apply(null,rows.map(function(t){return t.lon;}))+3,minY=Math.min.apply(null,rows.map(function(t){return -t.lat;}))-2,maxY=Math.max.apply(null,rows.map(function(t){return -t.lat;}))+2;
    var span=Math.max(maxX-minX,maxY-minY),rad=Math.max(.15,span*.012);
    var svg='<svg viewBox="'+minX+' '+minY+' '+(maxX-minX)+' '+(maxY-minY)+'" role="group" aria-label="Geographic territory centres" style="display:block;width:100%;max-height:360px;background:#213b49;border-radius:8px">';
    if(H.globalPower.continent(geoRealmName())!=='Europe')svg+='<path d="'+data.world+'" fill="#617a70" stroke="#a7b49e" stroke-width=".25"/>';else Object.keys(data.europe).forEach(function(k){svg+='<path d="'+data.europe[k]+'" fill="#617a70" stroke="#a7b49e" stroke-width=".08"/>';});
    rows.forEach(function(t){var ow=H.ownerOf(S,t.id);svg+='<g data-a="prov" data-v="'+h(t.id)+'" role="button" tabindex="0" aria-label="'+h(t.name)+'"><circle cx="'+t.lon+'" cy="'+(-t.lat)+'" r="'+rad*2+'" fill="transparent"/><circle cx="'+t.lon+'" cy="'+(-t.lat)+'" r="'+rad+'" fill="'+(colors[ow]||'#aaa')+'" stroke="#17282a" stroke-width="'+rad*.28+'"/></g>';});
    svg+='</svg>';
    var legend=H.KINGDOM_ORDER.map(function(k){return '<span style="display:inline-flex;align-items:center;gap:4px;margin:4px"><i style="width:10px;height:10px;border-radius:50%;background:'+colors[k]+'"></i>'+h(m.names[k])+'</span>';}).join('')+'<span style="margin:4px;color:#e8c473">● Yours</span>';
    var groups=H.KINGDOM_ORDER.map(function(k){return '<section class="card"><h3>'+h(m.names[k])+'</h3><div class="list">'+rows.filter(function(t){return t.realm===k;}).map(function(t){var ow=H.ownerOf(S,t.id);return '<button class="row" data-a="prov" data-v="'+h(t.id)+'"><span class="rt"><span class="rn">'+h(t.name)+'</span><span class="rd">'+h(ow==='me'?'Your dynasty':m.names[ow]||'Independent')+'</span></span><span class="go">›</span></button>';}).join('')+'</div></section>';}).join('');
    return '<section class="card"><h2 class="sh">Regional territories</h2>'+svg+'<div class="small">'+legend+'</div><p class="k7-panelnote">Modern reference outlines and real regional centres. Dots show simulated ownership; political boundaries, neighbours and military connections follow the alternate-history rules. Select any territory below to inspect it.</p><p class="small muted">Map: Natural Earth (public domain), simplified.</p></section>'+groups;
  }
  function governmentPanel(){
    var p=H.politics.ensure(S,false);if(!p)return '<section class="card"><p>Dynamic governments are available in real-world dynasties.</p></section>';
    var c=H.politics.home(S),R=H.politics.regimes,office=H.politics.officeName(S,p.office),sovereign=H.conquest.holder(S,p.home);
    function meter(label,v){return '<div style="margin:9px 0"><div style="display:flex;justify-content:space-between"><span>'+label+'</span><b>'+v+'/100</b></div><div class="k7-meter"><i style="width:'+v+'%"></i></div></div>';}
    var out='<section class="card"><p class="tag">Government of '+h(c.name)+'</p><h2 class="sh">'+h(R[c.regime].name)+'</h2>'+(sovereign!==p.home?'<p class="warn">Administered by '+h(sovereign)+'</p>':'')+'<p class="small muted">In power since '+c.since+' · '+(c.nextElection?'Next election '+c.nextElection:'No scheduled elections')+'</p>'+meter('Economy',c.economy)+meter('Public support',c.support)+meter('Corruption',c.corruption)+meter('Military loyalty',c.military)+meter('Instability',H.politics.instability(c))+'</section>';
    out+='<section class="card"><h2 class="sh">Your political career</h2><dl class="kv"><dt>Office</dt><dd>'+h(S.realm.king?(c.regime==='constitutional'?'Ceremonial monarch':H.titleName(S)):office)+'</dd><dt>Party</dt><dd>'+h(H.politics.parties[p.party]||'Unaffiliated')+'</dd><dt>Term ends</dt><dd>'+h(p.termEnd||'—')+'</dd><dt>Candidate</dt><dd>'+h(p.candidate?H.politics.officeName(S,p.candidate):'—')+'</dd><dt>Annual salary</dt><dd>'+H.politics.salary(S)+' gold</dd></dl>'+meter('Political popularity',p.popularity)+ (p.lastElection?'<p class="small">'+p.lastElection.year+' election: '+(p.lastElection.won?'Won':'Lost')+' · '+p.lastElection.score+'% estimated support</p>':'')+'<p class="small muted">Public office is not hereditary. Your family may continue in politics after losing an election or the crown.</p></section>';
    var ids=['polparty','polcampaign','polrun','polminister','polpolicy','polconstitution','polabdicate','polrestore'];
    var buttons=ids.map(function(id){return k7Button(id);}).join('');
    out+='<section class="card"><h2 class="sh">Political decisions</h2>'+(buttons||'<p class="muted">Political opportunities depend on the regime. A government may change in a later year, or you can pursue the crown in a feudal system.</p>')+'</section>';
    out+='<section class="card"><h2 class="sh">Governments around the world</h2><div class="list">'+Object.keys(p.countries).sort().map(function(n){var a=p.countries[n];return '<div class="row"><span class="rt"><span class="rn">'+h(n)+'</span><span class="rd">'+h(R[a.regime].name)+' · since '+a.since+(a.nextElection?' · election '+a.nextElection:'')+'</span></span></div>';}).join('')+'</div></section>';
    out+='<section class="card"><h2 class="sh">Political chronicle</h2><div class="list">'+p.history.slice(-25).reverse().map(function(a){return '<div style="padding:6px 0"><b>'+a.year+' · '+h(a.country)+'</b><p class="small muted">'+h(a.text)+'</p></div>';}).join('')+'</div></section>';
    return out;
  }
  function stateBudgetPanel(){
    var g=H.globalPower.ensure(S);if(!g)return '<section class="card"><p>Public finance is available in real-world dynasties.</p></section>';
    var b=H.globalPower.budget(S),l=H.globalPower.ledger(S,g.home),conflictCost=H.beta.conflictExpense(S);
    var out='<section class="card"><p class="tag">Public treasury · '+h(g.home)+'</p><h2 class="sh">'+num(b.treasury)+' gold</h2><dl class="kv"><dt>Public debt</dt><dd>'+num(b.debt)+'</dd><dt>Tax rate</dt><dd>'+b.tax+'%</dd><dt>Spending</dt><dd>'+h(b.spending)+'</dd><dt>Private family fortune</dt><dd>'+num(S.gold)+'</dd></dl><p class="small muted">Public and private finances are separate. Officeholders cannot transfer the treasury to their family.</p></section>';
    out+='<section class="card"><h2 class="sh">Annual budget forecast</h2><dl class="kv">'+[['Revenue',l.revenue],['Public services',-l.services],['Administration',-l.administration],['Defence',-l.defence],['Interest',-l.interest],['Political salary',-l.salary],['Conflict expenditure',-conflictCost],['Balance',l.net-conflictCost]].map(function(a){return '<dt>'+a[0]+'</dt><dd>'+ (a[1]>=0?'+':'−')+num(Math.abs(a[1]))+'</dd>';}).join('')+'</dl><p class="small muted">Deficits create debt; surpluses can repay it. Tax rates and spending affect the economy and public support.</p></section>';
    return out+'<section class="card"><h2 class="sh">Budget decisions</h2>'+(k7Button('state_tax')+k7Button('state_spend')||'<p class="muted">Only the national ruler may set the budget.</p>')+'</section>';
  }
  function internationalPanel(){
    var g=H.globalPower.ensure(S);if(!g)return '';
    var out='<section class="card"><h2 class="sh">International relations</h2><p class="muted">Build trust, sign trade agreements and peace treaties, then establish alliances. Agreements use public funds.</p>'+ (k7Button('intl_diplomacy')||'<p class="small muted">National authority is required to negotiate.</p>')+'</section>';
    var regions=['Europe','North America','South America','Africa','Asia','Oceania'];
    regions.forEach(function(region){var rows=Object.keys(g.relations).filter(function(n){return H.globalPower.continent(n)===region;}).sort();if(!rows.length)return;
      out+='<section class="card"><h2 class="sh">'+region+'</h2><div class="list">'+rows.map(function(n){var r=g.relations[n];return '<div style="padding:8px 0"><div style="display:flex;justify-content:space-between"><b>'+h(n)+'</b><span>'+r.trust+'/100</span></div><div class="k7-meter"><i style="width:'+r.trust+'%"></i></div><p class="small muted">'+( [r.trade?'Trade':'',r.treaty?'Treaty':'',r.alliance?'Alliance':''].filter(Boolean).join(' · ')||'No agreements')+'</p></div>';}).join('')+'</div></section>';
    });return out;
  }
  function federationPanel(){
    var g=H.globalPower.ensure(S);if(!g)return '<section class="card"><p>Federations are available in real-world dynasties.</p></section>';
    var f=g.federation,st=H.globalPower.status(S);
    var out='<section class="card"><h2 class="sh">'+h(f?f.name:'Found a federation')+'</h2>';
    if(!f)out+='<p>From '+h(H.whenText(S,1800))+', unite your country with at least four eligible allies (European partners for European founders). Each partner must have trade, peace and alliance agreements, trust of at least 75 and sufficient stability.</p>'+k7Button('fed_found');
    else out+='<dl class="kv"><dt>Founded</dt><dd>'+f.founded+'</dd><dt>Member states</dt><dd>'+st.members+' / '+st.total+'</dd><dt>Continents</dt><dd>'+st.continents+' / 6</dd><dt>President</dt><dd>'+h(f.player?S.p.name:'Independent federal president')+'</dd><dt>Next election</dt><dd>'+f.nextElection+'</dd><dt>Your mandate ends</dt><dd>'+h(f.termEnd||'—')+'</dd></dl><p class="small muted">'+(st.unified?'All currently simulated states have joined. Your story continues.':'Membership is voluntary; countries remain sovereign.')+'</p>'+k7Button('fed_invite')+k7Button('fed_global')+k7Button('fed_run');
    out+='</section>';if(f)out+='<section class="card"><h2 class="sh">Member states</h2><div class="list">'+f.members.map(function(n){return '<div style="padding:6px 0">'+h(n)+' <span class="small muted">'+H.globalPower.continent(n)+'</span></div>';}).join('')+'</div></section>';
    return out+'<section class="card"><h2 class="sh">International chronicle</h2>'+g.history.slice(-25).reverse().map(function(a){return '<p class="small"><b>'+a.year+'</b> · '+h(a.text)+'</p>';}).join('')+'</section>';
  }
  function technologyPanel(){
    var t=H.technology.ensure(S);H.beta.ensure(S);if(!t)return '<section class="card"><p>Research is available in real-world dynasties.</p></section>';
    var tree=H.technology.tree,done=tree.filter(function(x){return H.technology.known(t,x.id);}).length;
    var out='<section class="card"><h2 class="sh">World technology</h2><p>'+done+' / '+tree.length+' discoveries</p><div class="k7-meter"><i style="width:'+Math.round(done/tree.length*100)+'%"></i></div><p class="small muted">Scientific knowledge grows over time. Invest your own gold or, as a national leader, public funds to accelerate a discovery. Discovered technology improves related career income.</p>'+k7Button('tech_research')+k7Button('tech_public')+'</section>';
    out+='<section class="sec"><h2 class="sh">Research tree</h2><div class="k7-grid">'+tree.map(function(x){var known=H.technology.known(t,x.id),ready=H.technology.available(t,x,H.technology.frontier(S)),n=t.progress[x.id]||0;return '<article class="card"><p class="small muted">'+(known?'Discovered '+t.discovered[x.id]:ready?'Research underway':H.epoch&&H.epoch.unique(S)?'Beyond the reach of any country today':'Available from '+x.from)+'</p><h3>'+h(x.name)+'</h3><div class="k7-meter"><i style="width:'+Math.round(n/x.effort*100)+'%"></i></div><p class="small">'+n+' / '+x.effort+' research · +'+Math.round(x.bonus*100)+'% related career income</p>'+(x.requires.length?'<p class="small muted">Requires: '+h(x.requires.map(function(k){return tree.find(function(a){return a.id===k;}).name;}).join(', '))+'</p>':'')+(!known&&ready?k7Button('tech_research','Sponsor research',x.id)+k7Button('tech_public','Public research',x.id):'')+'</article>';}).join('')+'</div></section>';
    return out+'<section class="card"><h2 class="sh">Scientific chronicle</h2>'+t.history.slice(-20).reverse().map(function(a){return '<p class="small"><b>'+a.year+'</b> · '+h(a.text)+'</p>';}).join('')+'</section>';
  }
  function spacePanel(){
    var t=H.technology.ensure(S);if(!t)return '<section class="card"><p>Space exploration is available in real-world dynasties.</p></section>';
    var p=t.program,c=H.technology.colony(S),spaceArt=function(id){return window.HOTWVisual?window.HOTWVisual.space(id):'';},art=spaceArt('overview');
    var out='<section class="card"><h2 class="sh">Beyond Earth</h2>'+art+'<p class="small muted">Missions are national programmes funded from the treasury. Discoveries, funding and successful previous missions determine progression. Programmes continue across governments and generations.</p>';
    if(!p)out+='<p>Establish a national space agency from '+h(H.whenText(S,1950))+' when orbital rocketry has been discovered.</p>'+k7Button('space_agency');
    else out+=spaceArt('agency')+'<p>Agency founded '+p.founded+' · mission reliability investment '+p.safety+'/100</p>'+(p.active?'<p><b>Mission in progress</b> · expected '+p.active.end+'</p>':'')+k7Button('space_safety')+k7Button('space_mission');out+='</section>';
    out+='<section class="sec"><h2 class="sh">Mission programme</h2><p class="small muted">Illustrations depict mission concepts, not proof of completed missions.</p><div class="k7-grid hotw-space-grid">'+H.technology.missions.map(function(m){var finished=p&&p.completed[m.id],active=p&&p.active&&p.active.id===m.id;return '<article class="card k7-card hotw-space-mission">'+spaceArt(m.id)+'<div class="k7-body"><p class="small muted">'+(finished?'Completed '+finished:active?'In progress until '+p.active.end:'From '+H.whenText(S,m.from)+' · '+m.years+' years')+'</p><h3>'+h(m.name)+'</h3>'+(!finished?k7Button('space_mission','Launch',m.id):'')+'</div></article>';}).join('')+'</div></section>';
    if(p&&p.lunar){var l=p.lunar;out+='<section class="card"><h2 class="sh">Permanent lunar base</h2>'+spaceArt('lunar_base')+'<dl class="kv"><dt>Founded</dt><dd>'+l.founded+'</dd><dt>Population</dt><dd>'+l.population+' / '+l.capacity+'</dd><dt>Supplies</dt><dd>'+l.supplies+'/100</dd></dl><p class="small muted">The national agency resupplies the base automatically when funds permit.</p></section>';}
    if(c)out+='<section class="card"><h2 class="sh">Mars colony</h2>'+spaceArt('mars_colony')+'<dl class="kv"><dt>Founded</dt><dd>'+c.founded+'</dd><dt>Population</dt><dd>'+c.population+' / '+c.capacity+'</dd><dt>Supplies</dt><dd>'+c.supplies+'/100</dd><dt>Infrastructure</dt><dd>'+c.infrastructure+'</dd><dt>Governor</dt><dd>'+h(H.technology.governor(S)?S.p.name:'Independent governor')+'</dd><dt>Your mandate ends</dt><dd>'+h(c.termEnd||'—')+'</dd></dl>'+k7Button('space_govern')+k7Button('space_supply')+k7Button('space_expand')+'<p class="small muted">The colony persists beyond your mandate. Resupply to prevent population decline.</p></section>';
    return out;
  }
  function modernMilitaryPanel(){
    var b=H.beta.ensure(S),g=S.globalPower,w=H.beta.homeConflict(S);
    if(!b)return '<section class="card"><p>International conflicts require a real-world dynasty.</p></section>';
    var out='<section class="card"><h2 class="sh">National defence</h2><p class="tag">'+h(g.home)+'</p><dl class="kv"><dt>Defence posture</dt><dd>'+h(b.defence)+'</dd><dt>National status</dt><dd>'+h(w?'Conflict with '+(w.a===g.home?w.b:w.a):'At peace')+'</dd><dt>Military loyalty</dt><dd>'+H.politics.home(S).military+'/100</dd></dl><p class="small muted">Conflicts affect government expenditure, national economy and public support. Treaties and federation membership protect partners. Decisive results may lead to territorial settlements. Conflicts are simulated at national level.</p>'+k7Button('modern_defence')+k7Button('modern_conflict')+k7Button('modern_peace')+k7Button('conquest_settle')+k7Button('conquest_yield')+k7Button('conquest_rupture')+'</section>';
    out+='<section class="card"><h2 class="sh">International conflicts</h2>'+(b.conflicts.length?b.conflicts.map(function(x){return '<div style="padding:8px 0"><b>'+h(x.a)+' · '+h(x.b)+'</b><p class="small muted">Since '+x.since+' · '+x.years+' years · pressure '+x.pressure+'/100 · balance '+(x.balance||0)+' ('+h(x.a)+' / '+h(x.b)+')</p><div class="k7-meter"><i style="width:'+x.pressure+'%"></i></div></div>';}).join(''):'<p class="muted">No active modern conflicts.</p>')+'</section>';
    return out+'<section class="card"><h2 class="sh">World chronicle</h2>'+b.history.slice(-25).reverse().map(function(x){return '<p class="small"><b>'+x.year+'</b> · '+h(x.text)+'</p>';}).join('')+'</section>';
  }
  function sovereigntyPanel(){
    var q=H.conquest.ensure(S);if(!q)return '';
    var g=S.globalPower,owned=H.conquest.controlled(S),holder=H.conquest.holder(S,g.home);
    var own=!!(H.epoch&&H.epoch.unique(S)),occ=own&&holder!==g.home,war=H.beta&&H.beta.homeConflict(S),out='';
    if(occ){var hd=q.domains[g.home],odds=Math.round(H.conquest.revoltOdds(S)*100);
      out+='<section class="card"><h2 class="sh">Under the rule of '+h(holder)+'</h2><p>'+h(g.home)+' has been ruled by '+h(holder)+' since '+hd.since+'. Your family keeps its property, its trade and its titles below the crown.</p><dl class="kv"><dt>Tribute</dt><dd>'+num(H.conquest.tribute(S))+' gold a year <span class="small muted">· a head tax by rank and a quarter of what your lands yield</span></dd><dt>Closed to you</dt><dd>The crown and the offices of state</dd><dt>Independence pressure</dt><dd>'+hd.resistance+' of 95</dd></dl><div class="k7-meter" role="img" aria-label="Independence pressure '+hd.resistance+' of 95"><i style="width:'+Math.min(100,Math.round(hd.resistance/95*100))+'%"></i></div>'+
        '<h3 style="margin-top:12px">Three ways back</h3><ul class="bul small"><li><b>Peaceful campaign.</b> One a year; each adds '+H.conquest.campaignGain+' to the pressure. At 95 the country is free.</li><li><b>Armed revolt.</b> About '+odds+'% today: better when the pressure is high, when '+h(holder)+' is weak or at war, and with banners of your own. Failure is costly.</li><li><b>Time.</b> The pressure moves by itself, and the rule of '+h(holder)+' can break when it weakens.</li></ul>'+k7Button('conquest_self')+k7Button('conquest_revolt')+'</section>';}
    if(own&&war&&H.dy(S)<1900){var foe=war.a===g.home?war.b:war.a,bal=(war.a===g.home?1:-1)*(war.balance||0);
      out+='<section class="card"><h2 class="sh">At war with '+h(foe)+'</h2><p>'+(bal>=45?'You hold a decisive advantage.':bal>=15?'You hold the upper hand.':bal>-15?'Neither side has the advantage.':bal>-45?h(foe)+' holds the upper hand.':h(foe)+' holds a decisive advantage: '+h(g.home)+' can fall.')+'</p><dl class="kv"><dt>Years of war</dt><dd>'+war.years+'</dd><dt>Advantage</dt><dd>'+(bal>0?'+':'')+bal+' (decisive at 45)</dd></dl><p class="small muted">The war is decided year by year by the strength of the two states (arms, economy, public support, treasury and how advanced each is). It ends by itself after eight years at most.</p>'+k7Button('conquest_settle')+k7Button('modern_defence','Call up the country','mobilized')+k7Button('modern_peace')+k7Button('conquest_yield')+'</section>';}
    var safe=occ?0:H.conquest.safeUntil(S); /* first twenty years of a game, and the years of peace after an attack or a liberation */
    out+='<section class="card"><h2 class="sh">National sovereignty</h2><p>'+h(holder===g.home?g.home+' is sovereign':g.home+' is administered by '+holder)+'</p><p class="small muted">'+(own?'Countries rise and fall in this world. The state rules other countries, not the ruling family. Resistance can lead to independence.':'Modern territorial administration belongs to the state, not the ruling family. Resistance can lead to independence.')+'</p><dl class="kv"><dt>Controlled states</dt><dd>'+(owned.length+(holder===g.home?1:0))+' / '+Object.keys(g.budgets).length+'</dd>'+(safe>S.year?'<dt>Safe from invasion</dt><dd>until '+safe+'</dd>':'')+'</dl>'+k7Button('conquest_war')+k7Button('conquest_admin')+(occ?'':k7Button('conquest_self'))+'</section>';
    out+='<section class="card"><h2 class="sh">Administered territories</h2>'+(owned.length?owned.map(function(n){var d=q.domains[n];return '<div style="padding:8px 0"><b>'+h(n)+'</b><p class="small muted">Since '+d.since+' · autonomy '+d.autonomy+'/100 · resistance '+d.resistance+'/100</p><div class="k7-meter"><i style="width:'+d.resistance+'%"></i></div>'+k7Button('conquest_admin','Reconstruction','invest:'+n)+k7Button('conquest_admin','Grant autonomy','autonomy:'+n)+k7Button('conquest_admin','Restore independence','release:'+n)+'</div>';}).join(''):'<p class="muted">No foreign territories administered by your country.</p>')+'</section>';
    out+='<section class="card"><h2 class="sh">World sovereignty</h2>'+Object.keys(g.budgets).sort().map(function(n){var a=H.conquest.holder(S,n);return '<div style="padding:6px 0"><b>'+h(n)+'</b> <span class="small muted">'+h(a===n?'Independent':'Administered by '+a)+'</span></div>';}).join('')+'</section>';
    return out+'<section class="card"><h2 class="sh">Territorial chronicle</h2>'+q.history.slice(-25).reverse().map(function(a){return '<p class="small"><b>'+a.year+'</b> · '+h(a.text)+'</p>';}).join('')+'</section>';
  }
  function livingPanel(){
    var q=H.living.ensure(S);if(!q)return '<section class="card"><p>Dynamic demographics are available for real-world dynasties.</p></section>';
    var c=q.countries[q.home],series=q.series,max=Math.max(1,...series.map(function(x){return x.population;})),min=Math.min(...series.map(function(x){return x.population;})),span=Math.max(1,max-min),points=series.map(function(x,i){return (15+i*290/Math.max(1,series.length-1))+','+(85-(x.population-min)/span*65);}).join(' ');
    var out='<section class="card"><p class="tag">Living world · '+h(q.home)+'</p><h2 class="sh">'+num(c.population)+' residents</h2><dl class="kv"><dt>Births / year</dt><dd>'+num(c.births)+'</dd><dt>Deaths / year</dt><dd>'+num(c.deaths)+'</dd><dt>Net migration</dt><dd>'+(c.netMigration>=0?'+':'')+num(c.netMigration)+'</dd><dt>Unemployment</dt><dd>'+c.unemployment+'%</dd><dt>Health index</dt><dd>'+c.health+'/100</dd><dt>Housing pressure</dt><dd>'+c.housingPressure+'%</dd></dl><svg viewBox="0 0 320 105" style="width:100%;display:block" role="img" aria-label="Population history"><path d="M15 12V85H305" stroke="currentColor" opacity=".3" fill="none"/><polyline points="'+points+'" fill="none" stroke="#83b9cb" stroke-width="2.5"/><g fill="currentColor" font-size="9"><text x="15" y="101">'+series[0].year+'</text><text x="305" y="101" text-anchor="end">'+series[series.length-1].year+'</text></g></svg><p class="small muted">Synthetic alternate-history figures, not historical census data. 100% housing pressure means population equals housing capacity.</p>'+k7Button('living_invest')+'</section>';
    var mapped=new Set(H.geo.places(S.geography).map(function(x){return x.id;}));
    out+='<section class="card"><h2 class="sh">Regional development</h2>'+Object.values(q.places).sort(function(a,b){return b.population-a.population;}).map(function(a){return '<div style="padding:9px 0;border-bottom:1px solid #ffffff15"><b>'+h(a.name)+'</b><p class="small muted">'+H.living.kind(a)+' · '+num(a.population)+' residents · '+(mapped.has(a.id)?'Visitable':'Simulated locality')+'</p><dl class="kv"><dt>Jobs</dt><dd>'+num(a.jobs)+'</dd><dt>Unemployment</dt><dd>'+a.unemployment+'%</dd><dt>Housing capacity</dt><dd>'+num(a.housing)+'</dd><dt>Net migration</dt><dd>'+(a.netMigration>=0?'+':'')+num(a.netMigration)+'</dd></dl>'+k7Button('living_invest','Expand housing','housing:'+a.id)+k7Button('living_invest','Create jobs','jobs:'+a.id)+'</div>';}).join('')+'</section>';
    out+='<section class="card"><h2 class="sh">World population</h2><p>'+num(H.living.total(q))+' residents in '+Object.keys(q.countries).length+' simulated states</p>'+Object.keys(q.countries).sort(function(a,b){return q.countries[b].population-q.countries[a].population;}).map(function(n){var a=q.countries[n];return '<div style="padding:6px 0"><b>'+h(n)+'</b><span style="float:right">'+num(a.population)+'</span><p class="small muted">Unemployment '+a.unemployment+'% · net migration '+(a.netMigration>=0?'+':'')+num(a.netMigration)+'</p></div>';}).join('')+'</section>';
    return out+'<section class="card"><h2 class="sh">Development chronicle</h2>'+q.history.slice(-20).reverse().map(function(x){return '<p class="small"><b>'+x.year+'</b> · '+h(x.text)+'</p>';}).join('')+'</section>';
  }
  /* 0.4.3: the 14 Realm sections are grouped (4 groups); sections that belong to a later era stay visible but locked, with the reason. */
  var REALM_GROUPS = [['land', 'Land', ['map', 'atlas', 'living', 'territory']], ['state', 'State', ['sovereignty', 'government', 'budget', 'federation']], ['power', 'Power', ['standing', 'crown', 'military', 'diplomacy']], ['progress', 'Progress', ['ages', 'technology', 'space']]];
  var REALM_LOCKS = {
    federation: { from: 1800, name: 'Federations', text: 'Countries can unite with allies into a federation. It needs trade, peace and alliance agreements, high trust and stable governments.' },
    technology: { from: 1450, name: 'Technology', text: 'The first discoveries arrive with the printing press. Research then improves related careers.' },
    space: { from: 1950, name: 'Space', text: 'A national space agency can be founded once orbital rocketry has been discovered. Missions follow a few years later.' }
  };
  var realmLast = {};
  /* ---- 0.7: Ages of the world. Shows this save's own development clock: where the dynasty's country stands, what comes next, and every country by age. ---- */
  function worldCodeOf(s){var t=((s.epoch&&s.epoch.seed)>>>0).toString(36).toUpperCase();return ('000000'+t).slice(-6).replace(/(...)(...)/,'$1-$2');}
  function eraShort(d){return H.ERAS[H.eraIdx(d)];}
  function agesPanel(){
    var e=H.eraOf(S),own=!!(H.epoch&&H.epoch.unique(S)),i=H.eraIdx(H.dy(S)),next=H.ERAS[i+1];
    if(!own){
      return '<section class="card"><h2 class="sh">Ages of the world</h2><p><b>'+h(e.name)+'</b> · '+S.year+'</p><div style="margin-top:10px">'+timeline(H.dy(S))+'</div><p class="small muted" style="margin-top:6px">'+(S.geography?'This dynasty follows recorded history: every age arrives in the year of the history books, in every country alike.':'Aldermere keeps its own classic calendar.')+(next?' Next: '+h(next.name)+', '+next.from+'.':'')+'</p><p class="small muted">New games can be played in a world of its own, where ages arrive earlier or later and countries lead or lag.</p></section>';
    }
    var d=H.epoch.describe(S),home=S.epoch.home,began=H.epoch.cal(S,e.from),diff=began-e.from,rank=H.epoch.ranking(S),top=rank[0].dev,low=rank[rank.length-1].dev,spanDev=Math.max(1,top-low);
    var pace=d.recent>=1.25?'racing ahead':d.recent>=1.08?'moving quickly':d.recent>.92?'keeping a steady pace':d.recent>.75?'moving slowly':'almost standing still';
    var out='<section class="card"><h2 class="sh">Ages of the world</h2><p><b>'+h(home)+'</b> lives in <b>'+h(e.name)+'</b>.</p><div style="margin-top:10px">'+timeline(H.dy(S))+'</div>'+
      '<dl class="kv" style="margin-top:8px"><dt>This age began here</dt><dd>'+began+(e.from>1000?' · '+(diff===0?'as in the history books':Math.abs(diff)+' years '+(diff<0?'earlier':'later')+' than in the history books ('+e.from+')'):'')+'</dd>'+
      (next?'<dt>Next age</dt><dd>'+h(next.name)+' · '+h(H.whenText(S,next.from))+'</dd>':'')+
      '<dt>Place among countries</dt><dd>'+d.place+' of '+d.of+(d.place===1?' · the most advanced':d.place===d.of?' · the furthest behind':'')+'</dd>'+
      '<dt>The world lately</dt><dd>'+pace+'</dd><dt>World</dt><dd>'+worldCodeOf(S)+'</dd></dl>'+
      '<p class="small muted">This world keeps its own pace: ages arrive earlier or later than in the history books, and a prosperous country at peace advances a little faster. Fictional pacing for an alternate history.</p></section>';
    out+='<section class="card"><h2 class="sh">Countries by age</h2><p class="small muted">Most advanced first. The bar compares each country with the most and the least advanced.</p><div class="ages-list">'+rank.map(function(r,k){
      var er=eraShort(r.dev),gap=r.dev-H.dy(S);
      var ruler=H.conquest&&S.conquest?H.conquest.holder(S,r.name):r.name;
      return '<div class="ages-row'+(r.home?' is-home':'')+'"><span class="ages-n">'+(k+1)+'</span><span class="ages-c">'+h(r.name)+(r.home?' <small>(you)</small>':'')+'<small>'+h(er.short)+(r.home?'':gap===0?' · level with you':' · '+Math.abs(gap)+' years '+(gap>0?'ahead':'behind'))+(ruler!==r.name?' · ruled by '+h(ruler):'')+'</small></span><span class="ages-bar era-'+er.id+'" aria-hidden="true"><i style="width:'+Math.round(8+92*(r.dev-low)/spanDev)+'%"></i></span></div>';
    }).join('')+'</div></section>';
    var emp=H.conquest&&S.conquest?H.conquest.empires(S):[];
    out+='<section class="card"><h2 class="sh">Powers of the world</h2>'+(emp.length?'<p class="small muted">States that rule other countries today. Empires rise when a state is strong and ahead of its neighbours, and fall when it weakens.</p>'+emp.map(function(e){return '<div class="ages-emp"><b>'+h(e.ruler)+(e.ruler===home?' (you)':'')+'</b> <span class="small muted">rules '+h(e.subjects.join(', '))+'</span></div>';}).join(''):'<p class="muted">No country rules another today.</p>')+'<p class="small muted">Details and the chronicle of conquests are in Realm → State → Sovereignty.</p></section>';
    return out;
  }
  function realmLock(id) { var l = REALM_LOCKS[id]; return l && S && (id === 'technology' && H.technology && H.epoch && H.epoch.unique(S) ? H.technology.frontier(S) : H.dy(S)) < l.from ? l : null; }
  function realmLockedCard(id) {
    var l = REALM_LOCKS[id], own = !!(H.epoch && H.epoch.unique(S)), n = (own ? H.epoch.cal(S, l.from) : l.from) - S.year;
    return '<section class="card realm-locked"><h2 class="sh">' + h(l.name) + '</h2><p><b>Available from ' + H.whenText(S, l.from) + '.</b> That is ' + (own ? 'about ' : '') + n + (n === 1 ? ' year' : ' years') + ' away in your timeline.</p><p class="muted">' + h(l.text) + '</p></section>';
  }
  function realmNav(nav, active) {
    var label = {}; nav.forEach(function (x) { label[x[0]] = x[1]; });
    var cur = REALM_GROUPS.filter(function (g) { return g[2].indexOf(active) >= 0; })[0] || REALM_GROUPS[0];
    realmLast[cur[0]] = active;
    var groups = REALM_GROUPS.map(function (g) {
      var go = realmLast[g[0]] && g[2].indexOf(realmLast[g[0]]) >= 0 ? realmLast[g[0]] : g[2][0];
      return '<button type="button" data-a="v5pane" data-v="' + go + '" aria-pressed="' + (g === cur) + '">' + h(g[1]) + '</button>';
    }).join('');
    var subs = cur[2].map(function (id) {
      var lk = realmLock(id);
      return '<button type="button" class="' + (lk ? 'is-locked' : '') + '" data-a="v5pane" data-v="' + id + '" aria-pressed="' + (active === id) + '"' + (lk ? ' aria-label="' + h(label[id]) + ', available from ' + H.whenText(S, lk.from) + '"' : '') + '>' + h(label[id]) + (lk ? '<small>From ' + H.whenText(S, lk.from).replace('about ', '~') + '</small>' : '') + '</button>';
    }).join('');
    return '<div class="realm-groups" role="group" aria-label="Realm sections">' + groups + '</div><div class="v5-subnav k7-nav realm-sub" role="group" aria-label="' + h(cur[1]) + '">' + subs + '</div>';
  }
  function k7Realm(p){var parts=v5Parts(realmHTML()),nav=[['map','Settlements'],['atlas','World atlas'],['living','Living world'],['territory','Territories'],['sovereignty','Sovereignty'],['government','Government'],['budget','State budget'],['federation','Federations'],['ages','Ages of the world'],['technology','Technology'],['space','Space'],['standing','Standing'],['diplomacy','Diplomacy'],['crown','Crown'],['military','Military']];var take=function(t){return v5Sections(parts,function(x){return t.indexOf(x.title)>=0;});},actions=function(ids){return '<div class="k7-actionlist">'+ids.map(function(id){return k7Button(id);}).join('')+'</div>';},content='';if(realmLock(p))content=realmLockedCard(p);else if(p==='military'&&H.dy(S)>=1900&&S.betaWorld)content=modernMilitaryPanel()+(S.realm.war?take(['Your lands and court'])+actions(['army','war','campaign','claim']):'');else if(p==='living')content=v8Fold(livingPanel(),function(t){return t==='Regional development'?{note:foldCount('.kv','locality','localities')}:t==='World population'?{note:foldCount('div[style]','state','states')}:t==='Development chronicle'?{note:'latest 20'}:null;});else if(p==='sovereignty')content=sovereigntyPanel()||'<section class="card"><p>Available for real-world dynasties.</p></section>';else if(p==='government')content=governmentPanel();else if(p==='budget')content=stateBudgetPanel();else if(p==='federation')content=federationPanel();else if(p==='ages')content=agesPanel();else if(p==='technology')content=technologyPanel();else if(p==='space')content=spacePanel();else if(p==='diplomacy'&&H.globalPower.ensure(S))content=internationalPanel();else if(p==='atlas')content=worldReference()||'<section class="card"><p>World atlas is available in real-world dynasties.</p></section>';else if(p==='map')content='<section class="card"><h2 class="sh">'+h(H.geo.normalize(S.geography)?H.geo.countryName(S.geography)+' · Settlement map':'The kingdom of Aldermere')+'</h2>'+(H.geo.normalize(S.geography)?mapSVG():k7Terrain(mapSVG(),false))+'<p class="k7-panelnote">'+(H.geo.normalize(S.geography)?'Real relative positions and straight-line distances. Travel costs and political rules still use the original simulation.':'Tap a settlement to inspect trade and travel options. Road distances are in leagues.')+'</p></section>'+(H.geo.normalize(S.geography)?'<section class="card"><h2 class="sh">Every locality of '+h(H.geo.countryName(S.geography))+'</h2>'+countryMap()+'</section>':'')+k7Places()+v5Sections(parts,function(x){return x.title===H.eraOf(S).name;});else if(p==='territory'&&H.world.model(S.geography))content=v8Fold(worldTerritoryPanel(),function(t,i){return i>=2?{note:foldCount('[data-a="prov"]','territory','territories')}:null;})+actions(['fief','governor']);else if(p==='territory')content=H.realmActive(S)?'<section class="card"><h2 class="sh">The continent</h2>'+k7Terrain(provMapSVG(),true)+'<div class="legend small"><span><i class="p-me"></i>Yours</span><span><i class="p-crown"></i>Crown</span><span><i class="p-valdrenne"></i>Valdrenne</span><span><i class="p-korvath"></i>Korvath</span><span><i class="p-ostmar"></i>Ostmar</span></div><p class="k7-panelnote">Select a province to inspect ownership, taxes and available actions.</p></section>'+actions(['fief','governor']):'<section class="card"><h3>Territories are not yet available</h3><p class="muted">Rise to Gentry or acquire a county to unlock the continental map.</p></section>'+actions(['fief']);else if((p==='crown'||p==='military'||p==='diplomacy')&&!H.politics.allowsFeudal(S))content='<section class="card"><h2 class="sh">'+h(p==='crown'?'Constitutional powers':p==='military'?'National defence':'Foreign affairs')+'</h2><p class="muted">Feudal powers are unavailable under this regime. Use Government for political decisions; modern national military institutions remain in development.</p><button class="primary" data-a="v5pane" data-v="government">Open Government</button></section>';else if(p==='standing')content=take(['Houses of the region','Social rank','Offices'])+v5ActionPanel('Standing');else if(p==='diplomacy')content=take(['Foreign courts'])+actions(['diplomacy','intel','treat','alliance','intrigue'])||'';else if(p==='military')content=take(['Your lands and court'])+actions(['army','war','campaign','claim']);else content=take(['Your lands and court'])+v5ActionPanel('Crown');if((p==='diplomacy'||p==='military')&&!content.replace(/<[^>]+>/g,'').trim())content='<section class="card"><p class="muted">No available decisions at your current rank or era.</p></section>';return '<main class="pad stack v5-other">'+v5PageTitle('The Realm','Explore, govern and build your legacy.')+realmNav(nav,p)+content+'</main>';}
  /* 0.4.3: when a Confirm button is disabled, say why next to it */
  function confirmWhy(a,o){if(a.on&&o.on)return '';return '<p class="form-error" id="confirm-why" role="status">'+h(S.acts<=0?noTime()+'.':((o.why||a.why||'This is not available right now.')))+'</p>';}
  function k7Confirm(){var a=H.listActions(S).find(function(a){return a.id===sheet.id;}),o=a&&a.choice&&a.choice.find(function(o){return String(o.arg)===String(sheet.arg);});if(!o)return '<h2 id="sheet-title">Decision unavailable</h2>'+closeBtn();return '<h2 id="sheet-title">'+h(o.name)+'</h2><div class="card"><p>'+h(o.det)+'</p><p class="small muted">'+h(o.note||'')+'</p>'+confirmWhy(a,o)+'<button class="primary" data-a="pick" data-v="'+h(o.arg)+'"'+(a.on&&o.on?'':' disabled aria-describedby="confirm-why"')+'>Confirm · 1 action</button></div>'+closeBtn('Cancel');}

  function v5Other() {
    var p=v5Pane[tab],out='',parts,nav,title,sub,content;
    if(tab==='family') return dynFamily(p);
    if(tab==='estate') return k7Estate(p);
    if(tab==='realm') return k7Realm(p);
    if(tab==='family') {
      title='Your dynasty';sub='Bloodline, marriages and the future of your house.';
      nav=[['household','Household'],['succession','Succession'],['actions','Actions',v5Count('Family')]];
      parts=v5Parts(familyHTML());
      if(p==='actions') content=v5ActionPanel('Family');
      else if(p==='succession') content=v5Sections(parts,function(x){return x.title==='Your will';})+'<button class="row" type="button" data-a="ancestors"><span class="rt"><span class="rn">Ancestors</span><span class="rd">Explore past generations</span></span><span class="go">›</span></button><button class="row" type="button" data-a="legacy"><span class="rt"><span class="rn">Legacy and family tree</span><span class="rd">Achievements and the history of your house</span></span><span class="go">›</span></button>';
      else content=v5Sections(parts,function(x){return x.title!=='Your will';});
    } else if(tab==='estate') {
      title='Your Estate';sub='Your residence, possessions and yearly income.';
      nav=[['residence','Residence'],['finances','Finances'],['business','Business'],['actions','Actions',v5Count('Property')]];
      parts=v5Parts(estateHTML());
      if(p==='actions') content=v5ActionPanel('Property');
      else if(p==='finances') content=v5Sections(parts,function(x){return ['Yearly accounts','The bank','Holdings'].indexOf(x.title)>=0;});
      else if(p==='business') content=v5Sections(parts,function(x){return ['Market','Workshop','Ships and colonies'].indexOf(x.title)>=0;});
      else content=v5Sections(parts,function(x){return ['Yearly accounts','The bank','Holdings','Market','Workshop','Ships and colonies'].indexOf(x.title)<0;});
    } else if(tab==='realm') {
      title='The Realm';sub=S.geography?'Real-world settlements and alternate-history governments.':'Explore Aldermere and shape your place in history.';
      nav=[['map','World map'],['standing','Standing',v5Count('Standing')],['crown','Crown',v5Count('Crown')]];
      parts=v5Parts(realmHTML());
      if(p==='standing') content=v5ActionPanel('Standing')+v5Sections(parts,function(x){return ['Houses of the region','Social rank','Offices'].indexOf(x.title)>=0;});
      else if(p==='crown') content=v5ActionPanel('Crown')+v5Sections(parts,function(x){return ['Your lands and court','Foreign courts'].indexOf(x.title)>=0;});
      else content=v5Sections(parts,function(x){return ['Houses of the region','Social rank','Offices','Your lands and court','Foreign courts'].indexOf(x.title)<0;});
    } else {
      title='The Chronicle';sub='The story your descendants will inherit.';
      nav=[['history','History'],['legacy','Legacy']];
      if(p==='legacy') content='<button class="row" type="button" data-a="book"><span class="rt"><span class="rn">Book of the House</span><span class="rd">Read the story so far</span></span><span class="go">›</span></button><button class="row" type="button" data-a="legacy"><span class="rt"><span class="rn">Legacy & achievements</span><span class="rd">Milestones and family tree</span></span><span class="go">›</span></button><button class="row" type="button" data-a="ancestors"><span class="rt"><span class="rn">Ancestors</span><span class="rd">Past generations</span></span><span class="go">›</span></button>';
      else content=v9Chronicle();
    }
    return '<main class="pad stack v5-other">'+v5PageTitle(title,sub)+v5Subnav(nav,p)+(content||'<div class="v5-empty">Nothing here yet.</div>')+'</main>';
  }

  function kidHTML(k, kind) {
    var d = k.destiny ? { abbey: 'At the abbey', army: 'In the army', wed: 'Married abroad', studium: k.studyEnd ? 'At the Studium until 17' : 'Studied at the Studium' }[k.destiny] : '';
    if (k.role) d = (d ? d + ' · ' : '') + (k.role === 'page' ? 'Page at a great court' : 'Your ' + lc(H.ROLES[k.role].name));
    if (k.resent) d = (d ? d + ' · ' : '') + 'Holds a grudge';
    var knows = Object.keys(k.lv).filter(function (t) { return k.lv[t] > 0; }).map(function (t) { return lc(H.TRADES[t].name) + ' ' + k.lv[t]; });
    var sub = kind === 'grand' ? 'Grandchild of ' + h(k.parName || 'your line') : k.age < H.ADULT_AGE ? 'Child' : 'Adult child';
    return '<div class="kid">' + portrait(k, { small: true, rank: S.rank, trade: k.destiny === 'army' || k.role === 'general' ? 'soldier' : k.destiny === 'abbey' || k.role === 'chaplain' ? 'cleric' : null }) +
      '<div class="pbody"><div><b>' + h(k.name) + '</b>, ' + k.age + ' <span class="muted small">' + sub + '</span></div>' +
      '<div class="chips">' + traitChips(k.traits) + (k.apt ? '<span class="chip gold">Gift: ' + h(H.TRADES[k.apt].name) + '</span>' : '') + (d ? '<span class="chip">' + d + '</span>' : '') + '</div>' +
      '<div class="small muted">' + (knows.length ? 'Knows: ' + knows.join(', ') : 'No trade learned yet') + (k.spouse ? ' · married to ' + h(k.spouse.name) : '') + '</div></div></div>';
  }

  function familyHTML() {
    var p = S.p, w = H.WILLS[S.will];
    var out = '<main class="pad stack" style="padding-top:14px">';
    out += '<section class="card"><div class="person">' + portrait(p, { trade: p.trade, rank: S.rank }) +
      '<div class="pbody"><div class="pname">' + h(p.name) + '</div><div class="small muted">Age ' + p.age + ' · generation ' + S.gen + '</div>' +
      '<div class="chips">' + traitChips(p.traits) + '</div></div></div>' +
      (p.traits.length ? '<ul class="small" style="margin-top:8px">' + p.traits.map(function (t) { return '<li><b>' + h(H.TRAITS[t].name) + ':</b> ' + h(H.TRAITS[t].text) + '</li>'; }).join('') + '</ul>' : '') + talentList(p) +
      '<dl class="kv" style="margin-top:8px">' + H.TRADE_ORDER.filter(function (t) { return (p.lv[t] || 0) > 0 || t === p.trade; }).map(function (t) {
        return '<dt>' + h(H.TRADES[t].name) + '</dt><dd>Level ' + (p.lv[t] || 0) + ' · ' + H.gradeName(p.lv[t] || 0) + '</dd>'; }).join('') + '</dl></section>';
    if (S.spouse) {
      var sp = S.spouse;
      out += '<section class="card"><h2 class="sh">Spouse</h2><div class="person" style="margin-top:6px">' + portrait(sp, { rank: standRank(sp.standing) }) +
        '<div class="pbody"><div class="pname">' + h(sp.name) + '</div><div class="small muted">Age ' + sp.age + (sp.standing ? ' · ' + h(H.STAND[sp.standing].label) : '') + '</div>' +
        '<div class="chips">' + traitChips(sp.traits) + '</div></div></div></section>';
    } else {
      out += '<section class="card"><h2 class="sh">Unmarried</h2><p class="small muted" style="margin-top:4px">Three families have put forward suitors this year. Use “Seek a match” in Family → Actions to court one of them.</p></section>';
    }
    out += '<section class="card"><h2 class="sh">Children (' + S.kids.length + ')</h2>' +
      (S.kids.length ? '<div style="margin-top:8px">' + S.kids.map(function (k) { return kidHTML(k, 'kid'); }).join('') + '</div>' : '<p class="small muted" style="margin-top:4px">No children yet.</p>') + '</section>';
    if (S.grand.length) out += '<section class="card"><h2 class="sh">Grandchildren (' + S.grand.length + ')</h2><div style="margin-top:8px">' + S.grand.map(function (k) { return kidHTML(k, 'grand'); }).join('') + '</div></section>';
    out += '<section class="card"><h2 class="sh">Your will</h2><p style="margin-top:4px"><b>' + h(w.name) + '</b></p><p class="small muted">' + h(w.text) + '</p>' +
      '<button type="button" class="ghost" style="margin-top:8px" data-a="will">Change the will</button></section></main>';
    return out;
  }

  function estateHTML() {
    var h0 = H.houseOf(S), pl = H.placeOf(S), pv = H.yearPreview(S);
    var out = '<main class="pad stack" style="padding-top:14px">';
    out += '<section class="card">' + (h0.art?eraAssetArt(h0.art):houseCanvas(S.houseLvl, h0.name)) + '<h3 style="margin-top:8px">' + h(h0.name) + ' in ' + h(pl.name) + '</h3>' +
      '<p class="small muted">' + h(pl.kind) + '. ' + h(pl.text) + '</p>' +
      '<dl class="kv" style="margin-top:8px"><dt>Room for</dt><dd>' + h0.kids + ' children</dd><dt>Health each year</dt><dd>' + (h0.health >= 0 ? '+' : '') + h0.health + '</dd>' +
      '<dt>Prices here</dt><dd>×' + pl.prices.toFixed(2) + '</dd><dt>Household cost</dt><dd>' + pv.cost + ' gold a year</dd></dl></section>';
    out += '<section class="card"><h2 class="sh">Yearly accounts</h2><dl class="kv" style="margin-top:6px">' +
      '<dt>Rents</dt><dd>+' + pv.rent + ' gold</dd>' + (S.workshop ? '<dt>Workshop</dt><dd>+' + pv.shop + ' gold</dd>' : '') +
      (pv.civic ? '<dt>Council stipend</dt><dd>+' + pv.civic + ' gold</dd>' : '') + (pv.ally ? '<dt>Allied houses</dt><dd>+' + pv.ally + ' gold</dd>' : '') +
      (H.realmNet(S) ? '<dt>Counties, army and court</dt><dd class="' + (H.realmNet(S) < 0 ? 'k-bad' : 'k-good') + '">' + (H.realmNet(S) >= 0 ? '+' : '−') + Math.abs(H.realmNet(S)) + ' gold</dd>' : '') +
      (function(){var tr=H.conquest&&H.conquest.tribute?H.conquest.tribute(S):0,x=H.extraNet(S)+tr;return (x ? '<dt>Colonies, treaties and bank</dt><dd class="' + (x < 0 ? 'k-bad' : 'k-good') + '">' + (x >= 0 ? '+' : '−') + Math.abs(x) + ' gold</dd>' : '')+(tr?'<dt>Tribute to '+h(H.conquest.holder(S,S.globalPower.home))+'</dt><dd class="k-bad">−'+num(tr)+' gold</dd>':'');})() +
      (H.vehicleOf(S)?'<dt>Transport maintenance (included below)</dt><dd>−'+H.esc(S,H.vehicleOf(S).maintenance)+' gold</dd>':'') + '<dt>Household and dues</dt><dd>−' + pv.cost + ' gold</dd><dt>Net</dt><dd class="' + (pv.net < 0 ? 'k-bad' : 'k-good') + '">' + (pv.net >= 0 ? '+' : '−') + Math.abs(pv.net) + ' gold</dd></dl>' +
      (S.dispute > 0 ? '<p class="small k-bad" style="margin-top:6px">A quarrel over the last will still divides the family.</p>' : '') + '</section>';
    out += ventureCards();
    out += '<section class="card"><h2 class="sh">Buildings</h2>' + (H.BUILDING_ORDER.some(function (id) { return S.builds && S.builds[id]; }) ? '<dl class="kv" style="margin-top:6px">' + H.BUILDING_ORDER.filter(function (id) { return S.builds && S.builds[id]; }).map(function (id) { return '<dt>' + h(H.BUILDINGS[id].name) + '</dt><dd class="small">' + h(H.BUILDINGS[id].text) + '</dd>'; }).join('') + '</dl>' : '<p class="small muted" style="margin-top:4px">None yet. Build in Estate → Actions once you are a burgher.</p>') + '</section>';
    out += '<section class="card"><h2 class="sh">Market</h2><dl class="kv" style="margin-top:6px">' + Object.keys(H.GOODS).filter(function (g) { return H.GOODS[g].from <= H.dy(S); }).map(function (g) {
      var m = S.mkt[g] || 1, w = H.priceWord(m); return '<dt>' + h(H.GOODS[g].name.charAt(0).toUpperCase() + H.GOODS[g].name.slice(1)) + '</dt><dd class="' + (w === 'cheap' ? 'k-good' : w === 'dear' ? 'k-bad' : '') + '">' + w + ' · ×' + m.toFixed(2) + '</dd>'; }).join('') + '</dl>' +
      ((S.stock || []).length ? '<h3 style="margin-top:10px;font-size:0.95rem">Warehouse</h3><dl class="kv">' + S.stock.map(function (it) { return '<dt>' + h(H.GOODS[it.g].name) + '</dt><dd>cost ' + it.cost + ' · sells for ' + H.stockValue(S, it) + ' here</dd>'; }).join('') + '</dl>' : '') +
      '<p class="small muted" style="margin-top:6px">Buy cheap goods in Estate → Actions, store them, and sell when they are dear or wanted. Cheap goods also make cargo hauls pay more.</p></section>';
    out += '<section class="card"><h2 class="sh">Household</h2><dl class="kv" style="margin-top:6px">' + H.STAFF_ORDER.map(function (id) {
      var T = H.STAFF[id]; return '<dt>' + h(T.name) + '</dt><dd>' + (S.staff && S.staff[id] ? 'Employed · −' + H.esc(S, T.wage) + ' gold a year' : 'None') + '</dd>'; }).join('') + '</dl>' +
      '<p class="small muted" style="margin-top:6px">Hire servants in Estate → Actions. A steward gives one more action every year.</p></section>';
    out += '<section class="card"><h2 class="sh">Holdings</h2><dl class="kv" style="margin-top:6px">' + H.PROPS.filter(function(P){return H.propertyAvailable(S,P)||(S.props[P.id]||0)>0;}).map(function (P) {
      var n = S.props[P.id] || 0; return '<dt>' + h(P.name) + '</dt><dd>' + n + (n ? ' · +' + H.esc(S, P.rent) * n + ' gold a year' : '') + '</dd>'; }).join('') + '</dl>' +
      '<p class="small muted" style="margin-top:6px">Rents are paid every year and pass to your heir.</p></section>';
    out += '<section class="card"><h2 class="sh">Workshop</h2>' + (S.workshop
      ? '<p style="margin-top:4px"><b>' + h(H.TRADES[S.workshop.trade].name) + '\'s workshop</b> · ' + S.workshop.apprentices + ' of 3 apprentices · +' + pv.shop + ' gold a year</p><p class="small muted">Apprentices leave when you die. Your heir has to hire new ones.</p>'
      : '<p class="small muted" style="margin-top:4px">You have no workshop. A master of any trade, with Burgher rank, can open one.</p>') + '</section>';
    out += '<section class="card"><h2 class="sh">Heirlooms</h2>' + (S.relics.length ? '<div style="margin-top:6px">' + S.relics.map(function (rl) {
      var R = H.RELICS[rl.id], t = H.relicTier(S, rl.id);
      return '<div class="relic"><div><b>' + h(R.name) + '</b><div class="small muted">' + h(R.text) + '</div></div><span class="tier">Tier ' + t + '</span></div>';
    }).join('<div class="sep" style="margin:8px 0"></div>') + '</div>' : '<p class="small muted" style="margin-top:4px">None yet. Heirlooms always pass to your heir and grow stronger every three generations.</p>') + '</section></main>';
    return out;
  }

  function geographicMap(){
    var ps=H.geo.plot(S.geography),out='<svg class="kmap" viewBox="0 0 320 220" role="group" aria-label="Settlement locations using real coordinates" style="background:#293e32;border-radius:10px">';
    for(var x=20;x<320;x+=40)out+='<path d="M'+x+' 0V220" stroke="#607367" stroke-width=".5" opacity=".45"/>';
    for(var y=20;y<220;y+=40)out+='<path d="M0 '+y+'H320" stroke="#607367" stroke-width=".5" opacity=".45"/>';
    var me=ps.find(function(p){return p.slot===S.place;});
    ps.forEach(function(p){if(me&&p.slot!==me.slot)out+='<path d="M'+me.x+' '+me.y+'L'+p.x+' '+p.y+'" stroke="#c6a76c" stroke-dasharray="3 4" fill="none" opacity=".85"/>';});
    /* 0.4.3: label placement tries several positions around each marker and avoids other labels and markers. */
    var anyNudged=ps.some(function(p){return p.nudged;});
    var placed=anyNudged?[{l:4,r:176,t:205,b:218}]:[],marks=ps.map(function(p){return {l:p.x-6.5,r:p.x+6.5,t:p.y-6.5,b:p.y+6.5};});
    function lhit(a,b){return a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;}
    function lplace(p){var w=p.name.length*5+6,c=[[0,15],[0,-9],[w/2+9,3],[-w/2-9,3],[0,28],[0,-22],[w/2+9,17],[-w/2-9,17],[w/2+9,-11],[-w/2-9,-11],[0,41],[0,-35],[w/2+9,31],[-w/2-9,31],[w/2+9,-25],[-w/2-9,-25],[w/2+22,3],[-w/2-22,3]],best=null;
      for(var i=0;i<c.length;i++){var lx=Math.max(w/2+2,Math.min(318-w/2,p.x+c[i][0])),ly=Math.max(12,Math.min(214,p.y+c[i][1])),box={l:lx-w/2,r:lx+w/2,t:ly-9,b:ly+3},n=0;
        placed.forEach(function(q){if(lhit(box,q))n+=2;});marks.forEach(function(m){if(lhit(box,m))n+=1;});
        if(!best||n<best.n)best={x:lx,y:ly,n:n,box:box};if(!n)break;}
      placed.push(best.box);return best;}
    ps.slice().sort(function(a,b){return (me&&b.slot===me.slot)-(me&&a.slot===me.slot)||a.y-b.y;}).forEach(function(p){var pl=lplace(p),lx=pl.x,ly=pl.y,far=Math.abs(lx-p.x)+Math.abs(ly-4-p.y)>20;
      out+='<g data-a="town" data-v="'+h(p.slot)+'" role="button" tabindex="0" aria-label="'+h(p.name)+'"><circle cx="'+p.x+'" cy="'+p.y+'" r="14" fill="transparent"/>'+(far?'<path d="M'+p.x+' '+p.y+'L'+lx+' '+(ly-4)+'" stroke="#8c9a83" stroke-width=".6"/>':'')+'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+(p.slot===S.place?6:4)+'" fill="'+(p.slot===S.place?'#f0c66b':'#d8dcc2')+'" stroke="#17281d" stroke-width="1.5"/><text x="'+lx+'" y="'+ly+'" fill="#fff1d2" font-size="9" text-anchor="middle" paint-order="stroke" stroke="#293e32" stroke-width="2.4">'+h(p.name)+'</text></g>';});
    if(anyNudged)out+='<text x="6" y="214" font-size="7" fill="#b8c4b0">Very close places are drawn slightly apart.</text>';
    out+='<g transform="translate(297 19)" fill="#e1cfa0"><text x="0" y="-3" text-anchor="middle" font-size="9">N</text><path d="M0 0L-4 12L0 9L4 12Z"/></g></svg>';
    return out;
  }
  /* ---- 0.6: country map. Every locality of the country, with zoom, pan and clustering. Display only. ---- */
  var cmap={z:1,cx:160,cy:120,country:null};
  var CMAP_Z=[1,2,4,8,16,32,64];
  function cmapPoints(){
    var g=H.geo.normalize(S.geography),act=H.geo.places(g),all=H.geo.list(g.country).slice();
    act.forEach(function(p){if(!all.some(function(x){return x.id===p.id;}))all.push(p);});
    var lat0=all.reduce(function(n,p){return n+p.lat;},0)/all.length,cos=Math.cos(lat0*Math.PI/180);
    var xs=all.map(function(p){return p.lon*cos;}),ys=all.map(function(p){return p.lat;});
    var loX=Math.min.apply(null,xs),hiX=Math.max.apply(null,xs),loY=Math.min.apply(null,ys),hiY=Math.max.apply(null,ys);
    var scale=Math.min(284/Math.max(.001,hiX-loX),204/Math.max(.001,hiY-loY));
    return all.map(function(p,i){var a=act.find(function(x){return x.id===p.id;});return {p:p,active:!!a,here:!!a&&a.slot===S.place,bx:160+(xs[i]-(loX+hiX)/2)*scale,by:120-(ys[i]-(loY+hiY)/2)*scale};});
  }
  function cmapClamp(){var half=160/cmap.z,halfY=120/cmap.z;cmap.cx=Math.max(half,Math.min(320-half,cmap.cx));cmap.cy=Math.max(halfY,Math.min(240-halfY,cmap.cy));}
  function cmapClusters(){
    var z=cmap.z,pts=cmapPoints().map(function(q){q.x=(q.bx-cmap.cx)*z+160;q.y=(q.by-cmap.cy)*z+120;return q;});
    var rank={highcrest:3,merrowport:2,stonebridge:1,hollowford:0};
    pts.sort(function(a,b){return (b.here-a.here)||(b.active-a.active)||(rank[b.p.slot]-rank[a.p.slot])||(a.p.id<b.p.id?-1:1);});
    var cl=[],vis=pts.filter(function(q){return !(q.x<-10||q.x>330||q.y<-10||q.y>250);});
    /* known places first. Very close ones (a suburb and its city) are drawn slightly apart so each can be tapped; zooming in shows the real layout */
    var act=vis.filter(function(q){return q.active;}).map(function(q){return {x:q.x,y:q.y,bx:q.bx,by:q.by,active:true,here:q.here,items:[q]};});
    for(var it=0;it<40;it++){var moved=false;for(var i=0;i<act.length;i++)for(var j=i+1;j<act.length;j++){var dx=act[j].x-act[i].x,dy=act[j].y-act[i].y,d=Math.sqrt(dx*dx+dy*dy);if(d>=17.99)continue;if(d<.001){dx=Math.cos(i*2+j);dy=Math.sin(i*2+j);d=1;}var push=(18-d)/2+.05;act[i].x-=dx/d*push;act[i].y-=dy/d*push;act[j].x+=dx/d*push;act[j].y+=dy/d*push;moved=true;}
      act.forEach(function(c){c.x=Math.max(10,Math.min(310,c.x));c.y=Math.max(12,Math.min(228,c.y));});if(!moved)break;}
    /* the "+n" badge of a known place sits on the side away from the nearest other known place */
    act.forEach(function(c){var near=null,nd=1e9;act.forEach(function(o){if(o===c)return;var d=Math.hypot(o.x-c.x,o.y-c.y);if(d<nd){nd=d;near=o;}});
      var ux=.75,uy=-.66;if(near&&nd<40){ux=(c.x-near.x)/Math.max(.001,nd);uy=(c.y-near.y)/Math.max(.001,nd);}
      c.badge={x:Math.max(8,Math.min(312,c.x+ux*12)),y:Math.max(8,Math.min(232,c.y+uy*12))};cl.push(c);});
    vis.forEach(function(q){
      if(q.active)return;
      var hit=cl.find(function(c){var dx=c.x-q.x,dy=c.y-q.y;if(c.active)return dx*dx+dy*dy<15*15||Math.hypot(c.badge.x-q.x,c.badge.y-q.y)<15;return dx*dx+dy*dy<19*19;});
      if(hit)hit.items.push(q);else cl.push({x:q.x,y:q.y,bx:q.bx,by:q.by,active:false,here:false,items:[q]});
    });
    return cl;
  }
  function countryMap(){
    var g=H.geo.normalize(S.geography);if(cmap.country!==g.country+'|'+S.seed){cmap={z:1,cx:160,cy:120,country:g.country+'|'+S.seed};}
    cmapClamp();var cl=cmapClusters(),total=H.geo.list(g.country).length,zi=CMAP_Z.indexOf(cmap.z),maxed=zi===CMAP_Z.length-1;
    var out='<svg class="kmap cmap" viewBox="0 0 320 240" role="group" aria-label="Map of every locality in '+h(H.geo.countryName(g))+'" style="background:#293e32;border-radius:10px">';
    for(var x=20;x<320;x+=40)out+='<path d="M'+x+' 0V240" stroke="#607367" stroke-width=".5" opacity=".45"/>';
    for(var y=20;y<240;y+=40)out+='<path d="M0 '+y+'H320" stroke="#607367" stroke-width=".5" opacity=".45"/>';
    var placed=[],marks=cl.map(function(c){return c.items.length>1&&!c.active?{l:c.x-9,r:c.x+9,t:c.y-9,b:c.y+9}:{l:c.x-6,r:c.x+6,t:c.y-6,b:c.y+6};});
    cl.forEach(function(c){if(c.active&&c.items.length>1)placed.push({l:c.badge.x-7,r:c.badge.x+7,t:c.badge.y-7,b:c.badge.y+7});});
    function lhit(a,b){return a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;}
    function label(c,name,must){var w=name.length*(must?5:4.6)+6,cand=[[0,15],[0,-9],[w/2+9,3],[-w/2-9,3],[0,26],[0,-20],[-w/2-9,14],[w/2+9,14],[-w/2-9,-9],[0,37],[0,-31]],best=null;
      for(var i=0;i<cand.length;i++){var lx=Math.max(w/2+2,Math.min(318-w/2,c.x+cand[i][0])),ly=Math.max(11,Math.min(236,c.y+cand[i][1])),box={l:lx-w/2,r:lx+w/2,t:ly-8,b:ly+3},n=0;
        placed.forEach(function(q){if(lhit(box,q))n+=2;});marks.forEach(function(m){if(m!==marks[cl.indexOf(c)]&&lhit(box,m))n+=1;});
        if(!best||n<best.n)best={x:lx,y:ly,n:n,box:box};if(!n)break;}
      if(best.n&&!must)return '';placed.push(best.box);
      return '<text x="'+best.x.toFixed(1)+'" y="'+best.y.toFixed(1)+'" fill="'+(must?'#fff1d2':'#d5dcc8')+'" font-size="'+(must?8.5:7.5)+'" text-anchor="middle" paint-order="stroke" stroke="#293e32" stroke-width="2.2">'+h(name)+'</text>';}
    var body='';
    cl.forEach(function(c){
      var first=c.items[0],n=c.items.length,cx=c.x.toFixed(1),cy=c.y.toFixed(1);
      if(c.active){
        body+='<g data-a="town" data-v="'+h(first.p.slot)+'" role="button" tabindex="0" aria-label="'+h(first.p.name+(c.here?', you are here':', one of your known places'))+'"><circle cx="'+cx+'" cy="'+cy+'" r="13" fill="transparent"/><circle cx="'+cx+'" cy="'+cy+'" r="'+(c.here?6:4.5)+'" fill="'+(c.here?'#f0c66b':'#d8dcc2')+'" stroke="#17281d" stroke-width="1.5"/>'+label(c,first.p.name,true)+'</g>';
        if(n>1)body+='<g data-a="cmapz" data-v="'+c.bx.toFixed(2)+','+c.by.toFixed(2)+'" role="button" tabindex="0" aria-label="'+(n-1)+' more localities near '+h(first.p.name)+(maxed?', list them':', zoom in')+'"><circle cx="'+c.badge.x.toFixed(1)+'" cy="'+c.badge.y.toFixed(1)+'" r="6.5" fill="#3d5a48" stroke="#c6a76c" stroke-width="1"/><text x="'+c.badge.x.toFixed(1)+'" y="'+(c.badge.y+2.6).toFixed(1)+'" font-size="7" fill="#fff1d2" text-anchor="middle">+'+(n-1)+'</text></g>';
      }else if(n>1){
        body+='<g data-a="cmapz" data-v="'+c.bx.toFixed(2)+','+c.by.toFixed(2)+'" role="button" tabindex="0" aria-label="'+n+' localities'+(maxed?', list them':', zoom in')+'"><circle cx="'+cx+'" cy="'+cy+'" r="13" fill="transparent"/><circle cx="'+cx+'" cy="'+cy+'" r="8" fill="#3d5a48" stroke="#c6a76c" stroke-width="1.2"/><text x="'+cx+'" y="'+(c.y+2.8).toFixed(1)+'" font-size="8" fill="#fff1d2" text-anchor="middle">'+n+'</text></g>';
      }else{
        var big=first.p.slot==='highcrest'||first.p.slot==='merrowport';
        body+='<g data-a="loc" data-v="'+h(first.p.id)+'" role="button" tabindex="0" aria-label="'+h(first.p.name+', '+H.geo.kindLabel(g,first.p).toLowerCase())+'"><circle cx="'+cx+'" cy="'+cy+'" r="11" fill="transparent"/><circle cx="'+cx+'" cy="'+cy+'" r="'+(big?3.4:2.6)+'" fill="#9fb6a2" stroke="#17281d" stroke-width="1"/>'+label(c,first.p.name,false)+'</g>';
      }
    });
    out+=body+'<g transform="translate(303 17)" fill="#e1cfa0"><text x="0" y="-3" text-anchor="middle" font-size="9">N</text><path d="M0 0L-4 12L0 9L4 12Z"/></g></svg>';
    var b=function(v,l,aria,off){return '<button type="button" class="ghost small" data-a="cmap" data-v="'+v+'" aria-label="'+aria+'"'+(off?' disabled':'')+'>'+l+'</button>';};
    out+='<div class="cmap-ctl" role="group" aria-label="Map controls">'+b('in','+','Zoom in',maxed)+b('out','−','Zoom out',zi===0)+b('l','◀','Move west',zi===0)+b('u','▲','Move north',zi===0)+b('d','▼','Move south',zi===0)+b('r','▶','Move east',zi===0)+b('reset','Whole country','Show the whole country',zi===0)+'</div>';
    out+='<p class="k7-panelnote">'+total+' localities · zoom ×'+cmap.z+'. Gold: where you live. Pale: your known places. Numbers: several localities close together — tap to zoom in.</p>';
    return out;
  }
  function cmapAct(v){
    var zi=CMAP_Z.indexOf(cmap.z),step=80/cmap.z;
    if(v==='in'&&zi<CMAP_Z.length-1)cmap.z=CMAP_Z[zi+1];else if(v==='out'&&zi>0)cmap.z=CMAP_Z[zi-1];
    else if(v==='l')cmap.cx-=step;else if(v==='r')cmap.cx+=step;else if(v==='u')cmap.cy-=step;else if(v==='d')cmap.cy+=step;
    else if(v==='reset'){cmap.z=1;cmap.cx=160;cmap.cy=120;}
    cmapClamp();
  }
  function cmapZoomTo(v){
    var q=v.split(','),bx=Number(q[0]),by=Number(q[1]),zi=CMAP_Z.indexOf(cmap.z);
    if(zi>=CMAP_Z.length-1){cmap.cx=bx;cmap.cy=by;cmapClamp();var c=cmapClusters().find(function(c){return Math.abs(c.bx-bx)<.02&&Math.abs(c.by-by)<.02;});
      sheet={type:'loclist',ids:c?c.items.filter(function(i){return !i.active;}).map(function(i){return i.p.id;}):[]};return;}
    cmap.z=CMAP_Z[zi+1];cmap.cx=bx;cmap.cy=by;cmapClamp();
  }
  function localitySheet(){
    var g=H.geo.normalize(S.geography),p=H.geo.resolve(g.country,sheet.id);if(!p)return closeBtn();
    var era=H.eraOf(S),v=H.living.view(S,p.id),me=H.geo.current(S),lab=H.geo.kindLabel(g,p),T=H.PLACES[p.slot],old=H.geo.places(g).find(function(x){return x.slot===p.slot;});
    var a=k7Action('resettle'),o=a&&a.choice.find(function(x){return x.arg===p.id;});
    var out='<h2 id="sheet-title">'+h(p.name)+'</h2><p class="small muted">'+h(lab+' · '+p.region+' · '+Math.round(H.geo.km(me,p))+' km direct from '+me.name)+'</p>'+(window.HOTWVisual?window.HOTWVisual.settlement(era.id,p.slot,v?v.population:undefined,true):'')+'<p class="small muted">Illustrative settlement · architecture and scale reflect the simulated era and population.</p>';
    if(v)out+='<section class="card"><h3>Local development</h3><dl class="kv"><dt>Settlement type</dt><dd>'+H.living.kind(v)+'</dd><dt>Population</dt><dd>'+num(v.population)+'</dd><dt>Unemployment</dt><dd>'+v.unemployment+'%</dd><dt>Housing pressure</dt><dd>'+v.housingPressure+'%</dd></dl><p class="small muted">'+(v.derived?'Estimated from the national figures; it gets its own history once your family settles here.':'Your family has lived here: this place keeps its own history.')+' Fictional figures, not census data.</p></section>';
    out+='<div class="card"><dl class="kv"><dt>Life here</dt><dd>Trades and prices of a '+h(T.kind.toLowerCase())+' (prices ×'+T.prices.toFixed(2)+')</dd><dt>If you settle</dt><dd>'+h(p.name)+' becomes your known '+h(lab.toLowerCase())+' instead of '+h(old.name)+'</dd></dl></div>';
    if(o)out+='<div class="list"><button type="button" class="row" data-a="townact" data-v="resettle:'+h(p.id)+'"'+(o.on&&S.acts>0?'':' disabled')+'><span class="rt"><span class="rn">Settle here</span><span class="rd">'+h(S.acts<=0?noTime():o.on?o.det:o.why)+'</span></span><span class="go">›</span></button></div><p class="note">Uses one of this year\'s actions. You sell your house for 60% of its price; your workshop, buildings, guild, council seat and rivals stay behind.</p>';
    return out+closeBtn();
  }
  function localityListSheet(){
    var g=H.geo.normalize(S.geography),me=H.geo.current(S),ps=(sheet.ids||[]).map(function(id){return H.geo.resolve(g.country,id);}).filter(Boolean);
    return '<h2 id="sheet-title">Localities here</h2><p class="small muted">These places are too close together to draw apart.</p><div class="list">'+ps.map(function(p){return '<button type="button" class="row" data-a="loc" data-v="'+h(p.id)+'"><span class="rt"><span class="rn">'+h(p.name)+'</span><span class="rd">'+h(H.geo.kindLabel(g,p)+' · '+p.region+' · '+Math.round(H.geo.km(me,p))+' km')+'</span></span><span class="go">›</span></button>';}).join('')+'</div>'+closeBtn();
  }
  function distanceLabel(a,b){return S&&H.geo.normalize(S.geography)?H.geo.distance(S.geography,a,b)+' km direct':H.dist(a,b)+' leagues';}
  function mapSVG() {
    if(S&&H.geo.normalize(S.geography))return geographicMap();
    var P = H.PLACES, ids = H.PLACE_ORDER, out = '<svg class="kmap" viewBox="0 0 100 90" role="group" aria-label="Map of the kingdom">';
    out += '<rect x="0" y="0" width="100" height="90" class="m-land"/><path d="M92 90 L100 90 L100 40 Q94 52 96 64 Q90 76 92 90 Z" class="m-sea"/><path d="M0 90 L0 82 Q20 88 30 84 Q50 90 60 90 Z" class="m-sea"/>';
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var A = P[ids[i]], B = P[ids[j]], d = H.dist(ids[i], ids[j]), here = (ids[i] === S.place || ids[j] === S.place);
      out += '<line x1="' + A.x + '" y1="' + A.y + '" x2="' + B.x + '" y2="' + B.y + '" class="m-road' + (here ? ' near' : '') + '"/>';
      if (here) out += '<text x="' + ((A.x + B.x) / 2) + '" y="' + ((A.y + B.y) / 2 - 1.5) + '" class="m-d" text-anchor="middle">' + d + '</text>';
    }
    ids.forEach(function (id) {
      var T = P[id], me = id === S.place, big = T.kind === 'Capital' || T.kind === 'Harbour city';
      out += '<g data-a="town" data-v="' + id + '" role="button" tabindex="0" aria-label="' + h(T.name + (me ? ', you are here' : '')) + '"><circle cx="' + T.x + '" cy="' + T.y + '" r="9" class="m-hit"/>' +
        (me ? '<circle cx="' + T.x + '" cy="' + T.y + '" r="6.5" class="m-ring"/>' : '') +
        '<circle cx="' + T.x + '" cy="' + T.y + '" r="' + (big ? 4.2 : 3.2) + '" class="m-town"/><text x="' + T.x + '" y="' + (T.y + 9.5) + '" text-anchor="middle" class="m-name">' + h(T.name) + '</text></g>';
    });
    return out + '</svg>';
  }
  function townSheet() {
    var id = sheet.id, T = H.PLACES[id], here = id === S.place, era = H.eraOf(S), local=H.living.place(S,id);
    var top = H.TRADE_ORDER.filter(function (t) { return T.mult[t] !== undefined && H.TRADES[t].from <= H.dy(S); }).sort(function (a, b) { return T.mult[b] - T.mult[a]; }).slice(0, 3).map(function (t) { return h(H.TRADES[t].name); }).join(', ');
    var goods = function (l) { return l.filter(function (g) { return H.GOODS[g].from <= H.dy(S); }).map(function (g) { return H.GOODS[g].name; }).join(', '); };
    var acts = H.listActions(S), mv = acts.filter(function (a) { return a.id === 'move'; })[0], cg = acts.filter(function (a) { return a.id === 'cargo'; })[0];
    var mo = mv && mv.choice.filter(function (o) { return o.arg === id; })[0], co = cg && cg.choice.filter(function (o) { return o.arg === id; })[0];
    var out = '<h2 id="sheet-title">' + h(T.name) + '</h2><p class="small muted">' + h(local?H.living.kind(local):T.kind) + (here ? ' · you are here' : ' · ' + distanceLabel(S.place,id) + ' from ' + h(H.placeOf(S).name)) + '</p>' + (window.HOTWVisual?window.HOTWVisual.settlement(era.id,id,local?local.population:undefined,true):'') + '<p class="small muted">Illustrative settlement · architecture and scale reflect the simulated era and population.</p><p>' + h(T.text) + '</p>' +
      '<div class="card"><dl class="kv"><dt>Prices</dt><dd>×' + T.prices.toFixed(2) + '</dd><dt>Best paid trades</dt><dd>' + top + '</dd><dt>Makes</dt><dd>' + goods(T.make) + '</dd><dt>Wants</dt><dd>' + goods(T.want) + '</dd><dt>Prices now</dt><dd>' + T.make.concat(T.want).filter(function (g, i, a) { return a.indexOf(g) === i && H.GOODS[g].from <= H.dy(S); }).map(function (g) { return H.GOODS[g].name + ' ' + H.priceWord(S.mkt[g] || 1); }).join(', ') + '</dd>' +
      '<dt>Guilds and council</dt><dd>' + (T.kind === 'Village' ? 'None' : 'Yes') + '</dd></dl></div>';
    if(local)out+='<section class="card"><h3>Local development</h3><dl class="kv"><dt>Settlement type</dt><dd>'+H.living.kind(local)+'</dd><dt>Population</dt><dd>'+num(local.population)+'</dd><dt>Unemployment</dt><dd>'+local.unemployment+'%</dd><dt>Housing pressure</dt><dd>'+local.housingPressure+'%</dd></dl></section>';
    if (!here) {
      out += '<h2 class="sh">From where you stand</h2><div class="list">' +
        (mo ? '<button type="button" class="row" data-a="townact" data-v="move:' + id + '"' + (mo.on ? '' : ' disabled') + '><span class="rt"><span class="rn">Move here</span><span class="rd">' + h(mo.on ? mo.det : mo.why) + '</span></span><span class="go">›</span></button>' : '') +
        (co ? '<button type="button" class="row" data-a="townact" data-v="cargo:' + id + '"' + (co.on ? '' : ' disabled') + '><span class="rt"><span class="rn">Haul cargo here</span><span class="rd">' + h(co.on ? co.det : co.why) + '</span></span><span class="go">›</span></button>' : '') + '</div>' +
        '<p class="note">Each uses one of this year\'s actions.</p>';
    }
    return out + closeBtn();
  }

  /* ---------- the continent: provinces, kingdoms and your lands ---------- */
  function provClass(id) { var ow = H.ownerOf(S, id); return ow === 'me' ? 'p-me' : H.KINGDOMS[ow] ? 'p-' + ow : 'p-free'; }
  function provMapSVG() {
    var out = '<svg class="kmap pmap" viewBox="0 0 112 100" role="group" aria-label="Map of the continent">', seen = {};
    out += '<rect x="0" y="0" width="112" height="100" class="m-land"/><path d="M0 98 L0 94 Q30 100 60 96 Q90 100 112 92 L112 100 Z" class="m-sea"/>';
    H.PROV_ORDER.forEach(function (id) { H.PROV[id].adj.forEach(function (q) {
      var k = id < q ? id + q : q + id; if (seen[k]) return; seen[k] = 1;
      var A = H.PROV[id], B = H.PROV[q], war = S.realm.war && ((S.realm.war.prov === id) || (S.realm.war.prov === q));
      out += '<line x1="' + A.x + '" y1="' + A.y + '" x2="' + B.x + '" y2="' + B.y + '" class="m-road' + (war ? ' near' : '') + '"/>'; }); });
    H.PROV_ORDER.forEach(function (id) {
      var P = H.PROV[id], me = H.ownerOf(S, id) === 'me', cap = id === 'highmarch' || id === 'korth' || id === 'orsin' || id === 'ostmar', W = S.realm.war, tg = W && W.prov === id;
      out += '<g data-a="prov" data-v="' + id + '" role="button" tabindex="0" aria-label="' + h(P.name + ', ' + (me ? 'yours' : H.KINGDOMS[H.ownerOf(S, id)] ? H.KINGDOMS[H.ownerOf(S, id)].short : 'independent')) + '">' +
        '<circle cx="' + P.x + '" cy="' + P.y + '" r="8" class="m-hit"/>' + (tg ? '<circle cx="' + P.x + '" cy="' + P.y + '" r="6.5" class="m-ring war"/>' : '') +
        '<circle cx="' + P.x + '" cy="' + P.y + '" r="' + (cap ? 4.2 : 3.2) + '" class="m-prov ' + provClass(id) + '"/>' +
        (S.realm.gov && S.realm.gov[id] ? '<circle cx="' + (P.x + 3.6) + '" cy="' + (P.y - 3.6) + '" r="1.3" class="m-gov"/>' : '') +
        '<text x="' + P.x + '" y="' + (P.y + 7.6) + '" text-anchor="middle" class="m-name sm">' + h(P.name.replace('The Highcrest March', 'Highcrest March')) + '</text></g>';
    });
    return out + '</svg>';
  }
  function provSheet() {
    var id = sheet.id, P = H.PROV[id], ow = H.ownerOf(S, id), K = H.KINGDOMS[ow], mineP = ow === 'me', rl = S.realm;
    var acts = H.listActions(S), find = function (a) { return acts.filter(function (x) { return x.id === a; })[0]; };
    var fo = find('fief'), fopt = fo && fo.choice && fo.choice.filter(function (o) { return o.arg === id; })[0];
    var wa = find('war'), wopt = wa && wa.choice && wa.choice.filter(function (o) { return o.arg === id; })[0];
    var ga = find('governor'), gopt = ga && ga.choice && ga.choice.filter(function (o) { return o.arg === 'send:' + id || o.arg === 'recall:' + id; })[0];
    var camp = find('campaign');
    var who = mineP ? 'Yours' : ow === 'crown' ? (rl.king ? 'Held by a vassal of your crown' : 'Held by the crown of '+geoRealmName()) : K ? K.name : 'Independent';
    var out = '<h2 id="sheet-title">' + h(P.name) + '</h2><p class="small muted">' + h(who) + (P.home ? ' · a territory of '+geoRealmName() : '') + '</p>' +
      '<div class="card"><dl class="kv"><dt>Tax</dt><dd>' + (mineP ? '+' + H.provTax(S, id) + ' gold a year' : 'about ' + H.esc({ year: S.year, place: 'stonebridge', epoch: S.epoch }, P.tax) + ' gold a year') + '</dd>' +
      '<dt>Defences</dt><dd>' + (P.def >= 1.25 ? 'Fortress' : P.def >= 1.05 ? 'Walled' : 'Open country') + '</dd>' +
      '<dt>Game connections</dt><dd>' + P.adj.map(function (q) { return h(H.PROV[q].name); }).join(', ') + '</dd>' +
      (mineP && H.govKid(S, id) ? '<dt>Governor</dt><dd>' + h(H.govKid(S, id).name) + '</dd>' : '') +
      (K && !mineP ? '<dt>Kingdom</dt><dd>' + h(K.text) + '</dd>' : '') + '</dl></div>';
    var btns = '';
    var spent = S.phase !== 'year' || S.acts <= 0;
    var bt = function (a, o, label) { return '<button type="button" class="row" data-a="townact" data-v="' + a + ':' + h(o.arg) + '"' + (o.on ? '' : ' disabled') + '><span class="rt"><span class="rn">' + label + '</span><span class="rd">' + h(o.on ? o.det : (spent ? 'You have used this year\'s actions' : (o.why || o.det))) + '</span>' + (o.note && o.on ? '<span class="rd">' + h(o.note) + '</span>' : '') + '</span><span class="go">›</span></button>'; };
    if (fopt) btns += bt('fief', fopt, 'Take this county');
    if (wopt) btns += bt('war', wopt, 'Declare war');
    if (gopt) btns += bt('governor', gopt, mineP && H.govKid(S, id) ? 'Recall the governor' : 'Appoint a governor');
    if (rl.war && rl.war.prov === id && camp) btns += '<button type="button" class="row" data-a="act" data-v="campaign"' + (camp.on ? '' : ' disabled') + '><span class="rt"><span class="rn">Wage the war</span><span class="rd">' + h(H.realmWarText(S)) + '</span></span><span class="go">…</span></button>';
    if (btns) out += '<h2 class="sh">What you can do</h2><div class="list">' + btns + '</div><p class="note">Each uses one of this year\'s actions.</p>';
    return out + closeBtn();
  }

  function ventureCards() {
    var out = '', b;
    if (H.colOpen(S)) {
      var c = H.colState(S), ids = Object.keys(c.sites);
      out += '<section class="card"><h2 class="sh">Ships and colonies</h2><dl class="kv" style="margin-top:6px"><dt>Ships</dt><dd>' + c.ships + ' of ' + H.shipMax() + (c.voyages.length ? ' · ' + c.voyages.length + ' at sea' : '') + '</dd>' +
        c.voyages.map(function (v) { return '<dt>' + h(H.SITES[v.site].name) + '</dt><dd>Expected back in ' + v.due + '</dd>'; }).join('') +
        ids.map(function (id) { var cs = c.sites[id]; return '<dt>' + h(H.SITES[id].name.replace(/^the /, 'The ')) + '</dt><dd>level ' + cs.lvl + ' · +' + H.colInc(S, id) + ' a year · unrest ' + cs.unrest + (cs.garrison ? ' · garrisoned' : '') + '</dd>'; }).join('') + '</dl>' +
        '<p class="small muted" style="margin-top:6px">Build ships and send expeditions in Estate → Actions. A colony in unrest pays half, and may rise.</p></section>';
    }
    if (H.bankOpen(S)) {
      b = H.bankInfo(S);
      out += '<section class="card"><h2 class="sh">The bank</h2><dl class="kv" style="margin-top:6px"><dt>You owe</dt><dd class="' + (b.debt ? 'k-bad' : '') + '">' + b.debt + ' gold</dd><dt>On deposit</dt><dd>' + b.dep + ' gold</dd><dt>Credit</dt><dd>up to ' + b.limit + ' at ' + Math.round(b.rate * 100) + '% a year</dd></dl>' +
        '<p class="small muted" style="margin-top:6px">Borrow, repay and deposit in Realm → Standing. A debt left too long brings the collector.</p></section>';
    }
    return out;
  }
  function dipCard() {
    var ks = H.dipKingdoms(S); if (!ks.length) return '';
    return '<section class="card"><h2 class="sh">Foreign courts</h2><dl class="kv" style="margin-top:6px">' + ks.map(function (k) { return '<dt>' + h(H.KINGDOMS[k].short) + '</dt><dd>' + h(H.dipStatus(S, k)) + '</dd>'; }).join('') + '</dl>' +
      '<p class="small muted" style="margin-top:6px">Sign treaties, make alliances and arrange royal weddings in Realm → Crown. Spies and pressure are there too.</p></section>';
  }
  function crownCard() {
    var rl = S.realm, T = H.TITLES[rl.title], n = H.realmFiefs(S), inc = H.realmIncome(S), up = H.realmUpkeep(S);
    var out = '<section class="card"><h2 class="sh">Your lands and court</h2><p style="margin-top:4px"><b>' + h(H.titleName(S)) + ' ' + h(S.p.name) + '</b></p><p class="small muted">' + h(T.text) + '</p>' +
      '<dl class="kv" style="margin-top:8px"><dt>Provinces</dt><dd>' + n + (rl.king ? ' · plus vassals' : ' · you may hold ' + H.realmCap(S) + ' of the crown\'s') + '</dd>' +
      '<dt>Army</dt><dd>' + rl.army + ' of ' + H.maxBanners(S) + ' banners · ' + rl.won + ' battles won</dd>' +
      '<dt>Tax</dt><dd class="k-good">+' + inc + ' gold a year</dd><dt>Army and court</dt><dd class="k-bad">−' + up + ' gold a year</dd></dl>';
    var ct = H.COURT_ORDER.map(function (r) { var c = H.realmCourt(S, r); return '<dt>' + h(H.COURT[r].name) + '</dt><dd>' + (c ? h(c.name) + ' · loyalty ' + c.loy : 'Empty') + '</dd>'; }).join('');
    if (rl.title >= 1) out += '<h3 style="margin-top:10px;font-size:0.95rem">Court</h3><dl class="kv">' + ct + '</dl>';
    if (rl.king) out += '<h3 style="margin-top:10px;font-size:0.95rem">Vassals</h3><dl class="kv">' + H.vassalProvs(S).map(function (id) { var v = rl.vas[id] === undefined ? 55 : rl.vas[id]; return '<dt>' + h(H.PROV[id].name) + '</dt><dd class="' + (v < 30 ? 'k-bad' : '') + '">loyalty ' + v + '</dd>'; }).join('') + '</dl>';
    var tr = Object.keys(rl.truce).filter(function (k) { return rl.truce[k] > S.year; });
    if (tr.length) out += '<p class="small muted" style="margin-top:8px">Truce with ' + tr.map(function (k) { return h(H.KINGDOMS[k].short) + ' until ' + rl.truce[k]; }).join(', ') + '.</p>';
    if (rl.war) out += '<p class="warbar" style="margin-top:8px"><b>At war.</b> ' + h(H.realmWarText(S)) + '</p>';
    out += '<ul class="ladder" style="margin-top:10px">' + H.TITLES.map(function (t, i) { return '<li' + (i === rl.title ? ' aria-current="true"' : '') + '><span>' + h(S.p.sex === 'f' ? t.f : t.m) + ' <span class="muted small" style="font-weight:400">' + h(i === 0 ? 'no county' : i === 4 ? 'the throne' : t.fiefs + ' counties, ' + t.pres + ' prestige') + '</span></span></li>'; }).join('') + '</ul>';
    return out + '<p class="small muted" style="margin-top:8px">Open Realm → Crown to buy counties, raise banners, appoint counsellors and go to war. Tap a province on the map to see what you can do there.</p></section>';
  }
  function realmHTML() {
    var e = H.eraOf(S), out = '<main class="pad stack" style="padding-top:14px">';
    out += '<section class="card"><h2 class="sh">The kingdom of Aldermere</h2>' + mapSVG() + '<p class="small muted" style="margin-top:4px">Tap a town. Distances are in leagues; the longer the road, the dearer to move and the riskier to carry goods.</p></section>';
    if (H.realmActive(S)) out += '<section class="card"><h2 class="sh">The continent</h2>' + provMapSVG() + '<div class="legend small"><span><i class="p-me"></i>Yours</span><span><i class="p-crown"></i>Crown</span><span><i class="p-valdrenne"></i>Valdrenne</span><span><i class="p-korvath"></i>Korvath</span><span><i class="p-ostmar"></i>Ostmar</span></div><p class="small muted" style="margin-top:4px">Tap a province. Counties of Aldermere can be bought from the crown. Foreign provinces on your border can be taken in war.</p></section>' + crownCard() + (H.dipOpen(S) ? dipCard() : '');
    out += '<section class="card"><h3>' + h(e.name) + '</h3><p class="small muted">' + h(e.text) + '</p><div style="margin-top:10px">' + timeline(H.dy(S)) + '</div>' +
      '<p class="small muted" style="margin-top:4px">' + (H.epoch && H.epoch.unique(S) ? 'The ages of history, at this world\'s own pace' : H.START_YEAR + ' to ' + H.END_YEAR) + '</p></section>';
    out += '<section class="sec"><h2 class="sh">Houses of the region</h2><div class="list">' + H.standings(S).map(function (r, i) {
      var rel = r.you ? 'Your house' : ((r.temper ? r.temper + ' ' : '') + H.RIVAL_KINDS[r.kind].label + ' · ' + (r.rel >= 2 ? 'ally' : r.rel <= -2 ? 'feud' : r.rel > 0 ? 'friendly' : r.rel < 0 ? 'cool' : 'neutral'));
      return '<div class="stand' + (r.you ? ' you' : '') + '"><span class="pos">' + (i + 1) + '</span><span class="nm">House ' + h(r.name) + '<small>' + h(rel + (r.pact ? ' · bound by a marriage pact' : '')) + '</small></span><b>' + num(r.prestige) + '</b></div>';
    }).join('') + '</div></section>';
    out += '<section class="card"><h2 class="sh">Social rank</h2><ul class="ladder" style="margin-top:6px">' + H.RANKS.map(function (r, i) { r=H.rankAt(S,i);
      return '<li' + (i === S.rank ? ' aria-current="true"' : '') + '><span>' + h(r.name) + ' <span class="muted small" style="font-weight:400">' + h(r.text) + '</span></span></li>'; }).join('') + '</ul>';
    var pr = H.promotion(S);
    out += (pr ? '<p class="small muted" style="margin-top:8px">Next: ' + h(lc(pr.verb)) + ' for ' + num(pr.cost) + ' gold' + (pr.needs.length ? ', needs ' + h(pr.needs.join(', ')) : '') + '.</p>' : '<p class="small muted" style="margin-top:8px">You are at the top of society.</p>') + '</section>';
    out += '<section class="card"><h2 class="sh">Offices</h2><dl class="kv" style="margin-top:6px">' +
      '<dt>Guild</dt><dd>' + (S.guild ? h(H.GUILD_RANKS[S.guild.lvl].name + ', ' + lc(H.TRADES[S.guild.trade].name) + 's') : 'None') + '</dd>' +
      '<dt>' + (S.place === 'hollowford' ? 'Village moot' : 'Town council') + '</dt><dd>' + (S.council ? h(H.councilName(S)) : 'No seat') + '</dd>' +
      (S.faith ? '<dt>Faith</dt><dd>' + (S.faith === 'old' ? 'The old Church' : S.faith === 'reform' ? 'The reformers' : 'No side taken') + '</dd>' : '') + '</dl>' +
      '<p class="small muted" style="margin-top:6px">Guilds exist in towns only; a village has just its reeve. Offices are lost when you move, and a seat on the council does not pass to your heir. A guild membership does, one step lower, if the heir knows the trade.</p></section>';
    out += '<section class="card"><h2 class="sh">Places</h2><dl class="kv" style="margin-top:6px">' + H.PLACE_ORDER.map(function (id) {
      var P = H.PLACES[id]; return '<dt>' + h(P.name) + (id === S.place ? ' ✓' : '') + '</dt><dd>' + h(P.kind) + ' · ×' + P.prices.toFixed(2) + '</dd>'; }).join('') + '</dl></section></main>';
    return out;
  }


  var v9Art = {"birth":HOA_ASSETS[200],"marriage":HOA_ASSETS[201],"harvest":HOA_ASSETS[202],"trade":HOA_ASSETS[203],"illness":HOA_ASSETS[204],"war":HOA_ASSETS[205],"crown":HOA_ASSETS[206],"death":HOA_ASSETS[207]};
  var v9Names={birth:'Family & birth',marriage:'Marriage',harvest:'Land & harvest',trade:'Trade & voyages',illness:'Health & hardship',war:'War & conflict',crown:'Titles & court',death:'Remembrance'};
  var v9Icons={birth:'✿',marriage:'♥',harvest:'❧',trade:'◈',illness:'✚',war:'⚔',crown:'♛',death:'†',general:'◆'};
  function v9Kind(text,kind,id){
    if(kind==='death')return 'death';
    var t=String(id||'').replace(/([a-z])([A-Z])/g,'$1 $2')+' '+String(text||'');
    if(/\b(died|death|funeral|passed away|did not survive|dies out|fell in battle)\b/i.test(t))return 'death';
    if(/birth|born|newborn|twins|foundling|orphan|gave birth|new baby|adopt/i.test(t))return 'birth';
    if(/wedding|marri(?:ed|age)|dowry|courtship|rivalWedding|weddingFeast|betroth/i.test(t))return 'marriage';
    if(/fever|plague|sick|illness|epidemic|infirmary|physician|healer|hunger|famine/i.test(t))return 'illness';
    if(/harvest|blight|drought|grain|field|farm|enclosure/i.test(t))return 'harvest';
    if(/\bwar\b|battle|campaign|crusade|\barmy\b|soldier|pirate|\blevy\b|siege|banners|rebellion/i.test(t))return 'war';
    if(/coronat|crown|royal|throne|king |queen |court|title|duke|countess/i.test(t))return 'crown';
    if(/trade|market|merchant|ship|voyage|cargo|spice|colon|caravan|portStorm|smuggl/i.test(t))return 'trade';
    return 'general';
  }
  function v9Picture(k,fallback){return v9Art[k]?'<img class="v9-art" src="'+v9Art[k]+'" alt="'+h(v9Names[k])+' — illustrative scene" decoding="async">':sceneCanvas(fallback||H.eraOf(S).id);}
  function v9LogRow(l){var k=v9Kind(l.t,l.k);return '<div class="v9-logrow"><span aria-hidden="true" class="v9-symbol">'+v9Icons[k]+'</span><span class="k-'+h(l.k)+'">'+h(l.t)+'</span></div>';}
  function v9Sign(n){return (n>0?'+':n<0?'−':'')+num(Math.abs(n));}
  function v9Stat(label,delta,value){return '<div class="v9-stat"><small>'+label+'</small><b class="'+(delta>0?'v9-positive':delta<0?'v9-negative':'')+'">'+v9Sign(delta)+'</b><small>'+h(value)+'</small></div>';}
  function v9Start(){S.v9Pending={year:S.year,gen:S.gen,name:S.p.name,age:S.p.age,gold:S.gold,health:S.p.health,prestige:S.prestige,n:S.n,season:H.season(S).short,unused:S.acts,liv:liv()};}
  function v9Finish(){var a=S&&S.v9Pending;if(!a||S.phase==='event')return false;if(S.year===a.year&&S.phase==='year')return false;var died=S.phase==='death'||(S.phase==='end'&&S.p.age===a.age);var rows=S.log.slice(-Math.min(S.log.length,Math.max(0,S.n-a.n)||0));if(S.n===a.n)rows=[];
    S.v9Last={year:a.year,next:S.year,gen:a.gen,name:a.name,age:a.age,nextAge:S.p.age,unused:a.unused,liv:!!a.liv,season:a.season,gold:S.gold,health:S.p.health,prestige:S.prestige,dg:S.gold-a.gold,dh:S.p.health-a.health,dp:S.prestige-a.prestige,rows:rows.slice(-40),died:died};delete S.v9Pending;S.v9Unread=!died&&S.phase==='year'&&!S.v9SkipReview;return true;}
  function v9Summary(){var a=S.v9Last;if(!a)return '<h2 id="sheet-title">Annual review</h2><p>No completed year recorded in this edition yet.</p>'+closeBtn();
    var main=a.rows.find(function(l){return v9Kind(l.t,l.k)==='death';})||a.rows.find(function(l){return v9Kind(l.t,l.k)!=='general';});var k=main?v9Kind(main.t,main.k):'general';
    return '<p class="pre">House '+h(S.house)+' · Annual review</p><h2 id="sheet-title">The year in review</h2><div class="v9-yearbanner"><b>'+a.year+(a.next!==a.year?' <span class="v9-next">→ '+a.next+'</span>':'')+'</b><div class="v9-seasonline"><span>❧ Spring</span><span>☀ Summer</span><span>❧ Autumn</span><span>❄ Winter</span></div></div>'+v9Picture(k)+'<p class="v9-summary-note">'+h(a.name)+' · Generation '+a.gen+' · '+(a.died?'Final year':('Age '+a.age+' → '+a.nextAge))+' · '+a.unused+(a.liv?' days unused':' unused actions')+'</p><div class="v9-stats">'+v9Stat('Gold',a.dg,num(a.gold)+' remaining')+v9Stat('Prestige',a.dp,num(a.prestige)+' total')+v9Stat('Health',a.dh,Math.round(a.health)+' / 100')+'<div class="v9-stat"><small>Age</small><b>'+a.nextAge+'</b><small>'+ (a.died?'Final age':'Years old')+'</small></div></div><h3>Recorded events</h3><div class="v9-log">'+(a.rows.length?a.rows.map(v9LogRow).join(''):'<p class="small muted">No new chronicle entries this year.</p>')+'</div><p class="v9-summary-note">Actual changes after passing the year, including resolved events. Earlier actions are not counted in these deltas.</p><button class="primary" data-a="v9dismiss">Continue</button>';}
  /* 0.4.3: inside a generation the latest 3 years stay open; earlier years fold into one collapsible block */
  function v8Years(years,ys){
    var row=function(y){return '<div class="v9-yeargroup"><h3>'+y+'</h3>'+ys[y].map(v9LogRow).join('')+'</div>';};
    var head=years.slice(0,3).map(row).join(''),rest=years.slice(3);
    if(!rest.length)return head;
    var n=rest.reduce(function(a,y){return a+ys[y].length;},0);
    return head+'<details class="v9-older"><summary>Earlier years · '+rest[rest.length-1]+' – '+rest[0]+' · '+n+' entries</summary>'+rest.map(row).join('')+'</details>';
  }
  var v9Filter='all';
  function v9Chronicle(){var source=S.log.slice().reverse();if(v9Filter==='major')source=source.filter(function(l){return ['milestone','death','era'].indexOf(l.k)>=0||['birth','marriage','crown'].indexOf(v9Kind(l.t,l.k))>=0;});if(v9Filter==='family')source=source.filter(function(l){return ['birth','marriage','death'].indexOf(v9Kind(l.t,l.k))>=0;});
    var groups={};source.forEach(function(l){var g=l.g||0;(groups[g]||(groups[g]=[])).push(l);});var ids=Object.keys(groups).sort(function(a,b){return Number(b)-Number(a);});
    var nav=[['all','All entries'],['major','Milestones'],['family','Family']].map(function(x){return '<button class="ghost" data-a="v9filter" data-v="'+x[0]+'" aria-pressed="'+(v9Filter===x[0])+'">'+x[1]+'</button>';}).join('');
    return '<section class="v9-chron"><div class="v9-yearbanner"><span class="pre">The illuminated chronicle</span><b>House '+h(S.house)+'</b><p class="small">'+S.start+' – '+S.year+' · Generation '+S.gen+'</p></div><button class="ghost" data-a="book">Read the Book of the House ›</button>'+(S.v9Last?'<button class="ghost v9-summary-link" data-a="v9last">Latest annual review · '+S.v9Last.year+' ›</button>':'')+'<div class="v9-filter" role="group" aria-label="Chronicle filter">'+nav+'</div>'+ids.map(function(g,i){var ls=groups[g],a=S.ancestors.find(function(x){return x.gen===Number(g);}),name=Number(g)===S.gen?S.p.name:a?a.name:'',ys={};ls.forEach(function(l){(ys[l.y]||(ys[l.y]=[])).push(l);});var years=Object.keys(ys).sort(function(a,b){return Number(b)-Number(a);});var first=ls.find(function(l){return v9Kind(l.t,l.k)!=='general';});return '<details class="v9-chapter" '+(i===0?'open':'')+'><summary><span>'+(Number(g)?'Generation '+g:'Earlier records')+(name?' · '+h(name):'')+'<small>'+years[years.length-1]+' – '+years[0]+' · '+ls.length+' entries</small></span></summary><div class="v9-chapterbody">'+(first?v9Picture(v9Kind(first.t,first.k)):'')+v8Years(years,ys)+'</div></details>';}).join('')+(!ids.length?'<p class="muted small">No entries match this filter.</p>':'')+'<p class="v9-summary-note">Showing retained chronicle entries. The original game retains up to 600 recent entries; earlier major records remain in the Book of the House where available.</p></section>';}

  function chronicleHTML() {
    var out = '<main class="pad stack" style="padding-top:14px"><section><h2 class="sh">Chronicle</h2>', last = null;
    S.log.slice().reverse().forEach(function (l) {
      if (l.y !== last) { out += '<h3 class="year-h">' + l.y + '</h3>'; last = l.y; }
      out += '<p class="entry k-' + h(l.k) + '">' + h(l.t) + '</p>';
    });
    out += '</section><button type="button" class="ghost" data-a="legacy">Legacy, achievements and family tree</button></main>';
    return out;
  }

  function tabsHTML() {
    var T = [['life', 'Life'], ['family', 'Family'], ['estate', 'Estate'], ['realm', 'Realm'], ['chron', 'Chronicle']];
    return '<nav class="tabs" aria-label="Sections"><div class="tabs-in">' + T.map(function (t) {
      var n=t[0]==='life'?v5Count('Life'):t[0]==='family'?v5Count('Family'):t[0]==='estate'?v5Count('Property'):t[0]==='realm'?v5Actions.filter(function(a){return a.on&&['Life','Family','Property'].indexOf(a.grp)<0;}).length:0; return '<button type="button" data-a="tab" data-v="' + t[0] + '"' + (tab === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + (n?'<span class="v5-navcount" aria-label="'+n+' available decisions">'+n+'</span>':'') + '</button>'; }).join('') + '</div></nav>';
  }

  /* ---------- sheets ---------- */

  function sheetHTML() {
    var o = '', t = null;
    /* forced sheets first */
    if (S && S.phase === 'event' && S.event) return { forced: true, html: eventSheet() };
    if (S && S.phase === 'death') return { forced: true, html: deathSheet() };
    if (S && S.phase === 'end') return { forced: true, html: endSheet() };
    if (S && S.notices.length) return { forced: false, notice: true, html: noticeSheet(S.notices[0]) };
    if (S && S.phase === 'year' && H.talentPending(S)) return { forced: true, html: talentSheet() };
    if (S && S.v9Unread && S.v9Last) return { forced: true, html: v9Summary() };
    if (!sheet) return null;
    t = sheet.type;
    if (t === 'v9last') o = v9Summary();
    else if (t === 'choice') o = choiceSheet();
    else if (t === 'dynprofile') o = dynProfile();
    else if (t === 'portraitgallery') o = v83Gallery();
    else if (t === 'dynconfirm') o = dynConfirm();
    else if (t === 'k7confirm') o = k7Confirm();
    else if (t === 'rules') o = rulesSheet();
    else if (t === 'ancestors') o = ancestorsSheet();
    else if (t === 'will') o = willSheet();
    else if (t === 'menu') o = menuSheet();
    else if (t === 'ai') o = window.HOTWAI ? window.HOTWAI.sheet(S, sheet) : '';
    else if (t === 'newgame') o = newGameSheet();
    else if (t === 'legacy') o = legacySheet();
    else if (t === 'town') o = townSheet();
    else if (t === 'locality') o = localitySheet();
    else if (t === 'loclist') o = localityListSheet();
    else if (t === 'prov') o = provSheet();
    else if (t === 'goals') o = goalsSheet();
    else if (t === 'armsheet') o = armsSheet();
    else if (t === 'book') o = bookSheet();
    else if (t === 'epilogue') o = epilogueSheet();
    else if (t === 'save') o = saveSheet();
    return { forced: false, html: o };
  }

  function closeBtn(label) { return '<button type="button" class="ghost" data-a="close">' + (label || 'Close') + '</button>'; }

  function betaEventArt(id){return window.HOTWVisual?window.HOTWVisual.event(id,H.eraOf(S).id):'';}
  function eventSheet() {
    /* 0.8.1: an event invented by the AI Director says so, and may only use pictures the game already has */
    var e = S.event, ai = e.data && e.data.ai && window.HOTWAI ? window.HOTWAI.art(e.data.art) : null, k=ai?ai.kind:v9Kind(e.title,'',e.id),modern=e.id.indexOf('beta_')===0;
    return '<p class="pre">' + S.year + (ai && Math.round(H.dy(S)) !== S.year ? ' (development ' + Math.round(H.dy(S)) + ')' : '') + ' · ' + h(H.eraOf(S).short) + (ai ? ' · Living World AI' : '') + (liv() && e.data && e.data.paused ? ' · ' + h(H.time.dateText(S)) : '') + (e.data && e.data.adv ? '</p><p class="pre">Adventure · ' + h(e.data.advTitle || '') + ' · scene ' + h(e.data.scene || '') : '') + '</p><h2 id="sheet-title">' + h(e.title) + '</h2>' + (betaEventArt(ai?ai.visual:e.id)||(modern||H.modernSociety(S)?'':v9Picture(k,e.pic))) +
      (e.text ? '<div class="v9-story">' + h(e.text) + '</div>' : '') +
      '<p class="v9-decision">Choose your response</p><div class="list v9-event-options">' + e.options.map(function (op, i) {
        var on = op.on !== false;
        return '<button type="button" class="row" data-a="event" data-v="' + i + '"' + (on ? '' : ' disabled') + '><span class="rt"><span class="rn">' + h(op.r) + '</span>' +
          (op.d || !on ? '<span class="rd">' + h(on ? op.d : (op.why || 'Not available')) + '</span>' : '') + '</span><span class="go" aria-hidden="true">›</span></button>';
      }).join('') + '</div>' + (e.data && e.data.adv && window.HOTWAI && window.HOTWAI.advBox ? window.HOTWAI.advBox(S) : '');
  }

  function choiceSheet() {
    var a = H.listActions(S).filter(function (x) { return x.id === sheet.id; })[0];
    if (!a || !a.choice) return '';
    var choices=a.choice;
    if(sheet.member){var m=dynFind(sheet.member);if(m)choices=choices.filter(function(o){if(a.id==='teach')return String(o.arg)===String(m.p.id);if(a.id==='destiny')return String(o.arg).split(':')[0]===String(m.p.id);if(a.id==='wed')return (S.offers||[]).some(function(x){return x.kid===m.p.id&&String(x.id)===String(o.arg);});return true;});}
    var warn = '';
    if (a.id === 'destiny' && H.eligibleKids(S).length + S.grand.length <= 1)
      warn = '<p class="warn">Careful: this is your only possible heir. If you send them away and have no other child, the house ends when you die.</p>';
    return '<h2 id="sheet-title">' + h(a.title || a.name) + '</h2><p class="note">' + h(a.intro || '') + '</p>' + warn +
      '<div class="list">' + choices.map(function (o) {
        return '<button type="button" class="row" data-a="pick" data-v="' + h(o.arg) + '"' + (o.on ? '' : ' disabled') + '><span class="rt"><span class="rn">' + h(o.name) + '</span>' +
          '<span class="rd">' + h(o.on ? o.det : (o.why || o.det)) + '</span>' + (o.note ? '<span class="rd">' + h(o.note) + '</span>' : '') + '</span><span class="go" aria-hidden="true">›</span></button>';
      }).join('') + '</div>' + closeBtn('Cancel');
  }

  /* 0.15.0 (Heirs AI 7.0): the die the engine rolled for a test of the head's quality */
  function diceSheet(n) {
    var tot = n.roll + n.mod, pts = '50,4 92,28 92,76 50,100 8,76 8,28';
    return '<p class="pre">' + h(S.year) + ' · Test of ' + h(n.skill) + '</p><h2 id="sheet-title">' + h(n.title) + '</h2>' +
      '<div class="v15-die" role="img" aria-label="Twenty-sided die showing ' + n.roll + '"><svg viewBox="0 0 100 104" width="120" height="125"><polygon points="' + pts + '" fill="#8a6a2f" stroke="#e8c98a" stroke-width="3"/><polyline points="8,28 50,52 92,28 M50,52 50,100" fill="none" stroke="#e8c98a" stroke-width="1.5" opacity=".6"/><text x="50" y="62" text-anchor="middle" font-size="30" font-weight="700" fill="#fff6dc">' + n.roll + '</text></svg></div>' +
      '<p class="v15-roll">d20 <b>' + n.roll + '</b> ' + (n.mod >= 0 ? '+ ' + n.mod : '\u2212 ' + Math.abs(n.mod)) + ' (' + h(n.skill) + ') = <b>' + tot + '</b> against difficulty <b>' + n.dc + '</b></p>' +
      '<p class="v15-result ' + (n.ok ? 'k-good' : 'k-bad') + '"><b>' + (n.ok ? (n.roll === 20 ? 'A perfect roll: success' : 'Success') : (n.roll === 1 ? 'A disastrous roll: failure' : 'Failure')) + '</b></p><p>' + h(n.text) + '</p>' +
      '<button type="button" class="primary" data-a="notice">Continue</button>';
  }
  function noticeSheet(n) {
    if (n.type === 'dice') return diceSheet(n);
    if (n.type === 'world' && H.epoch && H.epoch.unique(S)) {
      var we = H.ERAS[H.eraIdx(n.devYear)], wd = H.epoch.describe(S), wdiff = n.year - we.from, wr = H.epoch.ranking(S), early = n.devYear === we.from;
      return '<p class="pre">' + n.year + ' · World ' + worldCodeOf(S) + '</p><h2 id="sheet-title">A world of its own</h2>' + sceneCanvas(we.id) +
        '<p>In this world <b>' + h(S.epoch.home) + '</b> ' + (early ? 'reaches' : 'is living in') + ' <b>' + h(we.name) + '</b> in <b>' + n.year + '</b>' + (n.devYear > 1000 && n.year !== n.devYear ? ', ' + Math.abs(n.year - n.devYear) + ' years ' + (n.year < n.devYear ? 'earlier' : 'later') + ' than the history books would have it' : '') + '.</p>' +
        '<ul class="bul"><li>From here on the ages may come faster or slower: no two worlds keep the same pace.</li>' +
        '<li>Most advanced country today: ' + h(wr[0].name) + ' (' + h(eraShort(wr[0].dev).name) + '). Furthest behind: ' + h(wr[wr.length - 1].name) + ' (' + h(eraShort(wr[wr.length - 1].dev).name) + '). ' + h(S.epoch.home) + ' is ' + wd.place + ' of ' + wd.of + '.</li>' +
        '<li>Follow it in Realm → Progress → Ages of the world.</li></ul>' +
        '<button type="button" class="primary" data-a="notice">Begin</button>';
    }
    if (n.type === 'era') {
      return '<p class="pre">' + n.year + '</p><h2 id="sheet-title">' + h(n.title) + '</h2>' + sceneCanvas(n.era) + '<p>' + h(n.text) + '</p>' +
        '<ul class="bul">' + (n.newTrades.length ? '<li>New trades open: ' + h(n.newTrades.join(', ')) + '.</li>' : '') +
        '<li>Prices ' + (n.prices >= 0 ? 'rise' : 'fall') + ' by ' + Math.abs(n.prices) + '%, and wages shift with them.</li></ul>' +
        '<button type="button" class="primary" data-a="notice">Continue</button>';
    }
    return '<h2 id="sheet-title">' + h(n.title) + '</h2>' + v9Picture(v9Kind(n.title+' '+n.text),n.pic) + '<div class="v9-story">' + h(n.text) + '</div><button type="button" class="primary" data-a="notice">Keep playing</button>';
  }

  function heirCard(e) {
    var kindTxt = e.kind === 'kid' ? (e.sex === 'f' ? 'Your daughter' : 'Your son') : 'Grandchild, ' + h(e.parent) + '\'s ' + (e.sex === 'f' ? 'daughter' : 'son');
    var pt = e.part, lines = [];
    lines.push('Inherits <b>' + num(pt.gold) + ' gold</b> and the ' + h(H.houseOf(S).short));
    lines.push('The lord\'s heriot takes ' + num(pt.heriot) + ' gold' + (pt.church ? ', the Church ' + num(pt.church) : '') + (pt.sibs > 0 ? ', siblings keep ' + num(pt.sibs) : ''));
    if (pt.tutela) lines.push('Still ' + (pt.tutela === 1 ? 'a year' : pt.tutela + ' years') + ' short of adulthood: a guardian runs the house and costs ' + num(pt.tutor) + ' gold');
    if (e.kind === 'kid' && e.spouse) lines.push('Brings spouse ' + h(e.spouse) + (e.kids ? ' and ' + e.kids + ' child' + (e.kids > 1 ? 'ren' : '') : ''));
    if (e.studying) lines.push('Still at the Studium');
    return '<div class="heir"><div class="person">' + portrait(e.person, { small: false, rank: S.rank }) + '<div class="pbody"><div><b>' + h(e.name) + '</b>, ' + e.age + '</div>' +
      '<div class="small muted">' + kindTxt + '</div><div class="chips">' + traitChips(e.traits) + (e.apt ? '<span class="chip gold">Gift: ' + h(H.TRADES[e.apt].name) + '</span>' : '') + '</div>' +
      '<div class="small muted">' + (e.knows.length ? 'Knows: ' + h(e.knows.join(', ')) : 'Knows no trade yet') + '</div></div></div>' +
      '<ul class="small bul">' + lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ul>' +
      '<button type="button" class="primary" data-a="heir" data-v="' + e.id + '">Continue as ' + h(e.name) + '</button></div>';
  }

  function deathSheet() {
    var anc = S.ancestors[S.ancestors.length - 1], heirs = H.listHeirs(S), era = H.eraOf(S);
    return '<div class="succession-masthead"><div class="top-bar"><span>' + h(era.name) + '</span></div>' + v9Picture('death') +
      '<div class="succession-paper">' + armsSVG(S.arms, S.rank) + '<div><p class="pre">' + anc.died + ' · Succession</p><h2 id="sheet-title">' + h(anc.name) + ' has died</h2>' +
      '<p>Aged ' + anc.age + ', a ' + h(lc(H.TRADES[anc.trade].name)) + ' of ' + h(anc.placeName||H.PLACES[anc.place].name) + '. They leave ' + num(anc.gold) + ' gold. Who takes over the house?</p>' +
      '<p class="note">Will: ' + h(H.WILLS[S.will].name) + '.</p></div></div></div>' + '<div class="dyn-heirs">'+heirs.map(function(e){return dynHeir(e,true);}).join('')+'</div>';
  }

  function endSheet() {
    return '<p class="pre">The end of the line</p><h2 id="sheet-title">House ' + h(S.house) + ' dies out</h2>' + legacyBody(true) +
      '<button type="button" class="primary" data-a="newgame-start">Found a new house</button>';
  }

  function talentSheet() {
    var q = H.talentPending(S);
    return '<p class="pre">Level ' + q.lv + '</p><h2 id="sheet-title">A talent as a ' + h(lc(H.TRADES[q.trade].name)) + '</h2>' +
      '<p>Years of practice have made you stand out. Choose what you are known for. The choice is yours alone and cannot be changed.</p>' +
      '<div class="list">' + q.opts.map(function (o) {
        return '<button type="button" class="row" data-a="talent" data-v="' + o.id + '"><span class="rt"><span class="rn">' + h(o.name) + '</span><span class="rd">' + h(o.text) + '</span></span><span class="go" aria-hidden="true">›</span></button>';
      }).join('') + '</div>';
  }

  function legacyBody(final) {
    var ach = H.achievements(S), done = ach.filter(function (a) { return a.done; }).length, place = H.myPlace(S), yrs = S.year - (S.start || H.LEGACY_START_YEAR);
    var out = '<div class="card"><dl class="kv"><dt>Years</dt><dd>' + yrs + ' (' + (S.start || H.LEGACY_START_YEAR) + '–' + S.year + ')</dd><dt>Generations</dt><dd>' + S.gen + '</dd>' +
      '<dt>Prestige</dt><dd>' + num(S.prestige) + '</dd><dt>Standing</dt><dd>#' + place + ' of ' + (S.rivals.length + 1) + ' houses</dd>' +
      (bestScore() ? '<dt>Best on this device</dt><dd>' + num(Math.max(bestScore(), S.prestige)) + '</dd>' : '') + '</dl>' +
      '<p style="margin-top:8px"><b>' + h(H.verdict(S.prestige)) + '</b></p></div>' +
      '<button type="button" class="ghost" data-a="book" style="margin-top:10px">Read the Book of the House</button>' +
      '<button type="button" class="ghost" data-a="epilogue" style="margin-top:8px">Epilogue and share card</button>' +
      (S.daily ? '<button type="button" class="ghost" data-a="dailycopy" style="margin-top:8px">Copy my daily result to share</button>' : '') +
      '<p class="small muted" style="margin:8px 0 0">' + (S.daily ? 'Daily challenge ' + h(S.daily) + ' · ' : h(H.SCENARIOS[S.scenario || 'standard'].name) + ' · ') + h(H.ORIGINS[S.origin || 'serf'].name) + ' · ' + h(H.DIFF[S.diff || 'normal'].name) + ' difficulty. Achievements unlock founder perks for later houses on this device.</p>' +
      '<h2 class="sh">Achievements (' + done + ' of ' + ach.length + ')</h2><ul class="ach">' + ach.map(function (a) {
        return '<li class="' + (a.done ? 'done' : '') + '"><span class="mk" aria-hidden="true">' + (a.done ? '✓' : '·') + '</span><span><b>' + h(a.name) + '</b><span class="small muted"> ' + h(a.text) + '</span></span></li>'; }).join('') + '</ul>' +
      '<h2 class="sh">The line of heirs</h2><ol class="tree">';
    S.ancestors.forEach(function (a) {
      out += '<li class="node">' + portrait({ name: a.name, gen: a.g, age: a.age, sex: a.sex, title: a.title }, { small: true, trade: a.trade, rank: a.rank }) +
        '<div class="nb"><div><b>' + h(a.name) + '</b> <span class="muted small">gen ' + a.gen + '</span></div><div class="small muted">' + a.born + '–' + a.died + ' · ' + h(H.RANKS[a.rank].name) + ' ' + h(lc(H.TRADES[a.trade].name)) + ' · ' + h(a.placeName||H.PLACES[a.place].name) +
        (a.council ? ' · ' + h(H.COUNCIL[a.council].name) : '') + '</div></div></li>';
    });
    if (!final) out += '<li class="node now">' + portrait(S.p, { small: true, trade: S.p.trade, rank: S.rank }) + '<div class="nb"><div><b>' + h(S.p.name) + '</b> <span class="muted small">gen ' + S.gen + ', now</span></div><div class="small muted">Born ' + (S.year - S.p.age) + ' · ' + h(H.rankAt(S,S.rank).name) + ' ' + h(lc(H.TRADES[S.p.trade].name)) + '</div></div></li>';
    out += '</ol>';
    return out;
  }
  function legacySheet() {
    var m = sheet && sheet.msg ? '<p class="note k-good" role="status">' + h(sheet.msg) + '</p>' : '';
    return '<h2 id="sheet-title">Legacy of House ' + h(S.house) + '</h2><div class="legacy-arms">' + armsSVG(S.arms, S.rank, true) + '</div>' + m + legacyBody(false) + closeBtn();
  }

  function saveSheet() {
    var m = sheet.msg ? '<p class="note k-' + (sheet.bad ? 'bad' : 'good') + '" role="status">' + h(sheet.msg) + '</p>' : '';
    return '<h2 id="sheet-title">Save and load</h2><p class="note">The game saves itself in this browser. To keep a copy, or to move to another device, copy the code or download the file.</p>' +
      (S ? '<div class="field"><label for="sv-out">Your save code</label><textarea id="sv-out" class="ta" readonly rows="3">' + h(encodeSave()) + '</textarea></div>' +
      '<div class="two"><button type="button" class="ghost" data-a="copysave">Copy code</button>' + (dl ? '<button type="button" class="ghost" data-a="dlsave">Download file</button>' : '<span></span>') + '</div><div class="sep"></div>' : '') +
      '<div class="field"><label for="sv-in">Load a save</label><textarea id="sv-in" class="ta" rows="3" placeholder="Paste a save code here" spellcheck="false"></textarea></div>' +
      '<div class="two"><button type="button" class="ghost filebtn" data-a="pickfile">Choose a file</button><input type="file" id="sv-file" accept=".json,.txt,text/plain,application/json" hidden><button type="button" class="primary small" data-a="importsave">Load</button></div>' + m +
      '<p class="warn">Loading replaces the game you are playing now. The game being replaced is kept as one backup.</p>' + (hasBackup() ? '<button type="button" class="ghost" data-a="restorebackup">Restore the previous game (swaps with the current one)</button>' : '') + closeBtn();
  }

  function rulesSheet() {
    return '<h2 id="sheet-title">How it works</h2><ul class="bul">' +
      '<li>Each year you have two actions: work, learn, court, buy, travel. Then you pass the year. Events come along and ask you to decide.</li>' +
      '<li>Places are real-world territories, but the governments are simulated: each country can change its regime on its own, in an alternate history.</li>' +
      '<li>Gold keeps the household going. If it runs out you go hungry and lose health and prestige.</li>' +
      '<li>Prestige is your score. It comes from rank, property, marriages, children, great deeds and the Church.</li>' +
      '<li>When you die, pick an heir from your children or grandchildren. They keep the house, part of the gold, and what they learned from you. The lord takes a heriot first.</li>' +
      '<li>Children inherit looks and traits from both parents. Teach them, send them to the abbey, army or Studium, or arrange their futures.</li>' +
      '<li>Your will sets how the gold is split. Rank gates houses, trades, land and marriage. Three rival houses compete with you for standing.</li>' +
      '<li>A noble can buy counties from the crown, earn titles from baron to duke, raise banners, keep a court and go to war with the neighbouring kingdoms. A duke with a strong army can claim the throne.</li>' +
      '<li>Later ages open the sea and the banks: build ships and found colonies, borrow and deposit gold, sign treaties and alliances with other kingdoms, and put your grown children to work at court as general, diplomat or chaplain. Old chains of history reach you too, from crusades to the inquisitor.</li>' +
      '<li>In towns you can join the guild of your trade, rise through its ranks, and stand for the town council. A village has no guild, only an elected reeve.</li>' +
      '<li>At levels 3 and 5 in a trade you choose a talent that sets you apart.</li>' +
      '<li>Each year has two seasons, one per action. Each generation sets three goals. Children receive proposals of marriage that you can accept or let lapse.</li>' +
      '<li>Prices of goods rise and fall. Buy cheap goods, store them in a warehouse or carry them between towns, and sell when they are dear or wanted. Build a chapel, library, stable, granary or infirmary on your estate.</li>' +
      '<li>You may scheme against rival houses, though careless plots make enemies. Choose your coat of arms, your starting age and your origin, or play the daily challenge with the same events as everyone else today.</li>' +
      '<li>The world moves through thirteen simulated ages, with sixteen possible starting ages. Prices and wages change; modern careers unlock as the ages advance, while modern politics is still in development.</li>' +
      '<li><b>A world of its own.</b> Unless you choose recorded history, every new game has its own pace: ages arrive earlier or later than in the history books, some countries lead and others lag, and a prosperous country at peace advances a little faster. See Realm → Progress → Ages of the world.</li>' +
      '<li>When a line ends, the legacy screen shows your achievements and the family tree. Use Menu, Save and load to keep a copy of your game.</li></ul>' + closeBtn();
  }

  function ancestorsSheet() {
    return '<h2 id="sheet-title">The ancestors</h2><div class="list">' + S.ancestors.slice().reverse().map(function (a) {
      return '<div class="card"><b>' + h(a.name) + '</b> <span class="muted small">gen ' + a.gen + '</span><div class="small muted">' + a.born + '–' + a.died + ' · aged ' + a.age + '<br>' +
        h(H.RANKS[a.rank].name) + ', ' + h(lc(H.TRADES[a.trade].name)) + ' ' + a.lv + ', ' + h(H.HOUSES[a.house].short) + ' in ' + h(a.placeName||H.PLACES[a.place].name) + '</div></div>';
    }).join('') + '</div>' + closeBtn();
  }

  function willSheet() {
    return '<h2 id="sheet-title">Your will</h2><p class="note">It takes effect when you die.</p><div class="list">' + H.WILL_ORDER.map(function (w) {
      return '<button type="button" class="row' + (S.will === w ? ' on-trade' : '') + '" data-a="setwill" data-v="' + w + '"><span class="rt"><span class="rn">' + h(H.WILLS[w].name) + (S.will === w ? ' ✓' : '') + '</span><span class="rd">' + h(H.WILLS[w].text) + '</span></span></button>';
    }).join('') + '</div>' + closeBtn();
  }

  function bookText() { return H.bookTitle(S) + '\n\n' + H.book(S).join('\n\n'); }
  function bookSheet() {
    var m = sheet.msg ? '<p class="note k-good" role="status">' + h(sheet.msg) + '</p>' : '';
    return '<h2 id="sheet-title">' + h(H.bookTitle(S)) + '</h2><div class="v9-book"><div class="v9-bookhead">The record of House '+h(S.house)+'</div>' + H.book(S).map(function (t) { return '<p>' + h(t) + '</p>'; }).join('') + '</div>' + m +
      '<button type="button" class="ghost" data-a="bookcopy">Copy the book as text</button>' + closeBtn();
  }
  function copyPlain(t) {
    var ok = function () { sheet = { type: 'legacy', msg: 'Copied. Paste it to a friend.' }; render(); };
    var fb = function () {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-999px;top:0';
      document.body.appendChild(ta); ta.select();
      var good = false; try { good = document.execCommand('copy'); } catch (e) { good = false; }
      document.body.removeChild(ta);
      if (good) ok(); else { sheet = { type: 'legacy', msg: 'Could not copy: ' + t }; render(); }
    };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(ok, fb); return; } } catch (e) { /* fall through */ }
    fb();
  }

  /* ---------- the epilogue and the share card ---------- */
  var epiImg = null, epiBlob = null;
  function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
    var words = String(text).split(' '), line = '', n = 0;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { if (maxLines && n + 1 >= maxLines) { ctx.fillText(line + '…', x, y); return y + lh; } ctx.fillText(line, x, y); y += lh; n++; line = words[i]; } else line = test;
    }
    if (line) { ctx.fillText(line, x, y); y += lh; }
    return y;
  }
  function drawCard(img, cb) {
    var E = H.epilogue(S), W = 1080, Ht = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = Ht;
    var c = cv.getContext('2d'), serif = 'Georgia, "Iowan Old Style", Palatino, "Times New Roman", serif', ink = '#2a2118', gold = '#a87a1f', red = '#8c2f26';
    var g = c.createLinearGradient(0, 0, 0, Ht); g.addColorStop(0, '#efe5cb'); g.addColorStop(1, '#ddd0ae'); c.fillStyle = g; c.fillRect(0, 0, W, Ht);
    c.strokeStyle = ink; c.lineWidth = 6; c.strokeRect(36, 36, W - 72, Ht - 72); c.lineWidth = 2; c.strokeRect(54, 54, W - 108, Ht - 108);
    c.textAlign = 'center'; c.fillStyle = gold; c.font = 'bold 30px ' + serif; c.fillText('HEIRS OF THE WORLD', W / 2, 120);
    c.fillStyle = ink; c.font = 'bold 76px ' + serif; c.fillText('House ' + S.house, W / 2, 215);
    c.fillStyle = red; c.font = 'italic 38px ' + serif; c.fillText(E.sub + ' · ' + S.gen + (S.gen === 1 ? ' generation' : ' generations'), W / 2, 272);
    if (img) c.drawImage(img, W / 2 - 110, 305, 220, 319);
    c.fillStyle = ink; c.font = 'italic 44px ' + serif; wrapText(c, E.verdict, W / 2, 690, 860, 54, 2);
    var rows = E.stats.slice(0, 7), y0 = 785;
    c.textAlign = 'left';
    rows.forEach(function (r, i) {
      var col = i % 2, row = Math.floor(i / 2), x = 130 + col * 450, y = y0 + row * 92;
      c.fillStyle = '#66584a'; c.font = '26px ' + serif; c.fillText(r[0].toUpperCase(), x, y);
      c.fillStyle = ink; c.font = 'bold 40px ' + serif; c.fillText(r[1], x, y + 46);
    });
    c.textAlign = 'center'; c.fillStyle = '#66584a'; c.font = 'italic 28px ' + serif;
    c.fillText(S.p.name + ' holds the house now, as ' + (S.realm && S.realm.title ? lc(H.titleName(S)) : lc(H.RANKS[S.rank].name)) + '.', W / 2, 1185);
    c.fillStyle = gold; c.font = 'bold 24px ' + serif; c.fillText('A DYNASTY ACROSS THE GENERATIONS', W / 2, 1245);
    try { cv.toBlob(function (b) { epiBlob = b; cb(cv.toDataURL('image/png')); }, 'image/png'); } catch (e) { cb(null); }
  }
  function openEpilogue() {
    sheet = { type: 'epilogue' }; epiImg = null; epiBlob = null; render();
    var done = function (img) { drawCard(img, function (url) { epiImg = url; if (sheet && sheet.type === 'epilogue') render(); }); };
    try {
      var svg = armsSVG(S.arms, S.rank, true).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="319" '), im = new Image();
      im.onload = function () { done(im); }; im.onerror = function () { done(null); };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    } catch (e) { done(null); }
  }
  function epilogueSheet() {
    var E = H.epilogue(S), m = sheet.msg ? '<p class="note k-good" role="status">' + h(sheet.msg) + '</p>' : '';
    return '<h2 id="sheet-title">' + h(E.title) + '</h2>' +
      (epiImg ? '<img class="epicard" src="' + epiImg + '" alt="Share card for House ' + h(S.house) + '">' : '<p class="small muted">Drawing the card…</p>') +
      '<p class="small muted">Press and hold the card to save it, or use the buttons.</p>' + m +
      '<div class="two"><button type="button" class="ghost" data-a="epishare">Share card</button><button type="button" class="ghost" data-a="epidl">Download card</button></div>' +
      '<button type="button" class="ghost" data-a="epicopy" style="margin-top:8px">Copy the epilogue as text</button>' +
      '<div class="book" style="margin-top:12px">' + E.paras.map(function (t) { return '<p>' + h(t) + '</p>'; }).join('') + '</div>' + closeBtn();
  }
  function epiMsg(t) { sheet = { type: 'epilogue', msg: t }; render(); }
  function copyEpilogue() {
    var t = H.epilogue(S).text, ok = function () { epiMsg('Copied. Paste it to a friend.'); };
    var fb = function () {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-999px;top:0';
      document.body.appendChild(ta); ta.select();
      var good = false; try { good = document.execCommand('copy'); } catch (e) { good = false; }
      document.body.removeChild(ta);
      if (good) ok(); else epiMsg('Could not copy automatically. Select the text below by hand.');
    };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(ok, fb); return; } } catch (e) { /* fall through */ }
    fb();
  }
  function shareCard() {
    var E = H.epilogue(S), txt = 'House ' + S.house + ', ' + E.sub + ': ' + S.gen + ' generations, ' + S.prestige + ' prestige. ' + E.verdict + '.';
    try {
      if (epiBlob && navigator.canShare && window.File) {
        var f = new File([epiBlob], 'house-' + S.house + '.png', { type: 'image/png' });
        if (navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: E.title, text: txt }).then(function () {}, function () {}); return; }
      }
      if (navigator.share) { navigator.share({ title: E.title, text: txt }).then(function () {}, function () {}); return; }
    } catch (e) { /* fall through */ }
    epiMsg('Sharing is not available here. Press and hold the card to save it, or copy the text.');
  }
  function downloadCard() {
    if (!epiBlob) { epiMsg('The card is not ready yet.'); return; }
    try {
      var a = document.createElement('a'); a.href = URL.createObjectURL(epiBlob); a.download = 'house-' + S.house + '.png';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      epiMsg('Download started. If nothing happened, press and hold the card to save it.');
    } catch (e) { epiMsg('Download is not available here. Press and hold the card to save it.'); }
  }
  function copyBook() {
    var t = bookText(), ok = function () { sheet = { type: 'book', msg: 'Copied. Paste it into any note or document.' }; render(); };
    var fb = function () {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-999px;top:0';
      document.body.appendChild(ta); ta.select();
      var good = false; try { good = document.execCommand('copy'); } catch (e) { good = false; }
      document.body.removeChild(ta);
      if (good) ok(); else { sheet = { type: 'book', msg: 'Could not copy automatically. Select the text above by hand.' }; render(); }
    };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(ok, fb); return; } } catch (e) { /* fall through */ }
    fb();
  }
  function goalsSheet() {
    var gl = H.goalList(S);
    return '<h2 id="sheet-title">Goals for ' + h(S.p.name) + '</h2><p class="note">Each generation sets three goals. Reaching one earns prestige at once.</p><ul class="goals">' + gl.map(function (g) {
      return '<li class="' + (g.done ? 'done' : '') + '"><span class="mk" aria-hidden="true">' + (g.done ? '✓' : '·') + '</span><span>' + h(g.text) + '<span class="small muted"> +' + g.reward + ' prestige' + (g.done ? ', done' : '') + '</span></span></li>'; }).join('') + '</ul>' + closeBtn();
  }
  function armsSheet() {
    return '<h2 id="sheet-title">Coat of arms of House ' + h(S.house) + '</h2><p class="note">It grows grander with your rank: a border for burghers, a helm for gentry, a crown for nobles.</p>' + armsPicker(S.arms) + closeBtn();
  }
  function dailyText() { return 'Heirs of the World, daily challenge ' + S.daily + ': House ' + S.house + ' reached ' + num(S.prestige) + ' prestige in ' + S.gen + ' generations (' + S.year + '). ' + H.verdict(S.prestige) + '.'; }
  function menuSheet() {
    return '<h2 id="sheet-title">Menu</h2><p class="v10-sheetnote">Manage your campaign, review your dynasty and adjust how the journey is presented.</p>' +
      '<div class="v10-menu">' +
      /* 0.8.1: the AI edition puts its game master first */
      (window.HOTWAI ? '<section class="v10-menu-section"><h3 class="v10-menu-heading">Game master</h3><div class="v10-menu-list">' + window.HOTWAI.menuRow(S) + '</div></section>' : '') +
      (H.time ? '<section class="v10-menu-section"><h3 class="v10-menu-heading">How you play</h3><div class="v10-menu-list">' + (H.time.STYLE_ORDER || []).map(function (id) { var St = H.time.STYLES[id], on = H.time.style(S) === id, needAI = id === 'adventure' && !(window.HOTWAI && H.ai && H.ai.active(S)); return '<button type="button" class="row" data-a="style" data-v="' + id + '" aria-pressed="' + on + '"' + (S.phase === 'year' ? '' : ' disabled') + '><span class="rt"><span class="rn">' + h(St.name) + '</span><span class="rd">' + h(St.text + (needAI ? ' Adventures need the Living World AI on (Game master, below).' : '')) + '</span></span><span class="go" aria-hidden="true">' + (on ? '✓' : '') + '</span></button>'; }).join('') + '</div><p class="note">The same game and the same save: switch between years whenever you like.</p></section>' : '') +
      '<section class="v10-menu-section"><h3 class="v10-menu-heading">Campaign</h3><div class="v10-menu-list">' +
      '<button type="button" class="row" data-a="goals"><span class="rt"><span class="rn">Goals</span><span class="rd">Three aims for this generation</span></span><span class="go">›</span></button>' +
      '<button type="button" class="row" data-a="v9toggle"><span class="rt"><span class="rn">Annual reviews: '+(S.v9SkipReview?'off':'on')+'</span><span class="rd">Show the review after each year; latest remains in the chronicle</span></span><span class="go">›</span></button>' +
      '<button type="button" class="row" data-a="hints"><span class="rt"><span class="rn">Hints: ' + (S.hints ? 'on' : 'off') + '</span><span class="rd">Short tips for what to do next</span></span><span class="go">›</span></button>' +
      '<button type="button" class="row" data-a="rules"><span class="rt"><span class="rn">How it works</span><span class="rd">Core rules, economy and succession</span></span><span class="go">›</span></button>' +
      '</div></section>' +
      '<section class="v10-menu-section"><h3 class="v10-menu-heading">Dynasty</h3><div class="v10-menu-list">' +
      '<button type="button" class="row" data-a="legacy"><span class="rt"><span class="rn">Legacy and family tree</span><span class="rd">Achievements and the line of heirs <span class="v10-badge">House</span></span></span><span class="go">›</span></button>' +
      '<button type="button" class="row" data-a="portraitgallery"><span class="rt"><span class="rn">Portrait gallery</span><span class="rd">18 faces, regalia and accessories</span></span><span class="go">›</span></button>' +
      '<button type="button" class="row" data-a="armsheet"><span class="rt"><span class="rn">Coat of arms</span><span class="rd">Change your colours and symbol</span></span><span class="go">›</span></button>' +
      '<button type="button" class="row" data-a="book"><span class="rt"><span class="rn">Book of the House</span><span class="rd">The story of your family so far</span></span><span class="go">›</span></button>' +
      '<button type="button" class="row" data-a="epilogue"><span class="rt"><span class="rn">Epilogue and share card</span><span class="rd">A card and a story of your house to share</span></span><span class="go">›</span></button>' +
      '</div></section>' +
      '<section class="v10-menu-section"><h3 class="v10-menu-heading">Save & reset</h3><div class="v10-menu-list">' +
      '<button type="button" class="row" data-a="savesheet"><span class="rt"><span class="rn">Save and load</span><span class="rd">Export or import a save code</span></span><span class="go">›</span></button>' +
      '<button type="button" class="row" data-a="newgame"><span class="rt"><span class="rn">Start a new house</span><span class="rd">Erases the current game</span></span><span class="go">›</span></button>' +
      '</div></section>' +
      '</div><div class="v10-version" role="note">Heirs of the World · ' + h(buildName() || 'Beta') + '</div>' + closeBtn();
  }

  function newGameSheet() {
    return '<h2 id="sheet-title">Start over?</h2><p>House ' + h(S.house) + ' and all its history will be erased. This cannot be undone.</p>' +
      '<button type="button" class="primary" data-a="newgame-start">Erase and begin again</button>' + closeBtn('Keep playing');
  }

  /* ---------- drawing ---------- */

  function render() {
    H.geo.activate(S && S.geography);
    if (S && H.unstick && H.unstick(S)) save();
    if(S){H.politics.ensure(S,false);H.globalPower.ensure(S);H.globalPower.reconcile(S);H.technology.ensure(S);H.beta.ensure(S);H.conquest.ensure(S);H.living.ensure(S);}
    var eraId = S ? H.eraOf(S).id : 'landed';
    app.className = 'app'+(S&&H.modernSociety(S)?' hotw-modern hotw-era-'+eraId:'');
    if (!S) { app.innerHTML = startHTML(); }
    else {
      v5Actions = H.listActions(S);
      var body = tab === 'life' ? lifeHTML() : v5Other();
      var loc=H.geo.current(S), birth=H.geo.birthplace(S.geography);
      var geoNote=loc&&birth?'<div class="pad small muted geo-line" title="Real-world territories · dynamic alternate-history governments">'+h(H.geo.countryName(S.geography)+' · '+loc.name+' · Born in '+birth.name)+'</div>':'';
      app.innerHTML = (saveFailed ? '<p class="save-warn" role="alert">Could not save on this device (storage may be full or blocked). Your progress is kept only while this page stays open. Use Menu → Save and load to export a save code.</p>' : '') + topHTML() + geoNote + v5HUD() + body + v5Year() + tabsHTML();
      app.setAttribute('data-tab',tab);
    }
    drawSheet();
    if (Art) Art.paintAll(document);
    document.documentElement.setAttribute('data-era', eraId);
  }

  function drawSheet() {
    var sh = S ? sheetHTML() : (sheet && sheet.type === 'rules' ? { forced: false, html: rulesSheet() } : sheet && sheet.type === 'save' ? { forced: false, html: saveSheet() } : null);
    if (!sh || !sh.html) {
      if (!veil.hidden) { veil.hidden = true; document.documentElement.classList.remove('locked'); if (lastFocus && document.contains(lastFocus)) { try { lastFocus.focus(); } catch (e) { /* gone */ } } }
      return;
    }
    var wasHidden = veil.hidden, keep = null;
    if (wasHidden) lastFocus = document.activeElement;
    else { var ae = document.activeElement; if (ae && ae !== sheetEl && sheetEl.contains(ae)) keep = { id: ae.id || '', a: ae.getAttribute('data-a') || '', v: ae.getAttribute('data-v') || '' }; }
    sheetEl.innerHTML = sh.html;
    sheetEl.setAttribute('data-forced', sh.forced ? '1' : '');
    veil.hidden = false;
    document.documentElement.classList.add('locked');
    if (wasHidden || sh.forced) sheetEl.scrollTop = 0;
    if (Art) Art.paintAll(sheetEl);
    if (wasHidden || sh.forced) sheetEl.focus();
    else if (keep) {
      /* 0.4.3: a keyboard user keeps their place when the sheet redraws (same control, else the first control, else the sheet) */
      var again = keep.id && document.getElementById(keep.id) || (keep.a && sheetEl.querySelector('[data-a="' + keep.a + '"]' + (keep.v ? '[data-v="' + keep.v.replace(/"/g, '\\"') + '"]' : ''))) || sheetEl.querySelector('button:not(:disabled)') || sheetEl;
      if (again && again.focus && again !== document.activeElement) again.focus();
    }
  }

  function pass() {
    if(!S||S.phase!=='year'||S.v9Unread)return;
    mark = S.n; v9Start();
    if (H.passYear(S)) { v9Finish(); save(); render(); window.scrollTo(0, 0); } else delete S.v9Pending;
  }

  /* ---------- taps ---------- */

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-a]');
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v');
    if (a.indexOf('ai-') === 0) { if (window.HOTWAI) window.HOTWAI.click(a, v); return; }
    if (a === 'tab') { tab = v; render(); window.scrollTo(0, 0); return; }
    if (a === 'year') { pass(); return; }
    if (a === 'twait') { if (H.time && H.time.wait(S, v)) { save(); render(); } return; }
    if (a === 'style') { if (H.time && H.time.setStyle && H.time.setStyle(S, v)) save(); sheet = { type: 'menu' }; render(); return; }
    if (a === 'timemode') { if (H.time && H.time.set(S, liv() ? 'classic' : 'living')) { save(); } sheet = { type: 'menu' }; render(); return; }
    if(a==='v9toggle'){S.v9SkipReview=!S.v9SkipReview;S.v9Unread=false;save();sheet={type:'menu'};render();return;}
    if(a==='v9dismiss'){S.v9Unread=false;sheet=null;save();render();return;}
    if(a==='v9last'){sheet={type:'v9last'};render();return;}
    if(a==='v9filter'){v9Filter=['all','major','family'].indexOf(v)>=0?v:'all';render();return;}
    if (a === 'goals') { sheet = { type: 'goals' }; render(); return; }
    if (a === 'armsheet') { sheet = { type: 'armsheet' }; render(); return; }
    if (a === 'arm') { var kv = v.split(':'), tgt = S ? S.arms : sug.arms, y0 = window.scrollY; tgt[kv[0]] = kv[1]; if (S) save(); render(); window.scrollTo(0, y0); return; }
    if (a === 'dailycopy') { copyPlain(dailyText()); return; }
    if (a === 'tip') { H.seenTip(S, v); save(); render(); return; }
    if (a === 'hints') { S.hints = !S.hints; save(); sheet = { type: 'menu' }; render(); return; }
    if (a === 'dynprofile') { sheet={type:'dynprofile',id:v};render();return; }
    if(a==='v83filter'){v83Filter=['all','m','f'].indexOf(v)>=0?v:'all';render();sheetEl.scrollTop=0;return;}
    if(a==='v84age'){v84AgeFilter=['all','0','1','2','3','4','5'].indexOf(v)>=0?v:'all';render();sheetEl.scrollTop=0;return;}
    if(a==='portraitgallery'){v83Filter='all';v84AgeFilter='all';sheet={type:'portraitgallery'};render();sheetEl.scrollTop=0;return;}
    if (a === 'k7confirm') {var q=v.split('|');sheet={type:'k7confirm',id:q[0],arg:q[1]};render();return;}
    if (a === 'dynmatch') {var q=v.split('|');sheet={type:'dynconfirm',id:q[0],arg:q[1]};render();return;}
    if (a === 'dynfilter') {var q=v.split('|');sheet={type:'choice',id:q[0],member:q[1]};render();return;}
    if (a === 'v5pane') { v5Pane[tab]=v; render(); return; }
    if (a === 'v5lock') { v5Locked[v]=!v5Locked[v]; render(); return; }
    if (a === 'grp') { grp = v; render(); return; }
    if (a === 'locked') { showLocked = !showLocked; render(); return; }
    if (a === 'trade') { if (H.setTrade(S, v)) { save(); render(); } return; }
    if (a === 'act') {
      var act = H.listActions(S).filter(function (x) { return x.id === v; })[0];
      if (!act || !act.on) return;
      if (act.choice) { sheet = { type: 'choice', id: v }; render(); return; }
      mark = S.n;
      if (H.act(S, v)) { save(); render(); }
      return;
    }
    if (a === 'pick') {
      var id = sheet && sheet.id;
      mark = S.n;
      if (H.act(S, id, v)) { sheet = null; save(); render(); }
      return;
    }
    if (a === 'event') { mark = Math.min(mark, S.n); if (H.chooseEvent(S, Number(v))) { v9Finish(); save(); render(); window.scrollTo(0, 0); } return; }
    if (a === 'heir') { mark = S.n; if (H.succeed(S, Number(v))) { sheet = null; tab = 'life'; save(); render(); window.scrollTo(0, 0); } return; }
    if (a === 'notice') { S.notices.shift(); save(); render(); return; }
    if (a === 'close') { sheet = null; render(); return; }
    if (a === 'talent') { if (H.pickTalent(S, v)) { save(); render(); } return; }
    if (a === 'town') { sheet = { type: 'town', id: v }; render(); return; }
    if (a === 'loc') { sheet = { type: 'locality', id: v }; render(); return; }
    if (a === 'cmap') { cmapAct(v); render(); var keep=document.querySelector('[data-a="cmap"][data-v="'+v+'"]'); if(keep&&!keep.disabled)keep.focus(); return; }
    if (a === 'cmapz') { cmapZoomTo(v); render(); return; }
    if (a === 'prov') { sheet = { type: 'prov', id: v }; render(); return; }
    if (a === 'townact') {
      var ci = v.indexOf(':'), tp = [v.slice(0, ci), v.slice(ci + 1)]; mark = S.n;
      if (H.act(S, tp[0], tp[1])) { sheet = null; tab = 'life'; save(); render(); window.scrollTo(0, 0); }
      return;
    }
    if (a === 'book') { sheet = { type: 'book' }; render(); return; }
    if (a === 'bookcopy') { copyBook(); return; }
    if (a === 'epilogue') { openEpilogue(); return; }
    if (a === 'epicopy') { copyEpilogue(); return; }
    if (a === 'epishare') { shareCard(); return; }
    if (a === 'epidl') { downloadCard(); return; }
    if (a === 'legacy') { sheet = { type: 'legacy' }; render(); return; }
    if (a === 'savesheet' || a === 'loadsheet') { sheet = { type: 'save' }; render(); return; }
    if (a === 'copysave') { copyText(encodeSave()); return; }
    if (a === 'dlsave') { downloadSave(); return; }
    if (a === 'importsave') { importSave(); return; }
    if (a === 'pickfile') { var fi = document.getElementById('sv-file'); if (fi) fi.click(); return; }
    if (a === 'restorebackup') { restoreBackup(); return; }
    if (a === 'menu') { sheet = { type: 'menu' }; render(); return; }
    if (a === 'rules') { sheet = { type: 'rules' }; render(); return; }
    if (a === 'ancestors') { sheet = { type: 'ancestors' }; render(); return; }
    if (a === 'will') { sheet = { type: 'will' }; render(); return; }
    if (a === 'setwill') { H.setWill(S, v); save(); sheet = null; render(); return; }
    if (a === 'newgame') { sheet = { type: 'newgame' }; render(); return; }
    if (a === 'newgame-start') { wipe(); geoCountry='PT';geoBirth='pt-sacavem'; S = null; sheet = null; tab = 'life'; v5Pane={family:'household',estate:'residence',realm:'map',chron:'history'};v5Locked={}; sug = H.suggestion(); nameTouched = false; render(); window.scrollTo(0, 0); return; }
    if (a === 'worldroll') { worldSeed = rollWorld(); refreshWorld(); var wl = document.getElementById('world-roll'); if (wl) wl.focus(); return; }
    if (a === 'reroll') { sug = H.suggestion(sug.sex); sug.house = document.getElementById('in-house') ? document.getElementById('in-house').value : sug.house; nameTouched = false; render(); return; }
  });

  function say(msg, bad) { sheet = { type: 'save', msg: msg, bad: !!bad }; render(); }
  function copyText(t) {
    var done = function () { say('Copied. Paste it somewhere safe.'); };
    var fallback = function () {
      var ta = document.getElementById('sv-out');
      try { ta.focus(); ta.select(); if (document.execCommand('copy')) { done(); return; } } catch (e) { /* fall through */ }
      say('Could not copy automatically. Select the code above and copy it by hand.', true);
    };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, fallback); return; } } catch (e) { /* fall through */ }
    fallback();
  }
  /* Inside the artifact viewer a file is offered through the downloads capability; as a plain page it is a normal download. */
  var dl = null;
  if (window.claude && window.claude.use) {
    try { Promise.resolve(window.claude.use('downloads')).then(function (d) { dl = d || null; }, function () { dl = null; }); } catch (e) { dl = null; }
  } else dl = 'plain';
  function downloadSave() {
    var name = 'heirs-of-aldermere-' + S.year + '.txt', data = encodeSave();
    if (dl && dl !== 'plain') {
      dl.save({ filename: name, data: data }).then(function () { say('Save file offered. Check your downloads.'); },
        function (e) { say(e && e.code === 'declined' ? 'Download cancelled.' : 'Download is not available here. Use Copy code instead.', true); });
      return;
    }
    try {
      var blob = new Blob([data], { type: 'text/plain' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      say('Download started. If nothing happened, use Copy code instead.');
    } catch (e) { say('Download is not available here. Use Copy code instead.', true); }
  }
  function importSave() {
    var o = decodeSave((document.getElementById('sv-in') || {}).value);
    if (!o) { say('That does not look like a valid save code.', true); return; }
    var why = H.checkImport(o);
    if (why) { H.geo.activate(S && S.geography); say('That save is incomplete or damaged (' + why + '). Your current game was not changed.', true); return; }
    backupCurrent();
    S = o; v83PinRoster(!S.visualRoster); mark = S.n; tab = 'life'; sheet = null; save(); render(); window.scrollTo(0, 0);
  }
  /* 0.4.3: the game being replaced by a load is kept as one backup, so a wrong load can be undone from Save and load. */
  function backupCurrent() { if (S) { try { localStorage.setItem(KEY + '-backup', JSON.stringify(S)); } catch (e) { /* no room: loading still works */ } } }
  function hasBackup() { try { return !!localStorage.getItem(KEY + '-backup'); } catch (e) { return false; } }
  function restoreBackup() {
    var o = null; try { o = JSON.parse(localStorage.getItem(KEY + '-backup')); } catch (e) { /* unreadable */ }
    if (!o || !H.valid(o)) { say('There is no earlier game to restore.', true); return; }
    backupCurrent();
    S = o; v83PinRoster(!S.visualRoster); mark = S.n; tab = 'life'; sheet = null; save(); render(); window.scrollTo(0, 0);
  }
  document.addEventListener('change', function (ev) {
    if (ev.target.id !== 'sv-file' || !ev.target.files || !ev.target.files[0]) return;
    var fr = new FileReader();
    fr.onload = function () { var t = document.getElementById('sv-in'); if (t) t.value = String(fr.result || ''); };
    fr.readAsText(ev.target.files[0]);
  });

  document.addEventListener('submit', function (ev) {
    if (ev.target.id !== 'f-start') return;
    ev.preventDefault();
    var name = document.getElementById('in-name').value.trim() || sug.name;
    var house = document.getElementById('in-house').value.trim() || sug.house;
    var sx = document.querySelector('input[name="sex"]:checked');
    var og = document.querySelector('input[name="origin"]:checked'), df = document.querySelector('input[name="diff"]:checked');
    var pk = [].slice.call(document.querySelectorAll('input[name="perk"]:checked')).map(function (x) { return x.value; });
    var md = document.querySelector('input[name="mode"]:checked'), sc = document.querySelector('input[name="scn"]:checked'), daily = md && md.value === 'daily';
    var opts = { name: name, house: house, sex: sx ? sx.value : sug.sex, arms: sug.arms, hints: true };
    if (daily) { opts.daily = today(); opts.seed = H.hash('heirs-' + today()); H.setRng(H.seeded(opts.seed)); }
    else { opts.origin = og ? og.value : 'serf'; opts.diff = df ? df.value : 'normal'; opts.scenario = sc ? sc.value : 'standard'; opts.career = startCareer; opts.perks = pk.slice(0, H.perkSlots(metaLoad().done.length)); }
    if(!daily && geoCountry!=='legacy'){opts.history=worldHistory;if(worldHistory==='unique')opts.worldSeed=worldSeed;opts.geography=H.geo.create(geoCountry,geoBirth);if(!opts.geography){var q=document.getElementById('geo-query');startError(q&&q.value.trim()?'No birthplace matches your search. Clear the search, or pick another country.':'Choose a birthplace for your dynasty first.',q&&q.value.trim()?'geo-query':'geo-birth');return;}}
    startError('');
    S = H.newGame(opts); worldSeed = rollWorld();
    var stl = document.querySelector('input[name="style"]:checked'); if (!daily && stl && H.time && H.time.setStyle) { sug.style = stl.value; H.time.setStyle(S, stl.value); }
    mark = S.n - 1; tab = 'life';
    save(); render(); window.scrollTo(0, 0);
  });
  document.addEventListener('input', function (ev) {
    if(ev.target.id==='geo-query'||ev.target.id==='geo-birth')startError('');
    if(ev.target.id==='geo-query'){var ps=H.geo.search(geoCountry,ev.target.value), sel=document.getElementById('geo-birth');geoBirth=ps.some(function(p){return p.id===geoBirth;})&&ps.slice(0,150).some(function(p){return p.id===geoBirth;})?geoBirth:(ps[0]?ps[0].id:'');sel.disabled=!ps.length;sel.innerHTML=geoOptions(ps);refreshCareers();refreshDynastyPreview();return;}
    if (ev.target.id === 'in-name') { nameTouched = true; sug.name = ev.target.value; }
    if (ev.target.id === 'in-house') {sug.house = ev.target.value;refreshDynastyPreview();}
  });
  document.addEventListener('change', function (ev) {
    var n = ev.target.name;
    if(n==='geo-country'||n==='geo-birth')startError('');
    if(n==='geo-country'){geoCountry=ev.target.value;var ps=H.geo.list(geoCountry);geoBirth=ps.length?ps[0].id:'';var sel=document.getElementById('geo-birth');document.getElementById('geo-query').value='';sel.disabled=!ps.length;sel.innerHTML=geoOptions(ps);refreshCareers();refreshWorld();return;}
    if(n==='geo-birth'){geoBirth=ev.target.value;refreshCareers();refreshWorld();return;}
    if(n==='hist'){worldHistory=ev.target.value==='recorded'?'recorded':'unique';refreshWorld();return;}
    if (n === 'career') {startCareer=ev.target.value;return;}
    if (n === 'style' && H.time && H.time.STYLES[ev.target.value]) { sug.style = ev.target.value; var fst = document.getElementById('fs-style'); if (fst) fst.textContent = H.time.STYLES[sug.style].name; return; }
    if (n === 'origin' || n === 'diff') { sug[n] = ev.target.value; refreshCareers(); var sd2 = document.getElementById('fs-diff'); if (sd2) sd2.textContent = (H.DIFF[sug.diff] || H.DIFF.normal).name; return; }
    if (n === 'scn') { sug.scenario = ev.target.value; refreshCareers(); refreshWorld(); return; }
    if (n === 'mode') { sug.mode = ev.target.value; var fm = document.getElementById('f-start'); if (fm) fm.classList.toggle('daily', sug.mode === 'daily'); refreshWorld(); return; }
    if (n === 'perk') {
      var slots = H.perkSlots(metaLoad().done.length), on = [].slice.call(document.querySelectorAll('input[name="perk"]:checked'));
      if (on.length > slots) ev.target.checked = false;
      sug.perks = [].slice.call(document.querySelectorAll('input[name="perk"]:checked')).map(function (x) { return x.value; });
      return;
    }
    if (n !== 'sex') return;
    sug.sex = ev.target.value;
    if (!nameTouched) { sug.name = H.suggestion(sug.sex).name; document.getElementById('in-name').value = sug.name; }
  });

  document.addEventListener('keydown', function (ev) {
    var tg = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-a');
    if ((tg==='town'||tg==='prov') && ev.target.tagName.toLowerCase()==='g' && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); sheet = { type: tg, id: ev.target.getAttribute('data-v') }; render(); return; }
    if ((tg==='loc'||tg==='cmapz') && ev.target.tagName.toLowerCase()==='g' && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); if(tg==='loc')sheet = { type: 'locality', id: ev.target.getAttribute('data-v') }; else cmapZoomTo(ev.target.getAttribute('data-v')); render(); return; }
    if (veil.hidden) return;
    if (ev.key === 'Escape' && !sheetEl.getAttribute('data-forced')) {
      var n = S && S.notices.length;
      if (n) { S.notices.shift(); save(); } else sheet = null;
      render(); return;
    }
    if (ev.key !== 'Tab') return;
    var bs = [].slice.call(sheetEl.querySelectorAll('button:not(:disabled),input:not([hidden]):not([type=hidden]):not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]')).filter(function (x) { return x.offsetParent !== null || x.getClientRects().length; });
    if (!bs.length) { ev.preventDefault(); return; }
    var first = bs[0], last = bs[bs.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    else if (!sheetEl.contains(document.activeElement)) { ev.preventDefault(); first.focus(); }
  });
  veil.addEventListener('click', function (ev) {
    if (ev.target !== veil || sheetEl.getAttribute('data-forced')) return;
    if (S && S.notices.length) return;
    sheet = null; render();
  });

  /* ---------- start up ---------- */
  /* 0.8.1: the AI interface (ai-ui.js) draws its own sheet and saves through these few doors; it never touches S directly */
  if (window.HOTWAI) window.HOTWAI.attach({ key: KEY, S: function () { return S; }, save: save, render: render, sheet: function () { return sheet; }, open: function (o) { sheet = o; render(); }, h: h, closeBtn: closeBtn });
  function boot(data) {
    S = data && data.S && H.valid(data.S) ? data.S : load();
    if (S) { H.geo.activate(S.geography); v9Finish(); v83PinRoster(!S.visualRoster); mark = S.n; if (S.seed) H.setRng(H.seeded(S.seed + S.n * 7919)); }
    render();
    if (S && window.HOTWAI) window.HOTWAI.saved(S);
  }
  var hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(function () { return { S: S }; });
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
})();
