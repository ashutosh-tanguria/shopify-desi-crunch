const ST={};const studio=(w,h)=>{const k=w+'x'+h;return ST[k]??=new Studio(w,h)};
const toTex=(s,canvas)=>s.texture(canvas);
async function shotPile(handle,bg,size,N){const s=studio(size,size);const u=s.render(pileScene(handle,bg),N);s.free();return u}
async function shotPack(p,foodURL,view,N){const s=studio(900,1200);const food=await loadImg(foodURL);const flow=p.category==='bars';let scene,tex=[];
 if(p.category==='gifts'){const lid=s.texture(lidLabel(p,food));tex=[lid];scene=boxScene(lid);scene.cam.eye=[0,8.6,13.2];scene.cam.at=[0,.62,0];scene.cam.fov=.468}
 else{const f=s.texture(flow?flowLabel(p,food):frontLabel(p,food)),b=s.texture(backLabel(p,flow));tex=[f,b];scene=packScene(f,b,{flow,view});if(flow){scene.cam.fov=.44;scene.cam.at=[0,2.3,0]}}
 const u=s.render(scene,N);tex.forEach(t=>s.g.deleteTexture(t));return u}
