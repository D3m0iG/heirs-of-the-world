'use strict';
// Isolated headless-Chrome QA of the game from file:// (temporary profile; service worker is skipped on file:).
// Usage: node tools/qa/screens.cjs [outDir]   (run tools/qa/fixtures.cjs with the same outDir first)
// Needs Playwright and Chrome (env CHROME_PATH, default /usr/bin/google-chrome). Exit code 1 if any screen overflows horizontally.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: this browser QA is optional and was NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path');
const repo=path.join(__dirname,'..','..');const url='file://'+path.join(repo,'index.html');
const OUT=process.argv[2]||path.join(os.tmpdir(),'hotw-qa');const out=path.join(OUT,'shots');fs.mkdirSync(out,{recursive:true});
const CHROME=process.env.CHROME_PATH||'/usr/bin/google-chrome';
async function metrics(page){return page.evaluate(()=>{const W=innerWidth;const over=[];document.querySelectorAll('#app *, #sheet *').forEach(el=>{const r=el.getBoundingClientRect();if(r.width>0&&r.height>0&&(r.right>W+1||r.left<-1)){let p=el.parentElement,scroll=false;while(p&&p!==document.body){const cs=getComputedStyle(p);if(/(auto|scroll)/.test(cs.overflowX)){scroll=true;break;}p=p.parentElement;}if(!scroll)over.push((el.className&&el.className.baseVal!==undefined?el.className.baseVal:el.className||el.tagName)+'');}});
 const small=[...document.querySelectorAll('#app button, #app select, #app a, #sheet button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&(r.height<40||r.width<40);}).length;
 const btns=document.querySelectorAll('#app button, #sheet button').length;
 const tiny=[...document.querySelectorAll('#app *')].filter(el=>el.children.length===0&&el.textContent.trim().length>2&&parseFloat(getComputedStyle(el).fontSize)<11.5&&el.getBoundingClientRect().height>0).length;
 return {docOverflow:document.documentElement.scrollWidth-W,overflowEls:[...new Set(over)].slice(0,8),smallTargets:small,buttons:btns,tinyText:tiny,height:document.documentElement.scrollHeight,imgs:document.images.length,htmlChars:document.getElementById('app').innerHTML.length};});}
async function dismiss(page){for(let i=0;i<12;i++){const st=await page.evaluate(()=>{const v=document.getElementById('veil');if(v.hidden)return 'none';const forced=document.getElementById('sheet').getAttribute('data-forced');return forced?'forced':'soft';});if(st==='none')return;if(st==='soft'){await page.keyboard.press('Escape');}else{const ok=await page.evaluate(()=>{const b=[...document.querySelectorAll('#sheet button:not(:disabled)')][0];if(b){b.click();return true;}return false;});if(!ok)return;}await page.waitForTimeout(60);}}
(async()=>{
 const browser=await chromium.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const report={};
 // ---------- A. cold load timing + start screen ----------
 {const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push('pageerror: '+e.message));page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text());});
  const t0=Date.now();await page.goto(url,{waitUntil:'load'});const t1=Date.now();
  const perf=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];const res=performance.getEntriesByType('resource');return {dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),scripts:res.filter(r=>r.initiatorType==='script').length,heapMB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null,title:document.title,theme:document.documentElement.getAttribute('data-theme'),lang:document.documentElement.lang};});
  report.load={wallMs:t1-t0,...perf,errors:errs.slice(0,5),start:await metrics(page)};
  await page.screenshot({path:out+'/start-390.png',fullPage:true});
  // new game form facts
  report.startForm=await page.evaluate(()=>({scenarios:document.querySelectorAll('input[name="scn"]').length,origins:document.querySelectorAll('input[name="origin"]').length,countries:document.querySelectorAll('#geo-country option').length,places:document.querySelectorAll('select[name="geo-birth"] option, #geo-birth option').length,perks:document.querySelectorAll('input[name="perk"]').length,fields:document.querySelectorAll('#f-start fieldset').length}));
  // start a real game through the UI at 2000
  await page.evaluate(()=>{const r=document.querySelector('input[name="scn"][value="global"]');if(r){r.click();}});
  await page.waitForTimeout(100);
  const tn=Date.now();await page.evaluate(()=>{document.querySelector('#f-start button[type=submit]').click();});await page.waitForSelector('nav.tabs');report.newGame2000Ms=Date.now()-tn;
  await dismiss(page);await page.screenshot({path:out+'/life-new-2000-390.png',fullPage:true});
  report.afterNew=await metrics(page);report.afterNewErrors=errs.slice(0,5);
  // one "work" + pass year through the UI to time a render
  const tr=await page.evaluate(()=>{const t=performance.now();const b=document.querySelector('[data-a="act"][data-v="work"]');if(b)b.click();return {found:!!b,ms:Math.round(performance.now()-t)};});report.workClick=tr;
  await ctx.close();}
 // ---------- B. every tab/subtab at several widths with fixtures ----------
 const vps=[[320,568],[360,740],[390,844],[412,915],[480,900],[768,1024],[1280,800]];
 report.screens={};
 for(const fx of ['ruler','medieval']){const save=fs.readFileSync(path.join(OUT,'fixtures',fx+'.json'),'utf8');
  for(const [w,hh] of vps){const ctx=await browser.newContext({viewport:{width:w,height:hh},deviceScaleFactor:w<700?2:1,isMobile:w<700,hasTouch:w<1000});
   await ctx.addInitScript(s=>{try{localStorage.setItem('heirs-of-the-world-ai-v1',s);}catch(e){}},save);
   const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
   await page.goto(url,{waitUntil:'load'});await dismiss(page);
   const tabs=await page.evaluate(()=>[...document.querySelectorAll('nav.tabs button')].map(b=>b.getAttribute('data-v')));
   for(const t of tabs){await page.evaluate(t=>document.querySelector('nav.tabs button[data-v="'+t+'"]').click(),t);await page.waitForTimeout(40);await dismiss(page);
    const panes=await page.evaluate(()=>[...document.querySelectorAll('[data-a="v5pane"]')].map(b=>b.getAttribute('data-v')));
    const list=panes.length?panes:[null];
    for(const p of list){let renderMs=null;if(p){renderMs=await page.evaluate(p=>{const t=performance.now();const b=document.querySelector('[data-a="v5pane"][data-v="'+p+'"]');if(b)b.click();return Math.round(performance.now()-t);},p);await page.waitForTimeout(40);await dismiss(page);}
     const m=await metrics(page);const key=fx+'|'+t+(p?'/'+p:'');report.screens[key]=report.screens[key]||{};report.screens[key][w]={ov:m.docOverflow,els:m.overflowEls,small:m.smallTargets,btn:m.buttons,tiny:m.tinyText,h:m.height,ms:renderMs,html:m.htmlChars,imgs:m.imgs};
     if(w===390||((w===320||w===1280||w===768)&&['life','realm/space','realm/map','estate/residence','family/household','realm/government','realm/living'].includes(t+(p?'/'+p:''))))await page.screenshot({path:out+'/'+fx+'-'+t+(p?'-'+p:'')+'-'+w+'.png',fullPage:w<700});
    }
   }
   // menu sheet
   if(w===390){const ok=await page.evaluate(()=>{const b=document.querySelector('[data-a="menu"]');if(b){b.click();return true;}return false;});if(ok){await page.waitForTimeout(60);await page.screenshot({path:out+'/'+fx+'-menu-390.png'});report['menu_'+fx]=await page.evaluate(()=>document.getElementById('sheet').innerText.slice(0,400));await page.keyboard.press('Escape');}}
   report['errors_'+fx+'_'+w]=errs.slice(0,4);
   await ctx.close();}
 }
 await browser.close();
 fs.writeFileSync(path.join(OUT,'browser-report.json'),JSON.stringify(report,null,1));
 console.log(JSON.stringify(report.load),'\n',JSON.stringify(report.startForm),'\nnewGame2000Ms',report.newGame2000Ms,JSON.stringify(report.afterNew),JSON.stringify(report.workClick));
 console.log('screens measured:',Object.keys(report.screens).length);
 const over=[];for(const [k,v] of Object.entries(report.screens))for(const [w,m] of Object.entries(v))if(m.ov>0)over.push(k+'@'+w+'px +'+m.ov);
 console.log(over.length?'HORIZONTAL OVERFLOW: '+over.join(', '):'No horizontal overflow on any screen/width.');
 if(over.length)process.exit(1);
})().catch(e=>{console.error('BROWSER RUN FAILED',e);process.exit(1);});
