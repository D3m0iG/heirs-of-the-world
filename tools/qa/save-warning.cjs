'use strict';
// Checks that a failing localStorage write shows a visible warning and that it disappears once saving works again.
// Usage: node tools/qa/save-warning.cjs   Exit 1 on failure. Needs Playwright + Chrome (env CHROME_PATH).
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: save-warning QA was NOT run.');process.exit(2);}
const path=require('path'),assert=require('node:assert/strict');
const {REPO}=require('../../tests/helpers/engine.cjs');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const page=await (await b.newContext({viewport:{width:390,height:844}})).newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
 // Make every write to the game's save key throw, as a full or blocked storage does.
 await page.addInitScript(()=>{const set=Storage.prototype.setItem;window.__failSave=true;Storage.prototype.setItem=function(k,v){if(window.__failSave&&k==='heirs-of-the-world-ai-v1')throw new DOMException('full','QuotaExceededError');return set.call(this,k,v);};});
 await page.goto('file://'+path.join(REPO,'index.html'));
 await page.evaluate(()=>document.querySelector('#f-start button[type=submit]').click());await page.waitForSelector('nav.tabs');
 for(let i=0;i<10;i++){const st=await page.evaluate(()=>{const v=document.getElementById('veil');if(!v||v.hidden)return 0;const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not([disabled])');q&&q.click();return 1;});if(!st)break;await page.waitForTimeout(60);}
 await page.evaluate(()=>{const w=document.querySelector('[data-a="act"][data-v="work"]');w&&w.click();});await page.waitForTimeout(100);
 const shown=await page.evaluate(()=>{const w=document.querySelector('#app .save-warn');return w?w.textContent:null;});
 assert.ok(shown&&/Could not save/.test(shown),'warning must appear when saving fails');
 await page.evaluate(()=>{window.__failSave=false;const w=document.querySelector('[data-a="act"][data-v="work"]')||document.querySelector('[data-a="act"]');w&&w.click();});await page.waitForTimeout(100);
 const gone=await page.evaluate(()=>!document.querySelector('#app .save-warn'));
 assert.ok(gone,'warning must disappear after a successful save');
 assert.deepEqual(errs,[],'no page errors');
 await b.close();console.log('save-failure warning: shown on failure, cleared after success');
})().catch(e=>{console.error(e);process.exit(1);});
