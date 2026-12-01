/* Run with node tests/painterly-buildings.cjs from the repository root. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const context={Heirs:{IMG:{scene:{}}}};
context.window=context;
vm.createContext(context);
vm.runInContext(read('world-visual.js'),context);
vm.runInContext(read('assets/painterly-buildings.js'),context);
const v=context.HOTWVisual;
const cases={factory:'industrial',rail_depot:'industrial',commercial_block:'modern',hotel:'modern',office_block:'postwar',logistics_center:'postwar',tech_company:'postwar',skyscraper:'global',robotics_lab:'automation'};
let n=0;
for(const [kind,era] of Object.entries(cases)){
  const uri=v.custom.buildings[kind];
  assert.match(uri,/^assets\/img\/[0-9a-f]{16}\.webp$/);n++;
  const b=fs.readFileSync(path.join(__dirname,'..',uri));
  assert.equal(b.subarray(0,4).toString(),'RIFF');n++;
  assert.equal(b.subarray(8,12).toString(),'WEBP');n++;
  assert.ok(v.card(kind,era).includes(uri));n++;
  assert.equal(v.card(kind,'landed'),'');n++;
}
assert.equal(v.card('unknown','modern'),'');n++;
v.custom.buildings['modern:factory']='override';assert.ok(v.card('factory','modern').includes('src="override"'));n++;
v.custom.homes['global:0']='house';assert.ok(v.card('modernhome0','global').includes('src="house"'));n++;
v.custom.vehicles.horse='horse';assert.ok(v.card('horse','industrial').includes('src="horse"'));n++;
const html=read('index.html'),sw=read('sw.js');
const script='assets/painterly-buildings.js';
const ver=(html.match(/Beta (\d+\.\d+\.\d+[a-z]*)/)||[])[1];assert.ok(ver,'index.html must show a Beta version');n++;
assert.ok(html.indexOf('world-visual.js')<html.indexOf(script)&&html.indexOf(script)<html.indexOf('game.js')&&html.includes(script));n++;
assert.ok(sw.includes('"./'+script+'"'));n++;
assert.ok(sw.includes('hotw-ai-beta-'+ver+'-painted'),'sw.js cache name must match index.html version '+ver);n++;
console.log(n+' assertions passed');
