const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
let count=0;function check(v,msg){assert.ok(v,msg);count++;}
const w={Heirs:{IMG:{scene:{}}}},ctx=vm.createContext({window:w});
const files=['world-visual.js','assets/painterly-space.js','game.js','sw.js'];
for(const p of files){new vm.Script(read(p),{filename:p});count++;}
for(const p of files.slice(0,2))vm.runInContext(read(p),ctx);
const v=w.HOTWVisual,ids=['overview','agency','satellite','orbit','moon','lunar_base','mars_probe','mars_landing','mars_colony'];
check(Object.keys(v.custom.space).length===ids.length,'asset count');
for(const id of ids){const data=v.custom.space[id];check(typeof data==='string'&&/^assets\/img\/[0-9a-f]{16}\.webp$/.test(data),id);const b=fs.readFileSync(path.join(root,data));check(b.toString('ascii',0,4)==='RIFF',id+' RIFF');check(b.toString('ascii',8,12)==='WEBP',id+' WEBP');check(v.space(id).includes(data),id+' rendered');check(v.space(id).includes('loading="lazy"'),id+' lazy');}
check(v.space('unknown')==='','unknown key');check(v.space('constructor')==='','prototype key');
const html=read('index.html'),sw=read('sw.js'),game=read('game.js'),tech=read('world-technology.js');
check(/<title>[^<]*Beta \d+\.\d+\.\d+[a-z]*<\/title>/.test(html),'title shows a Beta version');check(html.indexOf('world-visual.js')<html.indexOf('assets/painterly-space.js')&&html.indexOf('assets/painterly-space.js')<html.indexOf('game.js'),'script order');check(sw.includes('./assets/painterly-space.js'),'offline cache entry');check(sw.includes('hotw-ai-beta-'+((html.match(/<title>[^<]*Beta (\d+\.\d+\.\d+[a-z]*)<\/title>/)||[])[1])+'-painted'),'cache version matches the page title');
for(const id of ids.filter(x=>x!=='overview'&&x!=='agency'))check(tech.includes("id:'"+id+"'"),id+' engine mission');
check(game.includes("art=spaceArt('overview')"),'overview');check(game.includes("spaceArt('agency')"),'agency');check(game.includes('spaceArt(m.id)'),'mission cards');check(game.includes("spaceArt('lunar_base')"),'lunar card');check(game.includes("spaceArt('mars_colony')"),'Mars card');check(game.includes("active?'In progress until '"),'active state');check(game.includes("finished?'Completed '"),'completed state');check(game.includes("k7Button('space_mission','Launch',m.id)"),'existing launch action');
console.log(count+' assertions passed');
