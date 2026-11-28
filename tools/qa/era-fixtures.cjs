'use strict';
// Disposable save fixtures for ALL 16 starting dates (bot-played ~10 years from each start). Usage: node tools/qa/era-fixtures.cjs [outDir]
const fs=require('fs'),os=require('os'),path=require('path');
const {load}=require('../../tests/helpers/engine.cjs'),{makeBot}=require('../../tests/helpers/bot.cjs');
const H=load(),{run,step}=makeBot(H);
const OUT=process.argv[2]||path.join(os.tmpdir(),'hotw-qa');const dir=path.join(OUT,'fixtures');fs.mkdirSync(dir,{recursive:true});
const origins=['serf','craftsman','gentleman'];let n=0;
H.SCENARIO_ORDER.forEach((id,i)=>{const C=H.SCENARIOS[id];const opts={name:'Era'+i,house:'Test',origin:origins[i%3],scenario:id,geography:H.geo.create('PT','pt-sacavem')};
 const r=run(opts,C.year+10,500+i);const s=r.s;let guard=0;while(s.phase!=='year'&&guard++<20)step(s);
 fs.writeFileSync(path.join(dir,'era-'+id+'.json'),JSON.stringify(s));n++;});
console.log(n+' era fixtures written to '+dir);
