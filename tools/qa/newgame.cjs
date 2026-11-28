'use strict';
// New game screen QA (browser): no empty visible "Starting career" select in any starting date x country; on-screen error instead of window.alert
// for an impossible birthplace; description under the date grid follows the selection; no horizontal overflow; reports the page height.
// Usage: node tools/qa/newgame.cjs [outDir] [--repo=PATH]. Needs Playwright + Chrome (env CHROME_PATH).
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: New game QA was NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path');
const args=process.argv.slice(2);const OUT=args.find(a=>!a.startsWith('--'))||path.join(os.tmpdir(),'hotw-qa');fs.mkdirSync(OUT,{recursive:true});
const REPO=(args.find(a=>a.startsWith('--repo='))||'').slice(7)||path.join(__dirname,'..','..');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const problems=[],info={};
 for(const [w,h] of [[320,568],[390,844],[768,1024],[1280,800]]){
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:w<700,hasTouch:w<700});const p=await ctx.newPage();let dialogs=0;p.on('dialog',d=>{dialogs++;d.dismiss();});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.join(REPO,'index.html'));await p.waitForTimeout(250);
  info[w]=await p.evaluate(()=>({height:document.documentElement.scrollHeight,over:document.documentElement.scrollWidth-innerWidth,dateCards:document.querySelectorAll('input[name="scn"]').length}));
  if(info[w].over>1)problems.push(`${w}px: horizontal overflow ${info[w].over}px`);
  // a) career field per starting date x country
  const countries=await p.evaluate(()=>[...document.querySelectorAll('#geo-country option')].map(o=>o.value));
  const empties=[];let combos=0;
  for(const c of countries){await p.evaluate(c=>{const s=document.getElementById('geo-country');s.value=c;s.dispatchEvent(new Event('change',{bubbles:true}));},c);
   const scns=await p.evaluate(()=>[...document.querySelectorAll('input[name="scn"]')].map(i=>i.value));
   for(const sc of scns){await p.evaluate(sc=>{const i=document.querySelector('input[name="scn"][value="'+sc+'"]');i.checked=true;i.dispatchEvent(new Event('change',{bubbles:true}));},sc);combos++;
    const st=await p.evaluate(()=>{const f=document.getElementById('career-fields'),s=document.getElementById('start-career');const vis=f&&getComputedStyle(f).display!=='none';return {vis,opts:s?s.options.length:0,desc:document.getElementById('scn-desc').textContent};});
    if(st.vis&&st.opts===0)empties.push(c+'/'+sc);
    if(!st.desc||st.desc.length<10)problems.push(`${w}px ${c}/${sc}: empty date description`);}}
  if(empties.length)problems.push(`${w}px: visible empty career select in ${empties.length} combos, e.g. ${empties.slice(0,3)}`);
  info[w].combos=combos;
  // b) impossible birthplace -> on-screen error, no dialog, game not started
  await p.evaluate(()=>{const s=document.getElementById('geo-country');s.value=[...s.options][0].value;s.dispatchEvent(new Event('change',{bubbles:true}));const q=document.getElementById('geo-query');q.value='zzzzqqqq';q.dispatchEvent(new Event('input',{bubbles:true}));});
  await p.evaluate(()=>document.querySelector('#f-start button[type=submit]').click());await p.waitForTimeout(100);
  const e=await p.evaluate(()=>{const el=document.getElementById('start-error');return {shown:!!el&&!el.hidden&&el.offsetHeight>0,text:el?el.textContent:'',invalid:!!document.querySelector('[aria-invalid=true]'),started:!!document.querySelector('nav.tabs')};});
  info[w].error=e;
  if(!e.shown||!e.text)problems.push(`${w}px: no on-screen error for an impossible birthplace`);
  if(!e.invalid)problems.push(`${w}px: the invalid field is not marked`);
  if(e.started)problems.push(`${w}px: the game started despite the error`);
  if(dialogs)problems.push(`${w}px: a browser dialog appeared (${dialogs})`);
  // c) clearing the search clears the error and the game can start
  await p.evaluate(()=>{const q=document.getElementById('geo-query');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));});
  const cleared=await p.evaluate(()=>document.getElementById('start-error').hidden);if(!cleared)problems.push(`${w}px: error not cleared after editing the search`);
  await p.evaluate(()=>document.querySelector('#f-start button[type=submit]').click());await p.waitForTimeout(200);
  if(!(await p.evaluate(()=>!!document.querySelector('nav.tabs'))))problems.push(`${w}px: the game did not start after fixing the search`);
  if(errs.length)problems.push(`${w}px: page errors ${errs[0]}`);
  await ctx.close();}
 await b.close();console.log(JSON.stringify(info));
 if(problems.length){console.log('PROBLEMS:\n'+problems.join('\n'));process.exit(1);}console.log('New game QA OK.');})();
