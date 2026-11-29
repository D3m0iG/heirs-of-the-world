'use strict';
// Beta 0.6 (owner decision P5): every event, every option. Bots meet only part of the 161 events, so this test queues each event directly
// in many real game states (sampled from "builder" campaigns in all 16 start dates, plus controlled variants with a spouse and children)
// wherever the event's own condition allows it (weight > 0; follow-up events of a chain have no condition and are tried everywhere),
// and takes every enabled option. Nothing may throw, corrupt the save, or leave the game stuck. It also reports which events the game's own
// conditions (weight > 0) would offer in those states, and which could not be built in any of them.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs');
const H=load();const {baseStep,yearActions}=require('../tools/balance/policy.cjs')(H);
const clone=s=>JSON.parse(JSON.stringify(s));
const states=[];
for(const sc of H.SCENARIO_ORDER)for(const seed of [41,42]){
  H.setRng(H.seeded(seed));const s=H.newGame({name:'Ev',house:'Test',origin:H.ORIGIN_ORDER[seed%3],scenario:sc,geography:H.geo.create('PT','pt-sacavem')});
  const stop=s.year+70;let g=0,next=s.year+4;
  while(s.phase!=='end'&&s.year<stop&&g++<20000){if(s.phase==='year'){if(s.year>=next){states.push(clone(s));next=s.year+9;}yearActions(s,'builder',{});if(s.phase==='year')H.passYear(s);}else baseStep(s);}
}
// controlled variants: a household with a spouse, a young child and an adult child, and money
const base=states.length;
for(let i=0;i<base;i+=3){const s=clone(states[i]);s.gold=Math.max(s.gold,5000);
  if(!s.spouse)s.spouse={name:'A',sex:s.p.sex==='m'?'f':'m',age:Math.max(18,s.p.age-2),traits:[],gen:H.randomGenome(),standing:'yeoman'};
  s.kids=s.kids.concat([{id:s.nextId++,name:'K',sex:'m',age:8,apt:'farmer',traits:[],gen:H.randomGenome(),lv:{},destiny:null,spouse:null},{id:s.nextId++,name:'L',sex:'f',age:17,apt:'farmer',traits:[],gen:H.randomGenome(),lv:{},destiny:null,spouse:null}]);states.push(s);}
const ids=Object.keys(H.EVENTS);const offered={},built={},optionsTaken={},problems=[];let runs=0;
const bad=m=>{if(problems.length<25)problems.push(m);};
function check(t,ctx){
  if(!Number.isFinite(t.gold)||!Number.isFinite(t.prestige)||!Number.isFinite(t.p.health))return bad(ctx+': gold, prestige or health is not a number');
  if(!['year','event','death','end'].includes(t.phase))return bad(ctx+': phase '+t.phase);
  if(t.phase==='event'&&(!t.event||!t.event.options.some(o=>o.on!==false)))return bad(ctx+': stuck on an event with no usable option');
  if(!H.valid(clone(t)))return bad(ctx+': save no longer valid');
}
function pass(list,only){list.forEach((st,si)=>{
  H.geo.activate(st.geography);
  for(const id of (only||ids)){
    const E=H.EVENTS[id];
    let can=false;try{const probe=clone(st);H.setRng(H.seeded(si*1000+7));can=E.weight?E.weight(probe)>0:false;if(can)offered[id]=1;}catch(e){bad(id+' weight() threw in state '+si+': '+e.message);}
    if(E.weight&&!can)continue; // the game would never draw it here; its text may rely on things this household does not have
    const t=clone(st);t.evq=[id];t.event=null;t.phase='year';t.last=t.last||{};delete t.last[id];H.setRng(H.seeded(si*1000+13));
    try{H.advance(t);}catch(e){if(E.weight)bad(id+' threw when queued in state '+si+' (year '+st.year+') although its own condition allows it: '+e.message);continue;} // events without a weight are follow-ups of a chain: only valid after their first part
    if(t.phase!=='event'||!t.event||t.event.id!==id){ // automatic event (already resolved) or not buildable here
      if(t.log.length!==st.log.length||t.gold!==st.gold||t.prestige!==st.prestige){built[id]=1;check(t,id+' (automatic) in state '+si);}
      continue;}
    built[id]=1;
    t.event.options.forEach((o,i)=>{if(o.on===false)return;const u=clone(t);H.setRng(H.seeded(si*1000+31+i));
      try{if(!H.chooseEvent(u,i)){bad(id+' option '+i+' refused in state '+si);return;}}catch(e){bad(id+' option '+i+' threw in state '+si+' (year '+st.year+'): '+e.message);return;}
      runs++;(optionsTaken[id]=optionsTaken[id]||{})[i]=1;check(u,id+' option '+i+' in state '+si);});
  }
});}
pass(states);
// second pass, only for events still not met: the same households in every trade and every kind of place (controlled variants)
const variants=[];for(let i=0;i<states.length;i+=4)for(const t of H.TRADE_ORDER)for(const pl of H.PLACE_ORDER){const st=states[i];if(H.TRADES[t].from>st.year)continue;const v=clone(st);v.p.trade=t;v.p.lv[t]=Math.max(3,v.p.lv[t]||0);v.place=pl;v.gold=Math.max(v.gold,5000);variants.push(v);}
const firstPass=Object.keys(built).length;pass(variants,ids.filter(id=>!built[id]));
// third pass: households with institutions the bots rarely reach (controlled): guild, council seat, workshop with apprentices, buildings, staff,
// a hostile rival and a pact, a lawsuit, cargo trips, bank debt and deposit. Realm, colonies and alliances are only used where the campaign already has them.
const inst=[];for(let i=0;i<states.length;i+=2){const v=clone(states[i]);const t=v.p.trade||'farmer';v.gold=Math.max(v.gold,5000);v.rank=Math.max(1,v.rank);
  v.guild={trade:t,lvl:2};v.council=2;v.workshop={trade:t,apprentices:1};v.builds=Object.assign({},v.builds,{chapel:1,library:1,stable:1});v.staff=Object.assign({},v.staff,{steward:true,nanny:true});
  v.dispute=1;v.cargoTrips=1;v.bank={debt:200,dep:300,since:v.year-8};if(v.rivals&&v.rivals.length){v.rivals[0].rel=-2;if(v.rivals[1]){v.rivals[1].pact=true;v.rivals[1].rel=2;}}
  v.kids=v.kids.concat([{id:v.nextId++,name:'N',sex:'f',age:6,apt:'farmer',traits:[],gen:H.randomGenome(),lv:{},destiny:null,spouse:null}]);inst.push(v);}
const secondPass=Object.keys(built).length;pass(inst,ids.filter(id=>!built[id]));
// the one event that is scheduled by date and not drawn (weight 0): the 1755 earthquake
{const q=states.filter(st=>st.year>=1755).slice(0,6).map(st=>{const v=clone(st);delete v.quakeDone;return v;});const W=H.EVENTS.quake.weight;H.EVENTS.quake.weight=()=>1;try{pass(q,['quake']);}finally{H.EVENTS.quake.weight=W;}}
const never=ids.filter(id=>!built[id]),notOffered=ids.filter(id=>!offered[id]);
if(problems.length)console.error(problems.join('\n'));
assert.strictEqual(problems.length,0,problems.length+' problem(s); first: '+problems[0]);
assert.ok(Object.keys(built).length>=110,'only '+Object.keys(built).length+' of '+ids.length+' events could be built in the sampled states');
console.log(Object.keys(built).length+' of '+ids.length+' events exercised ('+firstPass+' in '+states.length+' game states from campaigns, '+(secondPass-firstPass)+' more in '+variants.length+' trade/place variants, '+(Object.keys(built).length-secondPass)+' more in '+inst.length+' households with institutions), '+runs+' option choices, no crash, stuck screen or invalid save');
console.log('events with a condition: '+ids.filter(i=>H.EVENTS[i].weight).length+'; offered by that condition in at least one state: '+Object.keys(offered).length+'; chain follow-ups (no condition): '+ids.filter(i=>!H.EVENTS[i].weight).length);
console.log('not exercised in any sampled state ('+never.length+'): '+(never.join(', ')||'none'));
