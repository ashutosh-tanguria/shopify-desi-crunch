/* DESI CRUNCH motion layer, shared by the demo and the Shopify theme.
   One adapter: GSAP + ScrollTrigger when both are loaded, otherwise IntersectionObserver, rAF and WAAPI.
   Nothing is hidden unless this script is running and the visitor allows motion. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceQ = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const desktop = matchMedia('(min-width: 901px) and (min-height: 620px)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hasGSAP = () => !!(window.gsap && window.ScrollTrigger);
const EASE = 'cubic-bezier(.19,.8,.2,1)';
let cleanups = [], scrubs = [], ticking = false;

function frame() {
  ticking = false;
  const vh = innerHeight;
  for (const s of scrubs) {
    const r = s.el.getBoundingClientRect();
    let p;
    if (s.mode === 'pin') p = clamp((s.offset() - r.top) / Math.max(1, r.height - (vh - s.offset())));
    else if (s.mode === 'enter') p = clamp((vh * .86 - r.top) / (vh * .56));
    else if (s.mode === 'exit') p = clamp(-r.top / Math.max(1, r.height));
    else p = clamp((vh - r.top) / (vh + r.height));
    if (p !== s.last) { s.last = p; s.fn(p); }
  }
}
const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
const headerH = () => $('.hdr')?.offsetHeight || 68;

function scrub(el, mode, fn) {
  if (hasGSAP()) {
    const pos = { pin: [() => `top ${headerH()}px`, 'bottom bottom'], enter: ['top 86%', 'top 30%'], exit: ['top top', 'bottom top'], through: ['top bottom', 'bottom top'] }[mode];
    const t = window.ScrollTrigger.create({ trigger: el, start: pos[0], end: pos[1], onUpdate: s => fn(s.progress), onRefresh: s => fn(s.progress) });
    fn(t.progress); cleanups.push(() => t.kill()); return;
  }
  const item = { el, mode, fn, last: -1, offset: headerH };
  scrubs.push(item); cleanups.push(() => { scrubs = scrubs.filter(x => x !== item); });
}

function reveals(root) {
  const els = $$('[data-reveal],[data-wipe],[data-lines]', root).filter(e => !e.dataset.seen);
  if (!els.length) return;
  els.forEach(e => e.dataset.seen = '1');
  if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('is-in')); return; }
  const io = new IntersectionObserver(entries => {
    let i = 0;
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target, delay = Math.min(i++, 5) * .07; io.unobserve(el);
      if (hasGSAP() && el.hasAttribute('data-reveal')) window.gsap.to(el, { opacity: 1, y: 0, duration: 1, delay, ease: 'expo.out', onComplete: () => { el.classList.add('is-in'); window.gsap.set(el, { clearProps: 'all' }); } });
      else { el.style.setProperty('--d', delay + 's'); el.classList.add('is-in'); }
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
  els.forEach(e => io.observe(e));
  cleanups.push(() => { io.disconnect(); els.forEach(e => { if (!e.classList.contains('is-in')) delete e.dataset.seen; }); });
}

function words(el) {
  if (!el.dataset.split) {
    el.dataset.split = '1';
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(/\s+/).forEach(w => { const s = document.createElement('span'); s.className = 'w'; s.setAttribute('aria-hidden', 'true'); s.textContent = w; el.append(s, ' '); });
  }
  const spans = $$('.w', el);
  scrub(el, 'enter', p => spans.forEach((s, i) => s.style.opacity = clamp(p * (spans.length + 5) - i, .13, 1)));
}

function rail(sec) {
  const track = $('.rail-track', sec), bar = $('.rail-progress i', sec);
  if (!track || !desktop.matches || !finePointer.matches) return;
  sec.classList.add('is-pinned');
  let dist = 0;
  const size = () => { dist = Math.max(0, track.scrollWidth - sec.clientWidth); sec.style.height = `${dist + innerHeight - headerH()}px`; };
  size();
  const ro = new ResizeObserver(() => { size(); window.ScrollTrigger?.refresh(); request(); });
  ro.observe(track);
  let progress = 0;
  scrub(sec, 'pin', p => { progress = p; track.style.transform = `translate3d(${-dist * p}px,0,0)`; if (bar) bar.style.transform = `scaleX(${p})`; });
  const focus = e => {
    if (!e.target.matches(':focus-visible') || !dist) return;
    $('.rail-pin', sec).scrollLeft = 0;
    const card = e.target.closest('.rail-track > *'); if (!card) return;
    const want = clamp((card.offsetLeft - 80) / dist);
    if (Math.abs(want - progress) > .12) scrollTo({ top: sec.offsetTop - headerH() + want * dist, behavior: 'auto' });
  };
  track.addEventListener('focusin', focus);
  cleanups.push(() => { ro.disconnect(); track.removeEventListener('focusin', focus); sec.classList.remove('is-pinned'); sec.style.height = ''; track.style.transform = ''; });
}

function story(sec) {
  const steps = $$('.story-step', sec), imgs = $$('.story-media img', sec);
  if (!steps.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const i = steps.indexOf(e.target); imgs.forEach((m, j) => m.classList.toggle('is-on', i === j)); } }), { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(s => io.observe(s)); cleanups.push(() => io.disconnect());
}

function cindex(sec) {
  const imgs = $$('.cindex-view img', sec);
  const on = e => { const a = e.target.closest('[data-i]'); if (a) imgs.forEach((m, j) => m.classList.toggle('is-on', j === +a.dataset.i)); };
  sec.addEventListener('pointerover', on); sec.addEventListener('focusin', on);
  cleanups.push(() => { sec.removeEventListener('pointerover', on); sec.removeEventListener('focusin', on); });
}

function trayFill(el) {
  const imgs = $$('.slot img', el);
  imgs.forEach(i => i.style.visibility = 'hidden');
  scrub(el, 'enter', p => imgs.forEach((img, i) => {
    const show = p > (i + 1) / (imgs.length + 1.5);
    if (show && img.style.visibility === 'hidden') { img.style.visibility = ''; img.classList.add('drop'); }
    else if (!show) { img.style.visibility = 'hidden'; img.classList.remove('drop'); }
  }));
  cleanups.push(() => imgs.forEach(i => i.style.visibility = ''));
}

/* ---------- Hero stage ---------- */
function hero(el, animate) {
  const sprites = $$('.sprite', el), pack = $('.hero-pack', el), word = $('.hero-word', el), packImg = $('[data-hero-pack]', el);
  let mx = 0, my = 0, sc = 0, raf = 0, busy = 0;
  const paint = () => {
    raf = 0;
    sprites.forEach(s => { const d = +s.dataset.depth || 20; s.style.transform = `translate3d(${-mx * d}px,${-my * d - sc * d * 5}px,0)`; });
    if (pack) pack.style.transform = `translate3d(${mx * 12}px,${my * 8 + sc * 70}px,0) rotate(${mx * 2.2}deg)`;
    if (word) word.style.transform = `translate3d(${-mx * 26}px,${sc * 190}px,0)`;
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(paint); };
  if (animate) {
    if (finePointer.matches) {
      const move = e => { const r = el.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5; queue(); };
      el.addEventListener('pointermove', move, { passive: true }); cleanups.push(() => el.removeEventListener('pointermove', move));
    }
    scrub(el, 'exit', p => { sc = p; queue(); });
    intro(el);
  }
  const pick = (btn) => {
    const d = btn.dataset, token = ++busy;
    $$('.pick', el).forEach(b => b.setAttribute('aria-pressed', b === btn));
    const urls = [d.pack, d.s1, d.s2];
    Promise.all(urls.map(u => new Promise(done => { const i = new Image(); i.onload = i.onerror = done; i.src = u; }))).then(() => {
      if (token !== busy) return;
      el.style.setProperty('--bg', d.bg);
      const swap = () => {
        packImg.src = d.pack; packImg.alt = d.name + ' pack';
        $('[data-hero-word]', el).textContent = d.word; $('[data-hero-deva]', el).textContent = d.deva;
        $$('[data-slot]', el).forEach(i => i.src = i.dataset.slot === 'b' ? d.s2 : d.s1);
        $('[data-hero-name]', el).textContent = d.name; $('[data-hero-meta]', el).textContent = d.meta;
        const cta = $('[data-hero-cta]', el); cta.href = d.url; $('span', cta).textContent = d.cta;
        pack.dataset.url = d.url;
      };
      if (!animate) return swap();
      const out = packImg.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-14%) rotate(-9deg) scale(.92)' }], { duration: 230, easing: 'ease-in', fill: 'forwards' });
      out.onfinish = () => { swap(); out.cancel();
        packImg.animate([{ opacity: 0, transform: 'translateX(18%) rotate(10deg) scale(.93)' }, { opacity: 1, transform: 'none' }], { duration: 850, easing: EASE });
        sprites.forEach((s, i) => s.firstElementChild.animate([{ opacity: 0, scale: .4, translate: '0 40px' }, { opacity: 1, scale: 1, translate: '0 0' }], { duration: 900, delay: i * 35, easing: EASE, fill: 'backwards' }));
      };
    });
  };
  const burst = () => {
    if (!animate) return;
    packImg.animate([{ transform: 'none' }, { transform: 'scale(.95,1.03) rotate(-2deg)' }, { transform: 'scale(1.04,.98) rotate(2deg)' }, { transform: 'none' }], { duration: 460, easing: EASE });
    const box = el.getBoundingClientRect(), p = pack.getBoundingClientRect();
    const cx = p.left - box.left + p.width / 2 - 32, cy = p.top - box.top + p.height * .46;
    const src = $$('[data-slot]', el).map(i => i.src);
    for (let i = 0; i < 16; i++) {
      const img = document.createElement('img'); img.className = 'burst'; img.alt = ''; img.src = src[i % src.length]; img.style.left = cx + 'px'; img.style.top = cy + 'px'; el.append(img);
      const a = (i / 16) * Math.PI * 2 + Math.random() * .5, r = 180 + Math.random() * 300, x = Math.cos(a) * r, y = Math.sin(a) * r * .7, s = .45 + Math.random() * 1.1, spin = Math.random() * 420 - 210;
      img.animate([{ transform: 'translate(0,0) scale(.2) rotate(0deg)', opacity: 1 }, { transform: `translate(${x}px,${y - 70}px) scale(${s}) rotate(${spin}deg)`, opacity: 1, offset: .6 }, { transform: `translate(${x * 1.12}px,${y + 170}px) scale(${s}) rotate(${spin * 1.4}deg)`, opacity: 0 }], { duration: 1150 + Math.random() * 450, easing: 'cubic-bezier(.2,.65,.4,1)' }).onfinish = () => img.remove();
    }
  };
  const click = e => { const b = e.target.closest('.pick'); if (b) pick(b); else if (e.target.closest('.hero-pack')) burst(); };
  el.addEventListener('click', click);
  cleanups.push(() => { el.removeEventListener('click', click); cancelAnimationFrame(raf); });
}

function intro(el) {
  const lines = $$('h1 .ln > span', el), rest = $$('.hero-copy p, .hero-cta, .hero-picks', el), img = $('[data-hero-pack]', el), bits = $$('.sprite img', el), word = $('.hero-word', el);
  if (hasGSAP()) {
    const g = window.gsap, tl = g.timeline({ defaults: { ease: 'expo.out' } });
    tl.from(img, { yPercent: 26, rotation: 9, opacity: 0, duration: 1.5 }, 0).from(lines, { yPercent: 110, duration: 1.2, stagger: .09 }, .15).from(bits, { scale: .2, opacity: 0, duration: 1.3, stagger: .04 }, .35).from(word, { opacity: 0, duration: 1.6 }, .1).from(rest, { y: 22, opacity: 0, duration: 1, stagger: .09 }, .55);
    cleanups.push(() => tl.kill()); return;
  }
  const run = (n, from, o) => n && n.animate([from, { opacity: 1, transform: 'none' }], { duration: 1300, easing: EASE, fill: 'backwards', ...o });
  run(img, { opacity: 0, transform: 'translateY(24%) rotate(9deg)' }, { duration: 1500 });
  lines.forEach((n, i) => run(n, { transform: 'translateY(110%)' }, { delay: 150 + i * 90 }));
  bits.forEach((n, i) => n.animate([{ opacity: 0, scale: .2 }, { opacity: 1, scale: 1 }], { duration: 1300, delay: 350 + i * 40, easing: EASE, fill: 'backwards' }));
  word?.animate([{ opacity: 0, letterSpacing: '.08em' }, { opacity: 1, letterSpacing: '0em' }], { duration: 1600, easing: EASE, fill: 'backwards' });
  rest.forEach((n, i) => run(n, { opacity: 0, transform: 'translateY(22px)' }, { delay: 550 + i * 90, duration: 1000 }));
}

function tilt(el) {
  if (!finePointer.matches) return;
  const move = e => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; $$('.tilt', el).forEach(t => t.style.transform = `perspective(1200px) rotateY(${x * 13}deg) rotateX(${-y * 8}deg) scale(1.02)`); };
  const out = () => $$('.tilt', el).forEach(t => t.style.transform = '');
  el.addEventListener('pointermove', move, { passive: true }); el.addEventListener('pointerleave', out);
  cleanups.push(() => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', out); });
}

function destroy() { cleanups.splice(0).forEach(f => f()); scrubs = []; }

function init(root = document) {
  destroy();
  const animate = !reduceQ.matches;
  document.documentElement.classList.toggle('motion', animate);
  if (hasGSAP()) window.gsap.registerPlugin(window.ScrollTrigger);
  $$('[data-hero]', root).forEach(h => hero(h, animate));
  $$('[data-cindex]', root).forEach(cindex);
  $$('[data-story]', root).forEach(story);
  if (animate) {
    $$('[data-rail]', root).forEach(rail);
    $$('[data-words]', root).forEach(words);
    $$('[data-parallax]', root).forEach(el => { const k = +el.dataset.parallax || .1, host = el.parentElement; scrub(host, 'through', p => el.style.transform = `translate3d(0,${(p - .5) * k * host.offsetHeight}px,0)`); });
    $$('[data-tray-fill]', root).forEach(trayFill);
    $$('[data-tilt]', root).forEach(tilt);
    reveals(root);
  }
  window.ScrollTrigger?.refresh();
  request();
}

/* Pack flies into the bag icon. */
function fly(img, target) {
  if (reduceQ.matches || !img || !target || !img.getClientRects().length) return;
  const a = img.getBoundingClientRect(), b = target.getBoundingClientRect(), c = img.cloneNode();
  c.className = 'flyer'; c.removeAttribute('style'); c.alt = '';
  const w = Math.min(a.width, 220); Object.assign(c.style, { left: a.left + (a.width - w) / 2 + 'px', top: a.top + a.height * .15 + 'px', width: w + 'px' });
  document.body.append(c);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top - a.top - a.height * .15 - 20;
  c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .55}px,${dy * .85 - 70}px) scale(.55) rotate(8deg)`, opacity: 1, offset: .55 }, { transform: `translate(${dx}px,${dy}px) scale(.08) rotate(22deg)`, opacity: .2 }], { duration: 760, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => { c.remove(); target.animate([{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], { duration: 360, easing: EASE }); };
}

function header() { const h = $('.hdr'); h?.classList.toggle('is-solid', scrollY > 24); }
addEventListener('scroll', () => { header(); request(); }, { passive: true });
addEventListener('resize', request, { passive: true });
let wasDesktop = desktop.matches;
desktop.addEventListener?.('change', () => { if (wasDesktop !== desktop.matches) { wasDesktop = desktop.matches; document.dispatchEvent(new CustomEvent('dc:relayout')); } });

window.DCMotion = { init, destroy, reveals: r => !reduceQ.matches && reveals(r || document), fly, header, engine: () => hasGSAP() ? 'gsap' : 'native', reduced: () => reduceQ.matches };
})();
