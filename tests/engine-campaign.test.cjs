'use strict';
// Bot campaigns over every start scenario: no crash, no stuck event, no non-finite gold, saves stay valid.
// Default: 3 games per scenario for +80 years (fast). HOTW_FULL=1: 6 games per scenario for +120 years.
const assert=require('node:assert/strict');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load(),bot=makeBot(H);
const full=!!process.env.HOTW_FULL,perScenario=full?6:3,span=full?120:80;
const countries=H.geo.options().map(o=>o.id);
let runs=0;const failures=[];
H.SCENARIO_ORDER.forEach((sc,si)=>{
  for(let i=0;i<perScenario;i++){
    const c=countries[(i*5+si)%countries.length],places=H.geo.list(c),place=places[i%places.length];
    const r=bot.run({name:'T',house:'B',origin:['serf','craftsman','gentleman'][i%3],scenario:sc,geography:H.geo.create(c,place.id)},H.SCENARIOS[sc].year+span,1000+i*17+si);
    runs++;
    if(r.err)failures.push(sc+' '+c+'/'+place.id+': '+r.err);
  }
});
assert.equal(failures.length,0,'campaign failures:\n'+failures.join('\n'));
console.log(runs+' campaigns ('+span+' years each) without crash or stuck screen');
