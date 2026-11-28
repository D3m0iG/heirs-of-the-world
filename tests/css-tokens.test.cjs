'use strict';
// Design-token guard: style.css must define the tokens and must not reintroduce raw literals for the tokenised values
// (spacing 4/6/8/10/12px, radius 4/6/8/12/999px, the ten tokenised font sizes). Use var(--sp-*), var(--radius-*), var(--fs-*) instead.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'..','style.css'),'utf8');
const SP=['4px','6px','8px','10px','12px'],RD=['4px','6px','8px','12px','999px'],FS=['.65rem','.68rem','.72rem','.73rem','.76rem','.77rem','.8rem','0.875rem','0.9375rem','1rem'];
let n=0;
for(const t of ['--sp-1','--sp-5','--radius-xs','--radius-pill','--fs-65','--fs-100','--c-on-plate','--c-warn-bg'])assert.ok(new RegExp(t+'\\s*:').test(css),'token missing: '+t),n++;
const body=css.replace(/:root\{[\s\S]*?\n\}\n/,'');// the token block itself may contain literals
function offenders(props,values){const out=[];const re=new RegExp('(?<![\\w-])('+props+')\\s*:\\s*([^;{}]+)','g');let m;
  while((m=re.exec(body))){const v=m[2].replace(/\s*!important\s*$/,'');if(/[(/]/.test(v))continue;if(v.split(/\s+/).some(p=>values.includes(p)))out.push(m[1]+':'+m[2].trim());}return out;}
const a=offenders('gap|row-gap|column-gap|padding(?:-(?:top|right|bottom|left))?|margin(?:-(?:top|right|bottom|left))?',SP),
      b=offenders('border-radius|border-(?:top|bottom)-(?:left|right)-radius',RD),
      c=offenders('font-size',FS);
assert.equal(a.length+b.length+c.length,0,'raw literals found, use the tokens:\n'+[...a,...b,...c].slice(0,10).join('\n'));n++;
console.log(n+' assertions passed (tokens defined; no raw literal for tokenised spacing, radius or font size)');
