/* DESI CRUNCH Shopify storefront behaviour. All prices, stock and carts come from Shopify. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const DC = window.DC || {};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = cents => new Intl.NumberFormat(document.documentElement.lang || 'en-IN', { style: 'currency', currency: DC.currency || 'INR', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
const path = p => (DC.root || '/').replace(/\/$/, '') + '/' + p;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const list = v => Array.isArray(v) ? v : [];
const assetBase = () => $('#dc-assets')?.dataset.base || '';
const icon = n => ({ close: '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>', heart: '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M20.6 8.7c0 4.7-8.6 10-8.6 10s-8.6-5.3-8.6-10A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8.6 1.7Z"/></svg>', arrow: '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h17m-6-6 6 6-6 6"/></svg>' }[n]);
const closeBtn = (cls = '') => `<button class="icon-btn ${cls}" type="button" data-close aria-label="Close">${icon('close')}</button>`;

async function request(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { Accept: 'application/json', ...(options.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.description || data.message || 'Something went wrong. Please try again.');
  return data;
}
const postJSON = (url, body) => request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

let toastTimer;
function notify(text) { const el = $('#dc-toast'); if (!el) return; el.textContent = text; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, 3600); }

/* ---------- Layers: one overlay, optional server-rendered panel borrowed into it ---------- */
let lastFocus, borrowed;
const siblings = () => $$('body > *').filter(e => !['dc-overlay', 'dc-toast'].includes(e.id) && !['SCRIPT', 'TEMPLATE', 'STYLE'].includes(e.tagName));
function giveBack() { if (!borrowed) return; borrowed.node.hidden = true; borrowed.marker.replaceWith(borrowed.node); borrowed = null; }
function layer(html, { scrim = true, quiet = false } = {}) {
  const o = $('#dc-overlay');
  if (!o.childElementCount) lastFocus = document.activeElement;
  giveBack();
  o.innerHTML = (scrim ? `<div class="scrim ${quiet ? 'no-anim' : ''}" data-close></div>` : '') + html;
  document.body.style.overflow = 'hidden';
  siblings().forEach(e => e.inert = true);
}
function openPanel(id) {
  const node = document.getElementById(id); if (!node) return;
  layer('');
  const marker = document.createComment('panel');
  node.replaceWith(marker); node.hidden = false; $('#dc-overlay').append(node); borrowed = { node, marker };
  $('[data-close]', node)?.focus();
}
function closeLayer() {
  const o = $('#dc-overlay'); if (!o?.childElementCount) return;
  giveBack(); o.innerHTML = ''; document.body.style.overflow = '';
  siblings().forEach(e => e.inert = false);
  $$('[data-menu]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
}
const drawer = (title, body, foot = '', { left = false, quiet = false } = {}) => `<section class="drawer ${left ? 'drawer--left' : ''} ${quiet ? 'no-anim' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="drawer-head"><h2>${esc(title)}</h2>${closeBtn()}</div><div class="drawer-body">${body}</div>${foot ? `<div class="drawer-foot">${foot}</div>` : ''}</section>`;
const focusClose = () => $('#dc-overlay [data-close][aria-label]')?.focus({ preventScroll: true });
function menu(button) {
  const tpl = $('#dc-menu'); if (!tpl) return;
  layer(drawer('Menu', tpl.innerHTML, '', { left: true }));
  button.setAttribute('aria-expanded', 'true'); focusClose();
}
function setMega(open) {
  const mega = $('#Mega'); if (!mega) return;
  mega.hidden = !open; $('.hdr')?.classList.toggle('is-open', open); $('[data-mega]')?.setAttribute('aria-expanded', String(open));
}

/* ---------- Product cards built from Shopify product JSON ---------- */
const sized = (url, w) => url ? url + (url.includes('?') ? '&' : '?') + 'width=' + w : '';
function picture(src, handle, w) {
  const url = src ? sized(src, w) : assetBase() + handle + '.webp';
  return `<img class="pack" src="${esc(url)}" alt="" loading="lazy" onerror="this.remove()">`;
}
function jsCard(p) {
  const v = p.variants.find(x => x.available) || p.variants[0];
  return `<article class="card" style="--f:#8A8178"><div style="position:relative"><a class="card-media" href="${esc(p.url)}" tabindex="-1" aria-hidden="true">${picture(p.featured_image, p.handle, 720)}${p.available ? '' : '<span class="card-tag">Sold out</span>'}</a><button class="wish" type="button" data-wish="${esc(p.handle)}" data-url="${esc(p.url)}" data-title="${esc(p.title)}" aria-pressed="false" aria-label="Save ${esc(p.title)} to wishlist">${icon('heart')}</button></div><div class="card-body"><h3><a href="${esc(p.url)}">${esc(p.title)}</a></h3><small>${esc(p.type || '')}</small><div class="price">${money(v.price)}</div></div><form class="dc-add-form"><input type="hidden" name="id" value="${v.id}"><button class="card-add" type="submit" ${v.available && !p.requires_selling_plan ? '' : 'disabled'}>${v.available ? 'Add to bag' : 'Sold out'}</button></form></article>`;
}
const fetchProduct = handle => request(path('products/' + encodeURIComponent(handle) + '.js'));

/* ---------- Wishlist and recently viewed ---------- */
let wishes = list(read('dc-live-wish', [])).filter(x => x && x.handle);
function paintWishes() {
  $$('[data-wish]').forEach(b => b.setAttribute('aria-pressed', String(wishes.some(w => w.handle === b.dataset.wish))));
  $$('[data-wish-count]').forEach(e => e.textContent = wishes.length);
}
async function renderWishlist() {
  const host = $('[data-wishlist]'); if (!host) return;
  const blank = $('[data-wishlist-empty]');
  const found = await Promise.all(wishes.map(w => fetchProduct(w.handle).catch(() => null)));
  host.innerHTML = found.filter(Boolean).map(jsCard).join('');
  if (blank) blank.hidden = !!host.childElementCount;
  paintWishes();
}
function toggleWish(b) {
  const handle = b.dataset.wish, had = wishes.some(w => w.handle === handle);
  wishes = had ? wishes.filter(w => w.handle !== handle) : [...wishes, { handle, title: b.dataset.title, url: b.dataset.url }];
  save('dc-live-wish', wishes); paintWishes(); notify(had ? 'Removed from your wishlist' : 'Saved to your wishlist');
  if ($('[data-wishlist]') && had) renderWishlist();
}
async function recentlyViewed() {
  const data = $('script[data-recent-product]'); if (!data) return;
  let current; try { current = JSON.parse(data.textContent); } catch { return; }
  const others = list(read('dc-live-recent', [])).filter(x => x && x.handle && x.handle !== current.handle);
  save('dc-live-recent', [current, ...others].slice(0, 8));
  const section = $('[data-recent]'); if (!section || !others.length) return;
  const found = (await Promise.all(others.slice(0, 4).map(x => fetchProduct(x.handle).catch(() => null)))).filter(Boolean);
  if (!found.length) return;
  $('[data-recent-grid]', section).innerHTML = found.map(jsCard).join(''); section.hidden = false; paintWishes();
}
async function recommendations() {
  const host = $('[data-recommendations]'); if (!host || $('.card', host)) return;
  try {
    const html = await (await fetch(host.dataset.url)).text();
    const next = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-recommendations]');
    if (next?.querySelector('.card')) { host.innerHTML = next.innerHTML; window.DCMotion?.reveals(host); paintWishes(); }
  } catch {}
}

/* ---------- Bag ---------- */
let cartBusy = false;
const setCount = n => $$('[data-cart-count]').forEach(e => e.textContent = n);
function upsell(cart) {
  let items = []; try { items = JSON.parse($('#dc-upsell')?.textContent || '[]'); } catch {}
  const have = new Set(cart.items.map(i => i.product_id)), keys = new Set(cart.items.map(i => i.handle));
  items = items.filter(x => x.available && !keys.has(x.handle) && !have.has(x.id)).slice(0, 2);
  return items.length ? `<div class="upsell"><b>Small additions</b>${items.map(x => `<div class="upsell-item" style="--f:#8A8178"><span class="card-media">${picture(x.image, x.handle, 160)}</span><span>${esc(x.title)}<small>${money(x.price)}</small></span><button class="chip" type="button" data-quick-add="${x.id}" aria-label="Add ${esc(x.title)}">Add</button></div>`).join('')}</div>` : '';
}
async function cartDrawer({ quiet = false } = {}) {
  try {
    const cart = await request(path('cart.js'));
    setCount(cart.item_count);
    const threshold = DC.currency === 'INR' ? DC.threshold : 0, left = Math.max(0, threshold - cart.total_price);
    const ship = threshold ? `<div class="ship"><span>${left ? `${money(left)} to free delivery (confirmed at checkout)` : 'Free delivery threshold reached (confirmed at checkout)'}</span><div class="meter"><i style="width:${Math.min(100, cart.total_price / threshold * 100)}%"></i></div></div>` : '';
    const lines = cart.items.map(i => `<article class="line" style="--f:#8A8178"><a class="card-media" href="${esc(i.url)}" tabindex="-1" aria-hidden="true">${picture(i.image, i.handle, 200)}</a><div><h3><a href="${esc(i.url)}">${esc(i.product_title)}</a></h3><small>${esc([i.variant_title, i.selling_plan_allocation?.selling_plan?.name, i.properties?.['Snack box']].filter(Boolean).join(' · '))}</small><div class="qty qty--sm"><button type="button" aria-label="Decrease ${esc(i.product_title)}" data-change="${esc(i.key)}" data-q="${i.quantity - 1}">−</button><span>${i.quantity}</span><button type="button" aria-label="Increase ${esc(i.product_title)}" data-change="${esc(i.key)}" data-q="${i.quantity + 1}">+</button></div></div><div class="line-end"><span class="price">${money(i.final_line_price)}</span><button class="line-remove" type="button" data-change="${esc(i.key)}" data-q="0" aria-label="Remove ${esc(i.product_title)}">Remove</button></div></article>`).join('');
    const body = cart.items.length ? ship + lines + upsell(cart) : `<div class="empty"><h2 class="h-md">Your bag is empty.</h2><a class="btn" href="${esc(DC.allProducts)}"><span>Start shopping</span>${icon('arrow')}</a></div>`;
    const foot = cart.items.length ? `<div class="sum sum--total"><span>Subtotal</span><span>${money(cart.total_price)}</span></div><p class="small muted">Taxes and shipping are confirmed at checkout.</p><form action="${esc(DC.cart)}" method="post"><button class="btn btn--block" type="submit" name="checkout"><span>Secure checkout</span>${icon('arrow')}</button></form><a class="link" href="${esc(DC.cart)}">View full bag ${icon('arrow')}</a>` : '';
    const scroll = quiet ? $('#dc-overlay .drawer-body')?.scrollTop : 0;
    layer(drawer(`Your bag (${cart.item_count})`, body, foot, { quiet }), { quiet });
    if (quiet) $('#dc-overlay .drawer-body').scrollTop = scroll;
    focusClose();
  } catch (err) { notify(err.message); }
}
async function addItems(items) { await postJSON(DC.add + '.js', { items }); await cartDrawer(); }
async function refreshCartPage() {
  const host = $('[data-cart-section]'); if (!host) return;
  const html = await (await fetch(`${DC.cart}?section_id=${encodeURIComponent(host.dataset.cartSection)}`)).text();
  const next = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-cart-section]');
  if (next) { host.innerHTML = next.innerHTML; paintWishes(); }
}
async function changeLine(key, quantity) {
  if (cartBusy) return; cartBusy = true;
  try {
    const cart = await postJSON(DC.change + '.js', { id: key, quantity: Math.max(0, quantity) });
    setCount(cart.item_count);
    if ($('#dc-overlay .drawer')) await cartDrawer({ quiet: true });
    await refreshCartPage();
  } catch (err) { notify(err.message); await refreshCartPage(); }
  finally { cartBusy = false; }
}

/* ---------- Search ---------- */
let searchAbort, searchIndex = -1, searchTimer;
function searchLayer() {
  searchIndex = -1;
  layer(`<section class="searchlayer" role="dialog" aria-modal="true" aria-label="Search"><form class="searchbar" action="${esc(DC.search)}" method="get" role="search" data-search-form><label class="sr" for="dc-q">Search products</label><input id="dc-q" type="search" name="q" placeholder="Search the pantry" autocomplete="off" required><input type="hidden" name="type" value="product">${closeBtn()}</form><p class="results-line" id="dc-search-status" aria-live="polite">Start typing an ingredient or flavour.</p><div class="search-results" id="dc-results"></div></section>`);
  $('#dc-q').focus();
}
async function predict(q) {
  const out = $('#dc-results'), status = $('#dc-search-status'); if (!out) return;
  searchAbort?.abort(); searchIndex = -1;
  if (!q.trim()) { out.innerHTML = ''; status.textContent = 'Start typing an ingredient or flavour.'; return; }
  searchAbort = new AbortController();
  try {
    const data = await request(`${DC.predictive}.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=6`, { signal: searchAbort.signal });
    const items = data.resources?.results?.products || [];
    status.textContent = items.length ? `${items.length} suggestion${items.length > 1 ? 's' : ''}. Press Enter for all results.` : `Nothing matches “${q}”.`;
    out.innerHTML = items.map(p => `<a class="sres" href="${esc(p.url)}" style="--f:#8A8178"><span class="card-media">${picture(p.image, p.handle, 400)}</span><b>${esc(p.title)}</b><span>${money(Math.round(parseFloat(p.price) * 100))}</span></a>`).join('');
  } catch (err) { if (err.name !== 'AbortError') status.textContent = 'Suggestions are unavailable. Press Enter to search.'; }
}

/* ---------- Quick view ---------- */
async function quickView(handle) {
  try {
    const p = await fetchProduct(handle), v = p.variants.find(x => x.available) || p.variants[0];
    const text = new DOMParser().parseFromString(p.description || '', 'text/html').body.textContent.trim();
    const options = p.variants.length > 1 ? `<label class="field">Pack<select name="id" data-quick-variant>${p.variants.map(x => `<option value="${x.id}" data-price="${x.price}" ${x.available ? '' : 'disabled'} ${x.id === v.id ? 'selected' : ''}>${esc(x.title)} · ${money(x.price)}${x.available ? '' : ' · sold out'}</option>`).join('')}</select></label>` : `<input type="hidden" name="id" value="${v.id}">`;
    layer(`<section class="modal" role="dialog" aria-modal="true" aria-label="Quick view: ${esc(p.title)}">${closeBtn('modal-x')}<div class="qv" style="--f:#8A8178"><div class="card-media">${picture(p.featured_image, p.handle, 900)}</div><div class="qv-body"><h2>${esc(p.title)}</h2><div class="price" data-quick-price>${money(v.price)}</div><p style="margin:14px 0 22px">${esc(text.slice(0, 240))}${text.length > 240 ? '…' : ''}</p>${p.requires_selling_plan ? '' : `<form class="dc-add-form form">${options}<button class="btn btn--block" type="submit" ${v.available ? '' : 'disabled'}><span>${v.available ? 'Add to bag' : 'Sold out'}</span>${icon('arrow')}</button></form>`}<p style="margin-top:20px"><a class="link" href="${esc(p.url)}">Full product details ${icon('arrow')}</a></p></div></div></section>`);
    focusClose();
  } catch { location.href = path('products/' + encodeURIComponent(handle)); }
}

/* ---------- Product page ---------- */
const checkedVariant = () => $('[data-product] input[data-variant]:checked');
function showSlide(i) { const slides = $$('.gslide'); if (!slides[i]) return; slides.forEach((s, j) => s.classList.toggle('is-on', i === j)); $$('.thumb').forEach((t, j) => t.setAttribute('aria-pressed', String(i === j))); $$('.gslide:not(.is-on) video').forEach(v => v.pause()); }
function updateTotal() {
  const v = checkedVariant(), input = $('[data-product] input[name=quantity]'), total = $('[data-add-total]');
  if (v && input && total) total.textContent = money(Number(v.dataset.amount) * Math.max(1, Number(input.value) || 1));
}
function variantChanged() {
  const v = checkedVariant(); if (!v) return;
  const d = v.dataset, ok = d.available === 'true';
  $('[data-price]:not(input)').innerHTML = esc(d.price) + (d.compare ? `<s>${esc(d.compare)}</s>` : '');
  $$('[data-add]').forEach(b => { b.disabled = !ok; $('[data-add-label]', b).textContent = ok ? 'Add to bag' : 'Sold out'; });
  const stock = $('[data-stock]'); stock.textContent = ok ? 'In stock' : 'Sold out'; stock.classList.toggle('is-out', !ok);
  const sku = $('[data-sku]:not(input)'); if (sku) { sku.textContent = d.sku; sku.parentElement.hidden = !d.sku; }
  const meta = $('[data-sticky-meta]'); if (meta) meta.textContent = [d.title, d.price].filter(Boolean).join(' · ');
  const input = $('[data-product] input[name=quantity]');
  if (input) { Number(d.max) > 0 ? input.max = d.max : input.removeAttribute('max'); input.value = 1; }
  updateTotal();
  const slides = $$('.gslide');
  let i = d.mediaId ? slides.findIndex(s => s.dataset.media === d.mediaId) : -1;
  if (i < 0 && slides.some(s => s.hasAttribute('data-duo'))) {
    const index = $$('input[data-variant]').indexOf(v);
    i = index === 1 ? slides.findIndex(s => s.hasAttribute('data-duo')) : 0;
  }
  if (i > -1) showSlide(i);
  const url = new URL(location.href); url.searchParams.set('variant', v.value); history.replaceState({}, '', url);
}
let stickyIO;
function watchSticky() {
  stickyIO?.disconnect();
  const row = $('[data-buyrow]'), bar = $('[data-stickybuy]'); if (!row || !bar || !('IntersectionObserver' in window)) return;
  stickyIO = new IntersectionObserver(([e]) => { const on = !e.isIntersecting && e.boundingClientRect.top < 0; bar.classList.toggle('is-on', on); document.body.classList.toggle('has-traybar', on); });
  stickyIO.observe(row);
}

/* ---------- Snack box ---------- */
const saved = read('dc-live-box', {});
const box = { size: [4, 6, 8, 12].includes(saved?.size) ? saved.size : 4, items: list(saved?.items).map(String), filter: '' };
const pk = id => $(`[data-pk="${CSS.escape(id)}"]`);
const inBox = id => box.items.filter(x => x === id).length;
const canAdd = el => el.dataset.available === 'true' && box.items.length < box.size && (el.dataset.max === '' || inBox(el.dataset.pk) < Number(el.dataset.max));
function renderBox(drop = false) {
  const root = $('[data-box]'); if (!root) return;
  const seen = {};
  box.items = box.items.filter(id => { const el = pk(id); if (!el || el.dataset.available !== 'true') return false; seen[id] = (seen[id] || 0) + 1; return el.dataset.max === '' || seen[id] <= Number(el.dataset.max); }).slice(0, box.size);
  save('dc-live-box', { size: box.size, items: box.items });
  $$('[data-box-size]', root).forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.boxSize) === box.size)));
  $$('[data-pk]', root).forEach(el => {
    const n = inBox(el.dataset.pk), qty = $('[data-pk-qty]', el), button = $('.pk-add', el);
    el.hidden = !!box.filter && el.dataset.type !== box.filter;
    el.classList.toggle('is-in', n > 0); qty.hidden = !n; button.hidden = !!n;
    $('span', qty).textContent = `${n} in box`; $('[data-box-step="1"]', qty).disabled = !canAdd(el);
    button.disabled = !canAdd(el); button.textContent = el.dataset.available !== 'true' ? 'Sold out' : box.items.length >= box.size ? 'Box is full' : 'Add to box';
  });
  const done = box.items.length === box.size, total = box.items.reduce((s, id) => s + Number(pk(id).dataset.price), 0);
  $('[data-box-count]').textContent = `${box.items.length}/${box.size}`;
  $('[data-box-meter]').style.width = box.items.length / box.size * 100 + '%';
  const tray = $('[data-box-tray]'); tray.style.setProperty('--cols', box.size === 4 ? 2 : box.size === 12 ? 4 : 3);
  tray.innerHTML = Array.from({ length: box.size }, (_, i) => { const id = box.items[i]; if (!id) return `<div class="slot"><span aria-hidden="true">${i + 1}</span></div>`; const el = pk(id), img = $('.card-media img', el); return `<div class="slot">${img ? `<img src="${esc(img.currentSrc || img.src)}" alt="${esc(el.dataset.title)}">` : `<span>${esc(el.dataset.title)}</span>`}<button type="button" data-box-remove="${i}" aria-label="Remove ${esc(el.dataset.title)} from box"></button></div>`; }).join('');
  if (drop) $$('.slot img', tray)[box.items.length - 1]?.classList.add('drop');
  $('[data-box-status]').textContent = done ? 'Your box is ready.' : `${box.size - box.items.length} to go.`;
  $('[data-box-total]').textContent = money(total);
  $('[data-box-submit]').disabled = !done;
  const bar = $('[data-tray-bar]'); if (bar) { $('span', bar).textContent = `${box.items.length}/${box.size} packs · ${money(total)}`; document.body.classList.add('has-traybar'); }
}
function surprise() {
  if (box.items.length >= box.size) box.items = [];
  const pool = $$('[data-pk]').filter(el => el.dataset.available === 'true' && (!box.filter || el.dataset.type === box.filter)).sort(() => Math.random() - .5);
  for (let pass = 0; pass < 12 && box.items.length < box.size; pass++) for (const el of pool) if (canAdd(el) && inBox(el.dataset.pk) <= pass) box.items.push(el.dataset.pk);
  renderBox();
}
async function submitBox(button) {
  if (box.items.length !== box.size) return;
  button.disabled = true;
  const need = box.items.reduce((m, id) => (m[id] = (m[id] || 0) + 1, m), {}), label = `Box of ${box.size} · ${Date.now().toString(36).slice(-4).toUpperCase()}`;
  try { await addItems(Object.entries(need).map(([id, quantity]) => ({ id: Number(id), quantity, properties: { 'Snack box': label } }))); box.items = []; renderBox(); }
  catch (err) { notify(err.message); button.disabled = false; }
}

/* ---------- Events ---------- */
document.addEventListener('click', async e => {
  const mega = $('#Mega');
  if (mega && !mega.hidden && !e.target.closest('#Mega,[data-mega]')) setMega(false);
  const t = e.target.closest('button,a,[data-close]'); if (!t) return;
  const d = t.dataset;
  if (t.hasAttribute('data-close')) return closeLayer();
  if (t.hasAttribute('data-menu')) return menu(t);
  if (t.hasAttribute('data-mega')) return setMega($('#Mega').hidden);
  if (t.hasAttribute('data-search')) return searchLayer();
  if (t.hasAttribute('data-cart-open')) { if (e.metaKey || e.ctrlKey || $('[data-cart-section]')) return; e.preventDefault(); return cartDrawer(); }
  if (d.change !== undefined) { e.preventDefault(); return changeLine(d.change, Number(d.q)); }
  if (d.wish !== undefined) return toggleWish(t);
  if (d.quick !== undefined) return quickView(d.quick);
  if (d.quickAdd !== undefined) { t.disabled = true; try { await postJSON(DC.add + '.js', { items: [{ id: Number(d.quickAdd), quantity: 1 }] }); await cartDrawer({ quiet: true }); await refreshCartPage(); } catch (err) { notify(err.message); t.disabled = false; } return; }
  if (d.pair !== undefined) { t.disabled = true; try { await addItems(d.pair.split(',').map(id => ({ id: Number(id), quantity: 1 }))); } catch (err) { notify(err.message); } t.disabled = false; return; }
  if (d.openPanel !== undefined) return openPanel(d.openPanel);
  if (d.slide !== undefined) return showSlide(Number(d.slide));
  if (t.hasAttribute('data-zoom')) { const img = $('.gslide.is-on img'); if (!img) return notify('This item cannot be enlarged.'); layer(`<section class="modal lightbox" role="dialog" aria-modal="true" aria-label="Enlarged image" style="width:min(900px,calc(100% - 24px))">${closeBtn('modal-x')}<img src="${esc(img.currentSrc || img.src)}" alt="${esc(img.alt)}"></section>`); return focusClose(); }
  if (d.step !== undefined) { const input = $('input[name=quantity]', t.closest('.qty')); const max = Number(input.max) || Infinity; input.value = Math.max(1, Math.min(max, (Number(input.value) || 1) + Number(d.step))); return updateTotal(); }
  if (d.mood !== undefined) { const section = t.closest('section'); $$('.mood-tab', section).forEach(b => b.setAttribute('aria-pressed', String(b === t))); $$('[data-mood-panel]', section).forEach(p => p.hidden = p.dataset.moodPanel !== d.mood); return; }
  if (d.boxSize !== undefined) { const n = Number(d.boxSize); if (box.items.length > n) return notify(`Remove ${box.items.length - n} pack(s) before choosing a smaller box.`); box.size = n; return renderBox(); }
  if (d.boxFilter !== undefined) { box.filter = d.boxFilter; $$('[data-box-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === t))); return renderBox(); }
  if (d.boxStep !== undefined) { const el = t.closest('[data-pk]'); if (Number(d.boxStep) > 0) { if (!canAdd(el)) return; box.items.push(el.dataset.pk); return renderBox(true); } const at = box.items.lastIndexOf(el.dataset.pk); if (at > -1) box.items.splice(at, 1); return renderBox(); }
  if (d.boxRemove !== undefined) { box.items.splice(Number(d.boxRemove), 1); return renderBox(); }
  if (t.hasAttribute('data-box-surprise')) return surprise();
  if (t.hasAttribute('data-box-clear')) { box.items = []; return renderBox(); }
  if (t.hasAttribute('data-box-jump')) return $('.trayside')?.scrollIntoView({ behavior: window.DCMotion?.reduced() ? 'auto' : 'smooth' });
  if (t.hasAttribute('data-box-submit')) return submitBox(t);
});

document.addEventListener('submit', async e => {
  const form = e.target;
  if (form.matches('.dc-add-form')) {
    e.preventDefault();
    const button = e.submitter || $('[type=submit]', form);
    if (button?.disabled) return;
    const data = new FormData(form);
    if (!data.get('selling_plan')) data.delete('selling_plan');
    const quantity = Number(data.get('quantity') || 1);
    if (!data.get('id') || !Number.isInteger(quantity) || quantity < 1) return notify('Choose a valid quantity.');
    if (button) button.disabled = true;
    try { await request(DC.add + '.js', { method: 'POST', body: data }); await cartDrawer(); await refreshCartPage(); }
    catch (err) { notify(err.message); }
    finally { if (button) button.disabled = false; if (form.hasAttribute('data-product-form')) { const v = checkedVariant(); $$('[data-add]').forEach(b => b.disabled = v?.dataset.available !== 'true'); } }
    return;
  }
  if (form.matches('[data-pin-form]')) {
    e.preventDefault();
    const pin = String(new FormData(form).get('pin')).trim();
    $('[data-pin-result]', form).textContent = /^[1-9][0-9]{5}$/.test(pin) ? DC.serviceability || 'Delivery is confirmed at checkout.' : 'Enter a valid six-digit pincode.';
  }
  if (form.matches('[data-discount-form]')) {
    e.preventDefault();
    const code = String(new FormData(form).get('code')).trim();
    if (!code) return notify('Enter a discount code.');
    location.href = `${path('discount/' + encodeURIComponent(code))}?redirect=${encodeURIComponent(DC.cart)}`;
  }
  if (form.matches('[data-search-form]') && searchIndex > -1) { const a = $$('#dc-results a')[searchIndex]; if (a) { e.preventDefault(); location.href = a.href; } }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-variant]')) variantChanged();
  if (t.matches('[data-product] input[name=quantity]')) { const max = Number(t.max) || Infinity; t.value = Math.max(1, Math.min(max, Math.floor(Number(t.value)) || 1)); updateTotal(); }
  if (t.matches('[data-line-input]')) changeLine(t.dataset.lineInput, Math.floor(Number(t.value)) || 0);
  if (t.matches('[data-cart-note]')) postJSON(DC.update + '.js', { note: t.value }).catch(err => notify(err.message));
  if (t.matches('[data-autosubmit]')) t.form?.requestSubmit();
  if (t.matches('[data-quick-variant]')) $('[data-quick-price]').textContent = money(Number(t.selectedOptions[0].dataset.price));
});
document.addEventListener('input', e => { if (e.target.id === 'dc-q') { clearTimeout(searchTimer); const q = e.target.value; searchTimer = setTimeout(() => predict(q), 180); } });

document.addEventListener('keydown', e => {
  const o = $('#dc-overlay');
  if (e.key === 'Escape') { if (o.childElementCount) closeLayer(); else if ($('#Mega') && !$('#Mega').hidden) { setMega(false); $('[data-mega]').focus(); } }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.id === 'dc-q') { const links = $$('#dc-results a'); if (!links.length) return; e.preventDefault(); searchIndex = (searchIndex + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length; links.forEach((a, i) => a.classList.toggle('is-active', i === searchIndex)); $('#dc-search-status').textContent = `${$('b', links[searchIndex]).textContent}: press Enter to open`; }
  if (e.key === 'Tab' && o.childElementCount) { const f = $$('a[href],button:not(:disabled),input:not([type=hidden]),select,textarea,summary', o).filter(x => x.getClientRects().length); if (!f.length) return; if (e.shiftKey && (document.activeElement === f[0] || !o.contains(document.activeElement))) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); } }
});

function init() {
  // The transparent header is only safe when a hero is the first thing on the page.
  const first = $('#main > .shopify-section') || $('#main').firstElementChild;
  document.body.classList.toggle('has-hero', !!first && !!(first.matches('[data-hero]') || first.querySelector('[data-hero]')));
  window.DCMotion?.init(document);
  window.DCMotion?.header();
  paintWishes(); renderBox(); watchSticky(); updateTotal();
}
document.addEventListener('dc:relayout', () => window.DCMotion?.init(document));
['shopify:section:load', 'shopify:section:unload', 'shopify:section:reorder'].forEach(n => document.addEventListener(n, () => requestAnimationFrame(init)));
document.addEventListener('shopify:block:select', e => { const el = e.target; if (el.matches?.('.pick,.mood-tab')) el.click(); else el.scrollIntoView?.({ block: 'center' }); });
window.addEventListener('pageshow', e => { if (e.persisted) { closeLayer(); request(path('cart.js')).then(c => setCount(c.item_count)).catch(() => {}); } });
init(); renderWishlist(); recentlyViewed(); recommendations();
})();
