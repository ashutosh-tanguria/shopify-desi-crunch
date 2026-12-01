import sys,json,base64,io,time,os
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
S=Path(__file__).resolve().parent
class R:
    def __init__(s):
        s.p=sync_playwright().start()
        s.b=s.p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        s.pg=s.b.new_page()
        s.pg.on('console',lambda m:print('js:',m.text))
        s.pg.set_content('<!doctype html><body></body>')
        for f in ['engine.js','geometry.js','scenes.js','labels.js','shots.js','campaign.js']:
            if (S/f).exists(): s.pg.add_script_tag(content=(S/f).read_text())
        s.pg.set_default_timeout(0)
    def fonts(s,fonts):
        for fam,path,weight in fonts:
            d=base64.b64encode(Path(path).read_bytes()).decode()
            s.pg.evaluate("""async([f,d,w])=>{const ff=new FontFace(f,`url(data:font/ttf;base64,${d})`,{weight:w});await ff.load();document.fonts.add(ff)}""",[fam,d,weight])
    def shot(s,js,arg,out,quality=86):
        t=time.time()
        url=s.pg.evaluate(js,arg)
        im=Image.open(io.BytesIO(base64.b64decode(url.split(',',1)[1])))
        out=Path(out);out.parent.mkdir(parents=True,exist_ok=True)
        if out.suffix=='.png': im.save(out)
        else:
            if im.mode=='RGBA' and im.getextrema()[3][0]==255: im=im.convert('RGB')
            im.save(out,quality=quality,method=5)
        print(out.name,f'{time.time()-t:.1f}s',flush=True)
