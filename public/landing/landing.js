/* Pathwise landing motion. Static page = the approved mockup; everything here is an enhancement.
   Acts and axes: landing/MOTION-MAP.md. Recipes: cinematic-story-site motion-recipes.md (1, 2, 3, 8, 12). */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, body = document.body;
  const clamp01 = v => Math.min(1, Math.max(0, v)), smooth = t => t * t * (3 - 2 * t);
  const loader = $('[data-loader]');
  let mm = null, lenis = null;
  // nothing behind the loader takes focus while it shows
  const behind = $$('[data-nav], main, footer');
  const unblock = () => behind.forEach(e => { e.inert = false; });
  if (loader && body.classList.contains('loading')) behind.forEach(e => { e.inert = true; });

  // theme: light by default; the head script already applied any saved choice before paint
  const toggle = $('[data-theme-toggle]');
  const paintToggle = () => { const d = root.dataset.theme === 'dark'; toggle.textContent = d ? 'Light mode' : 'Dark mode'; };
  toggle.addEventListener('click', () => {
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = t;
    try { localStorage.setItem('theme', t); localStorage.setItem('pathwise:theme', t); } catch (e) {}
    paintToggle();
  });
  paintToggle();

  function rescue(err) {
    console.warn('Pathwise landing: showing the static page', err);
    try { mm && mm.revert(); } catch (e) {}
    try { lenis && lenis.destroy(); } catch (e) {}
    root.classList.remove('motion');
    const roll = $('[data-roll]'); if (roll) roll.textContent = '100';
    if (loader) loader.remove();
    body.classList.remove('loading'); unblock();
    window.__booted = true;
  }

  // Act 2: wrap words so the worry line can fill from pale to full ink
  function splitWords(el) {
    el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
    return $$('.w', el);
  }

  // real font progress: wait until the async Google Fonts sheet has defined Instrument Serif and it has loaded
  function fontsLoaded() {
    if (!document.fonts) return Promise.resolve();
    return new Promise(res => {
      const t0 = performance.now();
      (function poll() {
        const ok = [...document.fonts].some(f => /Instrument Serif/.test(f.family) && f.status === 'loaded');
        if (ok || performance.now() - t0 > 2500) res(); else setTimeout(poll, 80);
      })();
    });
  }

  function boot() {
    if (!window.gsap || !window.ScrollTrigger) throw new Error('motion libraries missing');
    gsap.registerPlugin(ScrollTrigger);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Act 0: real progress = fonts + the first three screenshots decoded
    const bar = $('[data-loader-bar]'), mark = $('.loader-mark');
    const imgs = ['today', 'signin', 'whatif'].map(n => $(`.rig [data-scr="${n}"]`));
    const tasks = [...imgs.map(i => i.decode().catch(() => {})),
      fontsLoaded()];
    let done = 0; const shown = { v: 0 };
    if (!reduce) gsap.to(mark, { clipPath: 'inset(0 0% 0 0)', duration: .9, ease: 'power3.out' });
    tasks.forEach(p => p.then(() => {
      done++;
      gsap.to(shown, { v: done / tasks.length, duration: reduce ? 0 : .5, onUpdate: () => { bar.style.transform = `scaleX(${shown.v})`; } });
    }));
    const ready = Promise.race([Promise.all(tasks), new Promise(r => setTimeout(r, 2500))]);
    const minShow = new Promise(r => setTimeout(r, reduce ? 0 : 900));

    if (!reduce) {
      lenis = new Lenis({ lerp: .085, anchors: true });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      lenis.stop();
    }
    bars();

    Promise.all([ready, minShow]).then(() => {
      try { story(reduce); ScrollTrigger.refresh(); intro(reduce); } catch (e) { rescue(e); }
    });
    // a late font swap reflows text; re-measure pins and triggers
    if (document.fonts) document.fonts.ready.then(() => fontsLoaded()).then(() => ScrollTrigger.refresh());
  }

  // nav hides on the way down, shows on the way up; progress bar fills with the page (recipe 12)
  function bars() {
    const nav = $('[data-nav]'), prog = $('[data-progress] i');
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: self => {
      prog.style.transform = `scaleX(${self.progress})`;
      nav.classList.toggle('is-hidden', self.direction === 1 && self.scroll() > 200);
    } });
  }

  const introState = { v: 1 };
  function intro(reduce) {
    window.__booted = true;
    const leave = () => { if (loader) loader.remove(); body.classList.remove('loading'); unblock(); lenis && lenis.start(); };
    if (reduce || !loader) return leave();
    introState.v = 0;
    gsap.timeline({ onComplete: leave })
      .to(loader, { xPercent: -100, duration: .9, ease: 'power3.inOut' })
      .to(introState, { v: 1, duration: 1.6, ease: 'expo.out' }, .35)
      .call(() => { body.classList.remove('loading'); unblock(); lenis && lenis.start(); }, null, .5);
  }

  function story(reduce) {
    if (reduce) return;   // reduced motion: the static end states are the page
    mm = gsap.matchMedia();
    const words = splitWords($('[data-words]'));
    const roll = $('[data-roll]'), cards = $$('#whatif .card');

    // shared: Act 1 name splits sideways, Act 2 word fill, Act 7 closing line wipe
    const shared = () => {
      const st = { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true };
      gsap.to('.display .l', { xPercent: -45, ease: 'none', scrollTrigger: st });
      gsap.to('.display .r', { xPercent: 45, ease: 'none', scrollTrigger: { ...st } });
      gsap.fromTo(words, { opacity: .18 }, { opacity: 1, stagger: .1, ease: 'none',
        scrollTrigger: { trigger: '[data-words]', start: 'top 85%', end: 'top 35%', scrub: true } });
      // fact strip wipes in from the left; feature tiles arrive on a diagonal, row by row
      gsap.fromTo('.facts > div', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', stagger: .12, ease: 'none',
        scrollTrigger: { trigger: '.facts', start: 'top 95%', end: 'top 70%', scrub: true } });
      gsap.fromTo('.tile', { x: 40, y: 60, opacity: 0 }, { x: 0, y: 0, opacity: 1, stagger: .06, ease: 'power2.out',
        scrollTrigger: { trigger: '.tiles', start: 'top 85%', end: 'top 25%', scrub: true } });
    };
    // Act 4 cards rise into a stack and the edited score rolls 94 -> 100 (onUpdate of the timeline's own trigger)
    const stack = st => {
      const o = { v: 94 }; roll.textContent = '94';
      const rise = { y: 80, opacity: 0 };
      return gsap.timeline({ scrollTrigger: st })
        .fromTo(cards[0], { ...rise, scale: 1 }, { y: 0, opacity: 1, duration: 1 })
        .fromTo(cards[1], { ...rise, scale: 1 }, { y: 0, opacity: 1, duration: 1 })
        .to(cards[0], { scale: .96, duration: 1 }, '<')
        .fromTo(cards[2], { ...rise, scale: 1 }, { y: 0, opacity: 1, duration: 1 })
        .to(cards[1], { scale: .96, duration: 1 }, '<')
        .to(cards[0], { scale: .92, opacity: .7, duration: 1 }, '<')
        .to(o, { v: 100, duration: 1, ease: 'none', onUpdate: () => { roll.textContent = Math.round(o.v); } }, '<')
        .to({}, { duration: .4 });
    };
    const closeWipe = () => gsap.fromTo('#close .wipe, #close .lede', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', stagger: .2, ease: 'none',
      scrollTrigger: { trigger: '#close .wipe', start: 'top 92%', end: 'top 50%', scrub: true } });

    mm.add('(min-width: 821px)', () => { const off = desktop(shared, stack, closeWipe); return () => { off(); root.classList.remove('motion'); }; });
    mm.add('(max-width: 820px)', () => mobile(shared, stack, closeWipe));
  }

  function desktop(shared, stack, closeWipe) {
    root.classList.add('motion');
    shared();
    const acts = $$('main > section.act');
    const flows = acts.map(a => $('.stage .phone', a));
    const rig = $('.rig-phone'), cover = $('[data-bar]'), back = $('.rig .back img');
    const scr = {}; $$('.rig .scr').forEach(i => { scr[i.dataset.scr] = i; });

    // plain pins write progress; one function below owns the phone (recipe 3)
    const TR = {};
    TR.today = ScrollTrigger.create({ trigger: '#today', start: 'top top', end: '+=90%', pin: true });
    TR.whatif = stack({ trigger: '#whatif', start: 'top top', end: '+=110%', pin: true, scrub: .6 }).scrollTrigger;
    TR.every = ScrollTrigger.create({ trigger: '#every', start: 'top top', end: '+=140%', pin: true });

    // Act 6: vertical scroll drives the track sideways (recipe 8)
    const sec6 = $('#next'), track = $('.track', sec6);
    const dist = () => Math.max(0, track.scrollWidth - track.clientWidth);
    const h = gsap.to(track, { x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: sec6, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true } });
    $$('.panel', track).forEach((p, i) => {
      gsap.fromTo($('.phone', p), { x: -28 }, { x: 28, ease: 'none',
        scrollTrigger: { trigger: p, containerAnimation: h, start: 'left right', end: 'right left', scrub: true } });
      const st = i ? { trigger: p, containerAnimation: h, start: 'left 85%', end: 'left 42%', scrub: true }
                   : { trigger: sec6, start: 'top 60%', end: 'top top', scrub: true };
      gsap.fromTo($$('.num, h3, p', p), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', stagger: .15, ease: 'none', scrollTrigger: st });
    });
    closeWipe();

    // mouse tilt (damped pointer target)
    const M = { x: 0, y: 0 }, MT = { x: 0, y: 0 };
    const fine = matchMedia('(pointer: fine)').matches;
    const onMove = e => { MT.x = e.clientX / innerWidth * 2 - 1; MT.y = e.clientY / innerHeight * 2 - 1; };
    if (fine) addEventListener('pointermove', onMove, { passive: true });

    const top = i => acts[i].getBoundingClientRect().top;
    function current() {
      const c = innerHeight / 2;
      for (let i = 0; i < acts.length; i++) { const r = acts[i].getBoundingClientRect(); if (r.top <= c && r.bottom > c) return i; }
      return top(0) > c ? 0 : acts.length - 1;
    }
    const T = {}, S = {};
    let screen = 'today', first = true, lastT = 0;
    function target() {
      const H = innerHeight, i = current(), base = rig.offsetWidth;
      const r = (flows[i] || flows[6]).getBoundingClientRect();
      let s = r.width / base, cy = H / 2, z = 0, rx = 0, ry = 0, rz = 0, show = 'today';
      if (i === 0) cy = Math.max(H / 2, r.top + r.height / 2);
      if (i >= 5) cy = r.top + r.height / 2;                                         // Act 7: rises with its own section, never over Act 6
      z = -900 * (1 - introState.v); rx = 14 * (1 - introState.v);                    // Act 1: comes forward (z)
      const bump = Math.sin(Math.PI * clamp01((H * .9 - top(1)) / (H * .8)));                     // Act 2: out left and back in (x)
      let off = bump;
      ry += 22 * bump;
      if (i === 1) show = 'signin';
      if (i === 2) { const p = TR.today.progress; rz = -12 * (1 - smooth(clamp01(p / .7))); }   // Act 3: turns upright (rot)
      if (i === 3) { show = 'whatif'; s *= 1 + .03 * Math.sin(Math.PI * TR.whatif.progress); }
      if (i === 4) {                                                                   // Act 5: flips over (rotY)
        show = 'whatif';
        const f = smooth(clamp01(TR.every.progress / .55));
        ry += 180 * f; s *= 1 + .08 * Math.sin(Math.PI * f);
      }
      if (i >= 5) ry += 360;
      const hide = clamp01((H - top(5)) / (H * .4)) * (1 - clamp01((H * .9 - top(6)) / (H * .5)));   // Act 6: leaves for the track
      off = Math.max(off, hide);
      if (i >= 5) s *= 1 + .4 * (1 - clamp01((H / 2 - top(6)) / (H / 2)));            // Act 7: stage size -> hand size (z)
      const cx = r.left + r.width / 2;
      Object.assign(T, { x: cx - off * (cx + base * s / 2 + 60), y: cy, s, z, rx, ry, rz });
      if (show !== screen) { scr[screen].classList.remove('on'); scr[show].classList.add('on'); screen = show; }
      cover.style.transform = `scaleX(${i === 2 ? 1 - smooth(clamp01((TR.today.progress - .1) / .7)) : 0})`;   // Act 3: class bar fills to 52%
      back.style.clipPath = i === 4 ? `inset(0 ${68 * (1 - smooth(clamp01((TR.every.progress - .45) / .45)))}% 0 0)` : 'none';
    }
    function frame() {
      try { step(); } catch (e) { gsap.ticker.remove(frame); rescue(e); }
    }
    function step() {
      const now = performance.now();
      target();
      const dt = Math.min(.25, lastT ? (now - lastT) / 1000 : 1 / 60); lastT = now;
      const fast = 1 - Math.pow(.7, dt * 60), slow = 1 - Math.pow(.9, dt * 60), mk = 1 - Math.pow(.93, dt * 60);
      for (const k in T) {
        if (first) { S[k] = T[k]; continue; }
        const d = T[k] - S[k];
        S[k] = Math.abs(d) < 1e-3 ? T[k] : S[k] + d * (k === 'y' || k === 's' ? fast : slow);
      }
      first = false;
      M.x += (MT.x - M.x) * mk; M.y += (MT.y - M.y) * mk;
      const w = rig.offsetWidth, hgt = rig.offsetHeight;
      rig.style.transform = `translate3d(${S.x - w / 2}px,${S.y - hgt / 2}px,0) perspective(1400px) translateZ(${S.z}px) ` +
        `rotateX(${S.rx - M.y * 5}deg) rotateY(${S.ry + M.x * 8}deg) rotateZ(${S.rz}deg) scale(${S.s})`;
    }
    gsap.ticker.add(frame);
    return () => { gsap.ticker.remove(frame); removeEventListener('pointermove', onMove); rig.style.transform = ''; };
  }

  function mobile(shared, stack, closeWipe) {
    shared();
    const ph = sel => $(sel + ' .stage .phone');
    const scrub = trigger => ({ trigger, start: 'top bottom', end: 'center 55%', scrub: true });
    gsap.from(ph('#hero'), { scale: .7, rotation: -4, duration: 1.4, ease: 'expo.out', delay: .4 });
    gsap.fromTo(ph('#worry'), { xPercent: -70, rotation: -8 }, { xPercent: 0, rotation: 0, ease: 'none', scrollTrigger: scrub(ph('#worry')) });
    gsap.fromTo(ph('#today'), { rotation: -12 }, { rotation: 0, ease: 'none', scrollTrigger: scrub(ph('#today')) });
    stack({ trigger: '#whatif .cards', start: 'top 85%', end: 'top 30%', scrub: .6 });
    gsap.fromTo(ph('#every'), { rotationY: -80, transformPerspective: 900 }, { rotationY: 0, ease: 'none', scrollTrigger: scrub(ph('#every')) });
    $$('.panel').forEach(p => gsap.fromTo($$('.num, h3, p', p), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', stagger: .15, ease: 'none',
      scrollTrigger: { trigger: $('.ptext', p), start: 'top 90%', end: 'top 55%', scrub: true } }));
    gsap.fromTo(ph('#close'), { scale: 1.35 }, { scale: 1, ease: 'none', scrollTrigger: scrub(ph('#close')) });
    closeWipe();
  }

  const start = () => { try { boot(); } catch (e) { rescue(e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// FAQ: the open question picks the phone's screen (ref: split-panel FAQ)
document.querySelectorAll('[data-faq]').forEach(d => d.addEventListener('toggle', () => {
  if (!d.open) return;
  document.querySelectorAll('[data-faq]').forEach(o => { if (o !== d) o.open = false; });
  document.querySelectorAll('.fq').forEach(i => i.classList.toggle('on', i.dataset.fq === d.dataset.faq));
}));
