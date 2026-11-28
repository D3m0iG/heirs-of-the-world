'use strict';
// Regression test: the "orphan at the gate" event used to softlock a game with no gold,
// because both options were disabled and the event could not be dismissed.
const assert=require('node:assert/strict');
global.window=global;
global.HOA_ASSETS=Array(20).fill('');
require('../core.js');
const H=global.Heirs;
let n=0;
function fresh(gold){const s=H.newGame({name:'Test',house:'Orphan',origin:'serf'});s.gold=gold;return s;}
const ev=H.EVENTS['ch.orphan.1'];

// 1. Without gold the event must not be chosen at all.
const poor=fresh(0);
assert.equal(ev.weight(poor),0);n++;
assert.ok(ev.weight(fresh(100000))>0);n++;

// 2. Engine guard: even if such an event is queued, it is skipped instead of blocking the game.
const s=fresh(0);
const made=ev.make(s);
assert.ok(made.options.every(o=>o.on===false),'precondition: both options disabled without gold');n++;
s.evq.push('ch.orphan.1');
H.advance(s);
assert.ok(!(s.phase==='event'&&s.event&&s.event.options.every(o=>o.on===false)),'must not stay stuck on a disabled event');n++;

// 3. Rescue: a save already stuck on the event is released by H.unstick.
const stuck=fresh(0);
stuck.event=Object.assign(ev.make(stuck),{id:'ch.orphan.1'});stuck.phase='event';
assert.equal(H.unstick(stuck),true);n++;
assert.ok(!(stuck.phase==='event'&&stuck.event&&stuck.event.options.every(o=>o.on===false)));n++;
assert.equal(H.unstick(stuck),false);n++; // nothing left to rescue

// 4. unstick must never touch a normal event that has a usable option.
const ok=fresh(100000);
ok.event=Object.assign(ev.make(ok),{id:'ch.orphan.1'});ok.phase='event';
assert.equal(H.unstick(ok),false);n++;
assert.equal(ok.phase,'event');n++;
console.log(n+' assertions passed');
