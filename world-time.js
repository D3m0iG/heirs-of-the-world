/* Heirs of the World: Living Time (Heirs AI 5.0, Beta 0.13.0; hooks for 8.0 in 0.16.0). Engine side, no browser APIs, loaded by the tests too.

   A choice per game, in the Menu: the classic year of two actions, or the living calendar.
   - Classic (the default, and every save made before 0.13): nothing here changes anything; core.js asks H.time and gets back what it
     always had (one action per deed, two a year, three with a steward).
   - Living calendar: the year is 365 days and every deed takes the time it takes: a conversation a day, a gift to the Church a week,
     courting a month, a season of work six months. The limit is no longer two turns but the days left in the year. The date moves as
     deeds are done; the player can also let a day, a week or a month pass, and the AI game master may interrupt that time with an event.
   What stays as it was: the year is still the engine's turn. Incomes, ageing, prices, the yearly events and the accounts are settled at the
   end of the year exactly as before, so the economy and saved games are not broken. A deed that earned something in one of the two
   seasons still takes half a year (work, a cargo run, a lesson, trying for a child), so nobody earns twice as much by being quick; what
   gets cheaper is everything short: talking, giving, buying, courting, treating with a house.
   Under the hood (core.js has four small hooks): s.acts counts days instead of actions, actsPerYear gives 365, each deed costs its days,
   and the season is the season of the date. With a steward every deed takes a third less time (the classic steward gives a third action). */
(function (root) {
  'use strict';
  var H = root.Heirs;
  if (!H) return;

  var YEAR = 365, SEASON = 182;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  /* Days each deed takes (before the steward). Anything not listed takes a season, so a deed from a later block can never be made cheaper by accident. */
  var DAYS = {
    work: SEASON, learn: SEASON, child: SEASON, cargo: SEASON, ships: SEASON, tech_research: SEASON,
    rest: 91, colonies: 91, polcampaign: 91, polrun: 91, space_agency: 91,
    teach: 60, build: 60,
    match: 30, adopt: 30, house: 30, workshop: 30, move: 30, resettle: 30, rank: 30, guild: 30, council: 30, intrigue: 30, fief: 30, polparty: 30, polminister: 30, patron: 30, post: 30,
    land: 14, destiny: 14, wed: 14, relic: 14, alliance: 14, treat: 14,
    donate: 7, vehicle: 7, stock: 7, sellstock: 7, staff: 7
  };
  /* Deeds of the AI layer (H.ai.time asks for these): a conversation takes a day; beginning a project two weeks. Wishes take no time. */
  var DEEDS = { talk: 1, project: 14, wish: 0 };
  var WAITS = { day: 1, week: 7, month: 30 };

  function living(s) { return !!(s && s.time && s.time.mode === 'living'); }
  function classicActs(s) { return H.ACTS_PER_YEAR + (s.staff && s.staff.steward ? 1 : 0); }
  function factor(s) { return H.ACTS_PER_YEAR / classicActs(s); }       /* a steward: deeds take a third less time */
  function round(d) { return Math.max(1, Math.round(d)); }
  /* Days a deed takes in this game now. A function in DAYS (registered by later blocks) gets the deed's argument. */
  function days(s, id, arg) {
    var d = DAYS[id], v = typeof d === 'function' ? d(s, arg) : typeof d === 'number' ? d : SEASON;
    return round(v * factor(s));
  }
  function deed(s, what) { var d = DEEDS[what]; return typeof d === 'number' ? (d ? round(d * factor(s)) : 0) : round(SEASON * factor(s)); }
  function duration(d) {
    if (d <= 1) return '1 day';
    if (d < 7) return d + ' days';
    if (d < 28) { var w = Math.round(d / 7); return w + ' week' + (w === 1 ? '' : 's'); }
    if (d < 350) { var m = Math.round(d / 30.4); return (m === 6 ? 'half a year' : m + ' month' + (m === 1 ? '' : 's')); }
    return '1 year';
  }
  /* The day of the year (0 = 1 January) from the days left. */
  function dayOf(s) { return Math.max(0, Math.min(YEAR - 1, YEAR - Math.max(0, s.acts))); }
  function dateOf(s) {
    var d = dayOf(s), m = 0;
    while (m < 11 && d >= MDAYS[m]) { d -= MDAYS[m]; m++; }
    return { day: d + 1, month: m, year: s.year };
  }
  function dateText(s) { var t = dateOf(s); return t.day + ' ' + MONTHS[t.month] + ' ' + t.year; }
  function shortDate(s) { var t = dateOf(s); return t.day + ' ' + MONTHS[t.month].slice(0, 3); }

  /* ---------- the hooks core.js calls ---------- */

  var T = H.time = {
    YEAR: YEAR, SEASON: SEASON, DAYS: DAYS, DEEDS: DEEDS, WAITS: WAITS, MONTHS: MONTHS,
    living: living, days: days, deed: deed, duration: duration, date: dateOf, dateText: dateText, shortDate: shortDate, day: dayOf,
    perYear: function (s, n) { return living(s) ? YEAR : n; },
    /* the season of the date: spring and summer from March to August, autumn and winter otherwise */
    season: function (s) { if (!living(s)) return null; var m = dateOf(s).month; return m >= 2 && m <= 7 ? 0 : 1; },
    cost: function (s, id, arg) { return living(s) ? days(s, id, arg) : 1; },
    mark: function (s, L) {
      if (!living(s)) return;
      L.forEach(function (a) {
        var d = days(s, a.id); a.days = d; a.dur = duration(d);
        if (a.on && d > s.acts) { a.on = false; a.why = 'Takes ' + duration(d) + ' · ' + s.acts + ' day' + (s.acts === 1 ? '' : 's') + ' left this year'; }
        if (a.choice) a.choice.forEach(function (o) { var od = days(s, a.id, o.arg); if (o.on && od > s.acts) { o.on = false; o.why = 'Takes ' + duration(od) + ' · not enough days left this year'; } });
      });
      T.markers.forEach(function (f) { f(s, L); });          /* 8.0: e.g. too tired for hard work */
    },
    /* ---------- for the screen ---------- */
    label: function (s, a) { return living(s) ? (a && a.dur ? a.dur : duration(days(s, a.id))) : '1 action'; },
    leftText: function (s) { return living(s) ? s.acts + ' day' + (s.acts === 1 ? '' : 's') + ' left this year · ' + dateText(s) : s.acts + ' action' + (s.acts === 1 ? '' : 's') + ' remaining this year'; },
    noneText: function (s) { return living(s) ? 'No days left this year' : 'No actions left this year'; },
    unusedText: function (s, n) { return living(s) ? n + ' day' + (n === 1 ? '' : 's') + ' unused' : n + ' unused'; },
    /* ---------- letting time pass ---------- */
    waiters: [], markers: [], onSpend: [],
    /* Days spent on something (a deed, a wait, a deed of the AI layer): later blocks follow time through this (8.0: needs). */
    spent: function (s, d, kind) { if (living(s) && d > 0) T.onSpend.forEach(function (f) { f(s, d, kind); }); },
    /* Lets a day, a week or a month pass. The AI game master (and later blocks) may interrupt it with an event (waiters). Returns true when time passed. */
    wait: function (s, kind) {
      if (!living(s) || s.phase !== 'year' || s.acts <= 0 || !WAITS[kind]) return false;
      var d = Math.min(WAITS[kind], s.acts);
      s.acts -= d; T.spent(s, d, 'wait');
      for (var i = 0; i < T.waiters.length && s.phase === 'year'; i++) T.waiters[i](s, d);
      return true;
    },
    /* Switches this game between the classic year and the living calendar, keeping the share of the year that is left. */
    set: function (s, mode) {
      if (!s || s.phase !== 'year' || (mode !== 'living' && mode !== 'classic') || (mode === 'living') === living(s)) return false;
      var n = classicActs(s);
      if (mode === 'living') { var left = Math.max(0, Math.min(n, s.acts)); s.time = { v: 1, mode: 'living' }; s.acts = Math.round(left / n * YEAR); }
      else { var share = Math.max(0, Math.min(YEAR, s.acts)) / YEAR; delete s.time; s.acts = Math.min(n, Math.ceil(share * n - 1e-9)); }
      return true;
    },
    /* 9.0: three ways to play the same game. Strategy is the classic year; Life is the living calendar (with the needs of 8.0);
       Adventure is the living calendar with adventures in front (more of them a year; they need the AI game master). Kept in s.time, so a
       classic game carries nothing new. */
    STYLES: {
      strategy: { name: 'Strategy', text: 'Two actions a year: the classic game of fortune, rank and power over the centuries.' },
      life: { name: 'Life', text: 'The living calendar: every deed takes its own time, and the head of the house has energy, hunger and spirits to look after.' },
      adventure: { name: 'Adventure', text: 'The living calendar with adventures in front: up to four a year, told scene by scene by the AI game master, with tests of your qualities.' }
    },
    STYLE_ORDER: ['strategy', 'life', 'adventure'],
    style: function (s) { return living(s) ? (s.time.style === 'adventure' ? 'adventure' : 'life') : 'strategy'; },
    /* Changes the way of playing between years (or before the first deed of a new game); false when it cannot be changed now. */
    setStyle: function (s, id) {
      if (!s || s.phase !== 'year' || !T.STYLES[id]) return false;
      if (T.style(s) === id) return true;
      var want = id === 'strategy' ? 'classic' : 'living';
      if ((want === 'living') !== living(s) && !T.set(s, want)) return false;
      if (living(s)) { if (id === 'adventure') s.time.style = 'adventure'; else delete s.time.style; }
      return true;
    },
    /* A save read back: an unknown mode is the classic game. */
    repair: function (s) { if (s && s.time !== undefined && !living(s)) { delete s.time; if (s.acts > classicActs(s)) s.acts = classicActs(s); } if (living(s)) { s.time.v = 1; if (s.acts > YEAR) s.acts = YEAR; if (s.time.style !== undefined && s.time.style !== 'adventure') delete s.time.style; } return s; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
