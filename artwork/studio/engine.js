// DESI CRUNCH still-life renderer: progressive WebGL2 accumulation (soft shadows, AO, DOF, AA).
const V={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(...a),norm:a=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
const M={id:()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o},
t:(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1],s:(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1],
rx:a=>[1,0,0,0,0,Math.cos(a),Math.sin(a),0,0,-Math.sin(a),Math.cos(a),0,0,0,0,1],ry:a=>[Math.cos(a),0,-Math.sin(a),0,0,1,0,0,Math.sin(a),0,Math.cos(a),0,0,0,0,1],rz:a=>[Math.cos(a),Math.sin(a),0,0,-Math.sin(a),Math.cos(a),0,0,0,0,1,0,0,0,0,1],
trs(p=[0,0,0],r=[0,0,0],s=1){const S=Array.isArray(s)?s:[s,s,s];return [M.t(...p),M.ry(r[1]),M.rx(r[0]),M.rz(r[2]),M.s(...S)].reduce(M.mul)},
persp(fov,asp,n,f){const t=1/Math.tan(fov/2);return [t/asp,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]},
ortho(h,n,f){return [1/h,0,0,0,0,1/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]},
look(e,c,up){const z=V.norm(V.sub(e,c)),x=V.norm(V.cross(up,z)),y=V.cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,e),-V.dot(y,e),-V.dot(z,e),1]}};
const lin=h=>{const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255].map(v=>Math.pow(v/255,2.2))};

const VS=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 c;layout(location=3) in vec2 uv;
uniform mat4 uM,uVP,uL1,uL2;uniform mat3 uN;out vec3 vP,vN,vC;out vec2 vU;out vec4 s1,s2;
void main(){vec4 w=uM*vec4(p,1.);vP=w.xyz;vN=uN*n;vC=c;vU=uv;s1=uL1*vec4(w.xyz+normalize(vN)*.012,1.);s2=uL2*vec4(w.xyz+normalize(vN)*.025,1.);gl_Position=uVP*w;}`;
const FS=`#version 300 es
precision highp float;in vec3 vP,vN,vC;in vec2 vU;in vec4 s1,s2;out vec4 o;
uniform sampler2D uT,uS1,uS2;uniform int uUseT,uFloor,uCatch,uSSS;uniform vec3 uKeyD,uKeyC,uSkyD,uSkyC,uCam,uTint,uBg,uBounce;uniform float uRough,uSpec,uMetal;
float sh(sampler2D m,vec4 s,float bias){vec3 q=s.xyz/s.w*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;vec2 px=vec2(1./1536.);vec2 f=fract(q.xy*1536.-.5);vec2 b=(floor(q.xy*1536.-.5)+.5)*px;float a=step(q.z-bias,texture(m,b).r),c=step(q.z-bias,texture(m,b+vec2(px.x,0)).r),d=step(q.z-bias,texture(m,b+vec2(0,px.y)).r),e=step(q.z-bias,texture(m,b+px).r);return mix(mix(a,c,f.x),mix(d,e,f.x),f.y);}
float box(vec3 r,vec3 d,float w,float h){vec3 x=normalize(cross(vec3(0,1,0),d)),y=cross(d,x);float k=dot(r,d);if(k<=0.)return 0.;vec2 q=vec2(dot(r,x),dot(r,y))/k;return smoothstep(w,w*.35,abs(q.x))*smoothstep(h,h*.55,abs(q.y));}
void main(){
 vec3 N=normalize(vN);vec3 Vd=normalize(uCam-vP);if(!gl_FrontFacing)N=-N;
 float k=sh(uS1,s1,.0016),a=sh(uS2,s2,.0035);
 if(uFloor==1&&uCatch==1){float lit=dot(uKeyC,vec3(.333))*max(uKeyD.y,0.)*k+.55*a*max(uSkyD.y,0.)*2.;float full=dot(uKeyC,vec3(.333))*max(uKeyD.y,0.)+.55*max(uSkyD.y,0.)*2.;float al=clamp((1.-lit/max(full,.001))*.62,0.,1.);float d=length(vP.xz);al*=smoothstep(7.,2.5,d);o=vec4(0,0,0,al);return;}
 vec3 base=vC*uTint;if(uUseT==1){vec4 t=texture(uT,vU);base=pow(t.rgb,vec3(2.2))*uTint;}
 float ndl=dot(N,uKeyD);float diff=uSSS==1?clamp((ndl+.35)/1.35,0.,1.):max(ndl,0.);
 float ks=uSSS==1?mix(.28,1.,k):k;
 vec3 col=base*uKeyC*diff*ks;
 col+=base*uSkyC*max(dot(N,uSkyD),0.)*2.*a;
 col+=base*uBounce*(.5-.5*N.y)*mix(.4,1.,a);
 col+=base*uSkyC*.12;
 vec3 H=normalize(uKeyD+Vd);float al=uRough*uRough;float nh=max(dot(N,H),0.);float dnm=nh*nh*(al*al-1.)+1.;float D=al*al/(3.14159*dnm*dnm);
 float F=.04+.96*pow(1.-max(dot(H,Vd),0.),5.);
 col+=uKeyC*min(D*F*.25,6.)*max(ndl,0.)*k*uSpec;
 vec3 R=reflect(-Vd,N);float soft=uRough*.5;
 float env=box(R,normalize(vec3(-.75,.35,.55)),.22+soft,1.1+soft)*1.5+box(R,normalize(vec3(.9,.25,.2)),.12+soft,.9+soft)*.8+box(R,normalize(vec3(0.,.95,.25)),.7+soft,.4+soft)*.6+(.08+.1*max(R.y,0.));
 float Fe=.04+.96*pow(1.-max(dot(N,Vd),0.),5.)*(1.-uRough*.75);
 vec3 sc=mix(vec3(1),base*6.,uMetal);
 col+=sc*env*mix(Fe,.5,uMetal)*uSpec*mix(.5,1.,a)*(1.-uRough*.55);
 if(uFloor==1){float d=length(vP.xz-vec2(-1.2,-.6));col=mix(col,col*.78,smoothstep(2.,11.,d));}
 o=vec4(col,1.);}`;
const DVS=`#version 300 es
layout(location=0) in vec3 p;uniform mat4 uM,uVP;void main(){gl_Position=uVP*uM*vec4(p,1.);}`;
const DFS=`#version 300 es
precision highp float;void main(){}`;
const QVS=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const QFS=`#version 300 es
precision highp float;uniform sampler2D uA;uniform float uN,uExp,uGrain,uVig;uniform vec2 uRes;uniform int uOpaque;uniform vec3 uBg;out vec4 o;
vec3 tm(vec3 c){c*=uExp;vec3 h=.76+(1.-.76)*(1.-exp(-(c-.76)/.24));return mix(c,h,step(.76,c));}
float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec4 s=texelFetch(uA,ivec2(gl_FragCoord.xy),0)/uN;float al=clamp(s.a,0.,1.);vec3 c;
 if(uOpaque==1){c=s.rgb+uBg*(1.-al);al=1.;}else c=al>0.?s.rgb/al:vec3(0);
 c=pow(clamp(tm(c),0.,1.),vec3(1./2.2));vec2 q=gl_FragCoord.xy/uRes-.5;if(uOpaque==1){c*=1.-uVig*dot(q,q);c+=(hs(gl_FragCoord.xy)-.5)*uGrain;}
 o=vec4(c*al,al);}`;

class Studio{
 constructor(w,h){this.cv=document.createElement('canvas');this.cv.width=w;this.cv.height=h;this.w=w;this.h=h;const g=this.g=this.cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});g.getExtension('EXT_color_buffer_float');g.getExtension('EXT_float_blend');
  this.p=this.prog(VS,FS);this.dp=this.prog(DVS,DFS);this.qp=this.prog(QVS,QFS);
  const tex=(W,H,i,f,t)=>{const x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x);g.texImage2D(g.TEXTURE_2D,0,i,W,H,0,f,t,null);for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);return x};
  this.sm=[0,1].map(()=>{const t=tex(1536,1536,g.DEPTH_COMPONENT24,g.DEPTH_COMPONENT,g.UNSIGNED_INT),f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,t,0);return{t,f}});
  this.at=tex(w,h,g.RGBA16F,g.RGBA,g.HALF_FLOAT);this.rt=tex(w,h,g.RGBA16F,g.RGBA,g.HALF_FLOAT);
  const fb=t=>{const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);return f};
  this.af=fb(this.at);this.sf=fb(this.rt);const d=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,d);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,d);
  this.white=this.texture(null);this.meshes=new Map();}
 prog(v,f){const g=this.g,p=g.createProgram();for(const [t,s] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(x));g.attachShader(p,x)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));p.u={};return p}
 u(p,n){return p.u[n]??=this.g.getUniformLocation(p,n)}
 texture(src){const g=this.g,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);if(src){g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src);g.generateMipmap(g.TEXTURE_2D);const e=g.getExtension('EXT_texture_filter_anisotropic');if(e)g.texParameterf(g.TEXTURE_2D,e.TEXTURE_MAX_ANISOTROPY_EXT,8);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)}else g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);return t}
 upload(m){let r=this.meshes.get(m);if(r)return r;const g=this.g,vao=g.createVertexArray();g.bindVertexArray(vao);const bufs=[];[[m.p,3],[m.n,3],[m.c,3],[m.uv,2]].forEach(([d,s],i)=>{const b=g.createBuffer();bufs.push(b);g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array(d),g.STATIC_DRAW);g.enableVertexAttribArray(i);g.vertexAttribPointer(i,s,g.FLOAT,false,0,0)});const ib=g.createBuffer();bufs.push(ib);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint32Array(m.i),g.STATIC_DRAW);r={vao,n:m.i.length,bufs};this.meshes.set(m,r);return r}
 free(){const g=this.g;for(const r of this.meshes.values()){g.deleteVertexArray(r.vao);r.bufs.forEach(b=>g.deleteBuffer(b))}this.meshes.clear()}
 // scene: {objects:[{mesh,m,mat}],cam:{eye,at,fov,aperture},key:{dir,color,soft},sky,bg(hex|null),floor:{y,color}|null}
 render(sc,N=40){const g=this.g,w=this.w,h=this.h;const objs=[...sc.objects];if(sc.floor){const s=40,y=sc.floor.y||0;objs.push({mesh:{p:[-s,y,-s,s,y,-s,s,y,s,-s,y,s],n:[0,1,0,0,1,0,0,1,0,0,1,0],c:new Array(4).fill(lin(sc.floor.color||'#888888')).flat(),uv:[0,0,1,0,1,1,0,1],i:[0,2,1,0,3,2]},m:M.id(),mat:{rough:.95,spec:.05},floor:1})}
  const R=sc.bounds||3.6,center=sc.center||[0,0,0];const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
  const kd=V.norm(sc.key.dir),kx=V.norm(V.cross([0,1,0],kd)),ky=V.cross(kd,kx);const fwd=V.norm(V.sub(sc.cam.at,sc.cam.eye)),cx=V.norm(V.cross(fwd,sc.cam.up||[0,1,0])),cy=V.cross(cx,fwd);const dist=V.len(V.sub(sc.cam.at,sc.cam.eye));
  g.bindFramebuffer(g.FRAMEBUFFER,this.af);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);
  for(let s=0;s<N;s++){const j=i=>halton(s+1,i);
   const r=Math.sqrt(j(2))*(sc.key.soft??.16),th=j(3)*6.2832;const L1=V.norm(V.add(kd,V.add(V.mul(kx,r*Math.cos(th)),V.mul(ky,r*Math.sin(th)))));
   const z=.2+.8*j(5),ph=j(7)*6.2832,sr=Math.sqrt(1-z*z);const L2=[sr*Math.cos(ph),z,sr*Math.sin(ph)];
   const lm=[L1,L2].map(L=>M.mul(M.ortho(R,.1,40),M.look(V.add(center,V.mul(L,18)),center,Math.abs(L[1])>.98?[1,0,0]:[0,1,0])));
   g.enable(g.DEPTH_TEST);g.disable(g.BLEND);g.useProgram(this.dp);
   lm.forEach((m,li)=>{g.bindFramebuffer(g.FRAMEBUFFER,this.sm[li].f);g.viewport(0,0,1536,1536);g.clear(g.DEPTH_BUFFER_BIT);g.uniformMatrix4fv(this.u(this.dp,'uVP'),false,m);for(const o of objs){if(o.floor||o.noShadow)continue;const q=this.upload(o.mesh);g.bindVertexArray(q.vao);g.uniformMatrix4fv(this.u(this.dp,'uM'),false,o.m);g.drawElements(g.TRIANGLES,q.n,g.UNSIGNED_INT,0)}});
   const ar=(sc.cam.aperture||0)*Math.sqrt(j(11)),at=j(13)*6.2832;const eye=V.add(sc.cam.eye,V.add(V.mul(cx,ar*Math.cos(at)),V.mul(cy,ar*Math.sin(at))));
   const P=M.persp(sc.cam.fov,w/h,.2,120);P[8]+=(j(17)-.5)*2/w;P[9]+=(j(19)-.5)*2/h;const VP=M.mul(P,M.look(eye,sc.cam.at,cy));
   g.bindFramebuffer(g.FRAMEBUFFER,this.sf);g.viewport(0,0,w,h);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);const p=this.p;g.useProgram(p);
   g.uniformMatrix4fv(this.u(p,'uVP'),false,VP);g.uniformMatrix4fv(this.u(p,'uL1'),false,lm[0]);g.uniformMatrix4fv(this.u(p,'uL2'),false,lm[1]);
   g.uniform3fv(this.u(p,'uKeyD'),L1);g.uniform3fv(this.u(p,'uSkyD'),L2);g.uniform3fv(this.u(p,'uKeyC'),sc.key.color||[2.1,1.98,1.82]);g.uniform3fv(this.u(p,'uSkyC'),sc.sky||[.62,.65,.7]);g.uniform3fv(this.u(p,'uCam'),eye);g.uniform3fv(this.u(p,'uBounce'),sc.bounce||[.22,.19,.16]);g.uniform1i(this.u(p,'uCatch'),sc.bg?0:1);
   g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.sm[0].t);g.uniform1i(this.u(p,'uS1'),1);g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,this.sm[1].t);g.uniform1i(this.u(p,'uS2'),2);g.uniform1i(this.u(p,'uT'),0);
   for(const o of objs){const q=this.upload(o.mesh),m=o.m,mt=o.mat||{};g.bindVertexArray(q.vao);g.uniformMatrix4fv(this.u(p,'uM'),false,m);
    const a=[m[0],m[1],m[2]],b=[m[4],m[5],m[6]],c=[m[8],m[9],m[10]];const nm=[a,b,c].map(v=>V.mul(v,1/V.dot(v,v)));g.uniformMatrix3fv(this.u(p,'uN'),false,nm.flat());
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,mt.tex||this.white);g.uniform1i(this.u(p,'uUseT'),mt.tex?1:0);g.uniform3fv(this.u(p,'uTint'),mt.tint||[1,1,1]);g.uniform1f(this.u(p,'uRough'),mt.rough??.7);g.uniform1f(this.u(p,'uSpec'),mt.spec??.5);g.uniform1f(this.u(p,'uMetal'),mt.metal||0);g.uniform1i(this.u(p,'uSSS'),mt.sss?1:0);g.uniform1i(this.u(p,'uFloor'),o.floor?1:0);g.drawElements(g.TRIANGLES,q.n,g.UNSIGNED_INT,0)}
   g.bindFramebuffer(g.FRAMEBUFFER,this.af);g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.useProgram(this.qp);this.quad(this.rt,1,1,true);if(s%8===7)g.finish();
  }
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,w,h);g.disable(g.BLEND);g.useProgram(this.copy??=this.prog(QVS,QFS));this.final(sc,N);return this.cv.toDataURL('image/png')}
 quad(t){const g=this.g;const p=this.add??=this.prog(QVS,`#version 300 es
precision highp float;uniform sampler2D uA;out vec4 o;void main(){o=texelFetch(uA,ivec2(gl_FragCoord.xy),0);}`);g.useProgram(p);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,t);g.uniform1i(this.u(p,'uA'),0);g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3)}
 final(sc,N){const g=this.g,p=this.qp;g.useProgram(p);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.at);g.uniform1i(this.u(p,'uA'),0);g.uniform1f(this.u(p,'uN'),N);g.uniform1f(this.u(p,'uExp'),sc.exposure||1);g.uniform1f(this.u(p,'uGrain'),sc.grain??.018);g.uniform1f(this.u(p,'uVig'),sc.vignette??.28);g.uniform2f(this.u(p,'uRes'),this.w,this.h);g.uniform1i(this.u(p,'uOpaque'),sc.bg?1:0);g.uniform3fv(this.u(p,'uBg'),sc.bg?lin(sc.bg):[0,0,0]);g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3)}
}
