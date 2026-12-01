'use strict';
// Checks the settlement map of EVERY locality as birthplace (764 since 0.6.1; takes about 15 minutes) in headless Chrome: no label may overlap another label or a marker.
// Usage: node tools/qa/map-labels.cjs   Exit 1 if any overlap. Needs Playwright + Chrome (env CHROME_PATH).
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: map QA was NOT run.');process.exit(2);}
const path=require('path');
const {load,REPO}=require('../../tests/helpers/engine.cjs');
const H=load(),CHROME=process.env.CHROME_PATH||'/usr/bin/google-chrome';
(async()=>{const b=await chromium.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const ctx=await b.newContext({viewport:{width:390,height:844}});const page=await ctx.newPage();
 await page.goto('file://'+path.join(REPO,'index.html'));
 let maps=0;const bad=[];
 const ONLY=(process.argv.find(a=>a.startsWith('--only='))||'').slice(7); // --only=DE checks one country
 for(const c of H.geo.options().filter(o=>!ONLY||o.id===ONLY))for(const pl of H.geo.list(c.id)){
  H.setRng(H.seeded(7));
  const s=H.newGame({name:'T',house:'B',origin:'serf',scenario:'global',geography:H.geo.create(c.id,pl.id)});
  await page.evaluate(x=>localStorage.setItem('heirs-of-the-world-ai-v1',x),JSON.stringify(s));
  await page.reload({waitUntil:'load'});
  for(let i=0;i<10;i++){const st=await page.evaluate(()=>{const v=document.getElementById('veil');if(!v||v.hidden)return 0;const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button');q&&q.click();return 1;});if(!st)break;await page.waitForTimeout(40);}
  await page.evaluate(()=>document.querySelector('nav.tabs button[data-v="realm"]').click());
  await page.evaluate(()=>{const b=[...document.querySelectorAll('[data-a="v5pane"]')].find(x=>/Settlements/.test(x.textContent));if(b)b.click();});
  const r=await page.evaluate(()=>{const svg=document.querySelector('svg.kmap');if(!svg)return null;
   const T=[...svg.querySelectorAll('g[data-a="town"] text')].map(t=>{const q=t.getBBox();return {n:t.textContent,l:q.x,r:q.x+q.width,t:q.y,b:q.y+q.height};});
   const M=[...svg.querySelectorAll('g[data-a="town"] circle[r="4"],g[data-a="town"] circle[r="6"]')].map(c=>{const x=+c.getAttribute('cx'),y=+c.getAttribute('cy'),r=+c.getAttribute('r');return {l:x-r,r:x+r,t:y-r,b:y+r};});
   const hit=(a,b)=>a.l<b.r-.5&&a.r>b.l+.5&&a.t<b.b-.5&&a.b>b.t+.5;let ll=0,lm=0;
   for(let i=0;i<T.length;i++){for(let j=i+1;j<T.length;j++)if(hit(T[i],T[j]))ll++;M.forEach(m=>{if(hit(T[i],m))lm++;});}
   const out=T.filter(t=>t.l<0||t.r>320||t.t<0||t.b>220).length;return {labels:T.length,ll,lm,out};});
  if(!r)continue;maps++;if(r.ll||r.lm||r.out)bad.push(c.id+'/'+pl.id+' labelOverlap='+r.ll+' labelOnMarker='+r.lm+' outside='+r.out);
 }
 await b.close();
 console.log(maps+' maps checked; maps with overlaps: '+bad.length);console.log(bad.slice(0,12).join('\n'));
 process.exit(bad.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
