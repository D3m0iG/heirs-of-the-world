'use strict';
// Measures the Life screen layout: where the first action tile starts versus the top of the fixed bottom bars,
// (visible = the first action's NAME is fully above the bars) and the height of each block above it, at the widths/heights that matter. Exit 1 if the first action is hidden under the bars.
// Usage: node tools/qa/life-metrics.cjs [outDir] [--no-fail]  (run tools/qa/fixtures.cjs with the same outDir first). Needs Playwright + Chrome.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: life metrics were NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path');
const {REPO}=require('../../tests/helpers/engine.cjs');
const args=process.argv.slice(2);const Q=args.find(a=>!a.startsWith('--'))||path.join(os.tmpdir(),'hotw-qa');
const VPS=[[320,568],[360,740],[390,844],[412,915],[480,900],[768,1024],[1280,800]];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const rows=[];let hidden=0;
 for(const fx of ['medieval','modern','ruler']){const save=fs.readFileSync(path.join(Q,'fixtures',fx+'.json'),'utf8');
  for(const [w,h] of VPS){
   const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:w<700,hasTouch:w<1000});await ctx.addInitScript(s=>localStorage.setItem('heirs-of-the-world-ai-v1',s),save);
   const p=await ctx.newPage();await p.goto('file://'+path.join(REPO,'index.html'));await p.waitForTimeout(250);
   for(let i=0;i<10;i++){const st=await p.evaluate(()=>{const v=document.getElementById('veil');if(!v||v.hidden)return 0;const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not([disabled])');q&&q.click();return 1;});if(!st)break;await p.waitForTimeout(50);}
   await p.evaluate(()=>window.scrollTo(0,0));
   const m=await p.evaluate(()=>{const top=e=>e?Math.round(e.getBoundingClientRect().top+scrollY):null,hh=e=>e?Math.round(e.getBoundingClientRect().height):null;
    const q=s=>document.querySelector(s);const bars=[q('.cta'),q('nav.tabs')].filter(Boolean);const barTop=Math.min(...bars.map(e=>e.getBoundingClientRect().top));
    const first=q('.v5-actiongrid .v5-action:not([disabled])')||q('.v5-actiongrid .v5-action');const nm=first&&first.querySelector('.rn');
    return {vh:innerHeight,barTop:Math.round(barTop),firstTop:top(first),firstH:hh(first),nameBottom:nm?Math.round(nm.getBoundingClientRect().bottom+scrollY):null,
     blocks:{topbar:hh(q('.top-bar')),scene:hh(q('.top .scene,.top canvas')),topmain:hh(q('.top-main')),geo:hh(q('#app > .pad.small')),hud:hh(q('.v5-hud')),hero:hh(q('.v5-hero')),recent:hh(q('.recent')),trade:hh(q('.v5-life .trades,.v5-life .tradepick')),bars:Math.round(innerHeight-barTop)}};});
   const vis=m.nameBottom!==null&&m.nameBottom<=m.barTop;if(!vis)hidden++;
   rows.push({fx,w,h,...m,visible:vis});await ctx.close();}}
 await b.close();
 for(const r of rows)console.log((r.fx+' '+r.w+'x'+r.h).padEnd(18),'first action name ends',String(r.nameBottom).padStart(4),'| bars start',String(r.barTop).padStart(4),'|',r.visible?'visible':'HIDDEN','| blocks',JSON.stringify(r.blocks));
 fs.writeFileSync(path.join(Q,'life-metrics.json'),JSON.stringify(rows,null,1));
 console.log(hidden+' of '+rows.length+' combinations have the first action hidden under the fixed bars');
 process.exit(hidden&&!args.includes('--no-fail')?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
