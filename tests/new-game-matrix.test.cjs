'use strict';
// New-game matrix: every start scenario x every country (first locality); HOTW_FULL=1 adds every locality for 1250 and 2000.
// Each game must start in the right year/place with actions available, 27 political + living states, a finite purse,
// and survive a JSON round-trip and the export-code round-trip unchanged.
const assert=require('node:assert/strict');
const {load}=require('./helpers/engine.cjs');
const H=load();
const full=!!process.env.HOTW_FULL;
let n=0;const fails=[];
for(const sc of H.SCENARIO_ORDER){
  const everyPlace=full&&(sc==='standard'||sc==='global');
  for(const c of H.geo.options()){
    for(const p of (everyPlace?H.geo.list(c.id):H.geo.list(c.id).slice(0,1))){
      H.setRng(H.seeded(H.hash(sc+p.id)));
      try{
        const s=H.newGame({name:'Tést Ñame',house:'Barros',origin:['serf','craftsman','gentleman'][n%3],scenario:sc,sex:n%2?'f':'m',geography:H.geo.create(c.id,p.id)});n++;
        const ok=H.dy(s)===H.SCENARIOS[sc].year&&s.year===s.start&&s.epoch&&s.epoch.mode==='unique'&&s.year>=1000&&s.year<2700&&H.eraOf(s).id===H.ERAS[H.eraIdx(H.SCENARIOS[sc].year)].id&&s.place===p.slot&&H.geo.current(s).id===p.id&&H.listActions(s).length>0&&Object.keys(s.politics.countries).length===27&&Object.keys(s.living.countries).length===27&&Number.isFinite(s.gold);
        const c2=JSON.parse(JSON.stringify(s));const ok2=H.valid(c2)&&JSON.stringify(c2)===JSON.stringify(s);
        const code='HOTW1:'+Buffer.from(JSON.stringify(s),'utf8').toString('base64');
        const ok4=H.checkImport(JSON.parse(JSON.stringify(s)))==='';
        const ok3=JSON.stringify(JSON.parse(Buffer.from(code.slice(6),'base64').toString('utf8')))===JSON.stringify(s);
        if(!(ok&&ok2&&ok3&&ok4))fails.push(sc+'/'+p.id+' '+[ok,ok2,ok3,ok4]);
      }catch(e){fails.push(sc+'/'+p.id+' EXC '+e.message);}
    }
  }
}
assert.equal(fails.length,0,'failed new games:\n'+fails.slice(0,10).join('\n'));
console.log(n+' new games created and checked');
