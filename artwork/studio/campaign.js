// Campaign still lifes built from the same packs and ingredients as the catalogue.
async function packItem(s,p,foodURL,{pos=[0,0,0],yaw=0,sc=1,lean=0,roll=0}={}){const food=await loadImg(foodURL);const base=(h)=>[M.t(...pos),M.ry(yaw),M.rx(lean),M.rz(roll),M.s(sc,sc,sc),h].reduce(M.mul);
 if(p.category==='gifts'){const lid=s.texture(lidLabel(p,food));const b=boxScene(lid,{yaw:0});return b.objects.map(o=>({...o,m:M.mul(base(M.id()),o.m)}))}
 const flow=p.category==='bars';const f=s.texture(flow?flowLabel(p,food):frontLabel(p,food)),bk=s.texture(backLabel(p,flow));
 return pouchObjects(s,f,bk,base(M.id()),flow?{flow:true,W:2.15,H:4.2,D:.34}:{})}
function bowlAt(list,pos,sc,col,inner,fill){const k='bowl'+col+inner;CACHE[k]??=(seed(3),bowl(col,'#2a140c',inner));list.push({mesh:CACHE[k],m:M.trs(pos,[0,1,0],sc),mat:{rough:.33,spec:.6}});for(const [kind,o,count,s=1] of fill)heap(list,kind,o,[pos[0],pos[1]+.8*sc,pos[2]],1.72*sc,1.05*sc,count,s*sc)}
function kulhadAt(list,pos,sc){CACHE.kul??=(seed(4),kulhad());list.push({mesh:CACHE.kul,m:M.trs(pos,[0,0,0],sc),mat:{rough:.85,spec:.2}});CACHE.chai??=(seed(5),FOOD.lathe([[.9,1.6],[.5,1.63],[0,1.63]],q=>V.mix(C('#A2662F'),C('#C99158'),ss(.45,.75,fbm(q,2.4)))));list.push({mesh:CACHE.chai,m:M.trs(pos,[0,0,0],sc),mat:{rough:.16,spec:.65}})}
function plinth(list,pos,w,h,d,col){const k=['pl',w,h,d,col].join();CACHE[k]??=roundBox(w,h,d,.08,col);list.push({mesh:CACHE[k],m:M.t(pos[0],pos[1]+h/2,pos[2]),mat:{rough:.9,spec:.1}})}
async function shotStill(cfg){const s=studio(cfg.w,cfg.h);seed(cfg.seed||11);const objects=[];
 for(const q of cfg.packs||[])objects.push(...await packItem(s,q.p,q.food,q));
 for(const b of cfg.bowls||[])bowlAt(objects,b.pos,b.sc,b.col,b.inner,b.fill);
 for(const k of cfg.kulhads||[])kulhadAt(objects,k.pos,k.sc);
 for(const b of cfg.plinths||[])plinth(objects,b.pos,b.w,b.h,b.d,b.col);
 for(const [kind,o,pts,sc=1,y] of cfg.scatter||[])scatter(objects,kind,o,pts,sc,y);
 const u=s.render({objects,cam:{aperture:.07,...cfg.cam},key:{dir:[-.66,.64,.4],color:[1.3,1.18,1.0],soft:.14,...cfg.key},sky:[.29,.32,.38],bounce:[.2,.14,.09],floor:{y:0,color:cfg.bg},bg:cfg.bg,bounds:cfg.bounds||9,center:[0,1,0],exposure:cfg.exposure||1.0,vignette:cfg.vignette??.5},cfg.N||40);s.free();return u}
async function shotSprite(kind,o,sc,rot,sd,size,N,blur){const s=studio(size,size);const sc_=spriteScene(kind,o,sc,rot,sd);const u=s.render(sc_,N);s.free();return u}
