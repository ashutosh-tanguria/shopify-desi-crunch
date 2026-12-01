import base64,sys,random,math
from render import R
from catalog import *
OUT=(Path(__file__).resolve().parents[1]/'rendered')
I={p['handle']:p for p in items()}
r=R();r.fonts(FONTS)
def food(h):return 'data:image/webp;base64,'+base64.b64encode((OUT/f'{h}-food.webp').read_bytes()).decode()
def pk(h,**k):return {'p':I[h],'food':food(h),**k}
def ring(seed,n,xr,zr,avoid=0):
    rn=random.Random(seed);return [[rn.uniform(*xr),rn.uniform(*zr)] for _ in range(n)]
def still(name,cfg,q=82):
    only=sys.argv[1:]
    if only and name not in only:return
    r.shot("(c)=>shotStill(c)",cfg,OUT/f'{name}.webp',quality=q)
def category(name,bg,bowlcol,inner,fill,a,b,scat):
    still(f'cat-{name}',dict(w=1500,h=1150,bg=bg,seed=len(name)*7,
      packs=[pk(a,pos=[-2.15,0,-1.7],yaw=.2),pk(b,pos=[1.15,0,-2.6],yaw=-.16)],
      bowls=[dict(pos=[.75,0,.9],sc=1.18,col=bowlcol,inner=inner,fill=fill)],scatter=scat,
      cam=dict(eye=[0,8.6,17.2],at=[0,1.75,-.5],fov=.4),N=36))
front=ring(1,9,(-4.4,-1.2),(.6,3.4));right=ring(2,5,(3.2,4.6),(1,3.2))
category('makhana','#9C3B1C','#24493B','#2F5A49',[['makhana',{'dust':'#B72408','L':5},85]],'peri-peri-makhana','mint-masala-makhana',[['makhana',{'dust':'#B72408','L':5},front,.95],['chilli',{},[[-3.4,2.4],[3.7,1.6]],1]])
category('namkeen','#A96F0C','#3A1E12','#4A2818',[['sevThin',{},120],['peanut',{},40],['poha',{},55],['curry',{},9]],'chana-jor-garam','bombay-chivda',[['peanut',{},front,.9],['curry',{},right,1],['chilli',{},[[-3.0,2.7]],1]])
category('millet','#8E3410','#E6DAC0','#EFE5D0',[['millet',{},55,.7],['puff',{},14,.7]],'jowar-masala-puffs','ragi-chilli-chips',[['millet',{},front[:4],.7],['chilli',{},[[3.6,1.9],[-3.9,3]],1]])
category('bars','#8A6245','#E8DEC9','#EFE7D6',[['choc',{},34],['almond',{},34],['cashew',{},12,.8]],'choco-almond-bar','coffee-cashew-bar',[['bar',{},[[-2.9,1.5],[-2.2,3.0]],1],['bean',{},front,1],['almond',{},right,1]])
category('trail','#2B4D3C','#B36A3C','#C27A4A',[['cashew',{},34],['almond',{},40],['raisin',{},30],['pumpkin',{},40]],'masala-cashews','nutty-delight-trail-mix',[['cashew',{},front[:5],1],['almond',{},front[5:],1],['cranberry',{},right,1]])
category('sweets','#7E1F2A','#C99532','#D9A845',[['laddoo',{},9,.72],['pumpkin',{},14]],'besan-laddoo','til-gur-bites',[['laddoo',{},[[-2.9,1.9]],.8],['nariyal',{},[[-1.5,2.9]],.8],['cardamom',{},front,1]])
category('breakfast','#5E7F90','#F1ECE0','#F7F3EA',[['cluster',{},48],['oat',{},60],['almond',{},14],['cranberry',{},16]],'cardamom-oat-granola','fruit-nut-porridge',[['oat',{},front,1],['raisin',{},right,1],['almond',{},front[:3],1]])
still('cat-gifts',dict(w=1500,h=1150,bg='#4E121C',seed=8,packs=[pk('the-grand-desi-hamper',pos=[-1.4,0,-1.2],yaw=-.38),pk('the-chai-club-hamper',pos=[2.2,0,1.5],yaw=.42,sc=.72)],
  bowls=[],scatter=[['laddoo',{},[[-3.6,2.6],[-2.2,3.2],[-3.0,1.6]],.68],['cashew',{},ring(3,10,(-1.4,1),(2.2,3.8)),1],['cranberry',{},ring(4,8,(-1,1.6),(2,3.9)),1]],cam=dict(eye=[0,9.4,16.4],at=[0,.9,.2],fov=.4),N=36))
still('scene-chai',dict(w=2000,h=1150,bg='#123127',seed=21,
  packs=[pk('the-chai-club-hamper',pos=[3.7,0,-1.7],yaw=-.5),pk('bombay-chivda',pos=[.1,0,-2.9],yaw=.12)],
  bowls=[dict(pos=[2.1,0,1.2],sc=1.05,col='#C9A45A',inner='#D6B56E',fill=[['sevThin',{},110],['peanut',{},36],['poha',{},50],['curry',{},8]])],
  kulhads=[dict(pos=[-1.35,0,.7],sc=1.15),dict(pos=[-3.3,0,-1.2],sc=1.05)],
  scatter=[['cardamom',{},ring(5,9,(-3.8,.2),(2.0,3.4)),1],['peanut',{},ring(6,7,(.2,4.4),(2.6,3.8)),.9],['tilball',{},[[5.0,1.6],[4.3,2.7]],.8],['curry',{},ring(7,5,(-5,4),(2.2,3.6)),1]],
  cam=dict(eye=[0,8.2,18.5],at=[0,1.35,-.4],fov=.36),N=48),q=84)
still('scene-subscribe',dict(w=1400,h=1400,bg='#C8481A',seed=31,
  packs=[pk('jowar-masala-puffs',pos=[-2.25,0,-.9],yaw=.28),pk('himalayan-salt-makhana',pos=[2.2,0,-1.2],yaw=-.3),pk('salted-almonds',pos=[0,1.15,.2],yaw=-.04)],
  plinths=[dict(pos=[0,0,.2],w=3.5,h=1.15,d=1.9,col='#D9602B')],
  scatter=[['makhana',{},ring(8,7,(-3.6,3.6),(1.8,3.6)),.9],['almond',{},ring(9,8,(-3,3),(2,3.8)),1],['puff',{},[[-3.2,2.2]],.8]],
  cam=dict(eye=[0,7.4,19.4],at=[0,2.35,0],fov=.36),N=40))
still('scene-pantry',dict(w=2000,h=1150,bg='#D8CDB8',seed=41,vignette=.25,
  packs=[pk('mint-masala-makhana',pos=[-6.1,0,-1.2],yaw=.34,sc=.95),pk('khatta-meetha',pos=[-3.0,0,-2.1],yaw=.16),pk('peri-peri-makhana',pos=[.1,0,-1.2],yaw=-.02,sc=1.06),pk('besan-laddoo',pos=[3.25,0,-2.1],yaw=-.18),pk('cardamom-oat-granola',pos=[6.15,0,-1.2],yaw=-.34,sc=.95)],
  scatter=[['makhana',{'dust':'#B72408'},ring(10,10,(-2,2),(1.2,2.8)),.9],['mint',{},ring(11,4,(-7,-4),(1,2.6)),1],['cashew',{},ring(12,6,(-4.6,-2),(1.4,3)),1],['laddoo',{},[[3.4,1.2],[4.6,2.2]],.62],['almond',{},ring(13,8,(4,7.4),(1.2,3)),1],['chilli',{},[[2.1,2.3],[-6.4,2.8]],1]],
  cam=dict(eye=[0,7.6,24],at=[0,1.9,-.6],fov=.37),bounds=11,exposure=.98,N=40))
SPRITES={'sp-mk-peri':('makhana',{'dust':'#B72408','heavy':.1,'dust2':'#E8821A','L':6}),'sp-mk-mint':('makhana',{'dust':'#5C7A1E','heavy':.07,'dust2':'#2F4A0E','L':6}),'sp-mk-salt':('makhana',{'L':6}),'sp-chilli':('chilli',{}),'sp-curry':('curry',{}),'sp-mint':('mint',{}),'sp-chana':('chana',{}),'sp-cashew':('cashew',{'dust':'#B02A08','heavy':.08}),'sp-almond':('almond',{}),'sp-laddoo':('laddoo',{}),'sp-cardamom':('cardamom',{}),'sp-peanut':('peanut',{}),'sp-pumpkin':('pumpkin',{})}
for i,(n,(k,o)) in enumerate(SPRITES.items()):
    if sys.argv[1:] and n not in sys.argv[1:]:continue
    rot={'sp-chilli':[1.25,-.5,.2],'sp-curry':[1.15,.5,.3],'sp-mint':[1.1,-.6,-.2],'sp-cashew':[.95,.4,.3],'sp-almond':[.9,-.5,.35]}.get(n,[.55,.7+i,.25])
    sc={'sp-chilli':.42,'sp-curry':.82,'sp-mint':.84,'sp-cashew':.8,'sp-almond':.78,'sp-pumpkin':1.0,'sp-peanut':.76,'sp-cardamom':.66}.get(n,1.0)
    r.shot("([k,o,s,rt,sd])=>shotSprite(k,o,s,rt,sd,520,36)",[k,o,sc,rot,i+3],OUT/f'{n}.webp',quality=86)
print('DONE')
