'use strict';
// Beta 0.7: the development clock ("a world of its own"). Checks the clock itself (deterministic, never backwards, exact starts),
// that recorded-history games and older saves are untouched, and that worlds really differ from one another.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load(),E=H.epoch,{step}=makeBot(H);let n=0;const ok=(c,m)=>{n++;assert.ok(c,m);};
const NAMES=E.names(),world=(seed,home)=>({version:1,mode:'unique',seed,home:home||'Portugal',adj:{}});
const q=(a,p)=>{a=a.slice().sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(p*a.length))];};
const geo=(c)=>H.geo.create(c,H.geo.list(c)[0].id);

// 1. deterministic, whatever the order of the questions, also in a second engine instance
{const H2=load();for(const seed of [3,77,123456]){const a=world(seed),b=world(seed);
  const late=E.raw(a,'Japan',2500),early=E.raw(a,'Japan',1200);ok(E.raw(b,'Japan',1200)===early&&E.raw(b,'Japan',2500)===late,'clock depends on the order of the questions');
  ok(H2.epoch.raw(world(seed),'Japan',2500)===late&&H2.epoch.raw(world(seed),'Egypt',1777)===E.raw(a,'Egypt',1777),'clock differs between two engine instances');
  ok(JSON.stringify(E.create(seed,'Brazil',1500))===JSON.stringify(E.create(seed,'Brazil',1500)),'create() is not repeatable');}}

// 2. every country starts in 1000 and its clock never stops or runs backwards (pace between the configured limits)
{let steps=0;for(let seed=1;seed<=40;seed++){const e=world(seed*101);for(const c of NAMES){ok(E.raw(e,c,1000)===1000,c+' does not start in 1000');let prev=1000;for(let y=1001;y<=2600;y++){const d=E.raw(e,c,y),inc=d-prev;steps++;if(!(inc>=E.config.min-1e-9&&inc<=E.config.max+1e-9))assert.fail(c+' seed '+seed+' year '+y+': a year moved the clock by '+inc);prev=d;}}}n+=steps;}

// 3. every starting age, every playable country: the game starts exactly in the first year of that age
{let cases=0;for(const o of H.geo.options())for(const id of H.SCENARIO_ORDER)for(const seed of [5,6,7,8,9,10]){const D=H.SCENARIOS[id].year,name=H.geo.countryName(geo(o.id)),e=E.create(seed*7+o.id.length,name,D);cases++;
  ok(E.at(e,name,e.start)===D,id+' '+name+': first year is development year '+E.at(e,name,e.start)+', not '+D);
  ok(e.start===1000||E.raw(e,name,e.start-1)<D,id+' '+name+': the year before the start is already in that age');
  ok(e.start>=1000&&e.start<2700&&Number.isInteger(e.start),id+' '+name+': start year '+e.start);
  ok(E.calE(e,D)===e.start,'calendar lookup disagrees with the start');}
  ok(cases===14*16*6,'cases');}

// 4. recorded history, Aldermere and saves made before 0.7 keep calendar = development
{H.setRng(H.seeded(4));const r=H.newGame({name:'R',house:'T',origin:'craftsman',scenario:'empire',history:'recorded',geography:geo('PT')});
 ok(r.year===1500&&H.dy(r)===1500&&!E.unique(r)&&r.epoch.mode==='recorded','recorded history changed the calendar');ok(H.whenText(r,1580)==='1580','recorded label');
 ok(!r.notices.some(x=>x.type==='world'),'recorded game shows the own-world notice');
 const old=JSON.parse(JSON.stringify(r));delete old.epoch;ok(H.dy(old)===old.year&&H.valid(old)&&H.eraOf(old).id==='empire','a save without the new field does not behave as before');
 E.advance(old);E.advance(r);ok(old.epoch===undefined&&JSON.stringify(r.epoch)==='{"version":1,"mode":"recorded"}','advance touched a recorded world');
 H.setRng(H.seeded(4));const a=H.newGame({name:'A',house:'T',origin:'serf',scenario:'standard'});ok(a.epoch===undefined&&H.dy(a)===1250&&a.year===1250,'Aldermere got a world of its own');
 H.setRng(H.seeded(4));const d=H.newGame({name:'D',house:'T',daily:'2026-11-29',seed:99,geography:geo('PT')});ok(d.epoch===undefined&&H.dy(d)===d.year,'the daily challenge got a world of its own');}

// 5. a new game in a world of its own
{H.setRng(H.seeded(8));const s=H.newGame({name:'U',house:'T',origin:'craftsman',scenario:'industrial',geography:geo('JP'),worldSeed:424242});
 ok(E.unique(s)&&s.epoch.seed===424242&&s.epoch.home==='Japan','world seed option ignored');
 ok(s.year===E.create(424242,'Japan',1800).start&&s.start===s.year&&H.dy(s)===1800&&H.eraOf(s).id==='industrial','start year '+s.year+' / development '+H.dy(s));
 ok(s.log.some(l=>l.t.includes('turns 16 in '+s.year)),'chronicle does not use the world\'s year');
 ok(s.notices.some(x=>x.type==='world'&&x.year===s.year&&x.devYear===1800),'no own-world notice');
 ok(JSON.stringify(NAMES.slice().sort())===JSON.stringify(Object.keys(s.politics.countries).sort()),'the clock and the political world list different countries');
 const copy=JSON.parse(JSON.stringify(s));ok(H.valid(copy)&&!H.checkImport(JSON.parse(JSON.stringify(s)))&&H.dy(copy)===1800,'save and load lost the world');
 const H2=load();ok(H2.dy(JSON.parse(JSON.stringify(s)))===1800&&H2.epoch.ranking(JSON.parse(JSON.stringify(s))).map(r=>r.name+r.dev).join()===E.ranking(s).map(r=>r.name+r.dev).join(),'the same save shows another world in a fresh engine');
 ok(/^about \d{4}$/.test(H.whenText(s,2000))&&H.whenText(s,1500)===String(E.cal(s,1500))&&E.cal(s,1500)<s.year,'threshold labels');
 const R=E.ranking(s);ok(R.length===27&&R.every((r,i)=>!i||R[i-1].dev>=r.dev)&&R.filter(r=>r.home).length===1,'ranking');
 const D=E.describe(s);ok(D.place>=1&&D.place<=27&&D.dev===1800&&D.era.id==='industrial','describe');}

// 6. played for 200 years: never backwards, small yearly adjustments, ages announced once each, new careers announced once each
for(const [sc,seed,c] of [['sail',21,'PT'],['reason',22,'BR'],['industrial',23,'JP'],['modern',24,'EG'],['foundation',25,'ENG']]){
 H.setRng(H.seeded(seed));const s=H.newGame({name:'P',house:'T',origin:'craftsman',scenario:sc,geography:geo(c)});const home=s.epoch.home,d0=H.dy(s);
 let last=d0,adj=Object.assign({},s.epoch.adj),g=0,yPrev=s.year;const stop=s.year+200;
 while(s.phase!=='end'&&s.year<stop&&g++<40000){if(s.phase==='year'){s.p.health=100;s.p.age=Math.min(s.p.age,44);}step(s);
   if(s.year!==yPrev){const d=H.dy(s),yrs=s.year-yPrev;ok(d>=last,sc+': development went backwards in '+s.year+' ('+last+' -> '+d+')');ok(d-last<=Math.ceil(E.config.max*yrs+.5*yrs),sc+': development jumped '+(d-last)+' in '+yrs+' year(s)');
     for(const k of Object.keys(s.epoch.adj)){const ch=Math.abs(s.epoch.adj[k]-(adj[k]||0));if(ch>.2501*Math.max(1,yrs))assert.fail(sc+' '+k+': yearly adjustment '+ch);}
     for(const k of NAMES){if(E.raw(s.epoch,k,s.year)<E.raw(Object.assign({},s.epoch,{adj}),k,yPrev)-1e-9)assert.fail(sc+' '+k+': clock went backwards in '+s.year);}
     n+=NAMES.length;adj=Object.assign({},s.epoch.adj);last=d;yPrev=s.year;}}
 ok(s.phase!=='end','the controlled dynasty ended ('+sc+')');
 const dEnd=H.dy(s),eras=s.log.filter(l=>l.k==='era').map(l=>l.t);ok(new Set(eras).size===eras.length,sc+': an age was announced twice');
 const crossed=H.ERAS.filter(e=>e.from>d0&&e.from<=dEnd).length;ok(s.eraIdx===H.eraIdx(dEnd),sc+': age index out of step');
 const seenEras=s.hist.concat(s.log).filter(l=>/^The .* begins\.$/.test(l.t)).length;ok(crossed===0||seenEras>=1,sc+': crossed '+crossed+' ages but none was announced');
 const fresh={};s.log.filter(l=>/^New career opportunities: /.test(l.t)).forEach(l=>l.t.replace('New career opportunities: ','').replace(/\.$/,'').split(', ').forEach(t=>{fresh[t]=(fresh[t]||0)+1;}));
 ok(Object.values(fresh).every(v=>v===1),sc+': a career was announced more than once');
}

// 7. worlds differ (the purpose of the feature). 300 worlds, home country Portugal.
{const N=300,at1500=[],at2000=[],gaps=[],lead={},starts=[],eras1750={};
 for(let i=1;i<=N;i++){const e=world(i*7919+13);at1500.push(E.raw(e,'Portugal',1500));at2000.push(E.raw(e,'Portugal',2000));
  const v=NAMES.map(c=>[E.raw(e,c,2000),c]).sort((a,b)=>b[0]-a[0]);gaps.push(v[0][0]-v[v.length-1][0]);lead[v[0][1]]=1;
  starts.push(E.create(i*7919+13,'Portugal',1500).start);eras1750[H.eraIdx(Math.floor(E.raw(e,'Portugal',1750)))]=1;}
 ok(Math.abs(q(at2000,.5)-2000)<=45&&Math.abs(q(at1500,.5)-1500)<=30,'the median world no longer keeps pace with recorded history ('+Math.round(q(at1500,.5))+' in 1500, '+Math.round(q(at2000,.5))+' in 2000)');
 ok(q(at1500,.95)-q(at1500,.05)>=200,'worlds are too alike in 1500 (5%-95% spread '+Math.round(q(at1500,.95)-q(at1500,.05))+' development years)');
 ok(q(at2000,.95)-q(at2000,.05)>=400,'worlds are too alike in 2000 (spread '+Math.round(q(at2000,.95)-q(at2000,.05))+')');
 ok(Object.keys(eras1750).length>=6,'only '+Object.keys(eras1750).length+' different ages seen in calendar year 1750');
 ok(Object.keys(lead).length>=24,'only '+Object.keys(lead).length+' of 27 countries ever lead');
 ok(q(gaps,.5)>=90&&q(gaps,.5)<=260,'median gap between first and last country is '+Math.round(q(gaps,.5)));
 ok(new Set(starts).size>=100&&q(starts,.95)-q(starts,.05)>=180,'the Age of Discovery starts in too few different years ('+new Set(starts).size+')');
 console.log('  300 worlds: Portugal in calendar 1500 lives in '+Math.round(q(at1500,.05))+'…'+Math.round(q(at1500,.95))+' (5%–95%), in 2000 in '+Math.round(q(at2000,.05))+'…'+Math.round(q(at2000,.95))+'; the Age of Discovery starts between '+q(starts,.05)+' and '+q(starts,.95)+'; '+Object.keys(lead).length+' countries lead somewhere');}

// 8. two real games with the same choices are different worlds
{const seen=new Set(),devs=new Set();for(let i=0;i<24;i++){H.setRng(H.seeded(500+i));const s=H.newGame({name:'S',house:'T',origin:'craftsman',scenario:'empire',geography:geo('PT')});seen.add(s.year);devs.add(E.ranking(s)[0].name);}
 ok(seen.size>=14,'24 new games started in only '+seen.size+' different years');ok(devs.size>=8,'24 new games have only '+devs.size+' different leading countries');}

// 9. speed: a world of 2000 years is computed quickly
{const t=Date.now();for(let i=0;i<20;i++)E.raw(world(90000+i),'Portugal',3000);const ms=(Date.now()-t)/20;ok(ms<60,'building a world took '+ms.toFixed(1)+' ms');}
console.log(n+' assertions passed (development clock: determinism, monotonic, exact starts, recorded history untouched, divergence)');
