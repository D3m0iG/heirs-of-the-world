/* Beta 0.4.2a — painted-art registry. No synthetic vector fallback. */
(function(root){
'use strict';
var H=root.Heirs, custom={scenes:{},homes:{},places:{},vehicles:{},buildings:{},events:{}};
var historic=['landed','fairs','grey','sail','empire','crowns','reason'];
var towns={hollowford:'landed',stonebridge:'fairs',highcrest:'reason',merrowport:'sail'};
function img(src,cls){return src?'<img class="'+cls+' hotw-painted" src="'+src+'" alt="" decoding="async">':'';}
function scene(era,place,large){var src=custom.scenes[era]||(H.IMG.scene||{})[era];return img(src,large?'k7-art v11-townart':'scene');}
function card(kind,era){
 var old=historic.includes(era),m=/^modernhome([0-5])$/.exec(kind);
 if(m)return img(custom.homes[era+':'+m[1]],'k7-art');
 if(Object.prototype.hasOwnProperty.call(towns,kind))return img(custom.places[era+':'+kind]||(old?H.IMG.scene[towns[kind]]:null),'k7-art v11-townart');
 if(custom.vehicles[kind])return img(custom.vehicles[kind],'k7-art hotw-vehicle');
 var building=custom.buildings[era+':'+kind]||(!old&&custom.buildings[kind]);
 if(building)return img(building,'k7-art');
 if(old&&root.HOA11){var original=root.HOA11.art(kind);if(original)return original;}
 return '';
}
root.HOTWVisual={scene:scene,card:card,event:function(id){return img(custom.events[id],'v9-art');},custom:custom};
})(typeof window!=='undefined'?window:globalThis);
