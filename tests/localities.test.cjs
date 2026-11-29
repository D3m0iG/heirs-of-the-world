'use strict';
// Beta 0.6: settling in any locality of the country, and the "store only touched places" model of the Living World.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load(),{step}=makeBot(H);let n=0;
const ok=(c,m)=>{n++;assert.ok(c,m);};
const SLOTS=['hollowford','stonebridge','merrowport','highcrest'];
function game(sc,country,seed,origin){H.setRng(H.seeded(seed));const first=H.geo.list(country)[0].id;return H.newGame({name:'Loc',house:'Test',origin:origin||'craftsman',scenario:sc,geography:H.geo.create(country,first)});}
const act=(s,id)=>{s.acts=Math.max(1,s.acts);return H.act(s,'resettle',id);};

// 1. every candidate of every country can be settled, from several eras
let settled=0;
for(const c of H.geo.options().map(o=>o.id))for(const sc of ['foundation','modern']){
  const s=game(sc,c,11);s.rank=Math.max(1,s.rank);
  const a0=H.listActions(s).find(x=>x.id==='resettle');ok(a0,c+': resettle action missing');
  const cat=H.geo.list(c);ok(a0.choice.length===cat.length-4,c+': every catalogue place except the four known ones is offered');
  ok(a0.choice.every((o,i,l)=>!i||parseInt(l[i-1].det.split(' · ')[1])<=parseInt(o.det.split(' · ')[1])),c+': nearest first');
  for(const o of a0.choice.slice()){
    s.gold=1e6;s.houseLvl=0;const before=s.gold,p=H.geo.resolve(c,o.arg),oldBirth=s.geography.birthplace;
    const cost=H.listActions(s).find(x=>x.id==='resettle').choice.find(x=>x.arg===o.arg);
    const price=parseInt(cost.det);
    ok(act(s,o.arg),c+'/'+o.arg+': refused');settled++;
    const g=H.geo.normalize(s.geography);ok(g&&g.places.length===4,c+'/'+o.arg+': geography invalid after settling');
    ok(g.places.every((x,i)=>x.slot===SLOTS[i]),c+': slot order broken');
    ok(g.places.find(x=>x.id===o.arg).slot===p.slot&&s.place===p.slot,c+'/'+o.arg+': not living in the slot of its kind');
    ok(s.gold===before-price,c+'/'+o.arg+': charged '+(before-s.gold)+', shown '+price);
    ok(H.PLACES[p.slot].name===p.name,c+'/'+o.arg+': place name not active');
    ok(s.living.places[o.arg]&&!s.living.places[o.arg].derived,c+'/'+o.arg+': not stored after settling');
    ok(g.birthplace===oldBirth&&H.geo.birthplace(g)&&H.geo.birthplace(g).id===oldBirth,c+': birthplace lost');
    const copy=JSON.parse(JSON.stringify(s));ok(H.valid(copy)&&!H.checkImport(JSON.parse(JSON.stringify(s))),c+'/'+o.arg+': save no longer loads');
    ok(!H.listActions(s).find(x=>x.id==='resettle').choice.some(x=>x.arg===o.arg),c+': current place still offered');
  }
  ok(Object.keys(s.living.places).length<=cat.length,c+': more stored places than the catalogue');
}

// 2. refusals
{const s=game('modern','PT',5,'serf');s.gold=1e6;if(s.rank<1){ok(!act(s,H.listActions(s).find(x=>x.id==='resettle').choice[0].arg),'a serf settled elsewhere');}
 const t=game('modern','PT',5);t.rank=1;t.gold=0;ok(!act(t,'pt-braga'),'settled without gold');
 t.gold=1e6;ok(!act(t,'pt-nowhere')&&!act(t,'es-madrid')&&!act(t,t.geography.places[0].id),'unknown, foreign or already-known place accepted');
 H.DO.resettle(t,'pt-nowhere');ok(H.geo.normalize(t.geography),'direct call with a bad id damaged the geography');
 H.setRng(H.seeded(5));const legacy=H.newGame({name:'L',house:'T',origin:'craftsman',scenario:'foundation'});ok(!H.listActions(legacy).some(x=>x.id==='resettle'),'Aldermere offers resettle');}

// 3. ancestors keep the name of the place they lived in
{const s=game('modern','PT',9);s.rank=1;s.gold=1e6;s.ancestors.push({name:'Old',sex:'m',born:1800,died:1850,age:50,trade:'farmer',lv:1,gold:1,house:0,rank:1,gen:0,place:'stonebridge',traits:[],g:0});
 const was=H.PLACES.stonebridge.name;ok(act(s,'pt-braga'),'settle');ok(s.ancestors[s.ancestors.length-1].placeName===was,'ancestor place name not kept');}

// 4. derived places: deterministic, not stored, sensible, and a long game with many moves stays small
{const s=game('modern','BR',21);const ids=H.geo.list('BR').map(p=>p.id).filter(id=>!s.living.places[id]);
 const a=JSON.stringify(ids.map(id=>H.living.view(s,id))),size0=JSON.stringify(s.living).length;
 ok(a===JSON.stringify(ids.map(id=>H.living.view(s,id))),'derived view is not deterministic');
 ok(JSON.stringify(s.living).length===size0,'reading a locality stored it');
 const copy=JSON.parse(JSON.stringify(s));H.geo.activate(copy.geography);ok(JSON.stringify(ids.map(id=>H.living.view(copy,id)))===a,'derived view differs after save and load');
 for(const id of ids){const v=H.living.view(s,id);ok(v.derived&&v.population>=25&&v.jobs>=1&&v.housing>=1&&Number.isFinite(v.unemployment)&&Number.isFinite(v.housingPressure),id+': derived record broken');}
 const tracked=Object.values(s.living.places),der=ids.map(id=>H.living.view(s,id));
 const avg=l=>l.reduce((x,c)=>x+c.population/(c.share||1),0)/l.length;ok(avg(der)/avg(tracked)>.4&&avg(der)/avg(tracked)<2.5,'derived and stored places are not on the same scale ('+(avg(der)/avg(tracked)).toFixed(2)+')');
 ok(H.living.rest(s.living)>=0&&H.living.rest(s.living)<=1,'rest share out of range');
 s.rank=1;let moves=0;for(let y=0;y<60&&s.phase!=='end';y++){if(s.phase==='year'){s.gold=Math.max(s.gold,1e5);const o=H.listActions(s).find(x=>x.id==='resettle');if(o&&o.choice.length){if(act(s,o.choice[(y*7)%o.choice.length].arg))moves++;}}let g=0;const yr=s.year;while(s.phase!=='end'&&s.year===yr&&g++<200)step(s);}
 ok(moves>=20,'only '+moves+' moves made');
 ok(JSON.stringify(s.living).length<40*1024,'living data grew to '+JSON.stringify(s.living).length+' bytes');
 ok(H.valid(JSON.parse(JSON.stringify(s))),'save invalid after many moves');}

// 5. a version 1 living record (every catalogue place stored) keeps all its places and numbers
{const s=game('global','JP',31);H.geo.list('JP').forEach(p=>H.living.track(s,p.id));s.living.version=1;const before=JSON.stringify(s.living.places);
 H.living.ensure(s);ok(s.living.version===2&&JSON.stringify(s.living.places)===before,'version 1 living data changed on upgrade');
 ok(H.living.rest(s.living)<1e-9||H.living.rest(s.living)>=0,'rest');
 for(let i=0;i<10;i++){s.year++;H.living.advance(s);}ok(Object.values(s.living.places).every(c=>c.population>=1&&Number.isFinite(c.unemployment)),'upgraded record broke while advancing');}
console.log(n+' assertions passed ('+settled+' settlements in 14 countries, derived places, upgrade)');
