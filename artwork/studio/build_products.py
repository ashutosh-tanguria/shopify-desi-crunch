import base64,sys
from render import R
from catalog import *
OUT=(Path(__file__).resolve().parents[1]/'rendered');OUT.mkdir(exist_ok=True)
r=R();r.fonts(FONTS)
only=sys.argv[1:]
for p in items():
    h=p['handle']
    if only and h not in only: continue
    food=OUT/f'{h}-food.webp'
    if not food.exists() or only:
        r.shot("([h,bg])=>shotPile(h,bg,900,28)",[h,p['backdrop']],food,quality=80)
    u='data:image/webp;base64,'+base64.b64encode(food.read_bytes()).decode()
    r.shot("([p,u])=>shotPack(p,u,'front',40)",[p,u],OUT/f'{h}.webp',quality=84)
    if p['category']!='gifts':
        r.shot("([p,u])=>shotPack(p,u,'back',22)",[p,u],OUT/f'{h}-back.webp',quality=76)
print('DONE')
