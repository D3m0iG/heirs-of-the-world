'use strict';
// State invariants (Beta 0.5): every year of seeded bot campaigns started on all 16 dates must keep the whole game state sane.
// Complements engine-campaign (crash / stuck screen) by checking VALUES: no NaN, ranges, research order, budgets, population, saves.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load();let n=0;const problems=[];
const bad=(ctx,m)=>{if(problems.length<20)problems.push(ctx+': '+m);};
function deepNumbers(v,pathStr,ctx,depth){if(depth>8)return;if(typeof v==='number'){if(!Number.isFinite(v))bad(ctx,'non-finite number at '+pathStr);return;}if(v&&typeof v==='object'){for(const k of Object.keys(v))deepNumbers(v[k],pathStr+'.'+k,ctx,depth+1);}}
const inRange=(ctx,what,x,lo,hi)=>{n++;if(typeof x!=='number'||!(x>=lo&&x<=hi))bad(ctx,what+' = '+x+' outside ['+lo+', '+hi+']');};
function check(s,ctx){
  deepNumbers(s,'s',ctx,0);
  inRange(ctx,'health',s.p.health,0,100);inRange(ctx,'age',s.p.age,0,130);inRange(ctx,'acts',s.acts,0,40);inRange(ctx,'rank',s.rank,0,H.RANKS.length-1);inRange(ctx,'houseLvl',s.houseLvl,0,H.HOUSES.length-1);
  n++;if(s.prestige<0)bad(ctx,'negative prestige '+s.prestige);
  for(const [k,v] of Object.entries(s.props||{})){n++;if(!Number.isInteger(v)||v<0)bad(ctx,'property count '+k+'='+v);}
  for(const k of s.kids||[]){inRange(ctx,'child age',k.age,0,130);}
  n++;if(s.gold<-1e-6)bad(ctx,'negative gold '+s.gold);
  if(s.epoch&&s.epoch.mode==='unique'){n++;const d=H.dy(s);if(s._dv!==undefined&&d<s._dv)bad(ctx,'development year went backwards: '+s._dv+' -> '+d);Object.defineProperty(s,'_dv',{value:d,writable:true,enumerable:false,configurable:true});n++;if(H.eraIdx(d)!==s.eraIdx&&s.phase==='year')bad(ctx,'age shown ('+s.eraIdx+') does not match development year '+d);}
  const t=s.technology;if(t&&t.discovered){for(const [id,yr] of Object.entries(t.discovered)){const x=H.technology.tree.find(a=>a.id===id);n++;if(!x){bad(ctx,'unknown technology '+id);continue;}/* 0.7: a discovery needs the most advanced country of that world to have reached the technology's date (20 years of slack: national fortunes shift the clock a little after the fact) */const fr=H.technology.frontier(s,yr);if(fr<x.from-(H.epoch.unique(s)?20:0))bad(ctx,id+' discovered in '+yr+' when the most advanced country was in '+fr+', before its date '+x.from);for(const r of x.requires){n++;if(!(r in t.discovered)||t.discovered[r]>yr)bad(ctx,id+' discovered '+yr+' before prerequisite '+r);}}}
  const p=s.politics;if(p&&p.countries)for(const c of Object.values(p.countries)){for(const f of ['economy','support','corruption','military'])inRange(ctx,c.name+'.'+f,c[f],0,100);}
  const g=s.globalPower;if(g&&g.budgets)for(const [name,b] of Object.entries(g.budgets)){inRange(ctx,name+' tax',b.tax,0,100);n++;if(b.debt<0)bad(ctx,name+' negative debt');n++;if(!Number.isFinite(b.treasury))bad(ctx,name+' treasury');const l=b.last;if(l){n++;const net=l.revenue-l.services-l.administration-l.defence-l.interest-l.salary;if(Math.abs(net-l.net)>1.01)bad(ctx,name+' budget identity broken in '+l.year+': '+net+' vs '+l.net);}}
  const lv=s.living;if(lv&&lv.places)for(const c of Object.values(lv.places)){n++;if(!(c.population>=0&&c.jobs>=0&&c.housing>=0))bad(ctx,c.name+' negative population/jobs/housing');inRange(ctx,c.name+' unemployment',c.unemployment,0,100);}
  const q=s.conquest;if(q&&q.domains)for(const [name,d] of Object.entries(q.domains)){n++;if(d.controller===name)bad(ctx,name+' controls itself');inRange(ctx,name+' autonomy',d.autonomy,0,100);inRange(ctx,name+' resistance',d.resistance,0,100);}
  n++;if(!H.valid(JSON.parse(JSON.stringify(s))))bad(ctx,'state fails H.valid after a JSON round trip');
}
const {step}=makeBot(H);
const YEARS=Number(process.env.INV_YEARS||70);let games=0;
H.SCENARIO_ORDER.forEach((id,i)=>{for(let k=0;k<2;k++){
  const origin=H.ORIGIN_ORDER[(i+k)%3],seed=4000+i*17+k,ctx=id+'/'+origin+'/'+seed;H.setRng(H.seeded(seed));
  const s=H.newGame({name:'Inv',house:'Test',origin,scenario:id,geography:H.geo.create(['PT','GB','BR','JP'][(i+k)%4],null)||H.geo.create('PT','pt-sacavem')});
  const stop=s.start+YEARS;let steps=0,last=-1;
  n++;if(H.dy(s)!==H.SCENARIOS[id].year)bad(ctx,'starts in development year '+H.dy(s)+', not '+H.SCENARIOS[id].year);
  try{while(s.phase!=='end'&&s.year<stop&&steps++<30000){step(s);if(s.phase==='year'&&s.year!==last){last=s.year;if((s.year-s.start)%5===0)check(s,ctx+'@'+s.year);}}check(s,ctx+'@end');}catch(e){bad(ctx,'exception: '+e.message);}
  games++;}});
if(problems.length){console.error(problems.join('\n'));}
assert.strictEqual(problems.length,0,problems.length+' invariant problem(s); first: '+problems[0]);
console.log(n+' invariant checks passed over '+games+' campaigns of '+YEARS+' years (all 16 dates)');
