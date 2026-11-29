/* Alpha 0.8 — technology and space. Dates are research eligibility, not guaranteed discoveries. */
(function(root){
'use strict';
var H=root.Heirs;
var T=[
 ['printing','Printing press',1450,[],25,['scribe','researcher'],.08],
 ['navigation','Ocean navigation',1480,[],30,['navigator','merchant'],.08],
 ['steam','Steam power',1760,['printing'],35,['engineer','laborer','industrialist'],.10],
 ['rail','Rail transport',1825,['steam'],40,['train_driver','engineer'],.10],
 ['electricity','Electrical networks',1870,['steam'],40,['electrician','engineer'],.12],
 ['aviation','Powered aviation',1903,['electricity'],45,['pilot','mechanic','aircraft_mechanic'],.12],
 ['computing','Electronic computing',1945,['electricity'],45,['programmer','scientist'],.10],
 ['rocketry','Orbital rocketry',1950,['aviation','computing'],50,['aerospace_engineer','aircraft_mechanic'],.12],
 ['satellite','Satellite networks',1957,['rocketry'],45,['scientist','aerospace_engineer'],.10],
 ['life_support','Closed-loop life support',1965,['rocketry'],50,['scientist','astronaut'],.12],
 ['internet','Global computer networks',1980,['computing','satellite'],50,['programmer','tech_entrepreneur'],.12],
 ['robotics','Advanced robotics',2000,['computing'],50,['robotics_engineer','engineer'],.10],
 ['ai','Advanced artificial intelligence',2025,['internet','robotics'],60,['ai_specialist','programmer'],.12],
 ['reusable','Advanced reusable launch systems',2025,['rocketry','robotics'],65,['aerospace_engineer','pilot'],.12],
 ['lunar_habitat','Sustainable lunar habitats',2035,['life_support','reusable'],70,['astronaut','aerospace_engineer'],.10],
 ['mars_transport','Interplanetary transport',2045,['lunar_habitat','ai'],80,['astronaut','aerospace_engineer'],.12],
 ['mars_habitat','Martian habitat engineering',2055,['mars_transport','life_support'],85,['robotics_engineer','scientist'],.12],
 ['fusion','Commercial fusion power',2070,['ai','electricity'],90,['scientist','engineer'],.12]
].map(function(a){return {id:a[0],name:a[1],from:a[2],requires:a[3],effort:a[4],trades:a[5],bonus:a[6]};});
var M=[
 {id:'satellite',name:'Launch an orbital satellite',from:1957,tech:['satellite'],cost:300,years:2,chance:.88,after:null},
 {id:'orbit',name:'Crewed orbital mission',from:1961,tech:['rocketry','life_support'],cost:550,years:2,chance:.82,after:'satellite'},
 {id:'moon',name:'Crewed lunar landing',from:1969,tech:['life_support','rocketry'],cost:900,years:3,chance:.76,after:'orbit'},
 {id:'lunar_base',name:'Establish a permanent lunar base',from:2035,tech:['lunar_habitat'],cost:1700,years:4,chance:.80,after:'moon'},
 {id:'mars_probe',name:'Mars reconnaissance mission',from:2045,tech:['mars_transport'],cost:1300,years:3,chance:.86,after:'lunar_base'},
 {id:'mars_landing',name:'Crewed Mars landing',from:2050,tech:['mars_transport','life_support'],cost:2300,years:5,chance:.76,after:'mars_probe'},
 {id:'mars_colony',name:'Found a permanent Mars colony',from:2055,tech:['mars_habitat'],cost:4000,years:6,chance:.75,after:'mars_landing'}
];
function hashRoll(seed,key,year){return H.seeded(H.hash(String(seed)+'|tech|'+key+'|'+year))();}
function tech(t,id){return T.find(function(x){return x.id===id;});}
function known(t,id){return !!(t&&t.discovered&&Object.prototype.hasOwnProperty.call(t.discovered,id));}
function available(t,x,y){return y>=x.from&&x.requires.every(function(k){return known(t,k);});}
function addHistory(s,t,year,msg){t.history.push({year:year,text:msg});if(t.history.length>120)t.history.shift();if(s)H.log(s,msg,'milestone');}
/* 0.7: discoveries are made by the most advanced country of the world, so a country that lags hears of them before it lives in that age. */
var EPOCH=null;function front(y){if(!H.epoch||!EPOCH||EPOCH.mode!=='unique')return y;return H.epoch.names().reduce(function(m,n){return Math.max(m,H.epoch.at(EPOCH,n,y));},0);}
function researchYear(t,y,s){
 var fy=front(y);
 T.forEach(function(x){if(known(t,x.id)||!available(t,x,fy))return;
   var points=(t.progress[x.id]||0)+3+Math.floor(hashRoll(t.seed,x.id,y)*4);
   t.progress[x.id]=Math.min(x.effort,points);
   if(points>=x.effort){t.discovered[x.id]=y;addHistory(s,t,y,x.name+' discovered by the world scientific community.');}
 });
}
function ensure(s){
 if(!s||s.daily||!H.geo.normalize(s.geography))return null;
 var p=H.politics.ensure(s,false);if(!p)return null;
 EPOCH=s.epoch||null;
 if(s.technology&&s.technology.version===1)return s.technology;
 var t={version:1,seed:p.seed,lastYear:s.year,discovered:{},progress:{},history:[],program:null};
 // Generate the history up to the selected starting year; do not mutate old careers.
 for(var y=1000;y<=s.year;y++)researchYear(t,y,null);
 s.technology=t;return t;
}
function bonus(s,trade){var t=s.technology;if(!t)return 1;return 1+Math.min(.5,T.reduce(function(n,x){return n+(known(t,x.id)&&x.trades.includes(trade)?x.bonus:0);},0));}
function cost(s,base){return Math.round(base*H.eraOf(s).prices);}
function missionReady(s,t,m){return !!(t.program&&!t.program.active&&!t.program.completed[m.id]&&H.dy(s)>=m.from&&m.tech.every(function(id){return known(t,id);})&&(!m.after||t.program.completed[m.after]));}
function colony(s){return s.technology&&s.technology.program&&s.technology.program.colony||null;}
function governor(s){var c=colony(s);return !!(c&&c.governor&&c.termEnd>s.year);}
function capable(s){return H.globalPower.authority(s);}
function publicMoney(s){return H.globalPower.funds(s);}
function finish(s,t,y){
 var p=t.program,a=p.active,m=M.find(function(x){return x.id===a.id;});p.active=null;
 var ok=hashRoll(t.seed,m.id+' attempt '+a.attempt,a.start)<Math.min(.97,m.chance+p.safety*.002);
 if(!ok){addHistory(s,t,y,m.name+' did not meet its objectives. The programme may try again.');return;}
 p.completed[m.id]=y;addHistory(s,t,y,m.name+' succeeded!');
 if(m.id==='lunar_base')p.lunar={founded:y,population:12,capacity:40,supplies:90};
 if(m.id==='mars_colony'){p.colony={founded:y,population:40,capacity:100,supplies:80,infrastructure:1,governor:false,termEnd:null};addHistory(s,t,y,'A permanent Mars settlement has been established.');}
}
function advance(s){var t=ensure(s);if(!t)return;
 for(var y=t.lastYear+1;y<=s.year;y++){
  researchYear(t,y,s);
  var p=t.program;if(!p)continue;
  if(p.active&&p.active.end<=y)finish(s,t,y);
  var l=p.lunar;if(l&&l.founded<y){l.supplies=Math.max(0,l.supplies-3);if(l.supplies<25&&H.globalPower.pay(s,cost(s,60)))l.supplies=Math.min(100,l.supplies+40);if(l.supplies>20)l.population=Math.min(l.capacity,l.population+1);else l.population=Math.max(0,l.population-1);}
  var c=p.colony;if(c&&c.founded<y){
    c.supplies=Math.max(0,c.supplies-5);
    if(!capable(s)&&!governor(s)&&c.supplies<25&&H.globalPower.pay(s,cost(s,150))){c.supplies=Math.min(100,c.supplies+40);addHistory(s,t,y,'The national agency resupplied Mars automatically.');}
    if(c.supplies>20)c.population=Math.min(c.capacity,c.population+Math.max(1,Math.floor(c.population*.05)));
    else c.population=Math.max(0,c.population-2);
    if(c.governor&&c.termEnd<=y){c.governor=false;c.termEnd=null;addHistory(s,t,y,'Your Martian governorship ended. The colony remains.');}
  }
 }
 t.lastYear=s.year;
}
function choices(s,A){var t=ensure(s);if(!t)return;var gov=capable(s),funds=publicMoney(s);
 var rc=cost(s,25),research=T.filter(function(x){return !known(t,x.id)&&available(t,x,front(s.year));}).map(function(x){return {arg:x.id,name:x.name,det:(t.progress[x.id]||0)+' / '+x.effort+' research · '+rc+' private gold · +15 research',on:s.p.age>=18&&s.gold>=rc,why:'Requires age 18 and private gold'};});
 if(research.length)A('tech_research','Technology','Sponsor research','Accelerate a global discovery',research.some(function(x){return x.on;}),'Insufficient private gold or age below 18',{choice:research,title:'Research projects'});
 if(gov&&research.length){var pub=cost(s,75),rows=research.map(function(x){return {arg:x.arg,name:x.name,det:pub+' public funds · +30 research',on:funds>=pub,why:'Insufficient public funds'};});A('tech_public','Technology','National research programme','Fund science from the treasury',funds>=pub,'Insufficient public funds',{choice:rows,title:'Public research'});}
 if(H.dy(s)<1950)return;
 var p=t.program;
 if(!p){var ac=cost(s,250);A('space_agency','Technology','Establish a space agency',ac+' public funds · requires orbital rocketry',gov&&known(t,'rocketry')&&funds>=ac,'Requires national authority, orbital rocketry and public funds');return;}
 var options=M.filter(function(m){return !p.completed[m.id];}).map(function(m){var c=cost(s,m.cost);return {arg:m.id,name:m.name,det:c+' public funds · '+m.years+' years · '+Math.round(Math.min(.97,m.chance+p.safety*.002)*100)+'% success',on:gov&&funds>=c&&missionReady(s,t,m),why:p.active?'Mission in progress':!missionReady(s,t,m)?'Requires year '+H.whenText(s,m.from)+', prerequisite technologies and missions':!gov?'Requires national authority':'Insufficient public funds'};});
 if(options.length)A('space_mission','Technology','Launch mission',p.active?'Mission underway until '+p.active.end:'Plan the next expedition',options.some(function(x){return x.on;}),'No available mission',{choice:options,title:'Space missions'});
 var safety=cost(s,100);A('space_safety','Technology','Improve mission reliability',safety+' public funds · +10 reliability',gov&&p.safety<100&&funds>=safety,'Requires authority and public funds');
 var c=p.colony;if(!c)return;
 var qualified=s.p.age>=25&&s.prestige>=300&&['astronaut','scientist','aerospace_engineer','robotics_engineer','ai_specialist'].some(function(k){return (s.p.lv[k]||0)>=2;});
 A('space_govern','Technology',c.governor?'Seek a new Mars mandate':'Apply to govern Mars','Six-year appointment · age 25, prestige 300, relevant skill 2',qualified&&c.population>=20&&(!c.governor||c.termEnd-s.year<=1),'Requires qualified candidate and viable colony');
 var sc=cost(s,150),ec=cost(s,350),control=gov||governor(s);
 A('space_supply','Technology','Resupply Mars',sc+' public funds · +40 supply',control&&c.supplies<100&&funds>=sc,'Requires authority and public funds');
 A('space_expand','Technology','Expand Martian habitats',ec+' public funds · +100 capacity and infrastructure',control&&funds>=ec,'Requires authority and public funds');
}
function invest(s,id,n){var t=ensure(s),x=tech(t,id);t.progress[id]=Math.min(x.effort,(t.progress[id]||0)+n);if(t.progress[id]>=x.effort){t.discovered[id]=s.year;H.addPres(s,10);addHistory(s,t,s.year,'Your research funding enabled '+x.name+'.');}}
H.DO.tech_research=function(s,id){s.gold-=cost(s,25);invest(s,id,15);};
H.DO.tech_public=function(s,id){if(H.globalPower.pay(s,cost(s,75)))invest(s,id,30);};
H.DO.space_agency=function(s){if(!H.globalPower.pay(s,cost(s,250)))return;var t=ensure(s);t.program={founded:s.year,completed:{},attempts:{},active:null,safety:0,lunar:null,colony:null};addHistory(s,t,s.year,'A national space agency has been established.');};
H.DO.space_safety=function(s){if(H.globalPower.pay(s,cost(s,100))){var p=ensure(s).program;p.safety=Math.min(100,p.safety+10);}};
H.DO.space_mission=function(s,id){var t=ensure(s),p=t.program,m=M.find(function(x){return x.id===id;});if(!H.globalPower.pay(s,cost(s,m.cost)))return;p.attempts[id]=(p.attempts[id]||0)+1;p.active={id:id,start:s.year,end:s.year+m.years,attempt:p.attempts[id]};addHistory(s,t,s.year,m.name+' launched; expected completion '+p.active.end+'.');};
H.DO.space_govern=function(s){var c=colony(s);c.governor=true;c.termEnd=s.year+6;H.addPres(s,25);addHistory(s,ensure(s),s.year,s.p.name+' appointed Governor of Mars.');};
H.DO.space_supply=function(s){if(H.globalPower.pay(s,cost(s,150)))colony(s).supplies=Math.min(100,colony(s).supplies+40);};
H.DO.space_expand=function(s){if(H.globalPower.pay(s,cost(s,350))){var c=colony(s);c.capacity+=100;c.infrastructure++;}};
H.hooks.actions.push(choices);
H.hooks.succeed.push(function(s){var t=ensure(s);if(!t)return;var c=colony(s);if(c&&c.governor){c.governor=false;c.termEnd=null;addHistory(s,t,s.year,'The Martian governorship is not hereditary.');}advance(s);});
var priorNew=H.newGame;H.newGame=function(o){var s=priorNew(o);ensure(s);return s;};
H.technology={frontier:function(s,y){EPOCH=s.epoch||null;return front(y===undefined?s.year:y);},ensure:ensure,advance:advance,known:known,available:available,bonus:bonus,tree:T,missions:M,cost:cost,colony:colony,governor:governor,missionReady:missionReady};
})(typeof window!=='undefined'?window:globalThis);
