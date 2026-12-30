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
  const pctEl = document.getElementById('ldg-pct');
  let shown = 0;
  let target = 8;
  let done = false;

  function setPct(n) {
    shown = n;
    if (pctEl) pctEl.textContent = Math.round(n) + '%';
  }

  function tick() {
    if (done) return;
    if (shown < target) setPct(shown + (target - shown) * 0.12 + 0.4);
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
    setPct(100);
    if (reduceMotion) {
      overlay.remove();
      return;
    }
    overlay.style.opacity = '0';
    setTimeout(() => overlay.remove(), 420);
  }

  function poll() {
    if (ready()) { hide(); return; }
    if (window.React && window.ReactDOM) target = Math.max(target, 55);
    requestAnimationFrame(poll);
  }
  poll();

  // Never hold a visitor hostage: if the CDN stalls, errors, or boot throws,
  // clear the cover instead of leaving it up forever.
  setTimeout(hide, 6000);
  window.addEventListener('error', () => setTimeout(hide, 250), true);
  window.addEventListener('unhandledrejection', () => setTimeout(hide, 250));
})();
