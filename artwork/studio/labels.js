// Packaging design system: one grid, 30 flavour colours, jharokha window.
const ink=h=>{const [r,g,b]=lin(h);return .2126*r+.7152*g+.0722*b>.27?'#1B120D':'#F7F0E3'};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
const loadImg=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
function fit(x,text,maxW,maxS,fam='BS'){let s=maxS;x.font=`700 ${s}px ${fam}`;const w=x.measureText(text).width;if(w>maxW)s*=maxW/w;return Math.floor(s)}
function tracked(x,text,cx,y,sp){const ch=[...text],ws=ch.map(c=>x.measureText(c).width),total=ws.reduce((a,b)=>a+b,0)+sp*(ch.length-1);let px=cx-total/2;const al=x.textAlign;x.textAlign='left';ch.forEach((c,i)=>{x.fillText(c,px,y);px+=ws[i]+sp});x.textAlign=al}
function frontLabel(p,food){const W=1024,H=1451,[c,x]=mk(W,H),I=ink(p.color);x.fillStyle=p.color;x.fillRect(0,0,W,H);x.fillStyle=I;x.textAlign='center';x.textBaseline='alphabetic';
 x.globalAlpha=.35;x.fillRect(0,128,W,2);x.globalAlpha=1;
 x.font='700 58px BS';tracked(x,'DESI CRUNCH',W/2,212,9);x.font='500 25px IS';x.textAlign='left';x.fillText('No. '+String(p.id).padStart(2,'0'),82,208);x.textAlign='right';x.fillText(p.weight+' g',W-82,208);x.textAlign='center';
 x.globalAlpha=.5;x.fillRect(82,250,W-164,2);x.globalAlpha=1;
 const lines=p.lines;const sizes=lines.map(l=>fit(x,l,856,lines.length>1?238:300));const cap=Math.min(...sizes,lines.length>2?196:238)*1.0;let y=272;const sz=lines.map((l,i)=>Math.min(sizes[i],lines.length>1?250:300));
 const total=sz.reduce((a,s)=>a+s*.86,0);const sc=Math.min(1,430/total);lines.forEach((l,i)=>{const s=sz[i]*sc;y+=s*.84;x.font=`700 ${s}px BS`;x.fillText(l,W/2,y);y+=s*.035});
 y=Math.max(y+58,700);x.font='500 41px IS';x.fillText(p.sub,W/2,y);
 x.font='500 70px DV';x.fillText(p.hindi,W/2,y+108);
 const top=y+160,wx=112,ww=W-224,r=ww/2;x.save();x.beginPath();x.moveTo(wx,H);x.lineTo(wx,top+r*.78);x.bezierCurveTo(wx,top+r*.2,W/2-r*.45,top+r*.16,W/2,top);x.bezierCurveTo(W/2+r*.45,top+r*.16,wx+ww,top+r*.2,wx+ww,top+r*.78);x.lineTo(wx+ww,H);x.closePath();x.clip();
 const fh=H-top,side=Math.max(ww,fh)*1.04;x.drawImage(food,food.width*.08,food.height*.08,food.width*.84,food.height*.84,W/2-side/2,top,side,side);x.restore();
 x.fillStyle=p.color;x.beginPath();x.roundRect(W/2-250,1292,500,70,35);x.fill();x.fillStyle=I;x.font='600 25px IS';tracked(x,p.flavour.toUpperCase(),W/2,1336,5);return c}
function flowLabel(p,food){const W=660,H=1536,[c,x]=mk(W,H),I=ink(p.color);x.fillStyle=p.color;x.fillRect(0,0,W,H);x.save();x.translate(W,0);x.rotate(Math.PI/2);// L = 1536 long, S = 660 short
 const L=H,S=W;x.save();x.beginPath();x.moveTo(L-150,0);x.lineTo(L-620,0);x.bezierCurveTo(L-760,S*.3,L-760,S*.7,L-620,S);x.lineTo(L-150,S);x.closePath();x.clip();x.drawImage(food,80,80,food.width-160,food.height-160,L-780,-40,760,760);x.restore();
 x.fillStyle=I;x.textAlign='left';x.font='700 44px BS';x.fillText('DESI CRUNCH',200,150);x.font='500 24px IS';x.fillText('No. '+String(p.id).padStart(2,'0')+'   ·   '+p.weight+' g',200,190);
 let y=215;for(const l of p.lines){const s=fit(x,l,560,150);y+=s*.87;x.font=`700 ${s}px BS`;x.fillText(l,196,y);y+=6}
 x.font='500 36px IS';x.fillText(p.sub,200,y+55);x.font='500 42px DV';x.fillText(p.hindi,200,y+118);x.restore();return c}
function backLabel(p,flow){const W=flow?660:1024,H=flow?1536:1451,[c,x]=mk(W,H),I=ink(p.color);x.fillStyle=p.color;x.fillRect(0,0,W,H);const m=flow?64:100,pw=W-m*2,top=flow?220:190,ph=H-top-(flow?210:170);x.fillStyle='#F7F2E8';x.fillRect(m,top,pw,ph);x.fillStyle='#1B120D';x.textAlign='left';const px=m+36,iw=pw-72;let y=top+78;
 const wrap=(t,s,lh)=>{x.font=`500 ${s}px IS`;let line='';for(const w of t.split(' ')){if(x.measureText(line+w).width>iw&&line){x.fillText(line,px,y);y+=lh;line=''}line+=w+' '}x.fillText(line,px,y);y+=lh};
 x.font=`700 ${flow?56:68}px BS`;x.fillText(p.title.toUpperCase(),px,y,iw);y+=52;x.font='700 24px IS';x.fillText('INGREDIENTS',px,y);y+=38;wrap(p.ingredients+'.',flow?24:30,flow?32:40);y+=24;
 x.fillRect(px,y,iw,5);y+=44;x.font='700 24px IS';x.fillText('NUTRITION (SAMPLE VALUES)',px,y);y+=22;
 for(const [k,v] of Object.entries(p.nutrition.per100g)){y+=18;x.fillRect(px,y,iw,1.5);y+=34;x.font=`500 ${flow?23:27}px IS`;x.textAlign='left';x.fillText(k,px,y);x.textAlign='right';x.fillText(String(v),px+iw,y);x.textAlign='left'}
 y+=62;wrap('Concept packaging. Not for sale. Verify ingredients, nutrition and licences before any real use.',flow?21:24,32);
 x.fillStyle=I;x.textAlign='center';x.font='700 40px BS';tracked(x,'DESI CRUNCH',W/2,H-(flow?140:90),7);return c}
function lidLabel(p,food){const W=1100,H=888,[c,x]=mk(W,H),I=ink(p.color);x.fillStyle=p.color;x.fillRect(0,0,W,H);x.strokeStyle='#D8A33C';x.lineWidth=5;x.strokeRect(46,46,W-92,H-92);x.fillStyle=I;x.textAlign='left';x.font='700 52px BS';x.fillText('DESI CRUNCH',100,150);x.font='500 25px IS';x.fillText('No. '+String(p.id).padStart(2,'0')+'  ·  '+p.weight+' g',100,192);
 let y=240;for(const l of p.lines){const s=fit(x,l,580,215);y+=s*.86;x.font=`700 ${s}px BS`;x.fillText(l,96,y);y+=5}x.font='500 36px IS';x.fillText(p.sub,100,760);x.font='500 62px DV';x.fillStyle='#E9B955';x.fillText(p.hindi,100,820-6);
 x.save();x.beginPath();x.arc(850,440,158,0,7);x.clip();x.drawImage(food,100,100,food.width-200,food.height-200,692,282,316,316);x.restore();return c}
