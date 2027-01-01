// In-place navigation: the sidebar/.main shell is static HTML that lives
// outside the dc-runtime's React tree (see index.dc.html etc.), so a
// same-origin click on a known page just swaps the <x-dc> content inside
// .main instead of a full document load. Anything this script doesn't
// recognize — or can't fetch/adopt cleanly — falls back to a normal
// navigation.
(function () {
  "use strict";

  // support.js never exposes the ReactDOM root it creates in boot(), so we
  // capture it ourselves by wrapping createRoot. That lets us .unmount() the
  // outgoing page (running its componentWillUnmount cleanup — observers,
  // scroll/resize listeners) before swapping in the next one.
  var currentRoot = null;
  function wrapCreateRoot(RD) {
    if (!RD || RD.__dcNavWrapped || typeof RD.createRoot !== "function") return;
    var orig = RD.createRoot;
    RD.createRoot = function (container, options) {
      var root = orig.call(this, container, options);
      currentRoot = root;
      return root;
    };
    RD.__dcNavWrapped = true;
  }
  if (window.ReactDOM) {
    wrapCreateRoot(window.ReactDOM);
  } else {
    var _reactDom;
    try {
      Object.defineProperty(window, "ReactDOM", {
        configurable: true,
        get: function () { return _reactDom; },
        set: function (v) {
          _reactDom = v;
          wrapCreateRoot(v);
        }
      });
    } catch (e) {
      // Can't intercept createRoot — swapContent() will no-op the unmount
      // and in-place nav degrades to not cleaning up the old root, but
      // still works otherwise.
    }
  }

  // Known in-place routes, relative to this page's own <base href> (so the
  // same script works at the site root locally and under /portfolio/ live).
  var ROUTES = [
    "", "about/", "projects/edge/", "projects/crafting-inc/",
    "projects/edge-agent/", "projects/edge-components/", "projects/nasym/"
  ];

  function basePath() {
    try {
      return new URL(document.baseURI).pathname;
    } catch (e) {
      return "/";
    }
  }

  function routeFor(url) {
    if (url.origin !== location.origin) return null;
    var base = basePath();
    if (url.pathname.indexOf(base) !== 0) return null;
    var rel = url.pathname.slice(base.length).replace(/^\/+/, "");
    rel = rel.replace(/index\.html$/, "");
    for (var i = 0; i < ROUTES.length; i++) {
      if (ROUTES[i] === rel) return ROUTES[i];
    }
    return null;
  }

  function currentRoute() {
    return routeFor(new URL(location.href));
  }

  // Scroll position, keyed by the exact URL of the entry we're leaving, so
  // back/forward can restore it.
  var scrollMemory = Object.create(null);
  function rememberScroll(key) {
    scrollMemory[key] = [window.scrollX, window.scrollY];
  }

  function markCurrentNav(route) {
    var sideNav = document.querySelector(".side-nav");
    if (!sideNav) return;
    var links = sideNav.querySelectorAll("a");
    var isAbout = route === "about/";
    links.forEach(function (a) {
      a.removeAttribute("aria-current");
    });
    links.forEach(function (a) {
      var href = a.getAttribute("href") || "";
      var linkIsAbout = href.indexOf("about/") !== -1;
      if (linkIsAbout === isAbout) a.setAttribute("aria-current", "location");
    });
  }

  function contentHost() {
    return document.querySelector(".main");
  }

  function currentDcNode() {
    var main = contentHost();
    return main ? main.querySelector("x-dc, #dc-root") : null;
  }

  function currentScriptNode() {
    return document.querySelector("script[data-dc-script]");
  }

  // Swap only what's inside .main: unmount the old React tree, drop in the
  // new page's <x-dc> template plus its sibling script, and re-run the dc
  // mount lifecycle. The sidebar and the .main shell itself are never
  // touched, so they're never rebuilt.
  function swapContent(doc) {
    var newDc = doc.querySelector("x-dc");
    var newScript = doc.querySelector("script[data-dc-script]");
    var main = contentHost();
    if (!newDc || !newScript || !main || typeof window.__dcBoot !== "function") {
      return false;
    }

    if (currentRoot && typeof currentRoot.unmount === "function") {
      try { currentRoot.unmount(); } catch (e) { /* already gone */ }
    }
    currentRoot = null;

    var freshDc = document.createElement("x-dc");
    freshDc.innerHTML = newDc.innerHTML;
    var oldNode = currentDcNode();
    if (oldNode) oldNode.replaceWith(freshDc);
    else main.insertBefore(freshDc, main.firstChild);

    var liveScript = currentScriptNode();
    if (!liveScript) {
      liveScript = document.createElement("script");
      liveScript.setAttribute("type", "text/x-dc");
      liveScript.setAttribute("data-dc-script", "");
      main.appendChild(liveScript);
    }
    var propsAttr = newScript.getAttribute("data-props");
    if (propsAttr != null) liveScript.setAttribute("data-props", propsAttr);
    else liveScript.removeAttribute("data-props");
    liveScript.textContent = newScript.textContent;

    window.__dcBoot();

    // Set the title ourselves rather than relying on the dc-runtime's own
    // helmet reconciliation: it keys repeated elements by position within
    // <helmet>, and pages don't all have the same number of head tags
    // ahead of <title>, so that path can't be trusted to target the right
    // element across pages.
    var newTitleEl = doc.querySelector("title");
    if (newTitleEl) document.title = newTitleEl.textContent;

    return true;
  }

  function focusContent() {
    var main = contentHost();
    if (!main) return;
    var target = main.querySelector("h1, h2") || main;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }

  // React's createRoot().render() commits asynchronously, so the new page's
  // markup isn't necessarily in the DOM yet right after __dcBoot() returns.
  // Poll (same technique loading.js already uses for #dc-root) before doing
  // anything that depends on the new content actually being there.
  function whenContentReady(cb) {
    var main = contentHost();
    var dcRoot = main && main.querySelector("#dc-root");
    var deadline = Date.now() + 2000;
    function poll() {
      if (dcRoot && dcRoot.childNodes.length > 0) { cb(); return; }
      if (Date.now() > deadline) { cb(); return; }
      requestAnimationFrame(poll);
    }
    poll();
  }

  function scrollForNav(hash, isPopRestore, popKey) {
    if (isPopRestore) {
      var pos = scrollMemory[popKey];
      window.scrollTo(pos ? pos[0] : 0, pos ? pos[1] : 0);
      return;
    }
    if (hash) {
      var el = document.getElementById(hash.replace(/^#/, ""));
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }

  var navToken = 0;

  function goTo(url, opts) {
    opts = opts || {};
    var route = routeFor(url);
    if (route === null) return false;

    var myToken = ++navToken;

    fetch(url.pathname + url.search, { credentials: "same-origin" })
      .then(function (res) {
        if (!res.ok) throw new Error("bad status " + res.status);
        return res.text();
      })
      .then(function (html) {
        if (myToken !== navToken) return; // superseded by a newer click/popstate
        // boot() does its own async self-fetch of location.href as a backstop
        // and re-adopts whatever that returns a moment later, so the URL has
        // to already point at the new page *before* we call it — otherwise
        // that backstop fetch clobbers the content we just swapped in with
        // the page we're leaving.
        if (!opts.isPopstate) {
          if (opts.replace) history.replaceState({ dcNav: true }, "", url.href);
          else history.pushState({ dcNav: true }, "", url.href);
        }
        var doc = new DOMParser().parseFromString(html, "text/html");
        if (!swapContent(doc)) throw new Error("could not adopt fetched page");
        markCurrentNav(route);
        whenContentReady(function () {
          scrollForNav(url.hash, opts.isPopstate, url.href);
          focusContent();
        });
      })
      .catch(function (err) {
        if (myToken !== navToken) return;
        console.error("[nav] in-place navigation failed, falling back to a full load:", err);
        location.href = url.href;
      });
    return true;
  }

  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target && a.target !== "" && a.target !== "_self") return;
    if (a.hasAttribute("download")) return;
    if ((a.getAttribute("rel") || "").split(/\s+/).indexOf("external") !== -1) return;
    if (!a.getAttribute("href")) return;

    // In-page links ("#id"). <base href> would resolve these to the site root,
    // so scroll to the section here instead of letting the URL decide.
    var raw = a.getAttribute("href");
    if (raw.charAt(0) === "#") {
      var target = document.getElementById(raw.slice(1));
      if (target) {
        e.preventDefault();
        target.scrollIntoView();
        history.replaceState(history.state, "", location.pathname + location.search + raw);
      }
      return;
    }

    // a.href is the browser's own fully-resolved URL (it already accounts
    // for <base href>), unlike re-resolving the raw attribute ourselves.
    var url;
    try {
      url = new URL(a.href);
    } catch (err) {
      return;
    }

    var route = routeFor(url);
    if (route === null) return; // not one of our pages — let the browser handle it

    var isSameRoute = route === currentRoute();
    if (isSameRoute && !url.hash) {
      e.preventDefault(); // link to the page we're already on, nothing to do
      return;
    }
    if (isSameRoute && url.hash) {
      return; // same-page anchor — native smooth-scroll handles this
    }

    e.preventDefault();
    rememberScroll(location.href);
    goTo(url, {});
  }, true);

  window.addEventListener("popstate", function () {
    var url = new URL(location.href);
    var route = routeFor(url);
    if (route === null) return; // outside our known routes — let the browser's own handling apply
    goTo(url, { isPopstate: true });
  });

  window.addEventListener("beforeunload", function () {
    rememberScroll(location.href);
  });
})();
