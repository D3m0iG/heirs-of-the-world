/* Beta 0.4.1 — era-aware vector illustration; presentation only. */
(function(root){
'use strict';
var eras={
landed:['#adc4ae','#e4c69c','#526b49','#334d36','#b39b74','#684a35',0],
fairs:['#b8c2ad','#eed8ad','#6f8252','#49603a','#d2b88a','#8e5039',0],
grey:['#929b9e','#c3c0ae','#627064','#3b5146','#a69c85','#5d5550',0],
sail:['#86b7c4','#e8d1a2','#6e8b6b','#41635d','#ddc4a0','#9c5744',1],
empire:['#9cb9c1','#f4d5a5','#81916b','#446355','#dec8a1','#9d4f3d',1],
crowns:['#b1afb8','#e2c6a1','#6b826b','#3e5a4b','#c4b8aa','#80574d',2],
reason:['#a8c1cc','#f5e1b4','#809473','#496952','#dfc9aa','#6f625c',2],
industrial:['#9ca8a7','#d6bb94','#827b66','#535b50','#ad795e','#6b433d',3],
modern:['#a6bdc9','#e7d9bd','#7a8a82','#455c62','#c6b7a3','#705b50',4],
postwar:['#92bac9','#f3e2be','#779981','#456e63','#d9cbb1','#8a5845',5],
global:['#87b6d2','#e1e9e9','#648a86','#3a6772','#d0dbe0','#537e98',6],
automation:['#8aa9d0','#d3e6ee','#6d9398','#3d5e75','#b7d1dc','#526e9e',7],
spaceage:['#3b527b','#a8b8d5','#737f9e','#303f61','#9db6ce','#535d93',8]};
function palette(id){return eras[id]||eras.landed;}
function rect(x,y,w,h,c,extra){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" '+(extra||'')+'/>';}
function path(d,c,extra){return '<path d="'+d+'" fill="'+c+'" '+(extra||'')+'/>';}
function circle(x,y,r,c){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';}
function wrap(body,cls,w,h,access){return '<svg xmlns="http://www.w3.org/2000/svg" class="'+cls+'" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="xMidYMid slice" '+(access?'role="img" aria-label="Historical landscape"':'aria-hidden="true"')+' style="display:block;width:100%;height:auto">'+body+'</svg>';}
function seed(s){var n=2166136261;for(var i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return n>>>0;}
function building(x,y,w,h,p,kind){
 var a=rect(x,y,w,h,p[4],'stroke="#283d40" stroke-width="1.4"')+path('M'+(x+w)+' '+y+'l8 -5v'+h+'l-8 5Z',p[5]);
 if(kind<3){a+=path('M'+(x-4)+' '+y+'L'+(x+w/2)+' '+(y-w*.32)+'L'+(x+w+4)+' '+y+'Z',p[5],'stroke="#413b35"');if(kind===0)a+=path('M'+x+' '+(y+6)+'h'+w+'m-'+w+' 0l'+w+' '+(h-6)+'m0 -'+(h-6)+'l-'+w+' '+(h-6),'none','stroke="#5c4937" opacity=".55" stroke-width="2"');}
 else a+=rect(x-2,y-3,w+4,4,p[5]);
 for(var yy=y+7;yy<y+h-9;yy+=12)for(var xx=x+5;xx<x+w-5;xx+=10)a+=rect(xx,yy,5,7,kind>=6?'#5c8da4':'#f1d29a','stroke="#3a4849" stroke-width=".6"');
 a+=rect(x+w/2-3,y+h-10,6,10,'#384644');
 if(kind>=6)a+=rect(x+3,y+1,3,h-2,'#e3edf0','opacity=".65"');
 return a;
}
function tree(x,y,p){return rect(x-1,y-14,3,14,'#5b4938')+circle(x,y-17,9,p[3])+circle(x-3,y-20,6,p[2]);}
function ship(x,y,p){return '<g transform="translate('+x+' '+y+')">'+path('M-25 0H25L15 10H-15Z','#73513b')+rect(-1,-33,2,34,'#5a4133')+path('M-3 -32Q-22 -16 -16 -5H-3ZM2 -27Q23 -18 17 -6H2Z','#f0dec1')+'</g>';}
function scene(id,place,large){
 var p=palette(id),k=p[6],port=place==='merrowport'||(k===1&&!place),town=place==='stonebridge',capital=place==='highcrest',rural=place==='hollowford',n=seed(id+'|'+(place||'world')),a=rect(0,0,480,150,p[0])+circle(395,27,19,p[1]);
 a+=path('M0 79Q55 21 121 63T240 66T380 48T480 77V150H0Z',p[2])+path('M0 102Q90 56 160 91T325 76T480 88V150H0Z',p[3]);
 a+=rect(0,112,480,38,port?'#547e8c':p[2])+path('M0 137Q120 122 210 132T480 129V150H0Z',port?'#345e76':p[3]);
 if(k===8){a+=circle(70,23,11,'#e4d7b6');for(var i=0;i<18;i++)a+=circle((i*73+11)%480,(i*17+3)%43,.8,'#e5e9f4');}
 var count=rural?3:capital?8:town?6:5;
 for(var j=0;j<count;j++){var x=24+j*(430/count),w=30+(n>>>j)%19,h=k<3?23+(n>>>(j+4))%18:k===3?35+j%3*13:k===4?30+j%4*10:k===5?23+j%3*8:38+j%4*15;if(rural)h=Math.min(34,h);if(capital&&j===3)h+=25;a+=building(x,112-h,w,h,p,k);}
 if(k<3&&!rural&&!port){a+=building(214,49,32,63,p,2)+path('M208 49l22 -24 22 24Z',p[5]);}
 if(port){a+=ship(123,128,p)+ship(365,133,p);}
 else if(k===3){a+=rect(349,24,12,88,'#805044')+rect(345,22,20,5,'#574743')+circle(355,15,8,'#bfc4bc')+circle(366,8,11,'#bfc4bc')+path('M0 132H480','none','stroke="#493f39" stroke-width="3"')+path('M0 144H480','none','stroke="#493f39" stroke-width="3"');}
 else if(k>=4){a+=rect(0,126,480,19,'#4e5960')+path('M0 136H480','none','stroke="#e0cf9b" stroke-dasharray="16 14"');if(k>=7)a+=path('M20 115Q230 67 460 114','none','stroke="#b8d9e8" stroke-width="4" opacity=".9"');}
 else a+=path('M200 150L230 112H250L286 150Z','#bca17c');
 if(!port)a+=tree(17,119,p)+tree(465,120,p);
 return wrap(a,large?'k7-art hotw-era-art':'scene hotw-era-art',480,150,!large);
}
function home(id,tier){var p=palette(id),k=p[6],n=Math.max(0,Math.min(5,tier)),a=rect(0,0,320,160,p[0])+circle(265,24,17,p[1])+path('M0 96Q70 50 150 87T320 72V160H0Z',p[2])+rect(0,127,320,33,p[3]),w=62+n*23,h=34+n*8,x=(320-w)/2;
 if(k===3&&n<3){for(var i=0;i<3;i++)a+=building(50+i*74,127-h,65,h,p,0);}
 else if(k>=6&&n===4){a+=building(115,22,95,105,p,6)+rect(115,24,95,19,'#c8dce2');}
 else{a+=building(x,127-h,w,h,p,k<=3?0:k<=5?2:k);if(n>=3)a+=building(x-32,90,35,37,p,k<=5?2:k)+building(x+w-3,90,35,37,p,k<=5?2:k);if(k>=6)a+=rect(x+8,127-h+10,w-16,9,'#699bb3');}
 a+=path('M138 160L154 127H166L183 160Z','#b6aa95')+tree(27,139,p)+tree(293,139,p);return wrap(a,'k7-art hotw-era-art',320,160,false);}
function vehicle(id,era){var p=palette(era),a=rect(0,0,320,160,p[0])+path('M0 102Q80 47 153 89T320 76V160H0Z',p[2])+rect(0,121,320,39,'#666960')+path('M0 150H320','none','stroke="#d8cda2" stroke-dasharray="16 11" stroke-width="2"');
 function wheels(x,y,r){return circle(x,119,r,'#30363a')+circle(y,119,r,'#30363a')+circle(x,119,r*.48,'#bac3bf')+circle(y,119,r*.48,'#bac3bf');}
 if(id==='horse'||id==='carriage'){a+='<g fill="#85543c" stroke="#483b31" stroke-width="2"><ellipse cx="198" cy="94" rx="35" ry="16"/><path d="M170 100l-7 25m22 -18v18m32 -18l8 18m0 -39l12 -24 12 4 3 12 -23 23" fill="none" stroke-width="8"/><path d="M166 90q-20 -17 -19 6" fill="none" stroke-width="5"/></g>';if(id==='carriage')a+=rect(32,79,91,32,'#77503d','rx="6"')+path('M32 79Q76 43 123 79Z','#4b4d48')+path('M123 105L169 99','none','stroke="#483b31" stroke-width="3"')+wheels(50,108,15);}
 else if(id==='bicycle'){a+='<g fill="none" stroke="#344c54" stroke-width="4"><circle cx="112" cy="112" r="25"/><circle cx="205" cy="112" r="25"/><path d="M112 112L141 72 169 112H112M141 72H190L205 112M141 72L133 62H123M190 72L187 59 199 58"/></g>';}
 else{var d=id==='motorcar'?'M60 111V88H93V66H158V88H240V113Z':id==='family_car'?'M57 110L73 91 107 85 127 66H187L213 88 246 95 255 113Z':id==='electric_car'?'M57 110Q75 91 110 86L133 64Q168 52 199 72L220 88 250 98 257 113Z':'M64 113Q62 82 106 68Q164 42 220 70Q253 82 258 113Z';var col=id==='motorcar'?'#66503c':id==='family_car'?'#b35545':id==='electric_car'?'#377d8c':'#b8c9da';a+=path(d,col,'stroke="#34434a" stroke-width="2"')+path(id==='motorcar'?'M98 71H151V87H98Z':'M121 84L139 69H185L205 84Z','#c7dce2')+rect(68,99,10,5,'#f8dc9a')+rect(239,100,10,5,'#bb5c52')+wheels(103,218,16);}
 return wrap(a,'k7-art hotw-era-art',320,160,false);}
root.HOTWVisual={scene:scene,home:home,vehicle:vehicle,eraIds:Object.keys(eras)};
})(typeof window!=='undefined'?window:globalThis);
