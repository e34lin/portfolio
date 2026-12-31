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
  let target = 8;

  function setRing(pct) {
    shown = pct;
    if (ring) ring.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - pct / 100));
  }
  setRing(0);

  let dotsTimer = null;
  if (!reduceMotion && captionEl) {
    const dots = ['', '.', '..', '...'];
    let i = 0;
    dotsTimer = setInterval(() => {
      captionEl.textContent = CAPTION_BASE + dots[i % dots.length];
      i++;
    }, 320);
  } else if (captionEl) {
    captionEl.textContent = CAPTION_BASE + '...';
  }

  function tick() {
    if (done) return;
    shown += (target - shown) * 0.18;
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
    if (ready()) { hide(); return; }
    if (window.React && window.ReactDOM) target = Math.max(target, 60);
    requestAnimationFrame(poll);
  }
  poll();

  // Never hold a visitor hostage: if the CDN stalls, errors, or boot throws,
  // clear the cover instead of leaving it up forever.
  setTimeout(hide, 6000);
  window.addEventListener('error', () => setTimeout(hide, 250), true);
  window.addEventListener('unhandledrejection', () => setTimeout(hide, 250));
})();
