/* Alpha 0.7 — public finance and peaceful international integration.
   Countries remain sovereign; federation membership is not private land ownership. */
(function(root){
'use strict';
var H=root.Heirs,P=H.politics;
var continents={'United States':'North America',Canada:'North America',Mexico:'North America',Brazil:'South America',Argentina:'South America',Egypt:'Africa','South Africa':'Africa',India:'Asia',China:'Asia',Japan:'Asia',Indonesia:'Asia',Australia:'Oceania','New Zealand':'Oceania'};
function continent(n){return continents[n]||'Europe';}
function clamp(v){return Math.max(0,Math.min(100,Math.round(v)));}
function rng(g,n,y,channel){return H.seeded(H.hash(g.seed+'|international|'+n+'|'+y+'|'+channel))();}
function ensure(s){
 var p=P.ensure(s,false);if(!p)return null;
 var g=s.globalPower;
 if(!g||g.version!==1)g=s.globalPower={version:1,seed:p.seed,home:p.home,budgets:{},relations:{},lastClosed:s.year-1,lastYear:s.year,federation:null,history:[]};
 Object.keys(p.countries).forEach(function(n){
   if(!g.budgets[n])g.budgets[n]={treasury:800+p.countries[n].economy*15,debt:0,tax:20,spending:'balanced',last:null};
   if(n!==p.home&&!g.relations[n])g.relations[n]={trust:35+Math.floor(rng(g,n,s.year,'initial')*26),trade:false,treaty:false,alliance:false};
 });
 return g;
}
function authority(s){var p=P.ensure(s,false);return !!(p&&(!H.conquest||H.conquest.independent(s,p.home))&&(p.office==='leader'&&P.isElective(P.home(s))&&p.termEnd>s.year||s.realm.king&&P.allowsFeudal(s)));}
function budget(s){var g=ensure(s);return g?g.budgets[g.home]:null;}
function funds(s){var b=budget(s);return b?b.treasury:0;}
function pay(s,n){var b=budget(s);if(!b||!Number.isFinite(n)||n<0||b.treasury<n)return false;b.treasury-=n;return true;}
function policyCost(s){return Math.round(120*H.eraOf(s).prices);}
function ledger(s,n){
 var g=ensure(s),c=s.politics.countries[n],b=g.budgets[n],trade=n===g.home?Object.values(g.relations).filter(function(r){return r.trade;}).length:(g.relations[n]&&g.relations[n].trade?1:0);
 var scale=H.eraOf(s).prices, revenue=Math.round((80+c.economy*6)*(b.tax/20)*scale+trade*22*scale);
 if(H.living)revenue=Math.round(revenue*H.living.revenue(s,n));
 var services=Math.round((b.spending==='austerity'?100:b.spending==='expanded'?265:175)*scale);
 var administration=Math.round((80+c.corruption*1.6)*scale);
 var defence=Math.round((45+c.military*.8)*scale);
 var interest=Math.ceil(b.debt*.035),salary=n===g.home?P.salary(s):0;
 return {revenue:revenue,services:services,administration:administration,defence:defence,interest:interest,salary:salary,net:revenue-services-administration-defence-interest-salary};
}
function record(s,msg){var g=ensure(s);g.history.push({year:s.year,text:msg});if(g.history.length>120)g.history.shift();H.log(s,msg,'milestone');}
function closeYear(s){var g=ensure(s);if(!g||g.lastClosed>=s.year)return;
 Object.keys(g.budgets).forEach(function(n){var b=g.budgets[n],c=s.politics.countries[n],l=ledger(s,n);b.treasury+=l.net;
   if(b.treasury<0){b.debt+=-b.treasury;b.treasury=0;}
   if(b.debt>Math.max(1000,l.revenue*20)){b.debt=Math.max(1000,l.revenue*15);c.support=clamp(c.support-8);c.economy=clamp(c.economy-5);}
   if(b.debt&&b.treasury>500&&l.net>0){var repay=Math.min(b.debt,Math.floor(l.net*.4),b.treasury-500);b.debt-=repay;b.treasury-=repay;}
   /* 0.6 (owner decision P3): a treasury above 15 years of revenue has no use, so half of the excess goes to public works each year
      (a little more support and health). Never applied to the player's own state while the player governs: those funds are the player's to spend. */
   var works=0,cap=l.revenue*15;if(b.treasury>cap&&!(n===g.home&&authority(s))){works=Math.ceil((b.treasury-cap)/2);b.treasury-=works;c.support=clamp(c.support+1);var lc=s.living&&s.living.countries[n];if(lc)lc.health=Math.min(98,lc.health+1);}
   b.last=Object.assign({year:s.year,works:works},l);
   c.support=clamp(c.support+(b.tax>30?-3:b.tax<15?2:0)+(b.spending==='expanded'?2:b.spending==='austerity'?-2:0)-(b.debt>l.revenue*5?3:0));
   c.economy=clamp(c.economy+(b.tax>35?-2:b.tax<20?1:0)+(b.spending==='expanded'?1:0));
 });g.lastClosed=s.year;
}
function reconcile(s){var g=ensure(s);if(!g||!g.federation)return;var f=g.federation;if(f.player&&(!authority(s)||f.termEnd<=s.year)){f.player=false;f.termEnd=null;record(s,'Your federal mandate has ended. The federation and its member states continue.');}}
function advance(s){var g=ensure(s);if(!g)return;reconcile(s);for(var y=g.lastYear+1;y<=s.year;y++){
 Object.keys(g.relations).forEach(function(n){var r=g.relations[n];r.trust=clamp(r.trust+(rng(g,n,y,'drift')-.5)*8+(r.trade?.7:0)+(r.treaty?.7:0)+(r.alliance?.7:0));});
 var f=g.federation;
 if(f){
   // Referendums on withdrawal are rare, but possible in an unstable member.
   f.members.slice().forEach(function(n){if(n===g.home)return;var c=s.politics.countries[n],r=g.relations[n];if(P.instability(c)>60&&r.trust<45&&rng(g,n,y,'withdraw')<.15){f.members=f.members.filter(function(x){return x!==n;});record(s,n+' voted to leave the federation.');}});
   if(y>=f.nextElection){f.nextElection=y+4;var score=f.members.filter(function(n){return n===g.home||g.relations[n].trust>=70;}).length/f.members.length;
     if(f.candidate&&authority(s)&&rng(g,g.home,y,'federal vote')<Math.min(.95,score)){f.player=true;f.termEnd=y+4;record(s,'Elected President of the '+f.name+'.');}
     else{f.player=false;f.termEnd=null;record(s,'The '+f.name+' elected an independent federal president.');}f.candidate=false;
   }
 }
 }g.lastYear=s.year;reconcile(s);}
function hasTreaty(s,foe){var g=s.globalPower,k=H.KINGDOMS[foe];return !!(g&&k&&g.relations[k.short]&&g.relations[k.short].treaty);}
function inviteReady(s,n){var g=ensure(s),r=g.relations[n],c=s.politics.countries[n];return !!(r&&c&&(!H.conquest||H.conquest.independent(s,n))&&r.alliance&&r.trade&&r.treaty&&r.trust>=75&&!(H.beta&&H.beta.homeConflict(s)&&[H.beta.homeConflict(s).a,H.beta.homeConflict(s).b].includes(n))&&c.support>=40&&P.instability(c)<=65);}
function memberContinents(f){return new Set(f.members.map(continent)).size;}
function status(s){var g=ensure(s);return g&&g.federation?{members:g.federation.members.length,total:Object.keys(s.politics.countries).length,continents:memberContinents(g.federation),world:g.federation.stage==='world',unified:g.federation.members.length===Object.keys(s.politics.countries).length}:null;}
function choices(s,A){var g=ensure(s);if(!g)return;reconcile(s);
 if(!authority(s))return;var b=budget(s),scale=H.eraOf(s).prices,cost=Math.round(55*scale),can=b.treasury>=cost;
 var tax=[10,20,30,40].filter(function(t){return t!==b.tax;}).map(function(t){return {arg:t,name:t+'% tax rate',det:t>20?'More revenue; high rates reduce support':'Lower tax pressure; less revenue',on:true};});
 A('state_tax','Politics','Set tax rate','Current rate '+b.tax+'%',tax.length>0,'',{choice:tax,title:'National tax rate'});
 var spend=['austerity','balanced','expanded'].filter(function(k){return k!==b.spending;}).map(function(k){return {arg:k,name:k.charAt(0).toUpperCase()+k.slice(1),det:k==='expanded'?'Higher services and public support':k==='austerity'?'Lower expenditure; weaker public support':'Moderate public expenditure',on:true};});
 A('state_spend','Politics','Set spending budget','Current: '+b.spending,true,'',{choice:spend,title:'Public spending'});
 if(H.dy(s)<1500)return;
 var dip=[];Object.keys(g.relations).sort().forEach(function(n){var r=g.relations[n],w=s.realm.war,atWar=!!(w&&H.KINGDOMS[w.foe]&&H.KINGDOMS[w.foe].short===n)||!!(H.beta&&H.beta.homeConflict(s)&&[H.beta.homeConflict(s).a,H.beta.homeConflict(s).b].includes(n));
  dip.push({arg:'visit:'+n,name:'Diplomatic mission · '+n,det:cost+' public funds · +15 relations',on:can&&r.trust<100,why:r.trust>=100?'Maximum relations':'Insufficient public funds'});
  if(!r.trade)dip.push({arg:'trade:'+n,name:'Trade agreement · '+n,det:cost+' public funds · requires 45 relations · annual revenue',on:can&&r.trust>=45,why:'Requires 45 relations and public funds'});
  if(!r.treaty)dip.push({arg:'treaty:'+n,name:'Peace treaty · '+n,det:cost+' public funds · requires 55 relations',on:can&&r.trust>=55&&!atWar,why:atWar?'End the active war first':'Requires 55 relations and public funds'});
  if(!r.alliance)dip.push({arg:'alliance:'+n,name:'Alliance · '+n,det:cost+' public funds · treaty, trade and 70 relations',on:can&&r.trade&&r.treaty&&r.trust>=70,why:'Requires treaty, trade, 70 relations and public funds'});
 });
 A('intl_diplomacy','Politics','International diplomacy','Negotiate with sovereign states',dip.some(function(x){return x.on;}),'No agreement available',{choice:dip,title:'Diplomatic decisions',intro:'Agreements improve relations and trade increases public income. Peace agreements and alliances prevent the modeled international conflicts.'});
 if(H.dy(s)<1800)return;
 var f=g.federation,fc=Math.round(180*scale);
 if(!f){var european=continent(g.home)==='Europe',founders=Object.keys(g.relations).filter(function(n){return (!european||continent(n)==='Europe')&&inviteReady(s,n);});
 A('fed_found','Politics',european?'Found European Federation':'Found International Federation','Home country + at least four eligible partners · '+fc+' public funds',founders.length>=4&&b.treasury>=fc,'Requires four eligible partners and public funds');return;}
 var invites=Object.keys(g.relations).filter(function(n){return !f.members.includes(n)&&(f.stage!=='europe'||continent(n)==='Europe');}).map(function(n){return {arg:n,name:'Invite '+n,det:'Treaty, trade, alliance, 75 relations and stable public support · '+cost+' public funds',on:inviteReady(s,n)&&can,why:'Requirements not met'};});
 if(invites.length)A('fed_invite','Politics','Expand federation','Invite sovereign members',invites.some(function(x){return x.on;}),'No eligible partners',{choice:invites,title:'Federation membership'});
 if(f.stage!=='world')A('fed_global','Politics','Open World Federation','Requires eight members and year '+H.whenText(s,1950)+' · '+fc+' public funds',f.members.length>=8&&H.dy(s)>=1950&&b.treasury>=fc,'Requires eight members, year '+H.whenText(s,1950)+' and public funds');
 A('fed_run','Politics',f.player?'Seek federal re-election':'Stand for federal presidency','Next federal vote '+f.nextElection+' · member confidence decides',!f.candidate,'Already registered');
}
H.DO.state_tax=function(s,t){budget(s).tax=Number(t);record(s,'National tax rate set to '+t+'%.');};
H.DO.state_spend=function(s,k){budget(s).spending=k;record(s,'National spending policy: '+k+'.');};
H.DO.intl_diplomacy=function(s,arg){var g=ensure(s),i=arg.indexOf(':'),k=arg.slice(0,i),n=arg.slice(i+1),r=g.relations[n];if(!pay(s,Math.round(55*H.eraOf(s).prices)))return;
 if(k==='visit')r.trust=clamp(r.trust+15);else{r[k]=true;r.trust=clamp(r.trust+5);}record(s,(k==='visit'?'Diplomatic mission to ':k==='trade'?'Trade agreement with ':k==='treaty'?'Peace treaty with ':'Alliance with ')+n+'.');};
H.DO.fed_found=function(s){var g=ensure(s);if(!pay(s,Math.round(180*H.eraOf(s).prices)))return;var european=continent(g.home)==='Europe';g.federation={stage:european?'europe':'international',name:european?'European Federation':'International Federation',members:[g.home].concat(Object.keys(g.relations).filter(function(n){return (!european||continent(n)==='Europe')&&inviteReady(s,n);})),founded:s.year,nextElection:s.year+2,player:false,termEnd:null,candidate:false};record(s,'The '+g.federation.name+' was founded by '+g.federation.members.join(', ')+'.');};
H.DO.fed_invite=function(s,n){var g=ensure(s);if(!pay(s,Math.round(55*H.eraOf(s).prices)))return;g.federation.members.push(n);record(s,n+' joined the '+g.federation.name+' following a successful accession vote.');};
H.DO.fed_global=function(s){var g=ensure(s);if(!pay(s,Math.round(180*H.eraOf(s).prices)))return;g.federation.stage='world';g.federation.name='World Federation';record(s,'The federation opened membership to all simulated continents.');};
H.DO.fed_run=function(s){var g=ensure(s);g.federation.candidate=true;record(s,'Registered for the federal presidential election.');};
H.hooks.actions.push(choices);H.hooks.year.push(closeYear);
H.hooks.succeed.push(function(s){var g=ensure(s);if(!g)return;if(g.federation){g.federation.candidate=false;if(g.federation.player){g.federation.player=false;g.federation.termEnd=null;record(s,'The federal office is not hereditary.');}}advance(s);});
var priorNew=H.newGame;H.newGame=function(o){var s=priorNew(o);ensure(s);return s;};
H.globalPower={hasTreaty:hasTreaty,ensure:ensure,advance:advance,authority:authority,budget:budget,funds:funds,pay:pay,policyCost:policyCost,ledger:ledger,continent:continent,status:status,inviteReady:inviteReady,reconcile:reconcile};
})(typeof window!=='undefined'?window:globalThis);
