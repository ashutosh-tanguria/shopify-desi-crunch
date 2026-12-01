"""Browser tests for theme.js against the local preview (mock Shopify). Not a live-store test.

Usage: python3 tests/theme_e2e.py [screenshot_dir]
"""
import json, subprocess, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PORT = 8791
BASE = f'http://127.0.0.1:{PORT}'
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
results = []

def check(name, ok, detail=''):
    results.append({'check': name, 'ok': bool(ok), 'detail': str(detail)[:300]})
    if not ok: print('FAIL', name, str(detail)[:300])

def step(name, fn):
    try:
        check(name, fn())
    except Exception as exc:
        check(name, False, repr(exc))

server = subprocess.Popen([sys.executable, str(ROOT / 'tests/liquid_preview.py'), str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        try: urllib.request.urlopen(BASE + '/__reset'); break
        except OSError: time.sleep(.1)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for label, size, mobile in [('desktop', (1440, 900), False), ('mobile', (390, 844), True)]:
            urllib.request.urlopen(BASE + '/__reset')
            ctx = browser.new_context(viewport={'width': size[0], 'height': size[1]}, is_mobile=mobile, has_touch=mobile, reduced_motion='reduce')
            page = ctx.new_page(); page.set_default_timeout(5000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text + ' ' + str(m.location.get('url'))) if m.type == 'error' and '422' not in m.text and '/nope' not in str(m.location) else None)
            go = lambda p: page.goto(BASE + p, wait_until='load')
            vis = lambda s: page.locator(s).filter(visible=True).first
            text = lambda s: page.locator(s).first.inner_text()
            bad = []
            for path in ['/', '/collections/all', '/collections/sweets', '/collections', '/products/peri-peri-makhana', '/cart', '/search?q=makhana', '/pages/build-a-box', '/pages/subscription', '/pages/wishlist', '/pages/about', '/pages/contact', '/pages/locator', '/pages/tracking', '/pages/corporate', '/blogs/journal']:
                go(path); page.wait_for_timeout(250)
                page.evaluate('async()=>{for(const i of document.images){i.loading="eager"}await Promise.all([...document.images].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r})))}')
                info = page.evaluate('()=>({h1:document.querySelectorAll("h1").length,over:document.documentElement.scrollWidth-innerWidth,broken:[...document.images].filter(i=>i.getAttribute("src")&&!i.naturalWidth).map(i=>i.src),err:!!document.querySelector("#liquid-error")})')
                if info['h1'] != 1 or info['over'] > 1 or info['broken'] or info['err']: bad.append((path, info))
                if SHOTS and path in ('/', '/collections/sweets', '/products/peri-peri-makhana', '/pages/build-a-box'):
                    page.screenshot(path=str(SHOTS / f"theme-{label}-{path.strip('/').replace('/', '_') or 'home'}.png"))
            check(f'{label}: 16 pages render with one h1, no overflow, no broken images', not bad, bad)

            def mega():
                go('/')
                if mobile:
                    vis('[data-menu]').click(); ok = page.locator('#dc-overlay .menu-links').is_visible()
                else:
                    vis('[data-mega]').click(); ok = page.locator('#Mega').is_visible()
                page.keyboard.press('Escape')
                return ok and page.locator('#dc-overlay > *').count() == 0 and not page.locator('#Mega').is_visible()
            step(f'{label}: navigation opens and Escape closes it', mega)
            def hero():
                before = page.get_attribute('[data-hero-pack]', 'src'); page.locator('.pick').nth(1).click(); page.wait_for_timeout(900)
                return page.get_attribute('[data-hero-pack]', 'src') != before and 'Mint' in page.text_content('[data-hero-name]')
            step(f'{label}: hero picker swaps flavour', hero)
            def mood():
                tab = page.locator('.mood-tab').nth(1); tab.click()
                return page.locator('[data-mood-panel]:not([hidden])').count() == 1 and tab.get_attribute('aria-pressed') == 'true'
            step(f'{label}: flavour mood tabs switch panels', mood)
            def predictive():
                vis('[data-search]').click(); page.fill('#dc-q', 'makhana'); page.wait_for_selector('#dc-results a')
                n = page.locator('#dc-results a').count(); page.keyboard.press('ArrowDown'); page.keyboard.press('Enter'); page.wait_for_url('**/products/**')
                return n >= 5
            step(f'{label}: predictive search and keyboard selection', predictive)

            def variant():
                go('/products/peri-peri-makhana'); before = text('.buy [data-price]'); sku = text('.buy span[data-sku]')
                page.locator('.opts .opt').nth(1).click()
                return text('.buy [data-price]') != before and text('.buy span[data-sku]') != sku and page.locator('.opts .opt:visible').count() == 2 and page.locator('.gslide--duo.is-on').count() == 1 and 'variant=' in page.url
            step(f'{label}: variant updates price, SKU, gallery and URL', variant)
            def add():
                page.locator('[data-step="1"]').first.click(); page.locator('.buy [data-add]').click(); page.wait_for_selector('#dc-overlay .line')
                return text('#dc-overlay .line .qty span') == '2'
            step(f'{label}: add to bag with quantity opens drawer', add)
            def change():
                page.locator('#dc-overlay .line .qty button').nth(1).click(); page.wait_for_function('document.querySelector("#dc-overlay .line .qty span")?.textContent==="3"')
                page.locator('#dc-overlay .line-remove').click(); page.wait_for_selector('#dc-overlay .empty')
                page.keyboard.press('Escape'); return True
            step(f'{label}: drawer quantity and remove use cart/change.js', change)
            def recs():
                page.wait_for_selector('[data-recommendations] .card'); return page.locator('[data-recommendations] .card').count() >= 1
            step(f'{label}: recommendations load', recs)
            def recent():
                go('/products/besan-laddoo'); page.wait_for_selector('[data-recent]:not([hidden]) .card'); return True
            step(f'{label}: recently viewed appears', recent)
            def pin():
                form = page.locator('[data-pin-form]').first; form.locator('input').fill('012'); form.locator('button').click(); bad_ = form.locator('[data-pin-result]').inner_text()
                form.locator('input').fill('560001'); form.locator('button').click()
                return 'valid' in bad_ and 'confirmed at checkout' in form.locator('[data-pin-result]').inner_text()
            step(f'{label}: pincode form validates', pin)

            def filters():
                go('/collections/all'); page.locator('[data-open-panel]').click(); shown = page.locator('#dc-overlay #FilterPanel').is_visible()
                page.keyboard.press('Escape')
                return shown and page.locator('#FilterPanel').is_hidden()
            step(f'{label}: filter drawer opens, closes and is returned to the form', filters)
            def sort():
                page.select_option('select[name=sort_by]', 'price-ascending'); page.wait_for_url('**sort_by=price-ascending*'); return True
            step(f'{label}: sort submits Shopify sort_by', sort)
            def quick():
                go('/collections/all')
                card = page.locator('.card').first
                if not mobile: card.hover()
                if not card.locator('.quick').is_visible(): return mobile  # quick view is a pointer affordance
                card.locator('.quick').click(); page.wait_for_selector('#dc-overlay .qv')
                page.locator('#dc-overlay .qv [type=submit]').click(); page.wait_for_selector('#dc-overlay .drawer .line')
                page.keyboard.press('Escape'); return True
            step(f'{label}: quick view adds to bag', quick)
            def wish():
                go('/collections/all'); page.locator('.card [data-wish]').nth(0).click(); page.locator('.card [data-wish]').nth(1).click()
                go('/pages/wishlist'); page.wait_for_selector('[data-wishlist] .card')
                n = page.locator('[data-wishlist] .card').count(); page.locator('[data-wishlist] [data-wish]').first.click(); page.wait_for_function('document.querySelectorAll("[data-wishlist] .card").length===1')
                return n == 2
            step(f'{label}: wishlist saves, lists and removes', wish)

            def box():
                urllib.request.urlopen(BASE + '/__reset'); go('/pages/build-a-box')
                disabled = page.locator('[data-box-submit]').is_disabled()
                for i in range(4):
                    page.locator('.pk .pk-add:visible:not(:disabled)').first.click()
                full = text('[data-box-count]') == '4/4' and not page.locator('[data-box-submit]').is_disabled()
                page.reload(); kept = text('[data-box-count]') == '4/4'
                page.locator('[data-box-submit]').evaluate('e=>e.click()'); page.wait_for_selector('#dc-overlay .line')
                cart = json.loads(urllib.request.urlopen(BASE + '/cart.js').read())
                tagged = cart['item_count'] == 4 and all('Snack box' in i['properties'] for i in cart['items'])
                page.keyboard.press('Escape')
                return disabled and full and kept and tagged
            step(f'{label}: box builder fills, persists and adds 4 tagged packs', box)
            def surprise():
                go('/pages/build-a-box'); page.locator('[data-box-size="12"]').click(); page.locator('[data-box-surprise]').click()
                full = text('[data-box-count]') == '12/12'; page.locator('[data-box-size="4"]').click()
                guarded = text('[data-box-count]') == '12/12'; page.locator('[data-box-clear]').click()
                return full and guarded and text('[data-box-count]') == '0/12'
            step(f'{label}: box surprise, size guard and clear', surprise)

            def cartpage():
                go('/cart'); n = page.locator('.line').count()
                checkout = page.locator('[name=checkout]').count() >= 1
                if SHOTS: page.screenshot(path=str(SHOTS / f'theme-{label}-cart.png'))
                page.locator('.line-remove').first.click(); page.wait_for_function(f'document.querySelectorAll("[data-cart-section] .line").length==={n - 1}')
                return n >= 1 and checkout
            step(f'{label}: cart page has checkout and removes lines in place', cartpage)
            check(f'{label}: no console or page errors', not errors, errors[:6])
            ctx.close()
        browser.close()
finally:
    server.terminate()

summary = {'passed': sum(r['ok'] for r in results), 'total': len(results), 'results': results}
(ROOT / 'tests/theme-results.json').write_text(json.dumps(summary, indent=1))
print(f"{summary['passed']}/{summary['total']} theme checks passed (local preview, mock Shopify)")
sys.exit(0 if summary['passed'] == summary['total'] else 1)
