'use strict';
// Player policies shared by the balance tools. "naive" never buys anything; "builder" learns, upgrades the house, buys income property,
// joins the burgesses and stands for council. Both marry, have children and rest when ill, and use every action each year.
module.exports=function makePolicies(H){
function baseStep(s){
  if(s.phase==='event'){const e=s.event;const i=e.options.findIndex(o=>o.on!==false);if(i<0)throw new Error('event stuck: '+e.id);if(!H.chooseEvent(s,i))throw new Error('event refused: '+e.id);return;}
  if(s.phase==='death'){const hs=H.listHeirs(s);if(!H.succeed(s,hs[0].id))throw new Error('succeed failed');return;}
  throw new Error('phase '+s.phase);
}
function yearActions(s,policy,stat){stat=stat||{};
  let guard=0;
  while(s.phase==='year'&&s.acts>0&&guard++<12){
    const A=H.listActions(s),get=id=>A.find(a=>a.id===id&&a.on);
    const reserve=4*H.upkeep(s);
    if(policy==='builder'){
      const rk=get('rank');if(rk&&s.gold>=reserve&&H.act(s,'rank')){stat.rank=(stat.rank||0)+1;continue;}
      const co=get('council');if(co&&co.choice&&co.choice.length===0&&s.gold>reserve&&H.act(s,'council'))continue;
      const hs=get('house');if(hs){const nh=H.HOUSES[(s.houseLvl||0)+1];if(nh&&s.gold>=H.housePrice(s,nh)+reserve&&H.act(s,'house')){(stat.houseYears=stat.houseYears||[]).push(s.year);continue;}}
      const ld=get('land');if(ld&&ld.choice){const ok=ld.choice.filter(c=>c.on);if(ok.length){const m=/(\d[\d,]*) gold/.exec(ok[0].det);const price=m?Number(m[1].replace(/,/g,'')):0;if(s.gold>=price+reserve){const arg=ok[ok.length-1].arg;if(H.act(s,'land',arg)){(stat.landYears=stat.landYears||[]).push(s.year);continue;}}}}
      const lr=get('learn');if(lr&&lr.choice&&s.p.trade){const c=lr.choice.find(c=>c.arg===s.p.trade&&c.on);if(c&&(s.p.lv[s.p.trade]||0)<3&&s.gold>reserve*1.5&&H.act(s,'learn',s.p.trade))continue;}
    }
    const m=get('match');if(!s.spouse&&m){const o=m.choice.find(o=>o.on);if(o&&H.act(s,'match',o.arg))continue;}
    const ch=get('child');if(s.spouse&&s.kids.length<3&&ch&&H.act(s,'child'))continue;
    const rs=get('rest');if(s.p.health<55&&rs&&H.act(s,'rest'))continue;
    const w=get('work');if(w&&H.act(s,'work'))continue;
    if(rs&&H.act(s,'rest'))continue;
    break;
  }
}

return {baseStep:baseStep,yearActions:yearActions};
};
