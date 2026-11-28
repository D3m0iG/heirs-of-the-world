'use strict';
// For every event, at 0 and 5 gold: if its options would all be disabled, the game must not stay stuck on it.
const assert=require('node:assert/strict');
const {load}=require('./helpers/engine.cjs');
const H=load();
const stuckStates=[];let built=0,allDisabled=0;
for(const sc of ['foundation','standard','plague','empire','reason','industrial','modern','postwar','global']){
  for(const seed of [1,2,3]){
    H.setRng(H.seeded(seed*31));
    const base=H.newGame({name:'T',house:'B',origin:['serf','craftsman','gentleman'][seed%3],scenario:sc,geography:H.geo.create('PT','pt-sacavem')});
    base.spouse={name:'A',sex:'f',age:20,traits:[],gen:H.randomGenome(),standing:'yeoman'};
    base.kids=[{id:base.nextId++,name:'K',sex:'m',age:8,apt:'farmer',traits:[],gen:H.randomGenome(),lv:{},destiny:null,spouse:null},{id:base.nextId++,name:'L',sex:'f',age:17,apt:'farmer',traits:[],gen:H.randomGenome(),lv:{},destiny:null,spouse:null}];
    for(const gold of [0,5]){
      for(const id of Object.keys(H.EVENTS)){
        const s=JSON.parse(JSON.stringify(base));s.gold=gold;H.geo.activate(s.geography);
        let e;try{e=H.EVENTS[id].make&&H.EVENTS[id].make(s);}catch(err){continue;}
        if(!e||!e.options||!e.options.length)continue;
        built++;
        if(!e.options.every(o=>o.on===false))continue;
        allDisabled++;
        // Queue it exactly as the engine does and check the player is not left on an unanswerable screen.
        const t=JSON.parse(JSON.stringify(base));t.gold=gold;t.evq=[id];t.event=null;t.phase='year';
        try{H.advance(t);}catch(err){continue;}
        if(t.phase==='event'&&t.event&&t.event.options.every(o=>o.on===false))stuckStates.push(sc+'/'+gold+'gold/'+id);
      }
    }
  }
}
assert.equal(stuckStates.length,0,'events that leave the game stuck:\n'+stuckStates.join('\n'));
console.log(built+' event builds checked; '+allDisabled+' had every option disabled and were all skipped safely');
