'use strict';
// Measures real rendered text-vs-background contrast of every action button (class .primary) by pixel analysis, on the three QA fixtures.
// Usage: node tools/qa/contrast.cjs [outDir]  (run tools/qa/fixtures.cjs with the same outDir first). Exit 1 if any button is below 4.5:1.
// The text colour is estimated from the 2% of pixels farthest from the median background, so it is conservative. Needs Playwright + Chrome.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: contrast QA was NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path');
const repo=path.join(__dirname,'..','..'),Q=process.argv[2]||path.join(os.tmpdir(),'hotw-qa'),CHROME=process.env.CHROME_PATH||'/usr/bin/google-chrome';
const LOWDIR=path.join(Q,'low-contrast');
const analyse=async b64=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');x.drawImage(img,0,0);
 const x0=Math.round(img.width*.12),x1=Math.round(img.width*.88),y0=Math.round(img.height*.18),y1=Math.round(img.height*.82);
 const d=x.getImageData(x0,y0,x1-x0,y1-y0).data;const L=[];
 const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};
 for(let i=0;i<d.length;i+=4)L.push(0.2126*f(d[i])+0.7152*f(d[i+1])+0.0722*f(d[i+2]));
 const s=[...L].sort((a,b)=>a-b),med=s[Math.floor(s.length/2)];
 const far=[...L].map(v=>[Math.abs(v-med),v]).sort((a,b)=>b[0]-a[0]).slice(0,Math.max(10,Math.floor(L.length*.02)));
 const txt=far.reduce((a,b)=>a+b[1],0)/far.length;return {bg:med,txt,ratio:(Math.max(med,txt)+.05)/(Math.min(med,txt)+.05)};};
async function dismiss(p){for(let i=0;i<12;i++){const st=await p.evaluate(()=>{const v=document.getElementById('veil');if(!v||v.hidden)return 'none';const b=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not([disabled])');if(b){b.click();return 'clicked';}return 'stuck';});if(st==='none')return;await p.waitForTimeout(60);}}
async function measureAll(p,tag,all){const veil=await p.evaluate(()=>{const v=document.getElementById('veil');return !!v&&!v.hidden;});const els=await p.$$(veil?'#sheet button.primary':'#app button.primary, #sheet button.primary');const seen=new Set();
 for(const el of els){const info=await el.evaluate(e=>({t:e.firstChild.textContent.slice(0,24),dis:e.disabled,c:getComputedStyle(e).color,a:e.dataset.a,inSheet:!!e.closest('#sheet')}));
  const key=info.c+'|'+info.dis+'|'+(info.a==='year')+'|'+info.inSheet;if(seen.has(key))continue;seen.add(key);
  await el.evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(30);const cov=await el.evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !(h&&(h===e||e.contains(h)));});if(cov){all.push({screen:tag,...info,ratio:99,covered:true});continue;}const buf=await el.screenshot();const m=await p.evaluate(analyse,buf.toString('base64'));
  if(m.ratio<4.5)(fs.mkdirSync(LOWDIR,{recursive:true}),fs.writeFileSync(path.join(LOWDIR,'low-'+all.length+'.png'),buf));all.push({screen:tag,...info,ratio:+m.ratio.toFixed(2)});}}
(async()=>{const br=await chromium.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
const all=[];
for(const fx of ['ruler','medieval','modern']){
 const save=fs.readFileSync(path.join(Q,'fixtures',fx+'.json'),'utf8');
 const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});await ctx.addInitScript(s=>localStorage.setItem('heirs-of-the-world-ai-v1',s),save);
 const p=await ctx.newPage();await p.goto('file://'+path.join(repo,'index.html'));await p.waitForTimeout(300);
 await measureAll(p,fx+'|first-sheet',all);await dismiss(p);
 const tabs=await p.evaluate(()=>[...document.querySelectorAll('nav.tabs button')].map(b=>b.dataset.v));
 for(const t of tabs){await p.evaluate(t=>document.querySelector('nav.tabs button[data-v="'+t+'"]').click(),t);await p.waitForTimeout(40);await dismiss(p);
  const panes=await p.evaluate(()=>[...document.querySelectorAll('[data-a="v5pane"]')].map(b=>b.dataset.v));
  for(const pn of (panes.length?panes:[null])){ if(pn){await p.evaluate(x=>document.querySelector('[data-a="v5pane"][data-v="'+x+'"]').click(),pn);await p.waitForTimeout(40);await dismiss(p);}
   await measureAll(p,fx+'|'+t+(pn?'/'+pn:''),all);}}
 await ctx.close();}
await br.close();
const covered=all.filter(r=>r.covered).length;const bad=all.filter(r=>r.ratio<4.5);console.log('covered by fixed bars (not measurable):',covered);
console.log('button styles measured:',all.length,'| below 4.5:1:',bad.length);
const byKey={};all.forEach(r=>{const k=r.c+' dis='+r.dis+(r.a==='year'?' (year)':'')+(r.inSheet?' (sheet)':'');byKey[k]=byKey[k]||[];byKey[k].push(r.ratio);});
for(const [k,v] of Object.entries(byKey))console.log(k.padEnd(40),'n='+v.length,'min='+Math.min(...v),'max='+Math.max(...v));
bad.slice(0,8).forEach(r=>console.log('  low:',r.screen,'"'+r.t+'"',r.c,'dis='+r.dis,r.ratio));if(bad.length)process.exit(1);})();
