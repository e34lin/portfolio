// Loading screen boot cover.
//
// support.js hides the raw <x-dc> template immediately, then fetches React
// and ReactDOM from the CDN before it can mount anything — so there's a real
// gap where the page is blank. This covers that gap with #ldg-overlay (markup
// lives inline in each page, before any CDN request can even start) and
// clears it the moment #dc-root actually has rendered content.
(() => {
  const overlay = document.getElementById('ldg-overlay');
  if (!overlay) return;

  // A style rule injected earlier this session (see the inline script right
  // before this one) already hid the overlay — this is a repeat page view
  // in the same visit, so don't replay the animation.
  if (getComputedStyle(overlay).display === 'none') {
    overlay.remove();
    return;
  }
  try { sessionStorage.setItem('dc-ldg-seen', '1'); } catch (e) {}

  const reduceMotion = window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ring = document.getElementById('ldg-ring-fill');
  const captionEl = document.getElementById('ldg-caption');
  const CIRCUMFERENCE = 169.6; // 2 * PI * r, r=27 (see the <circle> in each page)
  const CAPTION_BASE = 'Just one sec'; // swap this one string to change the wording
  let done = false;

  if (!reduceMotion) overlay.classList.add('ldg-play'); // triggers the EL letters' one-time bounce-in

  let shown = 0;
  let pageReady = false; // flips true only on the real readiness signal, never on a clock

  function setRing(pct) {
    shown = pct;
    if (ring) ring.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - pct / 100));
  }
  setRing(0);

  // The caption's dots run on their own slower, offset rhythm — not tied to
  // the ring's timing at all, so the two never read as one coordinated thing.
  let dotsTimer = null;
  if (!reduceMotion && captionEl) {
    const dots = ['', '.', '..', '...'];
    let i = 0;
    setTimeout(() => {
      if (done) return;
      dotsTimer = setInterval(() => {
        captionEl.textContent = CAPTION_BASE + dots[i % dots.length];
        i++;
      }, 460);
    }, 180);
  } else if (captionEl) {
    captionEl.textContent = CAPTION_BASE + '...';
  }

  // The ring creeps continuously along a smooth asymptotic curve (never
  // jumping between fixed checkpoints, never going flat) until the real
  // readiness signal arrives, at which point it eases the rest of the way
  // to 100 and the overlay clears. No part of this is on a fixed interval,
  // so it can't fall into step with the caption's dots.
  let start = null;
  function tick(now) {
    if (done) return;
    if (start === null) start = now;
    const elapsed = now - start;
    const creep = 82 * (1 - Math.exp(-elapsed / 850));
    const target = pageReady ? 100 : creep;
    shown += (target - shown) * (pageReady ? 0.3 : 0.1);
    if (Math.abs(target - shown) < 0.15) shown = target;
    setRing(shown);
    requestAnimationFrame(tick);
  }
  if (!reduceMotion) requestAnimationFrame(tick);

  function ready() {
    const root = document.getElementById('dc-root');
    return !!(root && root.childElementCount > 0);
  }

  function hide() {
    if (done) return;
    done = true;
    clearInterval(dotsTimer);
    if (captionEl) captionEl.textContent = CAPTION_BASE + '...';
    setRing(100);
    if (reduceMotion) {
      overlay.remove();
      return;
    }
    overlay.style.opacity = '0';
    setTimeout(() => overlay.remove(), 420);
  }

  function poll() {
    if (ready()) {
      pageReady = true;
      // give the ring a moment to ease up to 100 before the whole thing fades
      setTimeout(hide, reduceMotion ? 0 : 260);
      return;
    }
    requestAnimationFrame(poll);
  }
  poll();

  // Never hold a visitor hostage: if the CDN stalls, errors, or boot throws,
  // clear the cover instead of leaving it up forever.
  setTimeout(hide, 6000);
  window.addEventListener('error', () => setTimeout(hide, 250), true);
  window.addEventListener('unhandledrejection', () => setTimeout(hide, 250));
})();
