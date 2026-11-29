'use strict';
// How often does the dynasty's own country fall under foreign rule, and how long does it stay there?
// Worlds of their own, private family played by the naive test bot, from the starting age until the country reaches 1900 (or 400 years, or the end of the dynasty).
// Three policies under foreign rule: wait (do nothing), campaign (support the peaceful campaign every year), revolt (rise whenever allowed, campaign in between).
// usage: node tools/balance/occupation.cjs [--games=60] [--years=400] [--out=file.json]
const path=require('path');const {load}=require(path.join(__dirname,'../../tests/helpers/engine.cjs')),{makeBot}=require(path.join(__dirname,'../../tests/helpers/bot.cjs'));
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.split('=')[1]:d;};
const GAMES=+arg('games',60),YEARS=+arg('years',400),OUT=arg('out','');
const H=load(),{step}=makeBot(H),C=H.conquest;
const SC=['foundation','highmedieval','standard','plague','sail','empire','crowns','reason','industrial','midindustrial'].filter(x=>H.SCENARIOS[x]);const CC=H.geo.options().map(o=>o.id);
const q=(a,p)=>a.length?a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))]:null;
function play(policy,i){H.setRng(H.seeded(9100+i));const c=CC[i%CC.length];const s=H.newGame({name:'B',house:'T',origin:'craftsman',scenario:SC[i%SC.length],geography:H.geo.create(c,H.geo.list(c)[0].id)});
 const r={years:0,falls:0,spans:[],occYears:0,freedBy:{},open:false,ended:false,err:null};let since=null,guard=0;const y0=s.year;
 try{while(s.phase!=='end'&&s.year<y0+YEARS&&H.dy(s)<1900&&guard++<40000){
  if(s.phase==='year'&&C.occupied(s)&&policy!=='wait'){const A=H.listActions(s),rv=A.find(a=>a.id==='conquest_revolt'&&a.on),cp=A.find(a=>a.id==='conquest_self'&&a.on);
   if(policy==='revolt'&&rv&&s.acts>0)H.act(s,'conquest_revolt');else if(cp&&s.acts>0)H.act(s,'conquest_self');}
  const yb=s.year;step(s);if(s.year===yb)continue;r.years++;const occ=C.occupied(s);
  if(occ)r.occYears++;if(occ&&since===null){since=s.year;r.falls++;}
  if(!occ&&since!==null){r.spans.push(s.year-since);const h=(s.conquest.history.slice().reverse().find(x=>x.text.includes(s.politics.home+' regained sovereignty'))||{text:''}).text;const m=/\(([^)]+)\)/.exec(h);const why=m?m[1]:'other';r.freedBy[why]=(r.freedBy[why]||0)+1;since=null;}}
 }catch(e){r.err=e.message;}
 r.open=since!==null;r.ended=s.phase==='end';return r;}
const out={games:GAMES,maxYears:YEARS,policies:{}};
for(const policy of ['wait','campaign','revolt']){const R=[];for(let i=0;i<GAMES;i++)R.push(play(policy,i));
 const spans=[].concat(...R.map(r=>r.spans)),years=R.reduce((a,r)=>a+r.years,0),falls=R.reduce((a,r)=>a+r.falls,0),by={};R.forEach(r=>Object.keys(r.freedBy).forEach(k=>by[k]=(by[k]||0)+r.freedBy[k]));
 out.policies[policy]={years,falls,gamesWithFall:R.filter(r=>r.falls).length,fallsPer100Years:+(falls/years*100).toFixed(2),shareOfYearsOccupied:+(R.reduce((a,r)=>a+r.occYears,0)/years).toFixed(3),freed:spans.length,stillOccupiedAtEnd:R.filter(r=>r.open).length,yearsUnderRule:{min:q(spans,0),median:q(spans,.5),p90:q(spans,.9),max:q(spans,1)},freedBy:by,dynastiesEnded:R.filter(r=>r.ended).length,errors:R.filter(r=>r.err).map(r=>r.err).slice(0,3)};
 const p=out.policies[policy];console.log(policy.padEnd(9)+' '+years+' years in '+GAMES+' games · fell '+falls+' times in '+p.gamesWithFall+' games ('+p.fallsPer100Years+' per 100 years) · freed '+p.freed+', still ruled at the end '+p.stillOccupiedAtEnd+' · years under foreign rule '+JSON.stringify(p.yearsUnderRule)+' · '+JSON.stringify(by)+(p.errors.length?' · ERRORS '+p.errors.join(' | '):''));}
if(OUT)require('fs').writeFileSync(OUT,JSON.stringify(out,null,1));
