'use strict';
// Interface coherence QA (browser): amounts are shown with thousands separators everywhere; the menu shows the build name from index.html;
// the Realm tab counter equals the enabled decisions found in the Realm sections; long pages are collapsible and shorter than before;
// the New game option groups fold and their summary follows the choice.
// Usage: node tools/qa/coherence.cjs [outDir] [--repo=PATH]  (run tools/qa/fixtures.cjs with the same outDir first). Needs Playwright + Chrome.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: coherence QA was NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path');
const args=process.argv.slice(2);const Q=args.find(a=>!a.startsWith('--'))||path.join(os.tmpdir(),'hotw-qa');
const REPO=(args.find(a=>a.startsWith('--repo='))||'').slice(7)||path.join(__dirname,'..','..');
const title=(fs.readFileSync(path.join(REPO,'index.html'),'utf8').match(/<title>([^<]*)<\/title>/)||[])[1]||'';const build=(title.match(/Beta\s+[\w.]+/)||[''])[0];
const BAD=/(^|[^\d,.])\d{4,}(?![\d,])\s*(gold|residents|prestige|people)\b/i;
const MAXH={'chron/history':4500,'realm/living':2500,'realm/territory':2200};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const problems=[],info=[];
 for(const fx of ['medieval','modern','ruler']){const save=fs.readFileSync(path.join(Q,'fixtures',fx+'.json'),'utf8');
  const ctx=await b.newContext({viewport:{width:390,height:844}});await ctx.addInitScript(s=>localStorage.setItem('heirs-of-the-world-ai-v1',s),save);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.join(REPO,'index.html'));await p.waitForTimeout(250);
  const dismiss=async()=>{for(let i=0;i<12;i++){if(!(await p.evaluate(()=>{const v=document.getElementById('veil');return v&&!v.hidden;})))return;await p.evaluate(()=>{const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();});await p.waitForTimeout(50);}};
  await dismiss();
  const tabs=['life','family','estate','realm','chron'];const heights={};const enabledRealm=new Set();
  const text=()=>p.evaluate(()=>document.getElementById('app').innerText);
  for(const t of tabs){await p.evaluate(t=>document.querySelector('nav.tabs button[data-v="'+t+'"]').click(),t);await p.waitForTimeout(50);await dismiss();
   const panes=t==='realm'?['map','atlas','living','territory','sovereignty','government','budget','federation','standing','crown','military','diplomacy','technology','space']:await p.evaluate(()=>[...document.querySelectorAll('[data-a="v5pane"]')].map(x=>x.dataset.v));
   for(const id of (panes.length?panes:[null])){
    if(id){const ok=await p.evaluate(id=>{const click=i=>{const x=document.querySelector('[data-a="v5pane"][data-v="'+i+'"]');if(x){x.click();return true;}return false;};if(click(id))return true;for(const g of [...document.querySelectorAll('.realm-groups button')].map(x=>x.dataset.v)){click(g);if(click(id))return true;}return false;},id);if(!ok)continue;await p.waitForTimeout(40);await dismiss();}
    const tx=await text();const m=BAD.exec(tx);if(m)problems.push(`${fx} ${t}/${id}: unformatted amount "${tx.slice(Math.max(0,m.index),m.index+40).replace(/\n/g,' ')}"`);
    if(t==='realm')(await p.evaluate(()=>[...document.querySelectorAll('#app button[data-a="act"]:not(:disabled)')].map(x=>x.dataset.v))).forEach(v=>enabledRealm.add(v));
    heights[t+'/'+id]=await p.evaluate(()=>document.documentElement.scrollHeight);}}
  // Realm tab counter
  const badge=await p.evaluate(()=>{const x=document.querySelector('nav.tabs button[data-v="realm"] .v5-navcount');return x?Number(x.textContent):0;});
  info.push(`${fx}: Realm badge ${badge}, enabled Realm decisions found ${enabledRealm.size}`);
  if(badge!==enabledRealm.size)problems.push(`${fx}: the Realm tab counter says ${badge} but ${enabledRealm.size} decisions are available in the Realm sections (${[...enabledRealm].join(',')})`);
  // heights of the long pages
  for(const [k,mx] of Object.entries(MAXH)){if(heights[k]!==undefined){info.push(`${fx} ${k}: ${heights[k]} px`);if(heights[k]>mx)problems.push(`${fx} ${k}: page is ${heights[k]} px high (limit ${mx})`);}}
  // menu build name
  await dismiss();await p.evaluate(()=>document.querySelector('[data-a="menu"]').click());await p.waitForTimeout(60);
  const menu=await p.evaluate(()=>document.getElementById('sheet').innerText);if(!build||!menu.includes(build))problems.push(`${fx}: the menu does not show the build name "${build}"`);
  if(errs.length)problems.push(`${fx}: page errors ${errs[0]}`);
  await ctx.close();}
 // New game folds
 {const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();await p.goto('file://'+path.join(REPO,'index.html'));await p.waitForTimeout(250);
  const r=await p.evaluate(()=>{const f=[...document.querySelectorAll('#f-start details.fold-field')];return {n:f.length,open:f.filter(x=>x.open).length,height:document.documentElement.scrollHeight,origin:(document.getElementById('fs-origin')||{}).textContent,diff:(document.getElementById('fs-diff')||{}).textContent};});
  info.push('New game: '+JSON.stringify(r));if(r.n<3)problems.push('New game: expected 3 collapsible option groups, found '+r.n);if(r.open)problems.push('New game: option groups should start closed');
  await p.evaluate(()=>{const i=document.querySelector('input[name="origin"][value="gentleman"]');i.checked=true;i.dispatchEvent(new Event('change',{bubbles:true}));const d=document.querySelectorAll('input[name="diff"]');const x=d[d.length-1];x.checked=true;x.dispatchEvent(new Event('change',{bubbles:true}));});
  const r2=await p.evaluate(()=>({origin:document.getElementById('fs-origin').textContent,diff:document.getElementById('fs-diff').textContent,diffLabel:document.querySelector('input[name="diff"]:checked+label b').textContent}));
  if(r2.origin===r.origin)problems.push('New game: the Social origin summary did not follow the choice');if(r2.diff!==r2.diffLabel)problems.push(`New game: Difficulty summary "${r2.diff}" does not match the choice "${r2.diffLabel}"`);
  await ctx.close();}
 await b.close();console.log(info.join('\n'));
 if(problems.length){console.log('PROBLEMS:\n'+problems.join('\n'));process.exit(1);}console.log('Coherence QA OK.');})();
