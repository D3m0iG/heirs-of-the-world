'use strict';
// Builds disposable save fixtures (never the owner's saves) for browser QA. Usage: node tools/qa/fixtures.cjs [outDir]
const fs=require('fs'),os=require('os'),path=require('path');
const {load}=require('../../tests/helpers/engine.cjs'),{makeBot}=require('../../tests/helpers/bot.cjs');
const H=load(),{run,step}=makeBot(H);
const OUT=process.argv[2]||path.join(os.tmpdir(),'hotw-qa');fs.mkdirSync(path.join(OUT,'fixtures'),{recursive:true});
// A) ordinary bot-played modern game
let r=run({name:'Luís',house:'Barros',origin:'craftsman',scenario:'global',career:'programmer',geography:H.geo.create('PT','pt-sacavem')},2030,77);
let s=r.s;while(s.phase!=='year'){step(s);} 
fs.writeFileSync(path.join(OUT,'fixtures')+'/modern.json',JSON.stringify(s));console.log('modern fixture year',s.year,'phase',s.phase,'gen',s.gen,'gold',s.gold);
// B) ruler fixture with space programme (controlled, wealthy — not normal play)
r=run({name:'Maria',house:'Barros',origin:'gentleman',scenario:'global',career:'scientist',geography:H.geo.create('PT','pt-lisboa')},2062,78);
s=r.s;while(s.phase!=='year'){step(s);} 
const p=s.politics,c=p.countries[p.home];c.regime='republic';c.nextElection=s.year+2;p.party='civic';p.office='leader';p.termEnd=s.year+4;p.popularity=70;
const g=H.globalPower.ensure(s);g.budgets[g.home].treasury=900000;s.gold=250000;s.prestige=Math.max(s.prestige,600);
const t=H.technology.ensure(s);H.technology.tree.forEach(x=>{if(x.from<=s.year)t.discovered[x.id]=t.discovered[x.id]||x.from;});
H.DO.space_agency(s);const pr=t.program;['satellite','orbit','moon','lunar_base','mars_probe','mars_landing'].forEach((id,i)=>pr.completed[id]=s.year-6+i);
pr.lunar={founded:s.year-3,population:22,capacity:40,supplies:70};pr.colony={founded:s.year-1,population:44,capacity:100,supplies:60,infrastructure:1,governor:false,termEnd:null};pr.completed.mars_colony=s.year-1;
Object.keys(g.relations).slice(0,6).forEach(n=>{const rl=g.relations[n];rl.trust=80;rl.trade=true;rl.treaty=true;rl.alliance=true;});
fs.writeFileSync(path.join(OUT,'fixtures')+'/ruler.json',JSON.stringify(s));console.log('ruler fixture year',s.year,'authority',H.globalPower.authority(s),'actions',H.listActions(s).length);
// C) medieval ordinary game
r=run({name:'Afonso',house:'Barros',origin:'serf',scenario:'standard',geography:H.geo.create('PT','pt-sacavem')},1290,79);s=r.s;while(s.phase!=='year'){step(s);} 
fs.writeFileSync(path.join(OUT,'fixtures')+'/medieval.json',JSON.stringify(s));console.log('medieval fixture year',s.year,'gen',s.gen);
