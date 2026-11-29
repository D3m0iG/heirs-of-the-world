'use strict';
// A naive but active bot: marries when possible, has children, rests when ill, works otherwise.
// Used to detect crashes, stuck screens and invariant breaks over long campaigns.
function makeBot(H){
  function step(s){
    if(s.phase==='event'){const e=s.event;let i=e.options.findIndex(o=>o.on!==false);if(i<0)throw new Error('event stuck (no usable option): '+e.id);if(!H.chooseEvent(s,i))throw new Error('event refused: '+e.id);return;}
    if(s.phase==='death'){const hs=H.listHeirs(s);if(!H.succeed(s,hs[0].id))throw new Error('succeed failed');return;}
    if(s.phase==='year'){
      let guard=0;
      while(s.phase==='year'&&s.acts>0&&guard++<10){
        const A=H.listActions(s);const m=A.find(a=>a.id==='match'&&a.on);
        if(!s.spouse&&m){const o=m.choice.find(o=>o.on);if(o&&H.act(s,'match',o.arg))continue;}
        const ch=A.find(a=>a.id==='child'&&a.on);if(s.spouse&&s.kids.length<3&&ch&&H.act(s,'child'))continue;
        const rs=A.find(a=>a.id==='rest'&&a.on);if(s.p.health<55&&rs&&H.act(s,'rest'))continue;
        const w=A.find(a=>a.id==='work'&&a.on);if(w&&H.act(s,'work'))continue;
        const r=A.find(a=>a.id==='rest'&&a.on);if(r&&H.act(s,'rest'))continue;
        break;
      }
      if(s.phase==='year'){if(!H.passYear(s))throw new Error('passYear false in phase '+s.phase);}
      return;
    }
    throw new Error('unknown phase '+s.phase);
  }
  // maxYear: a calendar year, or {years:N} to play N years from the start (a world of its own starts in its own calendar year)
  function run(opts,maxYear,seed){
    H.setRng(H.seeded(seed));
    const s=H.newGame(opts);const start=s.year;let steps=0,err=null;
    if(maxYear&&typeof maxYear==='object')maxYear=start+maxYear.years;
    try{
      while(s.phase!=='end'&&s.year<maxYear&&steps++<20000){
        step(s);
        if(!Number.isFinite(s.gold))throw new Error('gold not finite at '+s.year);
        if(steps%40===0||s.phase!=='year'&&steps%7===0){const c=JSON.parse(JSON.stringify(s));if(!H.valid(c))throw new Error('save round-trip invalid at '+s.year);const why=H.checkImport(JSON.parse(JSON.stringify(s)));if(why)throw new Error('import check rejects a real save at '+s.year+' (phase '+s.phase+'): '+why);}
      }
    }catch(e){err=e;}
    return {start,end:s.year,gen:s.gen,phase:s.phase,err:err&&(err.message+' @'+((err.stack||'').split('\n')[1]||'').trim()),s};
  }
  return {step,run};
}
module.exports={makeBot};
