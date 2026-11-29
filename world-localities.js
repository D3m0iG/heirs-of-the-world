/* Beta 0.6 — Living World: the dynasty can settle in any locality of its country.
   The four "known" places (one village, one town, one port, one great city) are the ones the old rules already use for trades, prices,
   cargo and moving. Settling elsewhere replaces the known place of the same kind; trades and prices follow the kind of place. */
(function(root){
'use strict';
var H=root.Heirs;
function geo(s){return s&&H.geo.normalize(s.geography);}
function here(s){return H.geo.current(s);}
function candidates(s){
  var g=geo(s);if(!g)return [];var act=H.geo.places(g),me=here(s);
  return H.geo.list(g.country).filter(function(p){return !act.some(function(a){return a.id===p.id;});})
    .map(function(p){return {p:p,km:Math.round(H.geo.km(me,p))};}).sort(function(a,b){return a.km-b.km||a.p.id.localeCompare(b.p.id);});
}
function cost(s,km){return H.moveCostKm(s,km);}
function replaced(s,p){return H.geo.places(s.geography).find(function(x){return x.slot===p.slot;});}
function options(s){
  return candidates(s).map(function(c){var p=c.p,k=cost(s,c.km),old=replaced(s,p),lab=H.geo.kindLabel(s.geography,p);
    return {arg:p.id,name:p.name+' · '+lab,det:k+' gold · '+c.km+' km · '+p.region,note:'Becomes your known '+lab.toLowerCase()+' instead of '+old.name+'. Trades and prices are those of a '+H.PLACES[p.slot].kind.toLowerCase()+'.',on:s.rank>=1&&s.gold>=k,why:s.rank<1?'Serfs cannot leave the land':'You need '+(k-s.gold)+' more gold'};});
}
H.hooks.actions.push(function(s,A){
  if(!geo(s))return;var o=options(s);if(!o.length)return;
  A('resettle','Property','Settle in another locality',s.rank<1?'Serfs cannot leave the land':'Any town, port or village of '+H.geo.countryName(s.geography),o.some(function(x){return x.on;}),s.rank<1?'Serfs cannot leave the land':'No gold for the journey',
    {choice:o,title:'Where do you settle?',intro:'Nearest first. Like any move: you sell your house for 60% of its price and start in a rented hovel; your workshop, buildings, guild, council seat and rivals stay behind.'});
});
H.DO.resettle=function(s,id){
  var c=candidates(s).find(function(x){return x.p.id===id;});if(!c)return;
  var p=c.p,k=cost(s,c.km),old=replaced(s,p),next=H.geo.settle(s.geography,id);if(!next)return;
  /* ancestors remember the name of the place they lived in, not whatever occupies that slot later */
  (s.ancestors||[]).forEach(function(a){if(a.place===p.slot&&!a.placeName)a.placeName=old.name;});
  s.geography=next;H.geo.activate(next);
  if(H.living&&H.living.track)H.living.track(s,id);
  H.DO.move(s,p.slot,k);
};
H.localities={candidates:candidates,cost:cost,options:options};
})(typeof window!=='undefined'?window:globalThis);
