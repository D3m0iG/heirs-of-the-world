/* Run with node tests/painterly-localities.cjs from repo root. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const w={Heirs:{IMG:{scene:{landed:'old'}},living:{kind:c=>c.population<2500?'Village':c.population<15000?'Town':c.population<100000?'City':c.population<1000000?'Large city':'Metropolis'}}};
const ctx=vm.createContext({window:w});
for(const f of ['world-visual.js','assets/painterly-localities.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});
const v=w.HOTWVisual,eras={landed:'historic',fairs:'historic',grey:'historic',sail:'historic',empire:'historic',crowns:'historic',reason:'historic',industrial:'industrial',modern:'industrial',postwar:'contemporary',global:'contemporary',automation:'future',spaceage:'future'};
const tiers=[[0,'village'],[2499,'village'],[2500,'town'],[14999,'town'],[15000,'city'],[99999,'city'],[100000,'large-city'],[999999,'large-city'],[1000000,'metropolis']];
let n=0;function check(x,m){assert.ok(x,m);n++;}
check(Object.keys(v.custom.places).length===20,'asset count');
for(const [k,val] of Object.entries(v.custom.places)){check(/^assets\/img\/[0-9a-f]{16}\.webp$/.test(val),k);const b=fs.readFileSync(require('node:path').join(__dirname,'..',val));check(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP',k+' header');}
for(const [era,family] of Object.entries(eras)){check(v.settlementFamily(era)===family,era);for(const [pop,tier] of tiers){check(v.settlementTier(pop,'hollowford')===tier,'tier');check(v.card('hollowford',era,pop).includes(v.custom.places[family+':'+tier]),'card');check(v.settlement(era,'highcrest',pop,true).includes('hotw-locality-detail'),'detail');}}
check(v.settlementTier(undefined,'highcrest')==='large-city','fallback');check(v.settlementTier(undefined,'hollowford')==='village','fallback');check(v.card('unknown','global')==='','unknown');
console.log(n+' locality assertions passed');
