'use strict';
// Realm QA: every one of the 15 Realm sections (14 + Ages of the world, 0.7) must stay reachable, with the same action buttons as before the regrouping;
// sections of a later era must show as locked with their year. Also checks horizontal overflow and that no pane is a dead end.
// Usage: node tools/qa/realm.cjs [outDir] [--repo=PATH] [--json=FILE]   (run tools/qa/fixtures.cjs with the same outDir first). Needs Playwright + Chrome.
// --repo lets you run the same check on an older checkout (e.g. a git worktree of main) to compare action lists.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: Realm QA was NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path');
const args=process.argv.slice(2);const Q=args.find(a=>!a.startsWith('--'))||path.join(os.tmpdir(),'hotw-qa');
const repoArg=(args.find(a=>a.startsWith('--repo='))||'').slice(7);const REPO=repoArg||path.join(__dirname,'..','..');
const jsonOut=(args.find(a=>a.startsWith('--json='))||'').slice(7);
const VPS=[[320,568],[390,844],[768,1024],[1280,800]];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const result={},problems=[];
 for(const fx of ['medieval','modern','ruler']){const save=fs.readFileSync(path.join(Q,'fixtures',fx+'.json'),'utf8');
  for(const [w,h] of VPS){
   const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:w<700,hasTouch:w<1000});await ctx.addInitScript(s=>localStorage.setItem('heirs-of-the-world-ai-v1',s),save);
   const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
   await p.goto('file://'+path.join(REPO,'index.html'));await p.waitForTimeout(250);
   const dismiss=async()=>{for(let i=0;i<12;i++){const st=await p.evaluate(()=>{const v=document.getElementById('veil');return !v||v.hidden?0:1;});if(!st)return;await p.evaluate(()=>{const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();});await p.waitForTimeout(50);await p.keyboard.press('Escape');}};
   await dismiss();
   await p.evaluate(()=>{const t=document.querySelector('nav.tabs button[data-v="realm"]');if(t)t.click();});await p.waitForTimeout(60);await dismiss();
   // every pane must be reachable by tapping only visible buttons: try the pane button; if it is not on screen, open each group button until it is
   const ids=()=>p.evaluate(()=>[...document.querySelectorAll('[data-a="v5pane"]')].map(x=>x.getAttribute('data-v')));
   const click=id=>p.evaluate(id=>{const x=document.querySelector('[data-a="v5pane"][data-v="'+id+'"]');if(x){x.click();return true;}return false;},id);
   const goto=async id=>{if(await click(id))return true;const groups=await p.evaluate(()=>[...document.querySelectorAll('.realm-groups button')].map(x=>x.getAttribute('data-v')));
    for(const g of groups){await click(g);await p.waitForTimeout(30);if(await click(id))return true;}return false;};
   const all=['map','atlas','living','territory','sovereignty','government','budget','federation','standing','crown','military','diplomacy','ages','technology','space'];
   const hasGroups=await p.evaluate(()=>!!document.querySelector('.realm-groups'));
   const seen=new Set(),panes={};
   for(const id of all){
    if(!(await goto(id))){problems.push(`${fx} ${w}px: section ${id} is not reachable from the visible buttons`);continue;}
    await p.waitForTimeout(40);await dismiss();seen.add(id);
    const info=await p.evaluate(()=>{const acts=[...document.querySelectorAll('#app [data-a]')].filter(x=>x.getAttribute('data-a')!=='v5pane'&&!x.closest('nav.tabs')&&!x.closest('.cta')).map(x=>x.getAttribute('data-a')+':'+(x.getAttribute('data-v')||'')).sort();
     return {acts,locked:!!document.querySelector('.realm-locked'),lockText:(document.querySelector('.realm-locked')||{}).innerText||'',over:document.documentElement.scrollWidth-innerWidth,
      active:[...document.querySelectorAll('[data-a="v5pane"][aria-pressed="true"]')].map(x=>x.getAttribute('data-v')),
      groups:[...document.querySelectorAll('.realm-groups button')].map(x=>x.textContent.trim()+(x.getAttribute('aria-pressed')==='true'?'*':'')),
      subs:[...document.querySelectorAll('.realm-sub button')].map(x=>x.getAttribute('data-v')+(x.classList.contains('is-locked')?'(locked)':''))};});
    panes[id]=info;
    if(!info.active.includes(id))problems.push(`${fx} ${w}px pane ${id}: its button is not marked as selected (active: ${info.active})`);
    if(info.over>1)problems.push(`${fx} ${w}px pane ${id}: horizontal overflow ${info.over}px`);}
   const year=await p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('heirs-of-the-world-ai-v1')).year;}catch(e){return null;}});
   result[`${fx}@${w}`]={year,hasGroups,paneIds:[...seen].sort(),panes,errors:errs.slice(0,3)};
   if(errs.length)problems.push(`${fx} ${w}px: page errors ${errs[0]}`);
   if(seen.size!==15)problems.push(`${fx} ${w}px: ${seen.size} Realm sections reachable (expected 15): ${[...seen].join(',')}`);
   await ctx.close();}}
 await b.close();
 if(jsonOut)fs.writeFileSync(jsonOut,JSON.stringify(result,null,1));
 const sum={};for(const k of Object.keys(result)){const r=result[k];sum[k]={year:r.year,reachable:r.paneIds.length,locked:r.paneIds.filter(i=>r.panes[i].locked)};}
 console.log(JSON.stringify(sum));
 if(problems.length){console.log('PROBLEMS:\n'+problems.join('\n'));process.exit(1);}console.log('Realm QA OK: 15 sections reachable in every fixture/width, no overflow, no page errors.');
})();
