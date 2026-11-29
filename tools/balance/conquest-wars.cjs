'use strict';
// What happens when a governing player wages a war of conquest before 1900? (worlds of their own)
// Controlled fixture: the family is crowned by hand at the start (nothing else is changed: strength and treasury are the country's own).
// For every country on offer the war is played to its end on a copy of the game: the player settles as soon as the settlement is allowed,
// never mobilises and never sues for peace. Grouped by the words the game shows before the choice.
// usage: node tools/balance/conquest-wars.cjs [--worlds=40] [--out=file.json]
const path=require('path');const {load}=require(path.join(__dirname,'../../tests/helpers/engine.cjs'));
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.split('=')[1]:d;};const WORLDS=+arg('worlds',40),OUT=arg('out','');
const H=load(),C=H.conquest,G=H.globalPower;const clone=s=>JSON.parse(JSON.stringify(s));
const SC=['highmedieval','plague','sail','crowns','reason','industrial'],CC=H.geo.options().map(o=>o.id);
function year(s){s.p.health=100;s.p.age=Math.max(20,Math.min(s.p.age,44));if(s.phase==='death')H.succeed(s,H.listHeirs(s)[0].id);if(s.phase==='year')H.passYear(s);let g=0;while(s.phase==='event'&&g++<20)H.chooseEvent(s,s.event.options.findIndex(o=>o.on!==false));}
const R={},order=['You are far stronger','You are stronger','An even match','They are stronger','They are far stronger'];order.forEach(k=>R[k]={wars:0,conquered:0,peace:0,lostCountry:0,noFunds:0,years:[]});
let offered=0,poor=0,games=0;
for(let i=0;i<WORLDS;i++){H.setRng(H.seeded(4200+i));const c=CC[i%CC.length];const s=H.newGame({name:'K',house:'T',origin:'craftsman',scenario:SC[i%SC.length],geography:H.geo.create(c,H.geo.list(c)[0].id)});
 const home=s.politics.home;s.p.age=30;s.politics.countries[home].regime='absolute';s.politics.office=null;s.realm.king=true;s.realm.title=4;s.realm.owner.highmarch='me';s.realm.since.highmarch=s.year-20;s.rank=Math.max(s.rank,4);
 if(!C.independent(s,home)||!G.authority(s))continue;games++;const a=H.listActions(s).find(x=>x.id==='conquest_war');if(!a)continue;
 for(const o of a.choice){offered++;if(!o.on){if(/treasury/i.test(o.why||''))poor++;continue;}const word=order.find(k=>o.det.startsWith(k));const f=clone(s);H.geo.activate(f.geography);H.setRng(H.seeded(77000+i*100+offered));f.acts=1;if(!H.act(f,'conquest_war',o.arg))continue;
  const r=R[word];r.wars++;const w=H.beta.homeConflict(f);let y=0,done=false;
  while(f.betaWorld.conflicts.includes(w)&&y<10){const st=H.listActions(f).find(x=>x.id==='conquest_settle');if(st&&st.on){f.acts=1;H.act(f,'conquest_settle');done=true;break;}if(st&&!st.on&&C.winner(w)===home&&w.years>=2)r.noFunds++;year(f);y++;}
  r.years.push(y);if(f.conquest.domains[o.arg]&&f.conquest.domains[o.arg].controller===home)r.conquered++;else if(C.occupied(f))r.lostCountry++;else r.peace++;}}
const med=a=>a.length?a.slice().sort((x,y)=>x-y)[a.length>>1]:null;
console.log(games+' crowned games, '+offered+' countries on offer ('+poor+' closed because the treasury was short)');
order.forEach(k=>{const r=R[k];if(r.wars)console.log(k.padEnd(22)+' '+String(r.wars).padStart(4)+' wars · conquered '+Math.round(r.conquered/r.wars*100)+'% · plain peace '+Math.round(r.peace/r.wars*100)+'% · own country lost '+Math.round(r.lostCountry/r.wars*100)+'% · median '+med(r.years)+' years'+(r.noFunds?' · years with the advantage but no funds to settle: '+r.noFunds:''));r.medianYears=med(r.years);delete r.years;});
if(OUT)require('fs').writeFileSync(OUT,JSON.stringify({worlds:WORLDS,games,offered,closedForFunds:poor,byWords:R},null,1));
