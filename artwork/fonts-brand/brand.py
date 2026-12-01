from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.pens.svgPathPen import SVGPathPen
from pathlib import Path
import shutil
import os
FD=Path(os.environ.get('DC_FONT_DIR','ttf'))
latin=list(range(0x20,0x7f))+list(range(0xa0,0x180))+[0x2013,0x2014,0x2018,0x2019,0x201c,0x201d,0x2022,0x2026,0x2116,0x2122,0x2190,0x2192,0x2197,0x2212,0x20b9,0x00d7]
deva=list(range(0x900,0x980))+[0x20b9,0x200c,0x200d,0x25cc,0x20]
for src,out,cps in [(FD/'BigShoulders-Bold.ttf','dc-display.woff',latin),(FD/'InstrumentSans-Regular.ttf','dc-sans.woff',latin),(FD/'InstrumentSans-Bold.ttf','dc-sans-bold.woff',latin),(FD/'Poppins-Medium.ttf','dc-deva.woff',deva)]:
    o=subset.Options();o.layout_features=['*'];o.flavor='woff';o.name_IDs=['*']
    f=TTFont(src);s=subset.Subsetter(o);s.populate(unicodes=cps);s.subset(f);f.flavor='woff';f.save(out);print(out,Path(out).stat().st_size)
for n in ['BigShoulders','InstrumentSans']:shutil.copy(FD/f'{n}-OFL.txt',f'OFL-{n}.txt')
Path('OFL-Poppins.txt').write_text('Poppins (c) 2014-2020 Indian Type Foundry (info@indiantypefoundry.com).\nLicensed under the SIL Open Font License, Version 1.1.\n\n'+(FD/'OFL.txt').read_text().split('\n',2)[2])
f=TTFont(FD/'BigShoulders-Bold.ttf');gs=f.getGlyphSet();cm=f.getBestCmap();upm=f['head'].unitsPerEm;cap=f['OS/2'].sCapHeight
def word(t,track):
    x=0;d=[]
    for ch in t:
        g=cm[ord(ch)];p=SVGPathPen(gs);gs[g].draw(p);d.append(f'<path transform="translate({x} {cap}) scale(1 -1)" d="{p.getCommands()}"/>');x+=gs[g].width+track
    return ''.join(d),x-track
d,w=word('DESI CRUNCH',int(upm*.035))
Path('logo.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {cap}" width="{round(w/cap*40)}" height="40" fill="#15120F">{d}</svg>')
Path('logo-paths.txt').write_text(f'0 0 {w} {cap}\n{d}')
d,w=word('DC',20);s=cap*1.55
Path('favicon.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s} {s}"><rect width="{s}" height="{s}" fill="#15120F"/><g fill="#F2F0EA" transform="translate({(s-w)/2} {(s-cap)/2})">{d}</g></svg>')
print(w,cap)
