'use strict';
// Keyboard QA of the dialogs (browser): for every sheet reachable from the Menu, Tab and Shift+Tab never leave the dialog,
// Escape closes it, focus is not lost when the sheet redraws, and every control (including "Choose a file") can be reached with the keyboard.
// Usage: node tools/qa/sheets-keyboard.cjs [outDir] [--repo=PATH]  (run tools/qa/fixtures.cjs with the same outDir first). Needs Playwright + Chrome.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: keyboard QA was NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path');
const args=process.argv.slice(2);const Q=args.find(a=>!a.startsWith('--'))||path.join(os.tmpdir(),'hotw-qa');
const REPO=(args.find(a=>a.startsWith('--repo='))||'').slice(7)||path.join(__dirname,'..','..');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const problems=[],report=[];
 for(const fx of ['medieval','ruler']){const save=fs.readFileSync(path.join(Q,'fixtures',fx+'.json'),'utf8');
  const ctx=await b.newContext({viewport:{width:390,height:844}});await ctx.addInitScript(s=>localStorage.setItem('heirs-of-the-world-ai-v1',s),save);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.join(REPO,'index.html'));await p.waitForTimeout(250);
  const dismiss=async()=>{for(let i=0;i<12;i++){if(!(await p.evaluate(()=>{const v=document.getElementById('veil');return v&&!v.hidden;})))return;await p.evaluate(()=>{const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();});await p.waitForTimeout(50);}};
  await dismiss();
  const inSheet=()=>p.evaluate(()=>{const a=document.activeElement,s=document.getElementById('sheet');return !!a&&s.contains(a);});
  const label=()=>p.evaluate(()=>{const a=document.activeElement;return a?(a.tagName+'#'+(a.id||'')+'.'+(a.getAttribute('data-a')||'')+':'+(a.textContent||'').trim().slice(0,20)):'none';});
  const sheets=['goals','rules','legacy','portraitgallery','armsheet','savesheet'];
  for(const sh of sheets){
   await dismiss();
   await p.evaluate(()=>document.querySelector('[data-a="menu"]').click());await p.waitForTimeout(60);
   const ok=await p.evaluate(sh=>{const x=document.querySelector('#sheet [data-a="'+sh+'"]');if(x){x.click();return true;}return false;},sh);
   if(!ok){report.push(`${fx}/${sh}: not in menu`);continue;}
   await p.waitForTimeout(80);
   const n=await p.evaluate(()=>[...document.querySelectorAll('#sheet button:not(:disabled),#sheet input:not([hidden]):not(:disabled),#sheet textarea:not(:disabled),#sheet select:not(:disabled),#sheet a[href]')].length);
   let out=0,first=null;
   for(let i=0;i<n+4;i++){await p.keyboard.press('Tab');if(!(await inSheet())){out++;if(!first)first=await label();await p.evaluate(()=>document.getElementById('sheet').focus());}}
   for(let i=0;i<n+4;i++){await p.keyboard.press('Shift+Tab');if(!(await inSheet())){out++;if(!first)first=await label();await p.evaluate(()=>document.getElementById('sheet').focus());}}
   if(out)problems.push(`${fx}/${sh}: keyboard focus left the dialog ${out} times (first: ${first})`);
   await p.keyboard.press('Escape');await p.waitForTimeout(60);
   const closed=await p.evaluate(()=>document.getElementById('veil').hidden);if(!closed)problems.push(`${fx}/${sh}: Escape does not close the dialog`);
   report.push(`${fx}/${sh}: ${n} focusable controls, left=${out}, escape=${closed}`);}
  // save sheet: file chooser reachable by keyboard and focus kept after a redraw
  await dismiss();await p.evaluate(()=>document.querySelector('[data-a="menu"]').click());await p.waitForTimeout(60);
  await p.evaluate(()=>document.querySelector('#sheet [data-a="savesheet"]').click());await p.waitForTimeout(80);
  const chooser=await p.evaluate(()=>{const f=document.getElementById('sv-file');const t=f?(f.closest('label')||f):null;const btn=document.querySelector('#sheet [data-a="pickfile"]');return {hasButton:!!btn,labelOnly:!!(f&&f.closest('label.filebtn'))};});
  if(!chooser.hasButton)problems.push(`${fx}: "Choose a file" is not a keyboard-reachable button`);
  const cp=await p.evaluate(()=>{const c=document.querySelector('#sheet [data-a="copysave"]');if(!c)return false;c.focus();return true;});
  if(cp){await p.keyboard.press('Enter');await p.waitForTimeout(150);const kept=await p.evaluate(()=>{const a=document.activeElement;return !!a&&document.getElementById('sheet').contains(a)&&a.tagName!=='DIV'&&a.id!=='sheet';});
   if(!kept)problems.push(`${fx}: focus was lost after pressing "Copy code" (active: ${await label()})`);report.push(`${fx}: focus after Copy code -> ${await label()}`);}
  // a Confirm button that becomes disabled must say why (ruler fixture has Realm decisions with a confirm step)
  if(fx==='ruler'){await dismiss();await p.evaluate(()=>document.querySelector('nav.tabs button[data-v="realm"]').click());await p.waitForTimeout(60);await dismiss();
   await p.evaluate(()=>{const x=document.querySelector('[data-a="v5pane"][data-v="living"]')||document.querySelector('[data-a="v5pane"][data-v="technology"]');if(x)x.click();});await p.waitForTimeout(60);
   const opened=await p.evaluate(()=>{const x=document.querySelector('[data-a="k7confirm"]');if(x){x.click();return true;}return false;});await p.waitForTimeout(80);
   if(!opened)report.push('ruler: no confirm step found to test the disabled reason');
   else{await p.evaluate(()=>{const H=window.Heirs,old=H.listActions;H.listActions=function(s){return old(s).map(a=>Object.assign({},a,{on:false,why:'Test reason: not available.',choice:a.choice&&a.choice.map(o=>Object.assign({},o,{on:false,why:'Test reason: not available.'}))}));};
     const b=document.createElement('button');b.setAttribute('data-a','v5pane');b.setAttribute('data-v','map');b.id='qa-redraw';document.body.appendChild(b);b.click();});await p.waitForTimeout(100);
    const w=await p.evaluate(()=>{const why=document.getElementById('confirm-why'),btn=document.querySelector('#sheet button.primary');return {why:why?why.textContent:'',disabled:!!btn&&btn.disabled,desc:btn?btn.getAttribute('aria-describedby'):null};});
    report.push('ruler: disabled confirm -> '+JSON.stringify(w));
    if(!w.why||!w.disabled||w.desc!=='confirm-why')problems.push('ruler: a disabled Confirm button has no visible reason ('+JSON.stringify(w)+')');}}
  if(errs.length)problems.push(`${fx}: page errors ${errs[0]}`);
  await ctx.close();}
 await b.close();console.log(report.join('\n'));
 if(problems.length){console.log('PROBLEMS:\n'+problems.join('\n'));process.exit(1);}console.log('Dialog keyboard QA OK.');})();
