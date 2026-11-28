const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const registry=read('world-visual.js'), assets=read('assets/painterly-events.js');
const window={Heirs:{IMG:{scene:{}}}};
const art=new Function('window',registry+'\n'+assets+'\nreturn window.HOTWVisual;')(window);
const e=art.custom.events;
let count=0;
const check=(v,m)=>{assert.ok(v,m);count++;};
check(Object.keys(e).length===20,'asset count');
for(const [id,src] of Object.entries(e)){
 check(/^assets\/img\/[0-9a-f]{16}\.webp$/.test(src),id+' file url');
 const bytes=fs.readFileSync(path.join(__dirname,'..',src));
 check(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP',id+' header');
 check(bytes.length>7000,id+' size');
}
const ids=[...read('world-beta.js').matchAll(/\['([a-z_]+)',\d{4},\d{4},'/g)].map(m=>'beta_'+m[1]);
check(ids.length===12,'beta count');
for(const id of ids)check(art.event(id,'global').includes(e[id]),id);
for(const [id,cat] of Object.entries({weddingFeast:'wedding',rivalWedding:'wedding',nTwins:'twins',fever:'illness',sickChild:'illness'})){
 for(const era of ['landed','reason','industrial','global','spaceage']){
  const family=['landed','reason'].includes(era)?'historic':'modern';
  check(art.event(id,era).includes(e[family+':'+cat]),id+era);
 }
}
for(const id of ['flood','festival']){
 check(art.event(id,'global').includes(e['modern:'+id]),id);
 check(art.event(id,'landed')==='',id+' historic fallback');
}
check(art.event('unknown','global')==='','unknown event');
check(art.event('beta_recession','global').includes('hotw-event'),'class');
console.log(count+' assertions passed');
