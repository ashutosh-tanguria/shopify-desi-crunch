"""Static checks: catalogue integrity, theme JSON/schema rules, setting references, assets and JS syntax.
This is not Shopify Theme Check. Run `shopify theme check` with the Shopify CLI before launch."""
import csv, json, re, subprocess, sys
from pathlib import Path

R = Path(__file__).resolve().parents[1]
T = R / 'theme'
errors, passed = [], []

def need(ok, message):
    if not ok: errors.append(message)

def done(label, before):
    if len(errors) == before: passed.append(label)

n = len(errors)
data = json.loads((R / 'catalogue/products.json').read_text())
products = data['products']; variants = [v for p in products for v in p['variants']]
need(len(products) == 30 and len({p['handle'] for p in products}) == 30, 'expected 30 unique products')
need(len(variants) == 58 and len({v['sku'] for v in variants}) == 58, 'expected 58 unique SKUs')
need(len({p['description'] for p in products}) == 30, 'product descriptions must be unique')
for p in products:
    for key in ('image', 'food', 'back'):
        if p.get(key):
            for base in (T / 'assets', R / 'demo/assets'): need((base / p[key]).is_file(), f'missing {base.name} file {p[key]}')
rows = list(csv.DictReader((R / 'catalogue/shopify-products.csv').open(encoding='utf-8-sig')))
need(len(rows) == 58 and len({r['Handle'] for r in rows}) == 30, 'CSV must hold 58 variant rows for 30 handles')
done('catalogue: 30 products, 58 SKUs, 30 unique descriptions, images present, CSV rows', n)

n = len(errors)
for f in T.rglob('*.json'):
    try: json.loads(f.read_text())
    except ValueError as exc: errors.append(f'{f}: {exc}')
schemas = {}
for f in sorted((T / 'sections').glob('*.liquid')):
    m = re.findall(r'{%-? schema -?%}(.*?){%-? endschema -?%}', f.read_text(), re.S)
    need(len(m) == 1, f'{f.name}: needs exactly one schema')
    if m: schemas[f.stem] = json.loads(m[0])

def check_settings(settings, where):
    ids = [s['id'] for s in settings if 'id' in s]
    need(len(ids) == len(set(ids)), f'{where}: duplicate setting ids')
    for s in settings:
        if 'default' not in s: continue
        d, t = s['default'], s['type']
        need(d != '', f"{where}.{s.get('id')}: blank default is rejected by Shopify")
        need(t not in ('image_picker', 'product', 'collection', 'url') or t == 'url', f"{where}.{s.get('id')}: {t} cannot have this default")
        if t == 'richtext': need(str(d).startswith(('<p>', '<ul>', '<ol>', '<h')), f"{where}.{s.get('id')}: richtext default needs a block tag")
        if t == 'checkbox': need(isinstance(d, bool), f"{where}.{s.get('id')}: checkbox default must be boolean")
        if t == 'number': need(isinstance(d, (int, float)), f"{where}.{s.get('id')}: number default must be numeric")
        if t == 'select': need(d in [o['value'] for o in s['options']], f"{where}.{s.get('id')}: select default not in options")

for name, sc in schemas.items():
    need(0 < len(sc['name']) <= 25, f'{name}: section name must be 1-25 characters')
    check_settings(sc.get('settings', []), name)
    for b in sc.get('blocks', []):
        check_settings(b.get('settings', []), f"{name}.{b['type']}")
        if b['type'] != '@app': need(0 < len(b['name']) <= 25, f"{name}: block name too long")

for f in list((T / 'templates').glob('*.json')) + list((T / 'sections').glob('*.json')):
    d = json.loads(f.read_text())
    need(sorted(d['order']) == sorted(d['sections']), f'{f.name}: order does not match sections')
    for sid, spec in d['sections'].items():
        sc = schemas.get(spec['type'])
        if not sc: errors.append(f"{f.name}: unknown section {spec['type']}"); continue
        known = {s['id'] for s in sc.get('settings', []) if 'id' in s}
        for key in spec.get('settings', {}): need(key in known, f'{f.name}.{sid}: unknown setting {key}')
        blocks = {b['type']: {s['id'] for s in b.get('settings', []) if 'id' in s} for b in sc.get('blocks', [])}
        for bid, b in spec.get('blocks', {}).items():
            need(b['type'] in blocks, f"{f.name}.{sid}.{bid}: unknown block {b['type']}")
            for key in b.get('settings', {}): need(key in blocks.get(b['type'], ()), f'{f.name}.{bid}: unknown block setting {key}')
        need(len(spec.get('block_order', [])) == len(spec.get('blocks', {})), f'{f.name}.{sid}: block_order mismatch')

global_ids = {s['id'] for g in json.loads((T / 'config/settings_schema.json').read_text()) for s in g.get('settings', []) if 'id' in s}
for g in json.loads((T / 'config/settings_schema.json').read_text()): check_settings(g.get('settings', []), 'settings_schema')
locale = json.loads((T / 'locales/en.default.json').read_text())
for f in T.rglob('*.liquid'):
    src = re.sub(r'{%-? schema -?%}.*?{%-? endschema -?%}', '', f.read_text(), flags=re.S)
    for key in re.findall(r'(?<![\w.])settings\.(\w+)', re.sub(r'(?:section|block|b)\.settings\.\w+', '', src)): need(key in global_ids, f'{f.name}: unknown theme setting {key}')
    if f.parent.name == 'sections':
        known = {s['id'] for s in schemas[f.stem].get('settings', []) if 'id' in s}
        for key in re.findall(r'section\.settings\.(\w+)', src): need(key in known, f'{f.name}: unknown section setting {key}')
        bkeys = {s['id'] for b in schemas[f.stem].get('blocks', []) for s in b.get('settings', []) if 'id' in s}
        for key in re.findall(r'(?:block|(?<![\w.])b)\.settings\.(\w+)', src): need(key in bkeys, f'{f.name}: unknown block setting {key}')
    for snip in re.findall(r"render\s+'([\w-]+)'", src): need((T / f'snippets/{snip}.liquid').is_file(), f'{f.name}: missing snippet {snip}')
    for asset in re.findall(r"'([\w.-]+)'\s*\|\s*asset_url", src):
        if asset.startswith(('.', '-')) or asset in ('gsap.min.js', 'ScrollTrigger.min.js'): continue
        need((T / 'assets' / asset).is_file(), f'{f.name}: missing asset {asset}')
    for key in re.findall(r"'([\w.]+)'\s*\|\s*t\b", src):
        node = locale
        for part in key.split('.'): node = node.get(part) if isinstance(node, dict) else None
        need(node is not None, f'{f.name}: missing locale key {key}')
    need(not re.search(r'(href|action)="/(collections|products|cart|search|pages|account)[/"?]', src), f'{f.name}: hard-coded storefront URL')
need('content_for_header' in (T / 'layout/theme.liquid').read_text() and 'content_for_layout' in (T / 'layout/theme.liquid').read_text(), 'layout is missing required Shopify outputs')
done('theme: JSON, section schemas, template settings, references, assets, locales, no hard-coded URLs', n)

n = len(errors)
for f in [T / 'assets/theme.js', T / 'assets/motion.js', *(R / 'demo/assets' / x for x in ('catalogue.js', 'logo.js', 'motion.js', 'views.js', 'app.js')), R / 'tools/vendor-gsap.mjs']:
    r = subprocess.run(['node', '--check', str(f)], capture_output=True, text=True)
    need(r.returncode == 0, f'{f.name}: {r.stderr[:300]}')
done('JavaScript syntax', n)

n = len(errors)
need((T / 'assets/motion.js').read_bytes() == (R / 'demo/assets/motion.js').read_bytes(), 'demo and theme motion.js differ')
sizes = sum(f.stat().st_size for f in T.rglob('*') if f.is_file())
need(sizes < 50 * 1024 * 1024, 'theme exceeds 50 MB')
need(all(f.stat().st_size < 20 * 1024 * 1024 for f in T.rglob('*') if f.is_file()), 'a theme file exceeds 20 MB')
done(f'shared motion layer matches; theme is {sizes / 1048576:.1f} MB uncompressed', n)

for line in passed: print('PASS', line)
for line in errors: print('FAIL', line)
sys.exit(1 if errors else 0)
