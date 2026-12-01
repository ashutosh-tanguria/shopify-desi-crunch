"""End-to-end checks for the standalone demo. Run: python3 tests/e2e.py  (needs Playwright + Chromium)."""
import asyncio, json, sys, threading, functools, http.server, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT / 'demo')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_port}/index.html'
results = []
def check(name, ok, detail=''):
    results.append({'check': name, 'ok': bool(ok), 'detail': '' if ok else str(detail)})
    if not ok: print('FAIL', name, detail)

async def suite(browser, w, h, tag):
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600, has_touch=w < 600)
    pg = await ctx.new_page(); pg.set_default_timeout(6000); errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('response', lambda r: r.status >= 400 and errors.append(f'{r.status} {r.url}'))
    mobile = w < 900
    T = lambda s: f'{tag}: {s}'
    async def go(route): await pg.goto(f'{BASE}#/{route}'); await pg.wait_for_timeout(350)
    ev = pg.evaluate
    async def text(sel): return (await pg.locator(sel).first.inner_text()).strip()
    async def count(sel): return await pg.locator(sel).count()
    async def click(sel): await pg.locator(sel).first.click(); await pg.wait_for_timeout(200)
    async def js_click(sel): await pg.locator(sel).first.evaluate('e=>e.click()'); await pg.wait_for_timeout(200)
    async def close(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)

    await go('')
    products = await ev('DC_CATALOGUE.products.map(p=>({h:p.handle,v:p.variants.length,cat:p.category}))')
    check(T('catalogue has 30 products and 58 variants'), len(products) == 30 and sum(p['v'] for p in products) == 58, products)

    # Every route renders with one h1, no sideways scroll
    routes = ['', 'shop', 'box', 'subscription', 'wishlist', 'cart', 'checkout', 'about', 'ingredients', 'manufacturing', 'quality', 'corporate', 'bulk', 'distributor', 'locator', 'recipes', 'contact', 'faq', 'tracking', 'shipping', 'refund', 'privacy', 'terms', 'account', 'no-such-page', 'search/makhana', 'journal/chai-time-pairings', 'journal/getting-to-know-makhana', 'journal/five-ways-with-granola']
    routes += ['collection/' + c for c in ['makhana', 'namkeen', 'millet', 'bars', 'trail', 'sweets', 'breakfast', 'gifts', 'bestsellers', 'new', 'healthy', 'traditional', 'protein', 'combos']] + ['product/' + p['h'] for p in products]
    bad = []
    for r in routes:
        await ev(f"location.hash='#/{r}'"); await pg.wait_for_timeout(90)
        info = await ev("({h1:document.querySelectorAll('#main h1').length,over:document.documentElement.scrollWidth-innerWidth,title:document.title})")
        if info['h1'] != 1 or info['over'] > 1: bad.append((r, info))
    check(T(f'{len(routes)} routes render, one h1 each, no horizontal overflow'), not bad, bad)
    await pg.wait_for_timeout(600)
    await ev("document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')")

    # Broken images across key pages
    broken = []
    for r in ['', 'shop', 'box', 'product/choco-almond-bar', 'product/the-chai-club-hamper', 'about', 'recipes']:
        await go(r)
        await ev("document.querySelectorAll('img').forEach(i=>i.loading='eager')")
        await pg.wait_for_load_state('networkidle')
        broken += await ev("[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)")
    check(T('no broken images'), not broken, broken[:5])

    # Navigation
    await go('')
    if mobile:
        await click('.hdr [data-act=menu]'); check(T('menu drawer opens'), await count('.drawer--left') == 1)
        check(T('page behind menu is inert'), await ev("document.querySelector('#main').inert"))
        await click('.menu-links a[href="#/collection/millet"]'); check(T('menu link navigates and closes'), await ev('location.hash') == '#/collection/millet' and await count('.drawer') == 0)
    else:
        await click('[data-act=mega]'); check(T('mega menu opens'), await pg.locator('#mega').is_visible())
        await close(); check(T('Escape closes mega menu'), not await pg.locator('#mega').is_visible())
        await click('[data-act=mega]'); await click('#mega a[href="#/collection/millet"]'); check(T('mega link navigates and closes'), await ev('location.hash') == '#/collection/millet' and not await pg.locator('#mega').is_visible())

    # Hero picks
    await go('')
    await js_click('.pick:nth-child(4)'); await pg.wait_for_timeout(900)
    check(T('hero pick swaps pack, name and link'), 'besan-laddoo' in await pg.get_attribute('[data-hero-pack]', 'src') and 'Laddoo' in await ev("document.querySelector('[data-hero-name]').textContent") and 'besan-laddoo' in await pg.get_attribute('[data-hero-cta]', 'href'))
    await js_click('.mood-tab[data-f="Chocolate"]'); check(T('flavour mood tabs filter products'), await count('#mood-grid .card') == 3, await count('#mood-grid .card'))

    # Collections and filters
    await go('shop'); check(T('shop lists 30'), await count('#shop-grid .card') == 30)
    await click('[data-act=filters]')
    await pg.fill('#filter-q', 'makhana'); await pg.wait_for_timeout(150)
    n = await count('#shop-grid .card'); check(T('text filter narrows results'), 0 < n < 30, n)
    await pg.fill('#filter-q', '')
    await js_click('.filters input[value="Hot & spicy"]'); check(T('flavour filter'), await count('#shop-grid .card') == 7, await count('#shop-grid .card'))
    await js_click('.filters input[value="Hot & spicy"]')
    await ev("(()=>{const r=document.querySelector('#filter-price');r.value=99;r.dispatchEvent(new Event('input',{bubbles:true}))})()")
    prices = await ev("[...document.querySelectorAll('#shop-grid .card .price')].map(e=>+e.firstChild.textContent.replace(/\\D/g,''))")
    check(T('price filter'), prices and max(prices) <= 99, prices)
    await js_click('#filter-stock'); await close()
    check(T('active filter chips shown'), await count('#active-filters [data-act=unfilter]') == 2)
    await js_click('#active-filters [data-act=reset-filters]'); check(T('clear filters restores 30'), await count('#shop-grid .card') == 30)
    await pg.select_option('#sort', 'asc')
    prices = await ev("[...document.querySelectorAll('#shop-grid .card .price')].map(e=>+e.firstChild.textContent.replace(/\\D/g,''))")
    check(T('price sort ascending'), prices == sorted(prices), prices)

    # Search
    await go('')
    await click('.hdr [data-act=search]:visible'); await pg.fill('#q', 'cashew'); await pg.wait_for_timeout(150)
    check(T('predictive search returns results'), await count('#search-results .sres') >= 2)
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
    check(T('keyboard opens a search result'), (await ev('location.hash')).startswith('#/product/') and await count('.searchlayer') == 0, await ev('location.hash'))
    await click('.hdr [data-act=search]:visible'); await pg.fill('#q', 'jaggery'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
    check(T('search submits to results page'), await ev('location.hash') == '#/search/jaggery' and await count('#shop-grid .card') > 0)
    await click('.hdr [data-act=search]:visible'); await pg.fill('#q', 'zzzz'); check(T('empty search message'), 'Nothing matches' in await text('#search-status')); await close()

    # Product variants, quantity, gallery
    await go('product/peri-peri-makhana')
    p1 = await text('.buy [data-price]')
    await click('.buy [data-act=variant]:nth-child(2)')
    p2 = await text('.buy [data-price]'); sku = await ev("document.querySelector('[data-sku]').textContent")
    check(T('variant changes price and SKU'), p1 != p2 and '276' in p2, (p1, p2, sku))
    check(T('twin variant shows twin-pack image'), await ev("document.querySelector('.gslide.is-on').dataset.kind") == 'duo')
    await click('.thumb:nth-child(2)'); check(T('thumbnail shows back of pack'), 'back' in await pg.get_attribute('.gslide.is-on img', 'src'))
    await js_click('[data-act=zoom]'); check(T('enlarge opens lightbox'), await count('.lightbox') == 1); await close()
    stock = await ev("DC_CATALOGUE.products.find(p=>p.handle==='peri-peri-makhana').variants[1].stock")
    for _ in range(min(stock + 2, 60)): await pg.locator('.buy [data-act=dq][data-d="1"]').evaluate('e=>e.click()')
    q = int(await text('.buy [data-qty]')); check(T('quantity clamps to stock'), q <= stock and q >= min(stock, 60), (q, stock))
    for _ in range(80): await pg.locator('.buy [data-act=dq][data-d="-1"]').evaluate('e=>e.click()')
    await click('.buy [data-act=dq][data-d="1"]')
    await click('.buy [data-act=buy]'); await pg.wait_for_timeout(1100)
    check(T('add to bag opens drawer with quantity 2'), await count('.drawer .line') == 1 and await text('.drawer .line .qty span') == '2')
    await close()
    await click('.buy [data-act=mode][data-m=sub]'); await pg.select_option('[data-cadence-select]', 'weekly'); await click('.buy [data-act=buy]')
    check(T('subscription option previews plan without charging'), 'weekly' in await text('.modal') and 'Nothing has been' in await text('.modal')); await close()
    await pg.fill('#pin', '12'); await click('.buy [data-form=pin] button'); check(T('pincode rejects invalid'), 'valid' in await text('.buy [data-form=pin] [role=status]'))
    await pg.fill('#pin', '110001'); await click('.buy [data-form=pin] button'); check(T('pincode sample serviceable'), 'serviceable' in await text('.buy [data-form=pin] [role=status]'))
    sold = await ev("(()=>{for(const p of DC_CATALOGUE.products){const v=p.variants.find(v=>!v.stock);if(v)return{h:p.handle,v:v.id}}})()")
    if sold:
        await go('product/' + sold['h'])
        await js_click(f".buy [data-act=variant][data-v=\"{sold['v']}\"]")
        check(T('sold-out variant cannot be added'), await pg.locator('.buy [data-act=buy]').is_disabled())
    await go('product/bombay-chivda'); await js_click('[data-act=pair]'); check(T('pair adds both'), await count('.drawer .line') == 3, await count('.drawer .line')); await close()
    check(T('recently viewed appears'), 'Recently viewed' in await ev("document.querySelector('#main').textContent"))

    # Quick view and card add
    await go('shop')
    await js_click('#shop-grid .card [data-act=quick]'); check(T('quick view opens'), await count('.modal .qv') == 1)
    await click('.modal [data-act=buy]'); check(T('quick view adds to bag'), await count('.drawer .line') >= 3); await close()

    # Cart: coupon, shipping, quantity, remove, persistence
    await ev('localStorage.clear()'); await pg.reload(); await go('product/himalayan-salt-makhana'); await click('.buy [data-act=buy]'); await pg.wait_for_timeout(900); await close()
    await go('cart')
    summary = await text('.summarybox'); check(T('shipping ₹49 below threshold'), '₹49' in summary and '₹178' in summary, summary)
    await pg.fill('#coupon', 'DESI10'); await click('[data-form=coupon] button'); check(T('DESI10 applies 10%'), '−₹13' in await text('.summarybox'), await text('.summarybox'))
    await pg.fill('#coupon', 'BOGUS'); await click('[data-form=coupon] button'); check(T('invalid code keeps valid one'), '−₹13' in await text('.summarybox'))
    for _ in range(5): await click('#cart-body .line [data-act=cq][data-d="1"]')
    check(T('free shipping above ₹599 after discount'), 'Free' in await text('.summarybox'), await text('.summarybox'))
    await pg.reload(); await pg.wait_for_timeout(400); check(T('bag persists after reload'), await text('#cart-body .line .qty span') == '6')
    await click('#cart-body [data-act=remove]'); check(T('remove empties bag'), 'empty' in (await text('#cart-body')).lower())

    # Wishlist
    await go('shop'); await js_click('#shop-grid .card [data-act=wish]'); await go('wishlist'); check(T('wishlist stores product'), await count('#main .card') == 1)
    await pg.reload(); await pg.wait_for_timeout(400); check(T('wishlist persists'), await count('#main .card') == 1)
    await click('[data-act=wish-all]'); check(T('wishlist add all'), await count('.drawer .line') == 1); await close()
    await js_click('#main .card [data-act=wish]'); check(T('wishlist remove updates page'), await count('#main .card') == 0)

    # Box builder
    await ev('localStorage.clear()'); await pg.reload(); await go('box')
    check(T('box excludes gifts'), await count('#box-products .pk') == 28, await count('#box-products .pk'))
    check(T('add box disabled until full'), await pg.locator('#box-summary [data-act=box-add]').is_disabled())
    for h_ in ['himalayan-salt-makhana', 'peri-peri-makhana', 'bombay-chivda', 'bombay-chivda']:
        await js_click(f'#box-products [data-act=box-qty][data-h={h_}][data-d="1"]')
    check(T('box fills 4/4'), await text('[data-box-count]') == '4/4' and not await pg.locator('#box-summary [data-act=box-add]').is_disabled())
    check(T('box saving 5%'), await text('[data-box-total]') == '₹452', await text('[data-box-total]'))
    await pg.reload(); await pg.wait_for_timeout(400); check(T('box persists'), await text('[data-box-count]') == '4/4')
    await ev('window.scrollTo(0,500)'); y = await ev('scrollY'); await js_click('.size[data-size="6"]')
    check(T('changing size keeps scroll position'), abs(await ev('scrollY') - y) < 5, (y, await ev('scrollY')))
    await js_click('[data-act=box-surprise]'); check(T('fill the rest completes box of 6'), await text('[data-box-count]') == '6/6')
    await js_click('.size[data-size="4"]'); check(T('cannot shrink below contents'), await text('[data-box-count]') == '6/6')
    await js_click('#box-summary [data-act=box-add]'); check(T('box added to bag'), await count('.drawer .line') >= 1 and 'Box saving' in await text('.drawer'))
    await js_click('.drawer .line [data-act=cq][data-d="-1"]'); check(T('box saving removed when box incomplete'), 'Box saving' not in await text('.drawer')); await close()
    await js_click('[data-act=box-cat][data-cat=makhana]'); check(T('box shelf filter'), await count('#box-products .pk') == 5)
    await pg.select_option('#box-flavour', 'Hot & spicy'); check(T('box flavour filter'), await count('#box-products .pk') == 2, await count('#box-products .pk'))

    # Subscription
    await ev('localStorage.clear()'); await pg.reload(); await go('subscription')
    await js_click('.cad[data-plan=fortnightly]'); await js_click('[data-act=box-surprise]')
    check(T('subscription total labels cadence'), 'fortnightly' in await text('#box-summary'))
    await js_click('#box-summary [data-act=box-add]'); check(T('subscription preview modal'), 'fortnightly' in await text('.modal')); await close()
    await js_click('#box-summary [data-act=box-once]'); check(T('one-time box adds to bag'), await count('.drawer .line') >= 1); await close()

    # Forms
    await go('corporate'); await click('[data-form=inquiry] button'); check(T('enquiry blocks empty submit'), await text('[data-form=inquiry] .form-note') == '' if await count('[data-form=inquiry] .form-note') else True)
    await ev("(()=>{const f=document.querySelector('[data-form=inquiry]');const v={name:'Test Person',email:'t@example.com',company:'Acme',quantity:'30',location:'Pune',date:'2027-01-10',message:'Hello'};for(const[k,x]of Object.entries(v))f.elements[k].value=x})()")
    await click('[data-form=inquiry] button'); check(T('enquiry validates and states nothing sent'), 'nothing was sent' in await text('[data-form=inquiry] .form-note'))
    await go('tracking'); await pg.fill('[name=order]', 'DC-1'); await click('[data-form=tracking] button'); check(T('tracking replies'), 'No order' in await text('[data-form=tracking] .form-note'))
    await pg.fill('#news', 't@example.com'); await click('[data-form=newsletter] button'); check(T('newsletter replies honestly'), 'does not sign you up' in await text('[data-form=newsletter] .form-note'))
    await go('privacy'); await js_click('[data-act=clear-data]'); check(T('clear saved data'), await ev("!localStorage.getItem('dc-cart')&&!localStorage.getItem('dc-wish')"))

    # Corrupt storage must not break the app
    await ev("localStorage.setItem('dc-cart','{bad');localStorage.setItem('dc-wish','\"x\"');localStorage.setItem('dc-box','null')"); await pg.reload(); await pg.wait_for_timeout(500)
    check(T('survives corrupt saved data'), await count('#main h1') == 1)
    check(T('no console errors or failed requests'), not errors, errors[:8])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w, h, tag in [(1440, 900, 'desktop'), (390, 844, 'mobile')]:
            try: await suite(b, w, h, tag)
            except Exception as e: check(f'{tag}: suite completed', False, str(e)[:700])
        await b.close()
    passed = sum(r['ok'] for r in results)
    (ROOT / 'tests' / 'results.json').write_text(json.dumps({'passed': passed, 'total': len(results), 'results': results}, indent=1))
    print(f'{passed}/{len(results)} checks passed')
    sys.exit(0 if passed == len(results) else 1)
asyncio.run(main())
