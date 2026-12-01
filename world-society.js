/* Heirs of the World: Living Society (Heirs AI 8.0, Beta 0.16.0). Engine side, no browser APIs, loaded by the tests too.

   Only with the living calendar (world-time.js). The classic year is untouched.
   - Needs of the head of the house, 0 to 100: energy (hard work wears it down, rest and idle days restore it, a little comes back at
     each new year), hunger (follows how well the household can feed itself: it rises when the family gold falls below a year's
     upkeep) and spirits (drift towards what home life gives: a spouse, children, a good house, health, enough to eat; an evening out
     or time with the family lifts them).
   - What they do: below 20 energy hard deeds (work, a cargo run, building, lessons, voyages, long journeys) are switched off until the
     head has rested; running out of energy costs health; a hungry year costs health at its end. Spirits and hunger change the
     qualities used by tests (7.0): high spirits +1, low spirits -1, hunger -1 to might.
   - New deeds of everyday life: an evening at the tavern, time with the family (a day each).
   Incomes are not changed: the year's accounts are the engine's, so the economy stays as it was. Everything lives in s.time.needs. */
(function (root) {
  'use strict';
  var H = root.Heirs, T = H && H.time;
  if (!T) return;

  var HEAVY = { work: 1, cargo: 1, build: 1, learn: 1, ships: 1, colonies: 1, tech_research: 1, space_agency: 1, polcampaign: 1, adv_journey: 1, aiproject: 1 };
  var RATE = { heavy: -0.2, light: -0.08, rest: 1, idle: 0.6, social: -0.02, passive: 0.1 };
  var LIMITS = { tired: 20, hungry: 60, starving: 80, high: 75, low: 25, newYear: 25, exhaustHealth: 5, hungerHealth: 8 };
  T.DAYS.tavern = 1; T.DAYS.family = 1;

  function living(s) { return T.living(s); }
  function clamp(v) { return Math.max(0, Math.min(100, v)); }
  function needs(s) {
    if (!living(s)) return null;
    var n = s.time.needs;
    if (!n || typeof n !== 'object') n = s.time.needs = { energy: 80, hunger: 10, spirits: 60 };
    ['energy', 'hunger', 'spirits'].forEach(function (k) { n[k] = typeof n[k] === 'number' && isFinite(n[k]) ? clamp(n[k]) : k === 'hunger' ? 10 : 60; });
    return n;
  }
  /* what the family's purse lets the household eat: the hunger it drifts towards */
  function hungerTarget(s) { var up = Math.max(1, H.yearPreview(s).cost); return s.gold < up * 0.5 ? 85 : s.gold < up ? 55 : s.gold < up * 2 ? 25 : 5; }
  function spiritsTarget(s, n) {
    var b = 45 + (s.spouse ? 10 : 0) + 4 * Math.min(3, s.kids.length) + 3 * Math.min(4, s.houseLvl) - n.hunger / 4 + (s.p.health < 40 ? -15 : 0);
    return clamp(b);
  }
  function drift(v, target, rate, d) { var step = rate * d; return v < target ? Math.min(target, v + step) : Math.max(target, v - step); }
  /* Days passed doing something: needs move by the kind of deed. */
  T.onSpend.push(function (s, d, kind) {
    var n = needs(s); if (!n) return;
    var e = kind === 'rest' ? RATE.rest : kind === 'wait' ? RATE.idle : kind === 'tavern' || kind === 'family' || kind === 'talk' ? RATE.social : HEAVY[kind] ? RATE.heavy : RATE.light;
    var before = n.energy;
    n.energy = clamp(n.energy + (e + RATE.passive) * d);
    n.hunger = clamp(drift(n.hunger, hungerTarget(s), 1, d));
    n.spirits = clamp(drift(n.spirits, spiritsTarget(s, n), 0.5, d));
    if (before > 0 && n.energy <= 0) { H.hurt(s, -LIMITS.exhaustHealth); H.log(s, 'Worn out, ' + s.p.name + ' fell ill from exhaustion: −' + LIMITS.exhaustHealth + ' health.', 'bad'); }
  });
  /* the engine's own deeds: H.act counts the days through here (core.js already took them from the year) */
  var base = H.act;
  H.act = function (s, id, arg) {
    var before = s.acts, ok = base(s, id, arg);
    if (ok && living(s)) T.spent(s, Math.max(0, before - s.acts), id);
    return ok;
  };
  /* too tired for hard work */
  T.markers.push(function (s, L) {
    var n = needs(s); if (!n || n.energy >= LIMITS.tired) return;
    L.forEach(function (a) { if (HEAVY[a.id] && a.on) { a.on = false; a.why = 'Too tired for hard work: rest or let time pass first'; if (a.choice) a.choice.forEach(function (o) { o.on = false; o.why = a.why; }); } });
  });
  /* new deeds of everyday life (living calendar only, so the classic action list is unchanged) */
  H.hooks.actions.push(function (s, A) {
    if (!living(s)) return;
    var c = H.esc(s, 3);
    A('tavern', 'Life', 'An evening at the tavern', c + ' gold · lifts the spirits · meet people', s.gold >= c, 'You need ' + (c - s.gold) + ' more gold');
    var fam = !!s.spouse || s.kids.length > 0;
    A('family', 'Life', 'Time with the family', 'A day at home with your own · lifts the spirits', fam, 'You have no family at home yet');
  });
  H.DO.tavern = function (s) { var n = needs(s); s.gold = Math.max(0, s.gold - H.esc(s, 3)); if (n) n.spirits = clamp(n.spirits + 12); H.log(s, 'An evening at the tavern: good company and the news of the town.', 'n'); };
  H.DO.family = function (s) { var n = needs(s); if (n) { n.spirits = clamp(n.spirits + 10); n.energy = clamp(n.energy + 3); } H.log(s, 'A day with the family, away from work.', 'good'); };
  /* the turn of the year: a little energy comes back; a hungry year leaves its mark */
  H.hooks.year.push(function (s) {
    var n = needs(s); if (!n) return;
    if (n.hunger >= LIMITS.hungry) { H.hurt(s, -LIMITS.hungerHealth); H.log(s, 'A hungry year for the household: −' + LIMITS.hungerHealth + ' health.', 'bad'); n.spirits = clamp(n.spirits - 10); }
    n.energy = clamp(n.energy + LIMITS.newYear);
  });
  /* 7.0 tests: how the head feels changes how they do */
  T.qualityHook = function (s, skill) {                 /* registered by ai-director.js, which loads later */
    var n = needs(s); if (!n) return 0;
    return (n.spirits >= LIMITS.high ? 1 : n.spirits <= LIMITS.low ? -1 : 0) + (skill === 'might' && n.hunger >= LIMITS.hungry ? -1 : 0) + (skill === 'might' && n.energy < LIMITS.tired ? -1 : 0);
  };

  T.needs = needs; T.HEAVY = HEAVY; T.NEED_LIMITS = LIMITS;
  T.needWord = function (k, v) { return k === 'energy' ? (v < 20 ? 'exhausted' : v < 45 ? 'tired' : v < 75 ? 'fit' : 'full of energy') : k === 'hunger' ? (v >= 80 ? 'starving' : v >= 60 ? 'hungry' : v >= 30 ? 'getting by' : 'well fed') : (v <= 25 ? 'low' : v < 50 ? 'so-so' : v < 75 ? 'content' : 'happy'); };
})(typeof window !== 'undefined' ? window : globalThis);
