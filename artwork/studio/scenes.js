// Ingredient library, product recipes and every scene in the campaign.
const CACHE={};
const KIND={
 makhana:(o)=>[FOOD.makhana(o,o.L||4),{rough:.82,spec:.25,sss:1},.46],
 sev:(o)=>[FOOD.tube({a:'#E7A51E',b:'#C97B12',len:3.2,rad:.11,curl:.55,...o}),{rough:.55,spec:.45},.42],
 sevThin:(o)=>[FOOD.tube({a:'#F2C24A',b:'#D9951F',len:2.6,rad:.075,curl:.4,...o}),{rough:.55,spec:.45},.4],
 puff:(o)=>[FOOD.tube({a:'#E8A13A',b:'#C9651A',len:2.6,rad:.38,curl:.35,lift:.2,rough:.3,dust:'#9E1F0C',...o}),{rough:.8,spec:.3,sss:1},.5],
 peanut:(o)=>[FOOD.nugget({a:'#D9A864',b:'#A66A2C',s:[1.35,.85,.85],amp:.14,grain:.03,...o},4),{rough:.5,spec:.5},.24],
 chana:(o)=>[FOOD.nugget({a:'#CF983C',b:'#9A5E1B',s:[1.2,.17,1.05],amp:.26,grain:.035,f:1.5,dust:'#8E210C',...o},4),{rough:.65,spec:.4},.42],
 dal:(o)=>[FOOD.nugget({a:'#F4C93C',b:'#DDA018',s:[1,.55,.85],amp:.12,grain:.03,...o},3),{rough:.45,spec:.55},.17],
 poha:(o)=>[FOOD.flake({a:'#F3D983',b:'#D9A93C',...o}),{rough:.65,spec:.35,sss:1},.34],
 oat:(o)=>[FOOD.flake({a:'#E3C28C',b:'#B07F42',...o}),{rough:.75,spec:.3,sss:1},.34],
 coconut:(o)=>[FOOD.flake({a:'#FBF6EA',b:'#E9DCC2',...o}),{rough:.7,spec:.3,sss:1},.34],
 cluster:(o)=>[FOOD.nugget({a:'#B9772F',b:'#7C4716',amp:.55,grain:.22,f:2.4,dust:'#E8C58A',df:4.5,dt:.6,...o},4),{rough:.68,spec:.35},.42],
 choc:(o)=>[FOOD.nugget({a:'#4A2412',b:'#24100A',amp:.5,grain:.16,f:2.2,dust:'#B98649',df:4,...o},4),{rough:.42,spec:.55},.38],
 almond:(o)=>[FOOD.almond(o,4),{rough:.55,spec:.4},.4],
 cashew:(o)=>[FOOD.cashew(o),{rough:.55,spec:.4,sss:1},.55],
 raisin:(o)=>[FOOD.raisin({a:'#190A0A',b:'#4A1E18',...o},4),{rough:.34,spec:.6},.25],
 cranberry:(o)=>[FOOD.raisin({a:'#3E0408',b:'#A3121E',...o},4),{rough:.3,spec:.65},.28],
 pumpkin:(o)=>[FOOD.seed({a:'#4C6A28',b:'#8FA35A',...o}),{rough:.5,spec:.5},.28],
 sunflower:(o)=>[FOOD.seed({a:'#B9A98A',b:'#8D7E65',...o}),{rough:.6,spec:.4},.22],
 sesame:(o)=>[FOOD.seed({a:'#F4E6C4',b:'#D8BE88',...o}),{rough:.5,spec:.5},.09],
 cumin:(o)=>[FOOD.tube({a:'#8A6628',b:'#4F3812',len:2,rad:.2,taper:1,curl:.14,lift:.08,rough:.3,...o}),{rough:.7,spec:.3},.12],
 pepper:(o)=>[FOOD.nugget({a:'#2A1C12',b:'#0E0907',amp:.2,grain:.2,...o},3),{rough:.6,spec:.4},.13],
 salt:(o)=>[FOOD.nugget({a:'#FBE7DF',b:'#E8B4A4',amp:.4,grain:0,square:.55,...o},2),{rough:.18,spec:.9,sss:1},.14],
 cardamom:(o)=>[FOOD.nugget({a:'#9AA55A',b:'#6C7A34',s:[1.6,.75,.75],amp:.12,grain:.02,...o},3),{rough:.7,spec:.3},.22],
 chilli:(o)=>[FOOD.chilli(o),{rough:.22,spec:.7},.36],
 stem:(o)=>[FOOD.stem(),{rough:.7,spec:.3},.36],
 mint:(o)=>[FOOD.leaf({serr:1,...o}),{rough:.55,spec:.4,sss:1},.52],
 curry:(o)=>[FOOD.leaf({a:'#163808',b:'#2E5A12',...o}),{rough:.38,spec:.55},.38],
 bean:(o)=>[FOOD.bean(),{rough:.32,spec:.6},.2],
 laddoo:(o)=>[FOOD.nugget({a:'#EFA814',b:'#D7840A',amp:.08,grain:.11,dust:'#F8C84A',df:7,dt:.6,...o},6),{rough:.66,spec:.35,sss:1},1.05],
 tilball:(o)=>[FOOD.nugget({a:'#A9621C',b:'#74390B',s:[1,.68,1],amp:.12,grain:.1,dust:'#F5E3BC',df:8,dt:.58,...o},5),{rough:.42,spec:.55},.78],
 nariyal:(o)=>[FOOD.nugget({a:'#FBF7EC',b:'#EBE0C8',amp:.1,grain:.2,...o},5),{rough:.82,spec:.2,sss:1},.82],
 millet:(o)=>[FOOD.chip({a:'#E3A54A',b:'#C37B24',dust:'#9E2A0E',...o}),{rough:.65,spec:.35},.72],
 bar:(o)=>[FOOD.bar({a:'#5A2C14',b:'#321608',nut:'#C98D4C',dust:'#E5C690',...o}),{rough:.46,spec:.5},.72],
};
function variants(kind,o={},n=5){const k=kind+JSON.stringify(o)+n;if(!CACHE[k]){CACHE[k]=[];for(let i=0;i<n;i++){seed(i+kind.length*31+k.length);CACHE[k].push(KIND[kind](o))}}return CACHE[k]}
function put(list,kind,o,pos,rot,sc=1,n=5){const v=variants(kind,o,n);const [mesh,mat,base]=v[Math.floor(rnd()*v.length)];const m=M.trs(pos,rot,base*sc);list.push({mesh,m,mat});if(kind==='chilli'){const [sm,smat]=variants('stem',{},1)[0];list.push({mesh:sm,m,mat:smat})}}
// dense top-down carpet + heap
function carpet(list,items,R=4.4,cy=0){for(const it of items){const [kind,o,count,sc=1,lift=0]=it;for(let i=0;i<count;i++){const r=R*Math.sqrt(rnd()),t=rnd()*6.2832;put(list,kind,o,[Math.cos(t)*r,cy+lift+rnd()*.42+(1-r/R)*.2,Math.sin(t)*r],[rr(-.45,.45),rr(0,6.28),rr(-.45,.45)],sc*rr(.84,1.14))}}}
// heap resting inside / on a circle
function heap(list,kind,o,c,R,H,count,sc=1){for(let i=0;i<count;i++){const f=i/count,r=R*Math.sqrt(rnd())*(1-.45*f),t=rnd()*6.2832;put(list,kind,o,[c[0]+Math.cos(t)*r,c[1]+H*f*(1-.5*(r/R))+rr(0,.12),c[2]+Math.sin(t)*r],[rr(-.6,.6),rr(0,6.28),rr(-.6,.6)],sc*rr(.85,1.12))}}
function scatter(list,kind,o,pts,sc=1,y){for(const [x,z] of pts){const [, ,base]=variants(kind,o)[0];put(list,kind,o,[x+rr(-.12,.12),y??base*sc*.55,z+rr(-.12,.12)],[rr(-.15,.15),rr(0,6.28),rr(-.15,.15)],sc*rr(.88,1.1))}}

const RECIPES={
 'himalayan-salt-makhana':[['makhana',{},120],['salt',{},40,.48,.62]],
 'peri-peri-makhana':[['makhana',{dust:'#B72408',heavy:.1,dust2:'#E8821A'},120],['chilli',{},4,1,.9],['curry',{},3,1,.8]],
 'creamy-pepper-makhana':[['makhana',{dust:'#F3E7C4',dust2:'#2A1A10'},120],['pepper',{},30,1,.75]],
 'mint-masala-makhana':[['makhana',{dust:'#5C7A1E',heavy:.07,dust2:'#2F4A0E'},120],['mint',{},11,1,.85]],
 'tandoori-tadka-makhana':[['makhana',{dust:'#C4440A',heavy:.14,dust2:'#7A1606'},120],['chilli',{},3,1,.9],['cumin',{},26,1,.7]],
 'chana-jor-garam':[['chana',{},230],['chilli',{},3,1,.9],['curry',{},5,1,.8],['cumin',{},20,1,.7]],
 'bombay-chivda':[['poha',{},240],['sevThin',{},90,1,.25],['peanut',{},34,1,.45],['curry',{},12,1,.75],['raisin',{},14,1,.6]],
 'moong-dal-crunch':[['dal',{},620],['curry',{},5,1,.7],['salt',{},12,.8,.7]],
 'masala-methi-mix':[['sev',{a:'#C98A18',b:'#8F5A0C',dust:'#4C5E10'},170],['peanut',{},30,1,.4],['curry',{},10,1,.75],['chilli',{},2,1,.9]],
 'khatta-meetha':[['poha',{a:'#F0CC62',b:'#C98A22'},150],['sevThin',{},120,1,.2],['peanut',{},32,1,.45],['dal',{a:'#8FA32E',b:'#5E7216'},70,1,.35],['cranberry',{},12,1,.6]],
 'jowar-masala-puffs':[['puff',{},105],['chilli',{},3,1,.9],['curry',{},5,1,.8]],
 'ragi-chilli-chips':[['millet',{a:'#7B3B28',b:'#4E2015',toast:'#2A0E08',dust:'#C2340F',dust2:'#E9C9A0'},84],['chilli',{},4,1,1]],
 'bajra-jeera-bites':[['millet',{round:1,a:'#B9A36E',b:'#8C7444',dust:'#4F3812',dust2:'#E9DDB8'},120,.6],['cumin',{},110,1,.75]],
 'millet-chaat-crisps':[['millet',{a:'#E6B655',b:'#C4862A',dust:'#7A2A12',dust2:'#4E6212'},84],['mint',{},6,1,.95],['chilli',{},2,1,1]],
 'choco-almond-bar':[['almond',{},44,1,.15],['choc',{},60]],
 'peanut-jaggery-bar':[['peanut',{},170],['choc',{a:'#B4701E',b:'#7E4209',dust:'#E7B96A'},26]],
 'coconut-cacao-bar':[['coconut',{},180],['choc',{},40,1,.2],['bean',{},14,.8,.6]],
 'coffee-cashew-bar':[['cashew',{},46],['bean',{},90,1,.2],['oat',{},40]],
 'masala-cashews':[['cashew',{dust:'#B02A08',heavy:.08,dust2:'#E27A12'},105],['curry',{},9,1,.85],['chilli',{},2,1,.9]],
 'nutty-delight-trail-mix':[['almond',{},50],['cashew',{},32],['raisin',{},45,1,.1],['pumpkin',{},70,1,.35]],
 'salted-almonds':[['almond',{dust:'#F4E4CC'},170],['salt',{a:'#FFFFFF',b:'#E8E4DC'},28,.85,.75]],
 'cranberry-seed-mix':[['cranberry',{},110],['sunflower',{},110,1,.2],['almond',{},28,1,.2],['pumpkin',{},50,1,.3]],
 'besan-laddoo':[['laddoo',{},17,1.05],['pumpkin',{a:'#6E8A2E',b:'#A9BC6A'},34,.7,1.35],['cardamom',{},10,1,1.3]],
 'til-gur-bites':[['tilball',{},36,.96],['sesame',{},230,1,.75]],
 'coconut-nariyal-bites':[['nariyal',{},34,.92],['coconut',{},60,.55,.95],['cardamom',{},9,1,1.25]],
 'cardamom-oat-granola':[['cluster',{},110],['oat',{},120,1,.2],['almond',{},22,1,.55],['cardamom',{},14,1,.8]],
 'cocoa-millet-muesli':[['choc',{a:'#6A3A1E',b:'#38180C'},90],['oat',{a:'#C79A68',b:'#8C5E34'},130,1,.2],['raisin',{},30,1,.55],['bean',{},18,.9,.6]],
 'fruit-nut-porridge':[['oat',{},280],['almond',{},22,1,.5],['raisin',{},40,1,.5],['cranberry',{},18,1,.55]],
 'the-chai-club-hamper':[['cashew',{},24],['sevThin',{},60,1,.15],['millet',{},22,1,.2],['almond',{},26,1,.3],['tilball',{},8,.75,.4]],
 'the-grand-desi-hamper':[['laddoo',{},5,.8,.5],['makhana',{},30],['cashew',{},24,1,.3],['sev',{},50],['cranberry',{},26,1,.35],['nariyal',{},7,.8,.5]],
};
const KEY={dir:[-.62,.72,.34],color:[1.28,1.18,1.02],soft:.17};
function pileScene(handle,bg){seed(handle.length*97+handle.charCodeAt(0)+handle.charCodeAt(handle.length-1));const objects=[];carpet(objects,RECIPES[handle].map(([k,o,n,c,l])=>[k,o,['chilli','mint','curry','salt'].includes(k)?n:Math.round(n*1.38),c,l]),4.8);
 return{objects,cam:{eye:[0,15.2,4.6],at:[0,.35,0],fov:.43,aperture:.13},key:KEY,sky:[.3,.33,.39],bounce:[.12,.09,.07],floor:{y:-.35,color:bg},bg,bounds:5.4,exposure:.98,vignette:.55}}

function pouchObjects(studio,tex,back,m,opt={}){const k='pouch'+(opt.flow?'F':'S')+(opt.W||3);if(!CACHE[k]){seed(5);CACHE[k]=pouch(opt.W||3,opt.H||4.25,opt.D||.42,opt)}const g=CACHE[k];const mat={rough:.4,spec:.52};return[{mesh:g.front,m,mat:{...mat,tex}},{mesh:g.back,m,mat:{...mat,tex:back}}]}
function packScene(front,back,{flow=false,yaw=-.2,view='front'}={}){let objects;
 if(flow){objects=[...pouchObjects(null,front,back,[M.t(0,2.35,0),M.ry(view==='back'?3.14159+.16:yaw*.9),M.rx(-.04),M.rz(1.06),M.t(0,-2.5,0)].reduce(M.mul),{flow:true,W:2.15,H:5,D:.34})]}
 else objects=pouchObjects(null,front,back,M.mul(M.ry(view==='back'?3.14159+.16:yaw),M.id()));
 return{objects,cam:{eye:[0,3.5,17],at:[0,2.16,0],fov:.318,aperture:0},key:{dir:[-.55,.62,.62],color:[1.14,1.08,1.0],soft:.2},sky:[.31,.33,.37],bounce:[.2,.18,.16],floor:flow?{y:-.35,color:'#999999'}:{y:0,color:'#999999'},bg:null,bounds:4.6,center:[0,2,0],exposure:1.04}}
function boxScene(lid,{yaw=-.46}={}){const objects=[];seed(9);const side='#23140f';const body=roundBox(4.3,1.3,3.5,.07,'#C9B08A');objects.push({mesh:body,m:M.trs([0,.66,0],[0,yaw,0]),mat:{rough:.8,spec:.2}});
 objects.push({mesh:plane(4.16,3.36),m:[M.t(0,1.318,0),M.ry(yaw),M.rx(-1.5708)].reduce(M.mul),mat:{tex:lid,rough:.55,spec:.35}});
 const rib=roundBox(.34,1.34,3.54,.03,'#D8A33C');objects.push({mesh:rib,m:M.mul(M.trs([0,.67,0],[0,yaw,0]),M.t(1.35,0,0)),mat:{rough:.35,spec:.7}});
 return{objects,cam:{eye:[0,7.2,12.4],at:[0,.75,0],fov:.36,aperture:0},key:KEY,sky:[.31,.33,.37],floor:{y:0,color:'#999999'},bg:null,bounds:4.6,exposure:1.02}}
function spriteScene(kind,o,sc,rot,sd){seed(sd);const objects=[];const v=variants(kind,{...o},1)[0];objects.push({mesh:v[0],m:M.trs([0,0,0],rot,sc),mat:v[1]});if(kind==='chilli'){const s=variants('stem',{},1)[0];objects.push({mesh:s[0],m:objects[0].m,mat:s[1]})}
 return{objects,cam:{eye:[0,3.2,9],at:[0,0,0],fov:.34,aperture:0},key:{dir:[-.6,.65,.45],color:[1.35,1.24,1.08],soft:.22},sky:[.32,.35,.42],bounce:[.34,.2,.1],bg:null,floor:null,bounds:2.6,exposure:1.02}}
