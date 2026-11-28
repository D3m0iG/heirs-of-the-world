/* Beta 0.4.2a — painted-art registry. No synthetic vector fallback. */
(function(root){
'use strict';
var H=root.Heirs, custom={scenes:{},homes:{},places:{},vehicles:{},buildings:{},events:{},space:{}};
var historic=['landed','fairs','grey','sail','empire','crowns','reason'];
var towns={hollowford:'landed',stonebridge:'fairs',highcrest:'reason',merrowport:'sail'};
function img(src,cls){return src?'<img class="'+cls+' hotw-painted" src="'+src+'" alt="" decoding="async">':'';}
function scene(era,place,large){var src=custom.scenes[era]||(H.IMG.scene||{})[era];return img(src,large?'k7-art v11-townart':'scene');}
/* Settlement artwork is generic alternate-history art, not a reconstruction of named places. */
function settlementFamily(era){
 if(era==='industrial'||era==='modern')return 'industrial';
 if(era==='postwar'||era==='global')return 'contemporary';
 if(era==='automation'||era==='spaceage')return 'future';
 return 'historic';
}
function settlementTier(population,kind){
 if(typeof population==='number'&&Number.isFinite(population)&&population>=0){
  if(H.living&&H.living.kind)return H.living.kind({population:population}).toLowerCase().replace(/ /g,'-');
  return population<2500?'village':population<15000?'town':population<100000?'city':population<1000000?'large-city':'metropolis';
 }
 return ({hollowford:'village',stonebridge:'town',merrowport:'city',highcrest:'large-city'})[kind]||'village';
}
function settlement(era,kind,population,large){
 var tier=settlementTier(population,kind);
 var src=custom.places[era+':'+kind]||custom.places[settlementFamily(era)+':'+tier]||(historic.includes(era)&&towns[kind]?(H.IMG.scene||{})[towns[kind]]:null);
 return img(src,large?'hotw-locality-detail':'k7-art v11-townart');
}
function card(kind,era,population){
 var old=historic.includes(era),m=/^modernhome([0-5])$/.exec(kind);
 if(m)return img(custom.homes[era+':'+m[1]],'k7-art');
 if(Object.prototype.hasOwnProperty.call(towns,kind))return settlement(era,kind,population,false);
 if(custom.vehicles[kind])return img(custom.vehicles[kind],'k7-art hotw-vehicle');
 var building=custom.buildings[era+':'+kind]||(!old&&custom.buildings[kind]);
 if(building)return img(building,'k7-art');
 if(old&&root.HOA11){var original=root.HOA11.art(kind);if(original)return original;}
 return '';
}
/* Exact event IDs take precedence; shared art never changes event mechanics. */
function event(id,era){
 var old=historic.includes(era),family=old?'historic':'modern';
 var categories={weddingFeast:'wedding',rivalWedding:'wedding',nTwins:'twins',fever:'illness',sickChild:'illness',flood:'flood',festival:'festival'};
 var category=categories[id];
 var src=custom.events[id]||(category&&custom.events[family+':'+category]);
 return img(src,'v9-art hotw-event');
}
function space(id){var src=Object.prototype.hasOwnProperty.call(custom.space,id)?custom.space[id]:null;return src?'<img class="hotw-space-art" src="'+src+'" alt="" decoding="async" loading="lazy">':'';}
root.HOTWVisual={space:space,scene:scene,card:card,settlement:settlement,settlementFamily:settlementFamily,settlementTier:settlementTier,event:event,custom:custom};
})(typeof window!=='undefined'?window:globalThis);
