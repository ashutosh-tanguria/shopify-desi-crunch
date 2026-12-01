/* Demo storefront state, routing and interactions. */
'use strict';
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('dc-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('dc-' + k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem('dc-' + k); } catch {} }};
const okLine = x => x && product(x.h) && product(x.h).variants.some(v => v.id === x.v) && Number.isInteger(x.q) && x.q > 0;
const arr = v => Array.isArray(v) ? v : [];
const emptyFilters = () => ({q: '', flavour: [], diet: [], price: 1199, stock: false, sort: 'featured'});
const savedBox = store.get('box', {});
const state = {
  cart: arr(store.get('cart', [])).filter(okLine), wishes: arr(store.get('wish', [])).filter(product), recent: arr(store.get('recent', [])).filter(product),
  coupon: store.get('coupon', '') === 'DESI10' ? 'DESI10' : '', plan: ['weekly', 'fortnightly', 'monthly'].includes(store.get('plan')) ? store.get('plan') : 'monthly',
  box: {size: [4, 6, 8, 12].includes(savedBox?.size) ? savedBox.size : 4, items: arr(savedBox?.items).filter(product), cat: '', flavour: '', diet: ''},
  filters: emptyFilters(), selected: {}, route: ''
};
const selection = p => state.selected[p.handle] ??= {v: (p.variants.find(v => v.stock) || p.variants[0]).id, q: 1, mode: 'once'};
let toastTimer, lastFocus, searchIndex = -1;

/* ---------- Cart model ---------- */
const available = (h, id) => Math.max(0, variant(product(h), id).stock - state.cart.filter(x => x.h === h && x.v === id).reduce((s, x) => s + x.q, 0));
const cartCount = () => state.cart.reduce((s, x) => s + x.q, 0);
function totals() {
  const sum = list => list.reduce((s, x) => s + variant(product(x.h), x.v).price * x.q, 0);
  const subtotal = sum(state.cart);
  let box = 0, boxed = new Set();
  for (const key of new Set(state.cart.map(x => x.bundle).filter(Boolean))) {
    const set = state.cart.filter(x => x.bundle === key), size = Number(key.split('-')[0]);
    if (set.reduce((s, x) => s + x.q, 0) === size) { box += Math.round(sum(set) * RATE(size)); boxed.add(key); }
  }
  const code = state.coupon === 'DESI10' ? Math.round((subtotal - box) * .1) : 0;
  const discount = Math.min(subtotal, box + code), net = subtotal - discount, shipping = !subtotal || net >= 599 ? 0 : 49;
  return {subtotal, box, code, discount, shipping, total: net + shipping, net};
}
function persist() { store.set('cart', state.cart); store.set('wish', state.wishes); store.set('coupon', state.coupon); updateCounts(); }
function saveBox() { store.set('box', {size: state.box.size, items: state.box.items}); }
function updateCounts() {
  $$('[data-cart-count]').forEach(e => e.textContent = cartCount());
  $$('[data-wish-count]').forEach(e => e.textContent = state.wishes.length);
  $$('[data-act=wish]').forEach(b => b.setAttribute('aria-pressed', state.wishes.includes(b.dataset.h)));
}
function add(h, id, q = 1, bundle = '', silent = false) {
  const p = product(h); if (!p) return false;
  id = variant(p, id).id;
  if (!Number.isInteger(q) || q < 1 || available(h, id) < q) { notify(available(h, id) ? `Only ${available(h, id)} more available in sample stock.` : 'You have all the sample stock of this pack.'); return false; }
  const line = state.cart.find(x => x.h === h && x.v === id && x.bundle === bundle);
  line ? line.q += q : state.cart.push({h, v: id, q, bundle});
  persist(); if (!silent) notify(`${p.title} added to your bag`);
  return true;
}
function notify(text) { const el = $('#toast'); el.textContent = text; el.hidden = false; el.style.animation = 'none'; el.offsetWidth; el.style.animation = ''; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, 2800); }

/* ---------- Shell ---------- */
const MARK = () => `<svg viewBox="${window.DC_LOGO[0]}" aria-hidden="true">${window.DC_LOGO[1]}</svg>`;
function shell() {
  $('#shell').innerHTML = `<div class="bar">Free demo delivery over ₹599 · Code DESI10 takes 10% off</div>`;
  $('#header').innerHTML = `<div class="hdr-in"><div class="hdr-nav"><button class="icon-btn only-s" type="button" data-act="menu" aria-label="Open menu" aria-expanded="false">${icon('menu')}</button><button class="only-l" type="button" data-act="mega" aria-expanded="false" aria-controls="mega">Shop</button><a class="only-l" href="#/box">Build a box</a><a class="only-l l-opt" href="#/subscription">Subscribe</a><a class="only-l l-opt" href="#/collection/gifts">Gifting</a></div>
    <a class="hdr-logo" href="#/" aria-label="Desi Crunch home">${MARK()}</a>
    <div class="hdr-tools"><a class="t only-l l-opt" href="#/recipes">Journal</a><button class="t only-l" type="button" data-act="search">Search</button><button class="icon-btn only-s" type="button" data-act="search" aria-label="Search">${icon('search')}</button><a class="t only-l" href="#/wishlist">Saved <span class="count">(<span data-wish-count>0</span>)</span></a><button class="t only-l" type="button" data-act="cart">Bag <span class="count">(<span data-cart-count>0</span>)</span></button><button class="icon-btn only-s" type="button" data-act="cart" aria-label="Open bag" style="position:relative">${icon('bag')}<span class="badge-n" data-cart-count>0</span></button></div></div>
    <nav class="mega" id="mega" aria-label="Shop menu" hidden><div class="mega-grid">${C.map(c => `<a class="mega-cat" href="#/collection/${c.id}"><img src="${A}cat-${c.id}.webp" alt="" loading="lazy"><b>${c.title.replace('Energy & Protein Bars', 'Bars').replace('Breakfast Essentials', 'Breakfast')}</b><small>${c.count} flavours</small></a>`).join('')}<div class="mega-side"><a href="#/shop">Shop all thirty</a><a href="#/collection/bestsellers">Best sellers</a><a href="#/collection/new">New on the shelf</a><a href="#/collection/healthy">Plant-based recipes</a><a href="#/collection/traditional">Traditional snacks</a><a href="#/collection/combos">Combo offers</a></div></div></nav>`;
  const col = (t, items) => `<div class="ftr-col"><h2>${t}</h2>${items.map(([a, b]) => `<a href="#/${b}">${a}</a>`).join('')}</div>`;
  $('#footer').innerHTML = `<section class="news"><div class="wrap"><div><h2 class="h-lg">A letter from<br>the pantry.</h2></div><form class="form" data-form="newsletter"><label for="news" class="lede">New flavours, pairing ideas and the occasional recipe.</label><div class="inline"><input id="news" type="email" name="email" placeholder="Your email address" required autocomplete="email"><button class="btn">Sign up</button></div><p class="form-note small" role="status"></p></form></div></section>
  <footer class="ftr"><div class="wrap"><div class="ftr-grid"><div><p class="h-md">Desi roots.<br>Modern cravings.</p></div>${col('Shop', [['All flavours', 'shop'], ...C.map(c => [c.title, 'collection/' + c.id]), ['Build a box', 'box'], ['Subscriptions', 'subscription']])}${col('Brand', ['about', 'ingredients', 'manufacturing', 'quality', 'recipes', 'corporate', 'bulk', 'distributor', 'locator'].map(k => [PAGES[k], k]))}${col('Help', ['contact', 'faq', 'tracking', 'shipping', 'refund', 'privacy', 'terms', 'account'].map(k => [PAGES[k], k]))}</div><div class="ftr-mark" data-reveal>${MARK()}</div><div class="ftr-bottom"><span>Fictional concept storefront. No real orders or payments. Imagery is digitally rendered.</span><span>India · ₹ INR</span></div></div></footer>`;
  updateCounts();
}

/* ---------- Layers ---------- */
const FOCUSABLE = 'a[href],button:not(:disabled),input:not([type=hidden]),select,textarea,summary';
function layer(html, {scrim = true, quiet = false} = {}) {
  const o = $('#overlay');
  if (!o.innerHTML) lastFocus = document.activeElement;
  o.innerHTML = (scrim ? `<div class="scrim ${quiet ? 'no-anim' : ''}" data-act="close"></div>` : '') + html;
  document.body.style.overflow = 'hidden';
  ['#main', '#footer', '#shell', '#header'].forEach(s => $(s).inert = true);
  updateCounts();
}
function closeLayer(restore = true) {
  const o = $('#overlay'); if (!o.innerHTML) return;
  o.innerHTML = ''; document.body.style.overflow = '';
  ['#main', '#footer', '#shell', '#header'].forEach(s => $(s).inert = false);
  $$('[data-act=menu]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  if (restore && lastFocus?.isConnected) lastFocus.focus({preventScroll: true});
}
const closeBtn = (cls = '') => `<button class="icon-btn ${cls}" type="button" data-act="close" aria-label="Close">${icon('close')}</button>`;
const drawerShell = (title, body, foot = '', {left = false, quiet = false} = {}) => `<section class="drawer ${left ? 'drawer--left' : ''} ${quiet ? 'no-anim' : ''}" role="dialog" aria-modal="true" aria-label="${title}"><div class="drawer-head"><h2>${title}</h2>${closeBtn()}</div><div class="drawer-body">${body}</div>${foot ? `<div class="drawer-foot">${foot}</div>` : ''}</section>`;
const shipBar = () => { const t = totals(), left = Math.max(0, 599 - t.net); return `<div class="ship"><span>${left ? `${money(left)} to free demo delivery` : 'Free demo delivery unlocked'}</span><div class="meter"><i style="width:${Math.min(100, t.net / 599 * 100)}%"></i></div></div>`; };
function lineItems() {
  return state.cart.map((x, i) => { const p = product(x.h), v = variant(p, x.v); return `<article class="line" style="--f:${p.color}"><a class="card-media" href="#/product/${p.handle}" tabindex="-1" aria-hidden="true">${media(p, {food: false, eager: true})}</a><div><h3><a href="#/product/${p.handle}">${esc(p.title)}</a></h3><small>${v.title}${x.bundle ? ` · Box of ${x.bundle.split('-')[0]}` : ''}</small><div class="qty qty--sm"><button type="button" aria-label="Decrease ${esc(p.title)}" data-act="cq" data-i="${i}" data-d="-1">−</button><span>${x.q}</span><button type="button" aria-label="Increase ${esc(p.title)}" data-act="cq" data-i="${i}" data-d="1" ${available(x.h, x.v) ? '' : 'disabled'}>+</button></div></div><div class="line-end"><span class="price">${money(v.price * x.q)}</span><button class="line-remove" type="button" data-act="remove" data-i="${i}" aria-label="Remove ${esc(p.title)}">Remove</button></div></article>`; }).join('');
}
function upsell() {
  const have = new Set(state.cart.map(x => x.h));
  const list = ['peanut-jaggery-bar', 'chana-jor-garam', 'himalayan-salt-makhana', 'bombay-chivda', 'coconut-cacao-bar'].filter(h => !have.has(h) && available(h, product(h).variants[0].id)).slice(0, 2).map(product);
  return list.length ? `<div class="upsell"><b>Small additions</b>${list.map(p => `<div class="upsell-item" style="--f:${p.color}"><span class="card-media">${media(p, {food: false, eager: true})}</span><span>${esc(p.title)}<small>${money(p.price)}</small></span><button class="chip" type="button" data-act="upsell" data-h="${p.handle}" aria-label="Add ${esc(p.title)}">Add</button></div>`).join('')}</div>` : '';
}
function summaryRows() { const t = totals(); return `<div class="sum"><span>Subtotal</span><b>${money(t.subtotal)}</b></div>${t.box ? `<div class="sum"><span>Box saving (sample)</span><b>−${money(t.box)}</b></div>` : ''}${t.code ? `<div class="sum"><span>DESI10 (sample)</span><b>−${money(t.code)}</b></div>` : ''}<div class="sum"><span>Delivery (sample)</span><b>${t.shipping ? money(t.shipping) : 'Free'}</b></div><div class="sum sum--total"><span>Total</span><span>${money(t.total)}</span></div>`; }
function cartDrawer(quiet = false) {
  const has = state.cart.length;
  layer(drawerShell(`Your bag (${cartCount()})`, has ? shipBar() + lineItems() + upsell() : empty('Your bag is empty.', 'Thirty flavours are waiting.', 'shop', 'Start shopping'), has ? `${summaryRows()}${btn('Checkout preview', 'checkout', 'btn--block')}${link('View full bag', 'cart')}` : '', {quiet}), {quiet});
  if (!quiet) $('#overlay [aria-label=Close]').focus();
}
function menu() {
  layer(drawerShell('Menu', `<nav class="menu-links" aria-label="Mobile">${[['Shop all', 'shop', '30 flavours'], ...C.map(c => [c.title.replace('Energy & Protein Bars', 'Bars').replace('Breakfast Essentials', 'Breakfast'), 'collection/' + c.id, c.count]), ['Build a box', 'box', ''], ['Subscribe', 'subscription', '']].map(([t, p, s]) => `<a href="#/${p}">${t}<small>${s}</small></a>`).join('')}</nav><div class="menu-sub">${[['Best sellers', 'collection/bestsellers'], ['New', 'collection/new'], [`Saved (${state.wishes.length})`, 'wishlist'], ['Journal', 'recipes'], ['Our story', 'about'], ['Gifting enquiries', 'corporate'], ['Contact', 'contact'], ['Account', 'account']].map(([t, p]) => `<a href="#/${p}">${t}</a>`).join('')}</div>`, '', {left: true}));
  $$('[data-act=menu]').forEach(b => b.setAttribute('aria-expanded', 'true'));
  $('#overlay [aria-label=Close]').focus();
}
function searchLayer() {
  searchIndex = -1;
  layer(`<section class="searchlayer" role="dialog" aria-modal="true" aria-label="Search"><form class="searchbar" data-form="search" role="search"><label class="sr" for="q">Search products</label><input id="q" type="search" name="q" placeholder="Search the pantry" autocomplete="off">${closeBtn()}</form><div class="search-sugg">${['Makhana', 'Spicy', 'Chocolate', 'Millet', 'Jaggery', 'Cashew', 'Gift'].map(s => `<button class="chip" type="button" data-act="suggest" data-q="${s}">${s}</button>`).join('')}</div><p class="results-line" id="search-status" aria-live="polite"></p><div class="search-results" id="search-results"></div></section>`);
  predict(''); $('#q').focus();
}
const matches = (p, q) => [p.title, p.categoryTitle, p.flavour, p.ingredients, p.sub, p.hindi, p.category].join(' ').toLowerCase().includes(q);
function predict(raw) {
  const q = raw.toLowerCase().trim(), all = q ? P.filter(p => matches(p, q)) : P.filter(p => p.bestseller);
  searchIndex = -1;
  $('#search-status').innerHTML = q ? (all.length ? `${all.length} match${all.length > 1 ? 'es' : ''} <a class="link" href="#/search/${encodeURIComponent(q)}">View all results</a>` : `Nothing matches “${esc(raw)}”. Try an ingredient or a flavour.`) : 'Popular right now';
  $('#search-results').innerHTML = all.slice(0, 6).map(p => `<a class="sres" href="#/product/${p.handle}" style="--f:${p.color}"><span class="card-media">${media(p, {food: false, eager: true})}</span><b>${esc(p.title)}</b><span>${money(p.price)}</span></a>`).join('');
}
function quickView(p) {
  const sel = selection(p), v = variant(p, sel.v);
  layer(`<section class="modal" role="dialog" aria-modal="true" aria-label="Quick view: ${esc(p.title)}">${closeBtn('modal-x')}<div class="qv" style="--f:${p.color}" data-detail="${p.handle}"><div class="card-media">${media(p, {food: false, eager: true})}</div><div class="qv-body"><span class="small"><b>${no(p)}</b> · ${esc(p.flavour)}</span><h2>${esc(p.title)}</h2><div class="price" data-price>${priceHTML(v)}</div><p style="margin:14px 0 22px">${esc(p.description)}</p>${options(p, v)}<div data-buyrow>${buyRow(p, v, sel.q)}</div><p class="stock-note ${stockText(v)[1]}" data-stock>${stockText(v)[0]}</p><p style="margin-top:20px">${link('Full product details', 'product/' + p.handle)}</p></div></div></section>`);
  $('#overlay .modal-x').focus();
}

/* ---------- Page renderers needing state ---------- */
function applyFilters() {
  const host = $('#shop-grid'); if (!host) return;
  const f = state.filters, [kind, id = ''] = state.route.split('/');
  const q = f.q.toLowerCase().trim(), routeQ = kind === 'search' ? safeDecode(id).toLowerCase().trim() : '';
  let list = baseList(kind === 'collection' ? id : '').filter(p => (!routeQ || matches(p, routeQ)) && (!q || matches(p, q)) && (!f.flavour.length || f.flavour.includes(p.flavour)) && f.diet.every(d => p.diet.includes(d)) && shownPrice(p) <= f.price && (!f.stock || p.variants.some(v => v.stock)));
  if (f.sort === 'asc') list = [...list].sort((a, b) => shownPrice(a) - shownPrice(b));
  if (f.sort === 'desc') list = [...list].sort((a, b) => shownPrice(b) - shownPrice(a));
  if (f.sort === 'az') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
  $('#result-count').textContent = `${list.length} product${list.length === 1 ? '' : 's'}`;
  const tags = [...(f.q ? [['q', f.q, `“${f.q}”`]] : []), ...f.flavour.map(x => ['flavour', x, x]), ...f.diet.map(x => ['diet', x, x]), ...(f.price < 1199 ? [['price', '', `Up to ${money(f.price)}`]] : []), ...(f.stock ? [['stock', '', 'In stock']] : [])];
  $('#active-filters').innerHTML = tags.map(([k, v, t]) => `<button class="chip" type="button" data-act="unfilter" data-k="${k}" data-val="${esc(v)}" aria-label="Remove filter ${esc(t)}">${esc(t)} ✕</button>`).join('') + (tags.length ? '<button class="link" type="button" data-act="reset-filters">Clear all</button>' : '');
  $('#filter-count').textContent = tags.length ? `(${tags.length})` : '';
  host.innerHTML = list.length ? grid(list) : `<div class="empty"><h2 class="h-md">Nothing on this shelf matches.</h2><p>Loosen a filter or try a different shelf.</p><button class="btn" type="button" data-act="reset-filters">Clear filters</button></div>`;
  $('[data-act=show-results]') && ($('[data-act=show-results]').textContent = `Show ${list.length} product${list.length === 1 ? '' : 's'}`);
  window.DCMotion.reveals(host); updateCounts();
}
function filterDrawer() { layer(drawerShell('Filter', filterPanel(), `<button class="btn btn--block" type="button" data-act="show-results">Show results</button><button class="btn btn--line btn--block" type="button" data-act="reset-filters">Clear filters</button>`)); applyFilters(); $('#overlay [aria-label=Close]').focus(); }

const boxQty = h => state.box.items.filter(x => x === h).length;
const boxPool = () => P.filter(p => p.category !== 'gifts');
function pruneBox() { const seen = {}; state.box.items = state.box.items.filter(h => { seen[h] = (seen[h] || 0) + 1; return seen[h] <= available(h, product(h).variants[0].id); }).slice(0, state.box.size); }
function renderBox(dropLast = false) {
  const host = $('#box-products'); if (!host) return;
  pruneBox(); saveBox();
  const b = state.box, full = b.items.length >= b.size, sub = state.route === 'subscription';
  const list = boxPool().filter(p => (!b.cat || p.category === b.cat) && (!b.flavour || p.flavour === b.flavour) && (!b.diet || p.diet.includes(b.diet)));
  const keep = document.activeElement?.closest?.('#box-products,#box-summary') ? [document.activeElement.dataset.act, document.activeElement.dataset.h, document.activeElement.dataset.d] : null;
  host.innerHTML = list.length ? list.map(p => { const n = boxQty(p.handle), left = available(p.handle, p.variants[0].id), can = !full && n < left; return `<article class="pk ${n ? 'is-in' : ''}" style="--f:${p.color}"><a class="card-media" href="#/product/${p.handle}" tabindex="-1" aria-hidden="true">${media(p, {food: false})}</a><h3>${esc(p.title)}</h3><small>${p.variants[0].title} · ${money(p.price)}</small>${n ? `<div class="qty qty--sm"><button type="button" aria-label="Remove one ${esc(p.title)}" data-act="box-qty" data-h="${p.handle}" data-d="-1">−</button><span>${n} in box</span><button type="button" aria-label="Add one ${esc(p.title)}" data-act="box-qty" data-h="${p.handle}" data-d="1" ${can ? '' : 'disabled'}>+</button></div>` : `<button class="pk-add" type="button" aria-label="Add ${esc(p.title)} to box" data-act="box-qty" data-h="${p.handle}" data-d="1" ${can ? '' : 'disabled'}>${!left ? 'Sold out' : full ? 'Box is full' : 'Add to box'}</button>`}</article>`; }).join('') : '<p>No snacks match. Change a filter.</p>';
  const subtotal = b.items.reduce((s, h) => s + product(h).price, 0), save = Math.round(subtotal * RATE(b.size)), done = b.items.length === b.size, left = b.size - b.items.length;
  $('#box-summary').innerHTML = `<h2><span>Your box</span><span data-box-count>${b.items.length}/${b.size}</span></h2><div class="meter"><i style="width:${b.items.length / b.size * 100}%"></i></div>${tray(b.items, b.size, b.size === 4 ? 2 : b.size === 12 ? 4 : 3, true)}<div aria-live="polite" class="small">${done ? 'Your box is ready.' : `${left} slot${left > 1 ? 's' : ''} to fill.`}</div><div class="sum"><span>Packs</span><b>${money(subtotal)}</b></div><div class="sum"><span>${RATE(b.size) * 100}% sample saving</span><b>−${money(save)}</b></div><div class="sum sum--total" style="border-color:rgba(255,255,255,.25)"><span>${sub ? `Per ${state.plan} box` : 'Box total'}</span><span data-box-total>${money(subtotal - save)}</span></div><button class="btn btn--light btn--block" type="button" data-act="box-add" ${done ? '' : 'disabled'}><span>${sub ? 'Preview subscription' : 'Add box to bag'}</span>${icon('arrow')}</button>${sub ? `<button class="btn btn--line btn--block" type="button" data-act="box-once" ${done ? '' : 'disabled'}><span>Add as a one-time box</span></button>` : ''}<div style="display:flex;justify-content:space-between;gap:12px"><button class="link" type="button" data-act="box-surprise">${done ? 'Shuffle my box' : 'Fill the rest for me'}</button>${b.items.length ? '<button class="link" type="button" data-act="box-clear">Empty box</button>' : ''}</div>`;
  if (dropLast) $$('#box-summary .slot img')[b.items.length - 1]?.classList.add('drop');
  const bar = $('#tray-bar');
  if (bar) { bar.innerHTML = `<span>${b.items.length}/${b.size} packs · ${money(subtotal - save)}</span><button class="btn btn--light btn--sm" type="button" data-act="${done ? 'box-add' : 'box-jump'}"><span>${done ? (sub ? 'Preview plan' : 'Add box') : 'View box'}</span></button>`; document.body.classList.add('has-traybar'); }
  if (keep?.[0]) { const again = $(`[data-act="${keep[0]}"]${keep[1] ? `[data-h="${keep[1]}"]` : ''}${keep[2] ? `[data-d="${keep[2]}"]` : ''}:not(:disabled)`) || $(`[data-act="box-qty"][data-h="${keep[1]}"]:not(:disabled)`); again?.focus({preventScroll: true}); }
}
function commitBox() {
  if (state.box.items.length !== state.box.size) return;
  const need = state.box.items.reduce((m, h) => (m[h] = (m[h] || 0) + 1, m), {});
  if (Object.entries(need).some(([h, q]) => available(h, product(h).variants[0].id) < q)) return notify('Some snacks are no longer available.');
  const key = `${state.box.size}-${Date.now()}`;
  Object.entries(need).forEach(([h, q]) => add(h, undefined, q, key, true));
  state.box.items = []; saveBox(); renderBox(); cartDrawer();
}
function planPreview(summary) {
  layer(`<section class="modal" role="dialog" aria-modal="true" aria-label="Plan preview" style="width:min(560px,calc(100% - 24px))">${closeBtn('modal-x')}<div class="qv-body" style="display:grid;gap:16px"><h2>Your plan preview</h2><p class="lede">${summary}</p><p class="notice">Nothing has been subscribed or charged. A live store needs a configured subscription provider and customer authorisation at checkout.</p>${btn('Keep browsing', 'shop', 'btn--block')}</div></section>`);
  $('#overlay .modal-x').focus();
}

const wishlistPage = () => `${phead('Saved for later.', 'Your wishlist stays in this browser.', [['Wishlist']])}<section class="wrap sec--tight" style="padding-bottom:110px">${state.wishes.length ? `<h2 class="sr">Saved products</h2><div style="margin-bottom:28px"><button class="btn btn--line btn--sm" type="button" data-act="wish-all">Add all to bag</button></div>${grid(state.wishes.map(product))}` : empty('Nothing saved yet.', 'Tap the heart on any pack to keep it here.')}</section>`;
const cartBody = () => state.cart.length ? `<div class="cartgrid"><div><h2 class="sr">Items</h2>${shipBar()}${lineItems()}<div style="max-width:520px">${pinForm('pin-cart')}</div></div><aside class="summarybox"><h2 class="h-md">Summary</h2><form class="inline" data-form="coupon"><label class="sr" for="coupon">Discount code</label><input id="coupon" name="coupon" type="text" value="${esc(state.coupon)}" placeholder="Discount code (DESI10)"><button class="btn btn--sm">Apply</button></form>${summaryRows()}${btn('Checkout preview', 'checkout', 'btn--block')}<p class="small muted">Demo only. No payment is taken.</p></aside></div>` : empty('Your bag is empty.', 'Thirty flavours are waiting.', 'shop', 'Start shopping');
const cartPage = () => `${phead('Your bag.', '', [['Bag']])}<section class="wrap sec--tight" id="cart-body" style="padding-bottom:110px">${cartBody()}</section>`;
const checkoutPage = () => `${phead('Checkout preview.', 'This is where the live store hands over to Shopify’s secure checkout.', [['Bag', 'cart'], ['Checkout preview']])}<section class="wrap sec--tight" style="padding-bottom:110px"><div class="cartgrid"><div class="prose"><h2>No order is created here.</h2><p>No address or payment details are collected. On Shopify, taxes, shipping, discounts, UPI, cards and COD are handled by the merchant’s checkout configuration.</p><div>${btn('Back to your bag', 'cart', 'btn--line')}</div></div><aside class="summarybox"><h2 class="h-md">Order summary</h2>${summaryRows()}</aside></div></section>`;

/* ---------- Router ---------- */
const safeDecode = s => { try { return decodeURIComponent(s); } catch { return ''; } };
function describe(title, text) { document.title = `${title} | Desi Crunch`; $('meta[name=description]').content = text; }
function route({keepScroll = false} = {}) {
  const raw = location.hash.startsWith('#/') ? location.hash.slice(2) : '';
  const [kind = '', ...rest] = raw.split('/'), param = rest.join('/');
  const changed = raw !== state.route;
  if (changed && ['shop', 'collection', 'search'].includes(kind)) state.filters = emptyFilters();
  state.route = raw;
  closeLayer(false); $('#mega').hidden = true; $('[data-act=mega]').setAttribute('aria-expanded', 'false'); $('#header').classList.remove('is-open');
  document.body.classList.remove('has-traybar'); $('#toast').hidden = true;
  window.DCMotion.destroy();
  let html, title = 'Desi roots, modern cravings', text = 'Thirty Indian snack flavours: makhana, millets, namkeen, nuts and mithai. A concept storefront.';
  if (!kind) html = home();
  else if (kind === 'shop' || kind === 'collection' || kind === 'search') { const q = kind === 'search' ? safeDecode(param) : ''; html = collectionPage(kind === 'collection' ? param : '', q); title = q ? `Search: ${q}` : cat(param)?.title || ALIASES[param]?.[0] || 'Shop all'; if (kind === 'collection' && !cat(param) && !ALIASES[param]) html = null; }
  else if (kind === 'product' && product(param)) { const p = product(param); html = productPage(p); state.recent = [p.handle, ...state.recent.filter(h => h !== p.handle)].slice(0, 8); store.set('recent', state.recent); title = p.title; text = p.seoDescription; }
  else if (kind === 'box' || kind === 'subscription') { html = boxPage(kind === 'subscription'); title = kind === 'box' ? 'Build your own snack box' : 'Subscribe'; }
  else if (kind === 'wishlist') { html = wishlistPage(); title = 'Wishlist'; }
  else if (kind === 'cart') { html = cartPage(); title = 'Your bag'; }
  else if (kind === 'checkout') { html = checkoutPage(); title = PAGES.checkout; }
  else if (kind === 'journal' && ARTICLES.find(a => a.slug === param)) { const a = ARTICLES.find(a => a.slug === param); html = journalPage(a); title = a.title; text = a.dek; }
  else if (PAGES[kind]) { html = infoPage(kind); title = PAGES[kind]; }
  if (!html) { html = `<section class="wrap sec"><p class="big404" aria-hidden="true">404</p>${empty('This pack has left the shelf.', 'The page you were after is not here.', '', 'Back home')}<h1 class="sr">Page not found</h1></section>`; title = 'Page not found'; }
  const main = $('#main');
  document.body.classList.toggle('has-hero', !kind);
  main.innerHTML = html;
  main.classList.remove('page-enter'); main.offsetWidth; if (changed) main.classList.add('page-enter');
  describe(title, text);
  ldJSON(kind === 'product' ? product(param) : null);
  if (!keepScroll) window.scrollTo(0, 0);
  applyFilters(); renderBox(); updateCounts();
  window.DCMotion.init(document);
  window.DCMotion.header();
  watchSticky();
  if (changed && routed) main.focus({preventScroll: true});
  routed = true;
}
let routed = false, stickyIO;
function ldJSON(p) { $('#ld')?.remove(); if (!p) return; const s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'ld'; s.textContent = JSON.stringify({'@context': 'https://schema.org', '@type': 'Product', name: p.title, description: p.description, image: A + p.image, sku: p.variants[0].sku, brand: {'@type': 'Brand', name: 'Desi Crunch'}}); document.head.append(s); }
function watchSticky() {
  stickyIO?.disconnect();
  const row = $('.pdp [data-buyrow]'), bar = $('#stickybuy'); if (!row || !bar) return;
  stickyIO = new IntersectionObserver(([e]) => { const on = !e.isIntersecting && e.boundingClientRect.top < 0; bar.classList.toggle('is-on', on); document.body.classList.toggle('has-traybar', on); });
  stickyIO.observe(row);
}
function showSlide(i) { const slides = $$('.gslide'); if (!slides[i]) return; slides.forEach((s, j) => s.classList.toggle('is-on', i === j)); $$('.thumb').forEach((t, j) => t.setAttribute('aria-pressed', i === j)); }
function updateDetail(h, variantChanged = false) {
  const p = product(h), s = selection(p), v = variant(p, s.v);
  $$(`[data-detail="${h}"]`).forEach(el => {
    $('[data-price]', el).innerHTML = priceHTML(v);
    $$('[data-act=variant]', el).forEach(b => b.setAttribute('aria-checked', b.dataset.v === v.id));
    $$('[data-act=mode]', el).forEach(b => b.setAttribute('aria-checked', b.dataset.m === s.mode));
    $('[data-qty]', el).textContent = s.q; $('[data-buy-total]', el).textContent = money(v.price * s.q);
    const [t, c] = stockText(v), note = $('[data-stock]', el); note.textContent = t; note.className = 'stock-note ' + c;
    $('[data-sku]', el) && ($('[data-sku]', el).textContent = v.sku);
    $('[data-cadence]', el) && ($('[data-cadence]', el).hidden = s.mode !== 'sub');
  });
  $$(`[data-act=buy][data-h="${h}"]`).forEach(b => { b.disabled = !v.stock; $('[data-buy-label]', b).textContent = !v.stock ? 'Sold out' : s.mode === 'sub' ? 'Preview plan' : 'Add to bag'; });
  $('[data-sticky-meta]') && ($('[data-sticky-meta]').textContent = `${v.title} · ${money(v.price)}`);
  if (variantChanged && !$('#overlay .qv')) { const twin = p.variants.indexOf(v) > 0; const i = $$('.gslide').findIndex(x => x.dataset.kind === 'duo'); showSlide(twin && i > -1 ? i : 0); }
}
function refreshCart() {
  if ($('#overlay .drawer')) { const top = $('#overlay .drawer-body').scrollTop; cartDrawer(true); $('#overlay .drawer-body').scrollTop = top; ($('#overlay [aria-label=Close]')).focus({preventScroll: true}); }
  if ($('#cart-body')) $('#cart-body').innerHTML = cartBody();
  updateCounts();
}
const bagTarget = () => $$('.hdr [data-act=cart]').find(e => e.getClientRects().length);
function addWithFlight(from, h, id, q = 1) {
  if (!add(h, id, q, '', true)) return false;
  const img = from?.closest('.card, .pdp, .qv')?.querySelector('.card-media .pack, .gslide.is-on img, .qv .pack');
  const inLayer = !!from?.closest('#overlay');
  if (img && !inLayer && !window.DCMotion.reduced()) { window.DCMotion.fly(img, bagTarget()); setTimeout(() => { if (!$('#overlay').innerHTML) cartDrawer(); }, 720); }
  else cartDrawer();
  return true;
}

/* ---------- Events ---------- */
document.addEventListener('click', e => {
  const mega = $('#mega');
  if (mega && !mega.hidden && !e.target.closest('#mega,[data-act=mega]')) { mega.hidden = true; $('#header').classList.remove('is-open'); $('[data-act=mega]').setAttribute('aria-expanded', 'false'); }
  const same = e.target.closest('a[href^="#/"]');
  if (same && same.getAttribute('href') === location.hash) { closeLayer(false); if (mega) mega.hidden = true; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const {act, h, v, d, i, f, size, plan, other, m, k} = b.dataset;
  if (act === 'menu') menu();
  else if (act === 'mega') { mega.hidden = !mega.hidden; b.setAttribute('aria-expanded', !mega.hidden); $('#header').classList.toggle('is-open', !mega.hidden); }
  else if (act === 'search') searchLayer();
  else if (act === 'suggest') { $('#q').value = b.dataset.q; predict(b.dataset.q); $('#q').focus(); }
  else if (act === 'cart') cartDrawer();
  else if (act === 'close') closeLayer();
  else if (act === 'wish') {
    const had = state.wishes.includes(h); state.wishes = had ? state.wishes.filter(x => x !== h) : [...state.wishes, h]; persist(); notify(had ? 'Removed from your wishlist' : 'Saved to your wishlist');
    if (state.route === 'wishlist' && !$('#overlay').innerHTML) { $('#main').innerHTML = wishlistPage(); window.DCMotion.reveals($('#main')); updateCounts(); }
  }
  else if (act === 'wish-all') { let n = 0; state.wishes.forEach(h => { const p = product(h), x = p.variants.find(v => available(h, v.id)); if (x && add(h, x.id, 1, '', true)) n++; }); n ? cartDrawer() : notify('Nothing available to add.'); }
  else if (act === 'quick') quickView(product(h));
  else if (act === 'add') addWithFlight(b, h, v);
  else if (act === 'upsell') { if (add(h, undefined, 1, '', true)) refreshCart(); }
  else if (act === 'variant') { const s = selection(product(h)); s.v = v; s.q = 1; updateDetail(h, true); }
  else if (act === 'mode') { selection(product(h)).mode = m; updateDetail(h); }
  else if (act === 'dq') { const p = product(h), s = selection(p), max = Math.max(1, available(h, s.v)); s.q = Math.max(1, Math.min(max, s.q + Number(d))); updateDetail(h); if (Number(d) > 0 && s.q === max) notify('That is the sample stock available.'); }
  else if (act === 'buy') { const p = product(h), s = selection(p); if (s.mode === 'sub' && !b.closest('.qv')) planPreview(`${s.q} × ${esc(p.title)} (${variant(p, s.v).title}), delivered ${state.plan}.`); else addWithFlight(b.closest('.pdp,.qv') ? b : $('.pdp'), h, s.v, s.q); }
  else if (act === 'pair') { const ok = [h, other].every(x => available(x, product(x).variants[0].id)); if (ok) { add(h, undefined, 1, '', true); add(other, undefined, 1, '', true); cartDrawer(); } else notify('One of these is unavailable.'); }
  else if (act === 'slide') showSlide(Number(i));
  else if (act === 'zoom') { const img = $('.gslide.is-on img'), p = product(h); layer(`<section class="modal lightbox" role="dialog" aria-modal="true" aria-label="Enlarged image" style="--f:${p.color};width:min(900px,calc(100% - 24px))">${closeBtn('modal-x')}<img src="${img.getAttribute('src')}" alt="${esc(img.alt || p.title)}"></section>`); $('#overlay .modal-x').focus(); }
  else if (act === 'cq') { const x = state.cart[Number(i)]; if (!x) return; if (Number(d) > 0 && !available(x.h, x.v)) return notify('Sample stock limit reached.'); x.q += Number(d); if (x.q <= 0) state.cart.splice(Number(i), 1); persist(); refreshCart(); }
  else if (act === 'remove') { state.cart.splice(Number(i), 1); persist(); refreshCart(); }
  else if (act === 'mood') { $$('.mood-tab').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#mood-grid').innerHTML = grid(P.filter(p => p.flavour === f).slice(0, 4)); window.DCMotion.reveals($('#mood-grid')); updateCounts(); }
  else if (act === 'plan-link') { state.plan = plan; store.set('plan', plan); }
  else if (act === 'filters') filterDrawer();
  else if (act === 'show-results') { closeLayer(); $('.results-line')?.scrollIntoView({block: 'center'}); }
  else if (act === 'unfilter') { const F = state.filters; if (k === 'flavour' || k === 'diet') F[k] = F[k].filter(x => x !== b.dataset.val); else F[k] = emptyFilters()[k]; applyFilters(); }
  else if (act === 'reset-filters') { const sort = state.filters.sort; state.filters = {...emptyFilters(), sort}; applyFilters(); if ($('#overlay .filters')) filterDrawer(); }
  else if (act === 'box-size') { const n = Number(size); if (state.box.items.length > n) return notify(`Remove ${state.box.items.length - n} snack(s) before choosing a smaller box.`); state.box.size = n; $$('.size').forEach(x => x.setAttribute('aria-pressed', x === b)); renderBox(); }
  else if (act === 'box-cat') { state.box.cat = b.dataset.cat; $$('[data-act=box-cat]').forEach(x => x.setAttribute('aria-pressed', x === b)); renderBox(); }
  else if (act === 'plan') { state.plan = plan; store.set('plan', plan); $$('.cad').forEach(x => x.setAttribute('aria-pressed', x === b)); renderBox(); }
  else if (act === 'box-qty') { if (Number(d) > 0) { if (state.box.items.length >= state.box.size || boxQty(h) >= available(h, product(h).variants[0].id)) return; state.box.items.push(h); renderBox(true); } else { const at = state.box.items.lastIndexOf(h); if (at > -1) state.box.items.splice(at, 1); renderBox(); } }
  else if (act === 'box-remove') { const at = state.box.items.lastIndexOf(h); if (at > -1) state.box.items.splice(at, 1); renderBox(); }
  else if (act === 'box-surprise') { if (state.box.items.length === state.box.size) state.box.items = []; const pool = boxPool().filter(p => (!state.box.diet || p.diet.includes(state.box.diet)) && (!state.box.cat || p.category === state.box.cat) && (!state.box.flavour || p.flavour === state.box.flavour)).sort(() => Math.random() - .5); for (let pass = 0; pass < 12 && state.box.items.length < state.box.size; pass++) for (const p of pool) if (state.box.items.length < state.box.size && boxQty(p.handle) <= pass && boxQty(p.handle) < available(p.handle, p.variants[0].id)) state.box.items.push(p.handle); renderBox(); }
  else if (act === 'box-clear') { state.box.items = []; renderBox(); }
  else if (act === 'box-jump') $('#box-summary').scrollIntoView({behavior: window.DCMotion.reduced() ? 'auto' : 'smooth', block: 'start'});
  else if (act === 'box-add') { if (state.box.items.length !== state.box.size) return; if (state.route === 'subscription') planPreview(`A box of ${state.box.size}, delivered ${state.plan}: ${state.box.items.map(x => esc(product(x).title)).join(', ')}.`); else commitBox(); }
  else if (act === 'box-once') commitBox();
  else if (act === 'clear-data') { state.cart = []; state.wishes = []; state.recent = []; state.coupon = ''; state.box.items = []; ['cart', 'wish', 'recent', 'coupon', 'box', 'plan'].forEach(store.del); updateCounts(); notify('Saved demo data cleared.'); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') predict(t.value);
  if (t.id === 'filter-q') { state.filters.q = t.value; applyFilters(); }
  if (t.id === 'filter-price') { state.filters.price = Number(t.value); $('#price-out').textContent = money(t.value); applyFilters(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.filter) { const k = t.dataset.filter; state.filters[k] = t.checked ? [...state.filters[k], t.value] : state.filters[k].filter(x => x !== t.value); applyFilters(); }
  if (t.id === 'filter-stock') { state.filters.stock = t.checked; applyFilters(); }
  if (t.id === 'sort') { state.filters.sort = t.value; applyFilters(); }
  if (t.id === 'box-flavour') { state.box.flavour = t.value; renderBox(); }
  if (t.id === 'box-diet') { state.box.diet = t.value; renderBox(); }
  if (t.matches('[data-cadence-select]')) { state.plan = t.value; store.set('plan', t.value); }
});
document.addEventListener('submit', e => {
  const form = e.target, kind = form.dataset.form; if (!kind) return;
  e.preventDefault();
  const data = new FormData(form), note = $('.form-note', form);
  if (kind === 'search') { if (searchIndex > -1) { const a = $$('#search-results a')[searchIndex]; if (a) location.hash = a.getAttribute('href'); return; } const q = String(data.get('q')).trim(); if (!q) return; const next = '#/search/' + encodeURIComponent(q); location.hash === next ? closeLayer() : location.hash = next; }
  if (kind === 'pin') { const pin = String(data.get('pin')).trim(); $('[role=status]', form).textContent = !/^[1-9][0-9]{5}$/.test(pin) ? 'Enter a valid six-digit pincode.' : /^(11|12|20|22|40|41|56|60|70|75|80)/.test(pin) ? `Sample result: ${pin} is serviceable in about 3–6 business days. COD depends on the merchant.` : `Sample result: no coverage record for ${pin}. A live store checks with its carrier.`; }
  if (kind === 'coupon') { const c = String(data.get('coupon')).trim().toUpperCase(); if (c && c !== 'DESI10') return notify('That code is not recognised.'); state.coupon = c; persist(); refreshCart(); notify(c ? 'DESI10 applied' : 'Discount code removed'); }
  if (kind === 'inquiry') note.textContent = 'All details look complete. This is a demo, so nothing was sent.';
  if (kind === 'tracking') note.textContent = 'No order exists for this reference in the demo.';
  if (kind === 'newsletter') { form.reset(); note.textContent = 'That email looks right. This demo does not sign you up.'; }
});
document.addEventListener('keydown', e => {
  const o = $('#overlay');
  if (e.key === 'Escape') { if (o.innerHTML) closeLayer(); else if (!$('#mega').hidden) { $('#mega').hidden = true; $('#header').classList.remove('is-open'); const b = $('[data-act=mega]'); b.setAttribute('aria-expanded', 'false'); b.focus(); } }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.id === 'q') { const list = $$('#search-results a'); if (!list.length) return; e.preventDefault(); searchIndex = (searchIndex + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; list.forEach((a, i) => a.classList.toggle('is-active', i === searchIndex)); $('#search-status').textContent = `${list[searchIndex].querySelector('b').textContent}: press Enter to open`; }
  if (e.target.matches?.('[role=radio]') && /^Arrow/.test(e.key)) { const g = $$('[role=radio]', e.target.closest('[role=radiogroup]')), n = g[(g.indexOf(e.target) + (/Right|Down/.test(e.key) ? 1 : -1) + g.length) % g.length]; e.preventDefault(); n.focus(); n.click(); }
  if (e.key === 'Tab' && o.innerHTML) { const f = $$(FOCUSABLE, o).filter(x => x.getClientRects().length); if (!f.length) return; const first = f[0], last = f.at(-1); if (e.shiftKey && (document.activeElement === first || !o.contains(document.activeElement))) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
});
$('.skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); $('#main').scrollIntoView(); });
window.addEventListener('hashchange', () => route());
document.addEventListener('dc:relayout', () => { window.DCMotion.init(document); });
shell(); route();
