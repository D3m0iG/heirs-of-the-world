'use strict';
// Reproducibility (Beta 0.5): the same seed must always give the same game, otherwise no bug can be replayed.
// Plays the same campaign twice in separate engine loads for one start in every era family, and checks different seeds differ.
const assert=require('node:assert'),crypto=require('node:crypto');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const digest=s=>crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0,16);
function play(scenario,seed,years,origin){const H=load(),{run}=makeBot(H);const C=H.SCENARIOS[scenario];
  const r=run({name:'Det',house:'Test',origin:origin||'craftsman',scenario,geography:H.geo.create('PT','pt-sacavem')},C.year+years,seed);return {r,d:digest(r.s)};}
const cases=[['foundation',1,30],['plague',2,30],['reason',3,30],['industrial',4,30],['modern',5,30],['global',6,30]];
for(const [sc,seed,yrs] of cases){const a=play(sc,seed,yrs),b=play(sc,seed,yrs);ok(!a.r.err&&!b.r.err,sc+': campaign ran without error');ok(a.d===b.d,sc+': same seed gave a different game ('+a.d+' vs '+b.d+')');ok(a.r.end===b.r.end&&a.r.gen===b.r.gen,sc+': same end year and generation');}
for(const sc of ['foundation','global']){const a=play(sc,11,30),b=play(sc,12,30);ok(a.d!==b.d,sc+': different seeds must give different games');}
// a saved game replays the same future when the generator is restored the same way
{const H=load(),{step}=makeBot(H);H.setRng(H.seeded(99));const s=H.newGame({name:'Det',house:'Test',origin:'serf',scenario:'modern',geography:H.geo.create('PT','pt-sacavem')});
 for(let i=0;i<60&&s.phase!=='end';i++)step(s);const snap=JSON.stringify(s);
 const advance=st=>{H.setRng(H.seeded(777));for(let i=0;i<60&&st.phase!=='end';i++)step(st);return digest(st);};
 ok(advance(JSON.parse(snap))===advance(JSON.parse(snap)),'a loaded save, continued with the same generator, gives the same future');}
console.log(n+' assertions passed (same seed, same game, in '+cases.length+' eras)');
