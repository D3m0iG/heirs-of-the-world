/* Alpha 0.6 — independent alternate-history governments.
   All dates are eligibility windows, never mandatory transition years. */
(function(root){
'use strict';
var H=root.Heirs;
var regimes={
 fragmented:{name:'Independent territories',elective:false},
 absolute:{name:'Absolute monarchy',elective:false},
 constitutional:{name:'Constitutional monarchy',elective:true},
 republic:{name:'Democratic republic',elective:true},
 dictatorship:{name:'Dictatorship',elective:false},
 authoritarian:{name:'Authoritarian republic',elective:false}
};
var parties={civic:'Civic Alliance',reform:'Reform Movement',traditional:'Traditional Union'};
var offices={councillor:{name:'Local councillor',age:18,support:18,prestige:0,pay:10},mayor:{name:'Mayor',age:21,support:30,prestige:40,pay:22},deputy:{name:'Member of Parliament',age:23,support:42,prestige:100,pay:36},minister:{name:'Minister',age:25,support:48,prestige:160,pay:50},leader:{name:'National leader',age:30,support:58,prestige:250,pay:75}};
var order=['councillor','mayor','deputy','minister','leader'];
function clamp(v){return Math.max(0,Math.min(100,Math.round(v)));}
/* 0.7: the development year of a country (its own, not the dynasty's) decides which kinds of government it can move to. */
var EPOCH=null;function devOf(n,y){return H.epoch&&EPOCH?H.epoch.at(EPOCH,n,y):y;}
/* 0.7: in a world of its own every country has long fortunes of its own. Prosperity and arms rise and decline over centuries around
   a level that differs from country to country and from world to world, so the great powers are not the same in two saves.
   Returns -1..1; always 0 in recorded history, which leaves the old formulas untouched. */
var fknots=new Map();
function fortune(n,y,ch){
 if(!(H.epoch&&EPOCH&&EPOCH.mode==='unique'))return 0;
 var seed=EPOCH.seed,key=seed+'|'+n+'|'+ch,k=fknots.get(key);
 if(!k){if(fknots.size>400)fknots.clear();var u=function(t){return H.seeded(H.hash(seed+'|fortune|'+n+'|'+ch+'|'+t))();};k={u:u,v:{},bias:(u('bias')*2-1)*.45,off:Math.floor(u('off')*130)};fknots.set(key,k);}
 var t=(y-1000+k.off)/130,i=Math.floor(t),f=t-i,a=k.v[i],b=k.v[i+1];
 if(a===undefined)a=k.v[i]=k.u(i)*2-1;if(b===undefined)b=k.v[i+1]=k.u(i+1)*2-1;
 return Math.max(-1,Math.min(1,k.bias+(a+(b-a)*f*f*(3-2*f))*.75));
}
function roll(seed,key,year,channel){return H.seeded(H.hash(String(seed)+'|'+key+'|'+year+'|'+channel))();}
function names(s){return Object.keys(H.world.countries().reduce(function(o,p){o[p.name]=1;return o;},{})).concat(['England','Scotland','Ireland','United States','Canada','Mexico','Brazil','Argentina','Egypt','South Africa','India','China','Japan','Indonesia','Australia','New Zealand']).filter(function(n,i,a){return a.indexOf(n)===i;});}
function log(s,msg,kind){H.log(s,msg,kind||'milestone');}
function record(p,c,year,kind,text){p.history.push({country:c.name,year:year,kind:kind,text:text});if(p.history.length>240)p.history.shift();}
function initialCountry(seed,name){return {name:name,regime:'fragmented',since:1000,economy:40+Math.floor(roll(seed,name,1000,'econ')*40),support:45+Math.floor(roll(seed,name,1000,'support')*35),corruption:15+Math.floor(roll(seed,name,1000,'corruption')*35),military:40+Math.floor(roll(seed,name,1000,'military')*40),nextElection:null,party:null};}
function instability(c){return clamp((100-c.economy)*.25+(100-c.support)*.35+c.corruption*.2+(100-c.military)*.2);}
function isElective(c){return !!(c&&regimes[c.regime]&&regimes[c.regime].elective);}
function home(s){var p=s.politics;return p&&p.countries[p.home];}
function officeName(s,id){if(id==='leader'){var c=home(s);return c&&c.regime==='constitutional'?'Prime Minister':'President';}return offices[id]?offices[id].name:'Private citizen';}
function clearOffice(s,why){var p=s.politics;if(p.office||p.candidate){p.office=null;p.candidate=null;p.termEnd=null;p.campaign=0;log(s,why,'n');}}
function releaseCrown(s,retainCrown){
 var rl=s.realm;if(!rl)return;
 var king=!!rl.king&&retainCrown;
 s.council=0;rl.title=king?4:0;rl.king=king;rl.army=0;rl.war=null;rl.gov={};rl.vas={};rl.owner={};rl.since={};rl.annexed=[];
 Object.keys(rl.court||{}).forEach(function(k){rl.court[k]=null;});
 if(s.dip){s.dip.vassal={};s.dip.spy={};}
}
function change(p,c,next,year,s){
 if(c.regime===next)return false;
 var old=c.regime;c.regime=next;c.since=year;c.support=clamp(c.support+18);c.military=clamp(c.military+8);
 c.nextElection=isElective(c)?year+2+Math.floor(roll(p.seed,c.name,year,'first election')*3):null;c.party=null;
 var msg=regimes[old].name+' → '+regimes[next].name;
 record(p,c,year,'regime',msg);
 if(s){
   log(s,c.name+': '+msg+'.');
   if(c.name===p.home){
     if(!isElective(c))clearOffice(s,'Your elected office ended with the change of regime.');
     else if(!isElective({regime:old})||old!==next)clearOffice(s,'The new constitution requires new elections.');
     if(next!=='absolute'&&next!=='fragmented'){releaseCrown(s,next==='constitutional');}
     if(old==='constitutional'&&next==='absolute'){clearOffice(s,'Elected government was dissolved.');if(s.realm.king){s.realm.owner.highmarch='me';s.realm.since.highmarch=year;}}
     H.notice(s,{type:'story',title:'Political change in '+c.name,text:msg+'. The dynasty continues. Private property, careers and family wealth are retained.'});
   }
 }
 return true;
}
function transition(p,c,y,s){
 var age=y-c.since,r=roll(p.seed,c.name,y,'transition'),risk=instability(c),q=roll(p.seed,c.name,y,'direction'),next=null,d=devOf(c.name,y);
 if(age<12)return;
 if(c.regime==='fragmented'&&r<.012+(c.military/100)*.018)next='absolute';
 else if(c.regime==='absolute'&&d>=1600&&r<.001+Math.max(0,risk-35)*.0011){next=d>=1750&&q<.25?'republic':q<.85?'constitutional':'dictatorship';}
 else if(c.regime==='constitutional'&&d>=1750&&r<.001+Math.max(0,risk-42)*.001){next=q<.60?'republic':q<.85?'absolute':'dictatorship';}
 else if(c.regime==='republic'&&r<.0008+Math.max(0,risk-45)*.0013){next=q<.18?'constitutional':q<.60?'dictatorship':'authoritarian';}
 else if(c.regime==='dictatorship'&&r<.008+Math.max(0,risk-35)*.0015){next=q<.58?'republic':q<.78?'authoritarian':'constitutional';}
 else if(c.regime==='authoritarian'&&r<.006+Math.max(0,risk-40)*.0012){next=q<.70?'republic':q<.87?'dictatorship':'absolute';}
 if(next)change(p,c,next,y,s);
}
function election(p,c,y,s){
 if(!isElective(c)||!c.nextElection||y<c.nextElection)return;
 var chosen=Object.keys(parties)[Math.floor(roll(p.seed,c.name,y,'party')*3)];
 c.party=chosen;c.nextElection=y+4;
 var message=parties[chosen]+' wins the national election.';
 if(s&&c.name===p.home){
   var candidate=p.candidate,expiring=p.termEnd!==null&&p.termEnd<=y;
   if(candidate){
     var score=clamp(p.popularity+p.campaign+Math.min(15,Math.floor(s.prestige/100))-(instability(c)>65?8:0));
     var win=roll(p.seed,c.name,y,'player election '+candidate)<Math.min(.94,Math.max(.05,score/100));
     p.lastElection={year:y,office:candidate,won:win,score:score};
     if(win){p.office=candidate;p.termEnd=y+4;p.popularity=clamp(p.popularity+5);H.addPres(s,20);if(candidate==='leader'){c.party=p.party;message=parties[p.party]+' wins: '+s.p.name+' becomes '+officeName(s,candidate)+'.';}else message=s.p.name+' elected as '+officeName(s,candidate)+'. National winner: '+parties[chosen]+'.';}
     else{if(expiring){p.office=null;p.termEnd=null;}message=s.p.name+' lost the '+officeName(s,candidate)+' election. National winner: '+parties[chosen]+'.';p.popularity=clamp(p.popularity-3);}
     p.candidate=null;p.campaign=0;
   }else if(expiring){p.office=null;p.termEnd=null;message+=' Your term expired without re-election.';}
   if(p.office==='leader'){c.party=p.party;}
   log(s,message);
 }
 record(p,c,y,'election',message);
}
function simulate(p,y,s){
 Object.keys(p.countries).forEach(function(n){
   var c=p.countries[n],r=function(ch){return roll(p.seed,n,y,ch);},fw=fortune(n,y,'wealth'),fa=fortune(n,y,'arms');
   c.economy=clamp(c.economy+(58+fw*14-c.economy)*.035+(r('economy')-.5)*12);
   c.support=clamp(c.support+(55+fw*4-c.support)*.035+(r('support')-.5)*14+(c.economy-50)*.035);
   c.corruption=clamp(c.corruption+(38-fw*5-c.corruption)*.025+(r('corruption')-.5)*10);
   c.military=clamp(c.military+(62+fa*12-c.military)*.035+(r('military')-.5)*12);
   transition(p,c,y,s);election(p,c,y,s);
 });
 p.lastYear=y;
}
function ensure(s,newGame){
 if(!s||!H.geo.normalize(s.geography)||s.daily)return null;
 EPOCH=s.epoch||null;
 if(s.politics&&s.politics.version===1&&s.politics.countries&&s.politics.countries[s.politics.home]){var existing=s.politics,missing=names(s).filter(function(n){return !existing.countries[n];});if(missing.length){var extra={seed:existing.seed,countries:{},history:[],lastYear:1000};missing.forEach(function(n){extra.countries[n]=initialCountry(existing.seed,n);});for(var y=1001;y<=existing.lastYear;y++)simulate(extra,y,null);Object.assign(existing.countries,extra.countries);}return existing;}
 var name=H.geo.countryName(s.geography),seed=s.seed||Math.floor(H.r()*2147483647)+1;
 var p={version:1,seed:seed,home:name,countries:{},history:[],lastYear:1000,party:null,popularity:15,campaign:0,office:null,candidate:null,termEnd:null,lastElection:null};
 names(s).concat([name]).forEach(function(n){if(!p.countries[n])p.countries[n]=initialCountry(seed,n);});
 if(newGame){for(var y=1001;y<=s.year;y++){simulate(p,y,null);if(H.conquest&&H.conquest.prehistory)H.conquest.prehistory(s,p,y);}}
 else{Object.keys(p.countries).forEach(function(n){p.countries[n].regime='absolute';p.countries[n].since=s.year;});p.lastYear=s.year;record(p,p.countries[name],s.year,'migration','Existing dynasty and territory rights preserved.');}
 s.politics=p;return p;
}
function advance(s){var p=ensure(s,false);if(!p)return;
 var c=home(s);if(s.realm.king&&c.regime==='fragmented')change(p,c,'absolute',s.year,s);
 for(var y=p.lastYear+1;y<=s.year;y++)simulate(p,y,s);
}
/* 0.7.1: in a world of its own a country under foreign rule keeps its feudal life below the crown (soft occupation); in recorded history it stops, as before */
function allowsFeudal(s){if(H.conquest&&s.globalPower&&!H.conquest.independent(s,s.globalPower.home)&&!(H.epoch&&H.epoch.unique(s)))return false;var p=ensure(s,false);if(!p)return true;var c=home(s);return c.regime==='absolute'||c.regime==='fragmented';}
function canStand(s,id){var p=ensure(s,false),o=offices[id],i=order.indexOf(id),prev=order.indexOf(p.office);
 return !!(o&&p.party&&isElective(home(s))&&!s.realm.king&&s.p.age>=o.age&&p.popularity>=o.support&&s.prestige>=o.prestige&&(i===0||i<=prev+1)&&id!=='minister'&&(id!=='leader'||prev>=3)&&(!p.candidate));}
function choices(s,A){
 var p=ensure(s,false);if(!p)return;var c=home(s),elective=isElective(c),cost=H.esc(s,12);
 if(elective&&!s.realm.king&&(!H.conquest||H.conquest.independent(s,p.home))){
   var opts=Object.keys(parties).filter(function(k){return k!==p.party;}).map(function(k){return {arg:k,name:parties[k],det:'Membership · '+cost+' gold',on:!p.office&&!p.candidate&&s.p.age>=18&&s.gold>=cost,why:'Requires age 18, no active mandate or candidacy and enough gold'};});
   A('polparty','Politics',p.party?'Change political party':'Join a political party','Three fictional political movements',opts.some(function(x){return x.on;}),'No available party',{choice:opts,title:'Political parties'});
   A('polcampaign','Politics','Campaign in public','+'+8+' popularity · '+cost+' gold',!!p.party&&s.gold>=cost&&p.popularity<100,'Join a party, or save more gold');
   var cand=order.filter(function(k){return k!=='minister';}).map(function(k){var o=offices[k];return {arg:k,name:officeName(s,k),det:'Age '+o.age+' · '+o.support+' popularity · '+o.prestige+' prestige',on:canStand(s,k),why:'Requires party, age, support, prestige and previous office'};});
   A('polrun','Politics','Stand for election','Next election: '+c.nextElection,cand.some(function(x){return x.on;}),'No eligible office',{choice:cand,title:'Choose elected office'});
   A('polminister','Politics','Seek a ministerial appointment','Requires parliamentary experience',p.office==='deputy'&&p.popularity>=48&&s.prestige>=160&&s.p.age>=25,'Requires deputy, age 25, 48 popularity and 160 prestige');
 }
 if(s.realm.king&&c.regime==='constitutional')A('polabdicate','Politics','Abdicate the crown','Leave the ceremonial crown; your family continues',true);
 if(p.office==='leader'||(s.realm.king&&allowsFeudal(s))){
   var policies=[{arg:'economy',name:'Invest in the economy',det:'+12 economy, +3 public support'},{arg:'integrity',name:'Anti-corruption reform',det:'−12 corruption, +4 public support'},{arg:'services',name:'Public services',det:'+12 public support'},{arg:'defence',name:'Defence reform',det:'+12 military loyalty'}];
   var pc=H.globalPower?H.globalPower.policyCost(s):H.esc(s,40),funds=H.globalPower?H.globalPower.funds(s):s.gold;policies.forEach(function(a){a.det+=' · '+pc+' public funds';a.on=funds>=pc;a.why='Insufficient public funds';});
   A('polpolicy','Politics','Set government policy','Manage national indicators',funds>=pc,'Insufficient public funds',{choice:policies,title:'Government policy'});
   if(H.dy(s)>=1600&&c.regime==='absolute')A('polconstitution','Politics','Introduce a constitution','Reform the monarchy voluntarily',true);
 }
 if(p.office==='leader'&&H.dy(s)>=1750&&c.regime==='republic')A('polrestore','Politics','Propose a constitutional monarchy','Restoration referendum · requires 65 popularity',p.popularity>=65,'Requires 65 popularity');
}
H.DO.polparty=function(s,id){var p=s.politics;s.gold-=H.esc(s,12);p.party=id;p.popularity=clamp(p.popularity+5);log(s,'Joined '+parties[id]+'.','n');};
H.DO.polcampaign=function(s){var p=s.politics;s.gold-=H.esc(s,12);p.popularity=clamp(p.popularity+8);p.campaign=clamp(p.campaign+4);log(s,'Public campaign: political popularity increased.','good');};
H.DO.polrun=function(s,id){s.politics.candidate=id;log(s,'Registered as candidate for '+officeName(s,id)+'. Election in '+home(s).nextElection+'.','n');};
H.DO.polminister=function(s){var p=s.politics;p.office='minister';H.addPres(s,10);log(s,'Appointed Minister for the rest of the parliamentary term.');};
H.DO.polpolicy=function(s,id){var c=home(s);if(H.globalPower)H.globalPower.pay(s,H.globalPower.policyCost(s));else s.gold-=H.esc(s,40);if(id==='economy'){c.economy=clamp(c.economy+12);c.support=clamp(c.support+3);}if(id==='integrity'){c.corruption=clamp(c.corruption-12);c.support=clamp(c.support+4);}if(id==='services')c.support=clamp(c.support+12);if(id==='defence')c.military=clamp(c.military+12);log(s,'Government policy adopted: '+id+'.','good');};
H.DO.polconstitution=function(s){change(s.politics,home(s),'constitutional',s.year,s);};
H.DO.polabdicate=function(s){releaseCrown(s,false);log(s,'You abdicated. The dynasty continues as private citizens.');};
H.DO.polrestore=function(s){var p=s.politics,c=home(s);if(H.r()<p.popularity/100)change(p,c,'constitutional',s.year,s);else{p.popularity=clamp(p.popularity-10);log(s,'The restoration referendum failed.','bad');}};
H.hooks.actions.push(choices);
H.hooks.succeed.push(function(s){if(ensure(s,false)){clearOffice(s,'Public office is not hereditary. The new head must earn their own mandate.');s.politics.popularity=Math.floor(s.politics.popularity*.55);s.politics.campaign=0;advance(s);}});
var priorNew=H.newGame;H.newGame=function(o){var s=priorNew(o);ensure(s,true);return s;};
H.politics={fortune:function(s,n,ch,y){EPOCH=s.epoch||null;return fortune(n,y===undefined?s.year:y,ch||'wealth');},ensure:ensure,advance:advance,allowsFeudal:allowsFeudal,home:home,regimes:regimes,parties:parties,officeName:officeName,offices:offices,instability:instability,isElective:isElective,salary:function(s){var p=s.politics;return p&&p.office&&offices[p.office]?H.esc(s,offices[p.office].pay):0;}};
})(typeof window!=='undefined'?window:globalThis);
