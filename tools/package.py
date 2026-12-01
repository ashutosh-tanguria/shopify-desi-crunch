"""Builds the upload-ready theme ZIP, then one complete project ZIP next to the project folder."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
theme_zip = root / 'desi-crunch-shopify-theme.zip'
full_zip = root.parent / 'DESI-CRUNCH-V3-Complete.zip'
THEME_DIRS = ('assets', 'config', 'layout', 'locales', 'sections', 'snippets', 'templates')
SKIP = {'node_modules', '__pycache__', '.git', '.DS_Store'}

def files(base):
    return (p for p in sorted(base.rglob('*')) if p.is_file() and not SKIP.intersection(p.relative_to(base).parts) and p.suffix != '.pyc')

with ZipFile(theme_zip, 'w', ZIP_DEFLATED) as z:
    for p in files(root / 'theme'):
        rel = p.relative_to(root / 'theme')
        if rel.parts[0] in THEME_DIRS:
            z.write(p, rel)
with ZipFile(full_zip, 'w', ZIP_DEFLATED) as z:
    for p in files(root):
        z.write(p, Path('DESI-CRUNCH-V3') / p.relative_to(root))
for f in (theme_zip, full_zip):
    print(f'{f.name}: {f.stat().st_size / 1048576:.1f} MB')
