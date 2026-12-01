"""Local theme preview: a small, strict Liquid-subset renderer plus a mock Shopify Ajax API.

This is a development harness, NOT Shopify's Liquid engine. It catches unbalanced blocks,
unknown tags/filters, missing snippets/assets and lets theme.js run in a real browser.
It cannot prove that Shopify will accept or identically render the theme.

Usage: python3 tests/liquid_preview.py [port]   then open http://127.0.0.1:8777/
"""
import hashlib, html, json, re, sys, mimetypes, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
THEME = ROOT / 'theme'
DATA = json.loads((ROOT / 'catalogue/products.json').read_text())

class LiquidError(Exception):
    pass

class Obj(dict):
    """Mock Shopify object: missing keys resolve to nil, like Liquid."""
    __getattr__ = dict.get

class Empty:
    def __eq__(self, other):
        return other in (None, False, '') or (isinstance(other, (list, dict, str)) and len(other) == 0)
EMPTY = Empty()

# ---------------------------------------------------------------- parsing
TOKEN = re.compile(r'(\{%-?.*?-?%\}|\{\{-?.*?-?\}\})', re.S)
BLOCKS = {'if': 'endif', 'unless': 'endunless', 'case': 'endcase', 'for': 'endfor', 'capture': 'endcapture',
          'form': 'endform', 'paginate': 'endpaginate', 'comment': 'endcomment', 'schema': 'endschema'}
SIMPLE = {'assign', 'render', 'sections'}

def tokenize(src):
    out, strip_next = [], False
    for part in TOKEN.split(src):
        if part.startswith('{%') or part.startswith('{{'):
            if part[2] == '-' and out and out[-1][0] == 'text':
                out[-1] = ('text', out[-1][1].rstrip())
            strip_next = part[-3] == '-'
            body = part[2:-2].strip('-').strip()
            if part[1] == '{':
                out.append(('out', body))
            else:
                name = body.split(None, 1)[0] if body else ''
                if name == 'liquid':
                    for line in body[6:].split('\n'):
                        if line.strip():
                            out.append(('tag', line.strip()))
                else:
                    out.append(('tag', body))
        else:
            out.append(('text', part.lstrip() if strip_next else part))
            strip_next = False
    return out

def parse(tokens, where):
    pos = 0
    def block(until):
        nonlocal pos
        nodes = []
        while pos < len(tokens):
            kind, body = tokens[pos]; pos += 1
            if kind != 'tag':
                nodes.append((kind, body)); continue
            name, _, rest = body.partition(' ')
            name = name.strip(); rest = rest.strip()
            if name in until:
                return nodes, (name, rest)
            if name in ('comment', 'schema'):
                end = BLOCKS[name]
                while pos < len(tokens) and not (tokens[pos][0] == 'tag' and tokens[pos][1] == end):
                    pos += 1
                if pos >= len(tokens): raise LiquidError(f'{where}: unclosed {name}')
                pos += 1; continue
            if name in ('if', 'unless'):
                branches, cond = [], rest
                negate = name == 'unless'
                while True:
                    inner, (stop, arg) = block({'elsif', 'else', BLOCKS[name]})
                    branches.append((cond, inner, negate)); negate = False
                    if stop == 'elsif': cond = arg; continue
                    if stop == 'else':
                        inner, _ = block({BLOCKS[name]}); branches.append((None, inner, False))
                    break
                nodes.append(('if', branches)); continue
            if name == 'case':
                _, (stop, arg) = block({'when', 'else', 'endcase'})
                whens, other = [], []
                while stop != 'endcase':
                    if stop == 'when':
                        inner, nxt = block({'when', 'else', 'endcase'}); whens.append((arg, inner))
                    else:
                        inner, nxt = block({'when', 'endcase'}); other = inner
                    stop, arg = nxt
                nodes.append(('case', (rest, whens, other))); continue
            if name == 'for':
                inner, (stop, _) = block({'else', 'endfor'})
                other = []
                if stop == 'else': other, _ = block({'endfor'})
                nodes.append(('for', (rest, inner, other))); continue
            if name in ('capture', 'form', 'paginate'):
                inner, _ = block({BLOCKS[name]})
                nodes.append((name, (rest, inner))); continue
            if name in SIMPLE:
                nodes.append((name, rest)); continue
            raise LiquidError(f'{where}: unknown or unexpected tag "{body[:60]}"')
        if until: raise LiquidError(f'{where}: missing {sorted(until)}')
        return nodes, ('', '')
    return block(set())[0]

CACHE = {}
def load(rel):
    if rel not in CACHE:
        f = THEME / rel
        if not f.is_file(): raise LiquidError(f'missing file {rel}')
        CACHE[rel] = parse(tokenize(f.read_text()), rel)
    return CACHE[rel]

# ---------------------------------------------------------------- expressions
def split_outside(s, sep):
    parts, cur, quote, depth = [], '', None, 0
    for ch in s:
        if quote:
            cur += ch
            if ch == quote: quote = None
            continue
        if ch in '\'"': quote = ch
        elif ch in '[(': depth += 1
        elif ch in '])': depth -= 1
        if ch == sep and depth == 0:
            parts.append(cur); cur = ''
        else:
            cur += ch
    parts.append(cur)
    return [p.strip() for p in parts]

PATH = re.compile(r'\.?([A-Za-z_@][\w\-]*\??)|\[([^\[\]]+)\]')

def value(expr, ctx):
    e = expr.strip()
    if not e or e in ('nil', 'null'): return None
    if e == 'true': return True
    if e == 'false': return False
    if e in ('blank', 'empty'): return EMPTY
    if (e[0] == e[-1] and e[0] in '\'"' and len(e) > 1): return e[1:-1]
    if re.fullmatch(r'-?\d+', e): return int(e)
    if re.fullmatch(r'-?\d+\.\d+', e): return float(e)
    m = re.fullmatch(r'\((.+?)\.\.(.+?)\)', e)
    if m: return list(range(int(value(m[1], ctx)), int(value(m[2], ctx)) + 1))
    cur, first, end = None, True, 0
    for m in PATH.finditer(e):
        if m.start() != end: raise LiquidError(f'cannot parse expression "{e}"')
        end = m.end()
        key = m[1] if m[1] is not None else value(m[2], ctx)
        if first: cur = ctx.get(key); first = False; continue
        if isinstance(cur, dict): cur = cur.get(key) if key != 'size' or 'size' in cur else len(cur)
        elif isinstance(cur, (list, str)):
            if key == 'size': cur = len(cur)
            elif key == 'first': cur = cur[0] if cur else None
            elif key == 'last': cur = cur[-1] if cur else None
            elif isinstance(key, int): cur = cur[key] if -len(cur) <= key < len(cur) else None
            else: cur = None
        else: cur = None
    if end != len(e): raise LiquidError(f'cannot parse expression "{e}"')
    return cur

def truthy(v): return v is not None and v is not False

def compare(clause, ctx):
    m = re.match(r'^(.*?)\s*(==|!=|>=|<=|>|<|\scontains\s)\s*(.*)$', clause, re.S)
    if '|' in clause and '"|"' not in clause and "'|'" not in clause:
        raise LiquidError(f'filters are not allowed in conditions: {clause}')
    if not m: return truthy(value(clause, ctx))
    a, op, b = value(m[1], ctx), m[2].strip(), value(m[3], ctx)
    if op in ('==', '!='):
        same = (b == a) if isinstance(b, Empty) else (a == b)
        return same if op == '==' else not same
    if op == 'contains': return a is not None and b is not None and b in a
    if a is None or b is None: return False
    return {'>': a > b, '<': a < b, '>=': a >= b, '<=': a <= b}[op]

def condition(text, ctx):
    parts = re.split(r'\s+(and|or)\s+', text.strip())
    result = compare(parts[-1], ctx)
    for i in range(len(parts) - 2, 0, -2):  # Liquid evaluates right to left
        left = compare(parts[i - 1], ctx)
        result = (left and result) if parts[i] == 'and' else (left or result)
    return result

def to_s(v):
    if v is None: return ''
    if v is True: return 'true'
    if v is False: return 'false'
    if isinstance(v, Empty): return ''
    if isinstance(v, list): return ''.join(to_s(x) for x in v)
    if isinstance(v, dict): return to_s(v.get('url') or v.get('title') or '')
    return str(v)

def money(v, zeros=True):
    n = int(v or 0) / 100
    return f'₹{n:,.2f}' if zeros else f'₹{n:,.0f}'

def num(v):
    return v if isinstance(v, (int, float)) else int(v or 0)

def image_src(v):
    return v.get('src') if isinstance(v, dict) else to_s(v)

def asset(name):
    if not (THEME / 'assets' / name).is_file() and name not in ('gsap.min.js', 'ScrollTrigger.min.js'):
        raise LiquidError(f'missing theme asset "{name}"')
    return '/assets/' + name

def apply(name, v, args, kw, ctx):
    a = args[0] if args else None
    f = {
        'escape': lambda: html.escape(to_s(v)), 'json': lambda: json.dumps(None if isinstance(v, Empty) else v).replace('</', '<\\/'),
        'asset_url': lambda: asset(to_s(v)), 'stylesheet_tag': lambda: f'<link rel="stylesheet" href="{v}">',
        'append': lambda: to_s(v) + to_s(a), 'split': lambda: to_s(v).split(to_s(a)),
        'default': lambda: a if (not truthy(v) or v == '' or v == [] or v == {}) else v,
        'money': lambda: money(v), 'money_without_trailing_zeros': lambda: money(v, False),
        'plus': lambda: num(v) + num(a), 'minus': lambda: num(v) - num(a), 'times': lambda: num(v) * num(a),
        'divided_by': lambda: num(v) // num(a) if isinstance(num(a), int) else num(v) / num(a),
        'at_most': lambda: min(num(v), num(a)),
        'date': lambda: '2026' if a == '%Y' else '1 December 2026',
        'truncate': lambda: to_s(v)[:int(a)], 'strip_html': lambda: re.sub('<[^>]+>', '', to_s(v)), 'strip': lambda: to_s(v).strip(),
        'remove': lambda: to_s(v).replace(to_s(a), ''), 'map': lambda: [x.get(a) for x in (v or [])],
        'join': lambda: to_s(a if a is not None else ' ').join(to_s(x) for x in (v or [])),
        'uniq': lambda: list(dict.fromkeys(v or [])), 'first': lambda: v[0] if v else None,
        'slice': lambda: v[a:a + (args[1] if len(args) > 1 else 1)],
        'image_url': lambda: image_src(v),
        'image_tag': lambda: '<img src="%s"%s>' % (html.escape(to_s(v)), ''.join(f' {k}="{html.escape(to_s(x))}"' for k, x in kw.items() if k not in ('widths',))),
        'metafield_tag': lambda: to_s(v.get('value') if isinstance(v, dict) else v),
        'media_tag': lambda: '', 'payment_button': lambda: '', 'payment_type_svg_tag': lambda: '', 'font_face': lambda: '',
        'default_errors': lambda: '', 't': lambda: {'general.accessibility.skip_to_content': 'Skip to content'}[v],
        'structured_data': lambda: json.dumps({'@context': 'https://schema.org', '@type': 'Product', 'name': v['title']}),
        'placeholder_svg_tag': lambda: f'<svg class="placeholder-svg {to_s(a)}" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>',
    }
    if name not in f: raise LiquidError(f'unknown filter "{name}"')
    return f[name]()

def evaluate(expr, ctx):
    chain = split_outside(expr, '|')
    v = value(chain[0], ctx)
    for part in chain[1:]:
        name, _, rest = part.partition(':')
        args, kw = [], {}
        for raw in split_outside(rest, ',') if rest.strip() else []:
            m = re.match(r'^([\w\-]+)\s*:\s*(.+)$', raw, re.S)
            if m and raw[0] not in '\'"': kw[m[1]] = value(m[2], ctx)
            else: args.append(value(raw, ctx))
        v = apply(name.strip(), v, args, kw, ctx)
    return v

# ---------------------------------------------------------------- rendering
def render(nodes, ctx, env):
    out = []
    for kind, body in nodes:
        if kind == 'text': out.append(body)
        elif kind == 'out': out.append(to_s(evaluate(body, ctx)))
        elif kind == 'assign':
            key, _, expr = body.partition('=')
            ctx[key.strip()] = evaluate(expr, ctx)
        elif kind == 'capture': ctx[body[0].strip()] = render(body[1], ctx, env)
        elif kind == 'if':
            for cond, inner, negate in body:
                if cond is None or condition(cond, ctx) != negate:
                    out.append(render(inner, ctx, env)); break
        elif kind == 'case':
            subject, whens, other = body
            v, hit = value(subject, ctx), False
            for arg, inner in whens:
                if v in [value(a, ctx) for a in re.split(r'\s+or\s+|\s*,\s*', arg)]:
                    out.append(render(inner, ctx, env)); hit = True; break
            if not hit: out.append(render(other, ctx, env))
        elif kind == 'for':
            head, inner, other = body
            m = re.match(r'(\w+)\s+in\s+(\([^)]*\)|\S+)(.*)$', head)
            if not m: raise LiquidError(f'bad for tag: {head}')
            items = value(m[2], ctx) or []
            if isinstance(items, dict): items = list(items.values())
            limit = re.search(r'limit:\s*([\w.]+)', m[3])
            if limit: items = items[:int(value(limit[1], ctx))]
            if not items: out.append(render(other, ctx, env)); continue
            saved = {k: ctx.get(k) for k in (m[1], 'forloop')}
            for i, item in enumerate(items):
                ctx[m[1]] = item
                ctx['forloop'] = Obj(index=i + 1, index0=i, first=i == 0, last=i == len(items) - 1, length=len(items))
                out.append(render(inner, ctx, env))
            ctx.update(saved)
        elif kind == 'render':
            parts = split_outside(body, ',')
            name = parts[0]
            if name == 'block': continue
            if not name.startswith("'"): raise LiquidError(f'bad render: {body}')
            scope = dict(env)
            for p in parts[1:]:
                k, _, expr = p.partition(':')
                if '|' in expr: raise LiquidError(f'filters are not allowed in render arguments: {body}')
                scope[k.strip()] = value(expr, ctx)
            out.append(render(load(f'snippets/{name[1:-1]}.liquid'), scope, env))
        elif kind == 'form':
            args = split_outside(body[0], ',')
            ftype = value(args[0], ctx)
            attrs = {}
            for p in args[1:]:
                m = re.match(r'^([\w\-]+)\s*:\s*(.+)$', p, re.S)
                if m: attrs[m[1]] = to_s(value(m[2], ctx))
            action = '/cart/add' if ftype == 'product' else '/contact'
            ctx['form'] = Obj(errors=None)
            extra = ''.join(f' {k}="{html.escape(v)}"' for k, v in attrs.items())
            out.append(f'<form method="post" action="{action}"{extra}>' + render(body[1], ctx, env) + '</form>')
        elif kind == 'paginate':
            ctx['paginate'] = Obj(pages=1, parts=[], current_page=1)
            out.append(render(body[1], ctx, env))
        elif kind == 'sections':
            group = json.loads((THEME / f'sections/{body.strip(chr(39))}.json').read_text())
            out.append(render_sections(group, env))
    return ''.join(out)

def schema_of(kind):
    src = (THEME / f'sections/{kind}.liquid').read_text()
    return json.loads(re.search(r'{% schema %}(.*?){% endschema %}', src, re.S)[1])

def resolve(setting, raw, env):
    t = setting['type']
    if raw in (None, ''): return None if t not in ('checkbox',) else False
    if t == 'collection': return env['collections'].get(raw)
    if t == 'product': return env['all_products'].get(raw)
    if t == 'link_list': return env['linklists'].get(raw)
    return raw

def render_section(sid, spec, env):
    schema = schema_of(spec['type'])
    settings = Obj({s['id']: resolve(s, spec.get('settings', {}).get(s['id'], s.get('default')), env) for s in schema.get('settings', []) if 'id' in s})
    blocks = []
    types = {b['type']: b for b in schema.get('blocks', [])}
    for bid in spec.get('block_order', []):
        b = spec['blocks'][bid]; bs = types[b['type']].get('settings', [])
        blocks.append(Obj(id=bid, type=b['type'], shopify_attributes='', settings=Obj({s['id']: resolve(s, b.get('settings', {}).get(s['id'], s.get('default')), env) for s in bs})))
    ctx = dict(env); ctx['section'] = Obj(id=sid, settings=settings, blocks=blocks)
    body = render(load(f"sections/{spec['type']}.liquid"), ctx, env)
    cls = 'shopify-section ' + schema.get('class', '')
    return f'<div id="shopify-section-{sid}" class="{cls}">{body}</div>'

def render_sections(group, env):
    return ''.join(render_section(k, group['sections'][k], env) for k in group['order'])

# ---------------------------------------------------------------- mock store
CART = []

def make_store():
    products = []
    for p in DATA['products']:
        variants = [Obj(id=40000 + p['id'] * 10 + i, title=v['title'], sku=v['sku'], price=v['price'] * 100,
                        compare_at_price=v['mrp'] * 100, available=v['stock'] > 0, inventory_quantity=v['stock'],
                        inventory_management='shopify', inventory_policy='deny', featured_media=None) for i, v in enumerate(p['variants'])]
        first = next((v for v in variants if v.available), variants[0])
        products.append(Obj(id=1000 + p['id'], handle=p['handle'], title=p['title'], type=p['categoryTitle'], vendor='Desi Crunch',
            description=f"<p>{p['description']}</p>", url='/products/' + p['handle'], variants=variants, selected_or_first_available_variant=first,
            available=any(v.available for v in variants), price=first.price, has_only_default_variant=len(variants) == 1,
            options_with_values=[Obj(name='Pack')], media=[], images=[], featured_media=None, featured_image=None,
            tags=[t for t, on in (('new', p['new']), ('bestseller', p['bestseller'])) if on], metafields=Obj(custom=Obj()),
            selling_plan_groups=[], requires_selling_plan=False, object_type='product', category=p['category']))
    by = {p.handle: p for p in products}
    sort = [Obj(value='manual', name='Featured'), Obj(value='price-ascending', name='Price: low to high')]
    def coll(handle, title, items):
        return Obj(handle=handle, title=title, url='/collections/' + handle, products=items, products_count=len(items), image=None,
                   description='', sort_by=None, default_sort_by='manual', sort_options=sort,
                   filters=[Obj(type='list', label='Availability', active_values=[], values=[Obj(param_name='filter.v.availability', value='1', label='In stock', active=False, count=len(items))]),
                            Obj(type='price_range', label='Price', active_values=[], min_value=Obj(param_name='filter.v.price.gte', value=None), max_value=Obj(param_name='filter.v.price.lte', value=None), range_max=119900, url_to_remove='')])
    colls = {c['id']: coll(c['id'], c['title'], [p for p in products if p.category == c['id']]) for c in DATA['categories']}
    colls['all'] = coll('all', 'The whole pantry', products)
    colls['bestsellers'] = coll('bestsellers', 'Best sellers', [p for p in products if 'bestseller' in p.tags])
    pages = {h: Obj(handle=h, title=t, url='/pages/' + h, content='') for h, t in [('build-a-box', 'Build your box'), ('subscription', 'Subscribe'), ('wishlist', 'Wishlist'), ('about', 'About us'), ('contact', 'Contact us'), ('faq', 'FAQ'), ('locator', 'Store locator'), ('tracking', 'Order tracking'), ('corporate', 'Corporate gifting')]}
    return products, by, colls, pages

PRODUCTS, BY, COLLECTIONS, PAGES = make_store()
VARIANTS = {v.id: (p, v) for p in PRODUCTS for v in p.variants}
TEMPLATES = {'build-a-box': 'page.box', 'subscription': 'page.subscription', 'wishlist': 'page.wishlist', 'contact': 'page.contact', 'locator': 'page.locator', 'tracking': 'page.tracking', 'corporate': 'page.b2b'}

def cart_json():
    items = []
    for line in CART:
        p, v = VARIANTS[line['id']]
        items.append(dict(key=line['key'], id=v.id, product_id=p.id, handle=p.handle, url=p.url, product_title=p.title, variant_title=v.title,
                          quantity=line['quantity'], final_line_price=v.price * line['quantity'], image=None, properties=line['properties'], title=p.title))
    return dict(items=items, item_count=sum(i['quantity'] for i in items), total_price=sum(i['final_line_price'] for i in items))

def cart_object():
    data = cart_json()
    items = [Obj(i, product=VARIANTS[i['id']][0], variant=VARIANTS[i['id']][1], url=i['url'], original_line_price=i['final_line_price'], final_price=VARIANTS[i['id']][1].price,
                 options_with_values=[], line_level_discount_allocations=[], selling_plan_allocation=None, url_to_remove='/cart', image=None, properties=Obj(i['properties'])) for i in data['items']]
    for i in items: i['properties'] = [[k, v] for k, v in i['properties'].items()]
    return Obj(items=items, item_count=data['item_count'], total_price=data['total_price'], items_subtotal_price=data['total_price'], currency=Obj(iso_code='INR'), taxes_included=True, note='', cart_level_discount_applications=[])

def settings_object(env):
    values = {}
    for group in json.loads((THEME / 'config/settings_schema.json').read_text()):
        for s in group.get('settings', []):
            if 'id' in s: values[s['id']] = resolve(s, s.get('default'), env)
    values['upsell_collection'] = COLLECTIONS['bestsellers']
    values['heading_font'] = values['body_font'] = Obj()
    return Obj(values)

def page(path, query):
    parts = [x for x in path.split('/') if x]
    extra, ptype, title = {}, 'page', 'Desi Crunch'
    if not parts: template, ptype = 'index', 'index'
    elif parts[0] == 'collections' and len(parts) > 1 and parts[1] in COLLECTIONS:
        template = ptype = 'collection'; extra['collection'] = COLLECTIONS[parts[1]]; title = extra['collection'].title
    elif parts[0] == 'collections' and len(parts) == 1: template = ptype = 'list-collections'
    elif parts[0] == 'products' and len(parts) > 1 and parts[1] in BY:
        template = ptype = 'product'; extra['product'] = BY[parts[1]]; title = extra['product'].title
    elif parts[0] == 'cart': template = ptype = 'cart'
    elif parts[0] == 'search':
        template = ptype = 'search'
        q = query.get('q', [''])[0]
        found = [p for p in PRODUCTS if q.lower() in (p.title + ' ' + p.type).lower()] if q else []
        extra['search'] = Obj(performed=bool(q), terms=q, results=found, results_count=len(found))
    elif parts[0] == 'pages' and len(parts) > 1 and parts[1] in PAGES:
        template = TEMPLATES.get(parts[1], 'page'); extra['page'] = PAGES[parts[1]]; title = extra['page'].title
    elif parts[0] == 'blogs':
        template = ptype = 'blog'; extra['blog'] = Obj(title='Journal', articles=[], url='/blogs/journal')
    else: template = ptype = '404'
    routes = Obj(root_url='/', cart_url='/cart', cart_add_url='/cart/add', cart_change_url='/cart/change', cart_update_url='/cart/update', search_url='/search',
                 predictive_search_url='/search/suggest', all_products_collection_url='/collections/all', product_recommendations_url='/recommendations/products', account_url='/account', collections_url='/collections')
    env = Obj(collections=dict(COLLECTIONS), all_products=BY, pages=PAGES, linklists={}, routes=routes, shop=Obj(name='Desi Crunch', url='http://127.0.0.1', description='Concept store', policies=[], enabled_payment_types=[], customer_accounts_enabled=True),
              request=Obj(page_type=ptype, locale=Obj(iso_code='en')), cart=cart_object(), localization=Obj(country=Obj(name='India')),
              page_title=title, page_description='', canonical_url='http://127.0.0.1' + path, current_page=1, content_for_header='')
    env['collections']['list'] = None
    env['collections'] = Collections(COLLECTIONS)
    env['settings'] = settings_object(env)
    env.update(extra)
    tpl = json.loads((THEME / f'templates/{template}.json').read_text())
    env['content_for_layout'] = render_sections(tpl, env)
    return render(load('layout/theme.liquid'), dict(env), env)

class Collections(dict):
    """`collections[handle]` plus iteration over the public collections."""
    def __init__(self, data): super().__init__(data)
    def values(self): return [v for k, v in super().items() if k != 'all']

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, body, ctype='text/html; charset=utf-8', status=200):
        data = body if isinstance(body, bytes) else body.encode()
        self.send_response(status); self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
    def js(self, obj, status=200): self.send(json.dumps(obj), 'application/json', status)

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path); path = urllib.parse.unquote(url.path); query = urllib.parse.parse_qs(url.query)
        try:
            if path.startswith('/assets/'):
                f = THEME / 'assets' / Path(path).name
                if not f.is_file(): return self.send('missing', status=404)
                return self.send(f.read_bytes(), mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
            if path == '/favicon.ico': return self.send(b'', 'image/x-icon')
            if path == '/__reset': CART.clear(); return self.js({})
            if path == '/cart.js': return self.js(cart_json())
            if path.startswith('/products/') and path.endswith('.js'):
                p = BY.get(path[10:-3])
                if not p: return self.js({}, 404)
                return self.js(dict(handle=p.handle, title=p.title, type=p.type, url=p.url, description=p.description, available=p.available, featured_image=None, requires_selling_plan=False, variants=[dict(id=v.id, title=v.title, price=v.price, available=v.available) for v in p.variants]))
            if path == '/search/suggest.json':
                q = query.get('q', [''])[0].lower()
                return self.js({'resources': {'results': {'products': [dict(handle=p.handle, title=p.title, url=p.url, image=None, price=f'{p.price / 100:.2f}') for p in PRODUCTS if q in (p.title + p.type).lower()][:6]}}})
            if path == '/recommendations/products':
                base = next(p for p in PRODUCTS if str(p.id) == query['product_id'][0])
                items = [p for p in PRODUCTS if p.category == base.category and p is not base][:4]
                env = Obj(collections=Collections(COLLECTIONS), recommendations=Obj(performed=True, products_count=len(items), products=items), routes=Obj(cart_add_url='/cart/add', product_recommendations_url='/recommendations/products'), product=base)
                env['settings'] = settings_object(env)
                return self.send(render_section(query['section_id'][0], {'type': 'recommendations'}, env))
            if path == '/cart' and 'section_id' in query:
                env = Obj(collections=Collections(COLLECTIONS), cart=cart_object(), routes=Obj(root_url='/', cart_url='/cart', all_products_collection_url='/collections/all'), pages=PAGES)
                env['settings'] = settings_object(env)
                return self.send(render_section(query['section_id'][0], {'type': 'main-cart'}, env))
            self.send(page(path, query))
        except Exception as exc:  # surface template errors to the test run
            import traceback; traceback.print_exc()
            self.send(f'<pre id="liquid-error">{html.escape(repr(exc))}</pre>', status=500)

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        raw = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        ctype = self.headers.get('Content-Type', '')
        if 'json' in ctype: data = json.loads(raw or b'{}')
        elif 'multipart' in ctype:
            data = {m[0].decode(): m[1].decode() for m in re.findall(rb'name="([^"]+)"\r\n\r\n(.*?)\r\n--', raw, re.S)}
        else: data = {k: v[0] for k, v in urllib.parse.parse_qs(raw.decode()).items()}
        if path == '/cart/add.js':
            wanted = data.get('items') or [data]
            for item in wanted:
                vid, qty = int(item['id']), int(item.get('quantity', 1)); props = item.get('properties') or {}
                have = sum(l['quantity'] for l in CART if l['id'] == vid)
                if vid not in VARIANTS or have + qty > VARIANTS[vid][1].inventory_quantity:
                    return self.js({'description': 'Not enough stock for that quantity.'}, 422)
                key = f'{vid}:' + hashlib.md5(json.dumps(props, sort_keys=True).encode()).hexdigest()
                line = next((l for l in CART if l['key'] == key), None)
                if line: line['quantity'] += qty
                else: CART.append(dict(key=key, id=vid, quantity=qty, properties=props))
            return self.js({})
        if path == '/cart/change.js':
            for line in CART:
                if line['key'] == data['id']: line['quantity'] = int(data['quantity'])
            CART[:] = [l for l in CART if l['quantity'] > 0]
            return self.js(cart_json())
        if path == '/cart/update.js': return self.js(cart_json())
        self.send('<p>Form post received by the local harness.</p>')

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8777
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
