// Unified site nav — single hamburger menu shared by every page.
// Drop-in: include <script src="/js/nav.js" defer></script> and remove the
// page's existing <nav> from <header>. The hamburger button + drawer are
// injected at runtime so menu edits live in this one file.

(function () {
  'use strict';

  // Label convention: "The X" prefix for destination/collection items (e.g.
  // The Stickers, The Blog, The Community). Excluded from the prefix:
  //   - All Flies, About, Contact, Media Kit (per Thomas 2026-05-30)
  //   - Book a Trip (verb phrase; "The Book a Trip" is ungrammatical)
  var SECTIONS = [
    {
      label: 'Shop',
      items: [
        { label: 'All Flies',          href: '/' },
        { label: 'The Top Sellers',    href: '/#top-sellers' },
        { label: 'The Chironomids',    href: '/flies/chironomids.html' },
        { label: 'The Leeches',        href: '/flies/leeches.html' },
        { label: 'The Scuds',          href: '/flies/bling-scud.html' },
        { label: 'The Stickers',       href: '/stickers.html' },

        { label: 'The Gear We Trust',  href: '/affiliates.html' }   // moved back from Trust per Thomas 2026-05-31
      ]
    },
    {
      label: 'Trip',
      items: [
        { label: 'Book a Trip', href: '/trip.html' }   // verb phrase — kept as-is
      ]
    },
    {
      label: 'Trust',
      // Gallery items (The Proof / The Fish) merged into Trust per Thomas 2026-05-31
      // — they're all customer/social proof, so a single coherent group reads cleaner
      // than two adjacent sections. Order: reviews + map (existing) above proof + fish
      // (visual evidence) so it reads testimonials → reach → photos.
      items: [
        { label: 'The Reviews', href: '/#reviews' },
        { label: 'The Map',     href: '/about.html#flymap' },
        { label: 'The Proof',   href: '/catches.html' },   // customer fish-in-mouth photos
        { label: 'The Fish',    href: '/fish.html' }       // guide/personal catch gallery
        // Trusted Partners removed from nav (kept in footer Quick Links).
        // The Gear We Trust lives in Shop now.
      ]
    },
    {
      label: 'Explore',
      items: [
        { label: 'The Game',      href: '/the-game.html' },
        { label: 'The Drop',      href: '/the-drop.html' },
        { label: 'The Blog',      href: '/blog.html' },
        { label: 'The Community', href: '/community.html' }
      ]
    },
    {
      label: 'About',
      items: [
        { label: 'About',     href: '/about.html' },
        { label: 'Contact',   href: '/contact.html' },
        { label: 'Media Kit', href: '/media-kit.html' }
      ]
    }
  ];

  // QUICKLINKS removed 2026-05-31 — the bottom strip looked cramped and the
  // items now live in the page footer's "Quick Links" column site-wide.

  var CSS = [
    // Header layout: collapses the variable right-side items (search, cart,
    // hamburger) into a single flex cluster so the page's <header> only has
    // two children (logo + cluster). Eliminates the "cart drifts to center"
    // bug that justify-content:space-between caused when N>2.
    'header > .tt-header-right{display:inline-flex;align-items:center;gap:8px;margin-left:auto;}',
    '.tt-search{display:inline-flex;align-items:center;position:relative;}',
    '.tt-search-toggle{background:transparent;border:1px solid #2a2a2a;color:#fff;width:42px;height:38px;border-radius:4px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:1rem;flex-shrink:0;font-family:inherit;}',
    '.tt-search-toggle:hover{border-color:#C0392B;color:#C0392B;}',
    '.tt-search-panel{position:absolute;top:calc(100% + 6px);right:0;background:#0a0a0a;border:1px solid #2a2a2a;border-radius:4px;padding:6px;display:none;z-index:100;box-shadow:0 6px 20px rgba(0,0,0,0.5);}',
    '.tt-search.open .tt-search-panel{display:flex;align-items:center;gap:4px;}',
    '.tt-search-input{background:#050505;border:1px solid #2a2a2a;color:#fff;padding:8px 10px;border-radius:3px;font-family:inherit;font-size:0.92rem;width:240px;outline:none;}',
    '.tt-search-input:focus{border-color:#C0392B;}',
    '.tt-search-submit{background:#C0392B;border:none;color:#fff;padding:8px 12px;border-radius:3px;cursor:pointer;font-family:"Bebas Neue",Impact,sans-serif;font-size:0.85rem;letter-spacing:0.1em;text-transform:uppercase;}',
    '.tt-search-submit:hover{background:#E74C3C;}',
    '@media (max-width:480px){.tt-search-input{width:180px;}.tt-search-panel{right:-44px;}}',
    '.tt-hamburger{background:transparent;border:1px solid #2a2a2a;color:#fff;width:42px;height:38px;border-radius:4px;font-size:1.35rem;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;font-family:inherit;}',
    '.tt-hamburger:hover{border-color:#C0392B;color:#C0392B;}',
    '.tt-nav-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:4998;opacity:0;pointer-events:none;transition:opacity 0.25s ease;}',
    '.tt-nav-overlay.open{opacity:1;pointer-events:auto;}',
    '.tt-nav-drawer{position:fixed;top:0;right:0;width:320px;max-width:88vw;height:100vh;background:#0a0a0a;border-left:1px solid #2a2a2a;z-index:4999;transform:translateX(100%);transition:transform 0.28s ease;display:flex;flex-direction:column;font-family:"Barlow Condensed",sans-serif;box-shadow:-8px 0 32px rgba(0,0,0,0.5);}',
    '.tt-nav-drawer.open{transform:translateX(0);}',
    '.tt-nav-head{display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-bottom:1px solid #1a1a1a;}',
    '.tt-nav-head-title{font-family:"Bebas Neue",Impact,sans-serif;font-size:1.1rem;letter-spacing:0.18em;color:#999;text-transform:uppercase;}',
    '.tt-nav-close{background:transparent;border:none;color:#fff;font-size:1.4rem;width:36px;height:36px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;}',
    '.tt-nav-close:hover{background:#C0392B;}',
    '.tt-nav-body{flex:1;overflow-y:auto;padding:8px 0 20px;}',
    '.tt-nav-section{padding:14px 20px 4px;}',
    '.tt-nav-section-label{font-family:"Bebas Neue",Impact,sans-serif;font-size:0.72rem;letter-spacing:0.22em;color:#D4AF37;text-transform:uppercase;padding-bottom:6px;border-bottom:1px solid #1a1a1a;margin-bottom:6px;}',
    '.tt-nav-link{display:block;color:#fff;text-decoration:none;font-size:1.02rem;letter-spacing:0.04em;padding:9px 6px;border-radius:3px;transition:background 0.15s,color 0.15s;}',
    '.tt-nav-link:hover{background:#1a1a1a;color:#E74C3C;}',
    '.tt-nav-link.active{color:#C0392B;border-left:2px solid #C0392B;padding-left:10px;background:#150707;}',
    'body.tt-nav-locked{overflow:hidden;}',
    '@media (max-width:480px){.tt-hamburger{width:38px;height:36px;font-size:1.2rem;margin-left:6px;}}'
  ].join('');

  function injectStyles() {
    if (document.getElementById('tt-nav-styles')) return;
    var s = document.createElement('style');
    s.id = 'tt-nav-styles';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function normalize(p) {
    if (!p) return '/';
    // Strip trailing index.html and trailing slashes for fair compare
    p = p.replace(/\/index\.html$/, '/').replace(/\/+$/, '/');
    return p || '/';
  }

  function isActive(href, pathname) {
    var u;
    try { u = new URL(href, location.origin); } catch (e) { return false; }
    if (u.hash) return false; // hash links never highlight as active
    return normalize(u.pathname) === normalize(pathname);
  }

  function buildDrawer() {
    var path = location.pathname;
    var sectionsHTML = SECTIONS.map(function (sec) {
      var links = sec.items.map(function (it) {
        var cls = 'tt-nav-link' + (isActive(it.href, path) ? ' active' : '');
        return '<a class="' + cls + '" href="' + it.href + '">' + it.label + '</a>';
      }).join('');
      // Optional per-section color override (sec.color = CSS color string) lets
      // a featured section (e.g. Gallery) stand out from the default gold.
      var labelStyle = sec.color ? ' style="color:' + sec.color + ';"' : '';
      return (
        '<div class="tt-nav-section">' +
          '<div class="tt-nav-section-label"' + labelStyle + '>' + sec.label + '</div>' +
          links +
        '</div>'
      );
    }).join('');

    var drawer = document.createElement('div');
    drawer.className = 'tt-nav-drawer';
    drawer.id = 'ttNavDrawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', 'Site menu');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML =
      '<div class="tt-nav-head">' +
        '<div class="tt-nav-head-title">Menu</div>' +
        '<button class="tt-nav-close" type="button" aria-label="Close menu">&times;</button>' +
      '</div>' +
      '<div class="tt-nav-body">' + sectionsHTML + '</div>';

    var overlay = document.createElement('div');
    overlay.className = 'tt-nav-overlay';
    overlay.id = 'ttNavOverlay';

    document.body.appendChild(overlay);
    document.body.appendChild(drawer);

    drawer.querySelector('.tt-nav-close').addEventListener('click', close);
    overlay.addEventListener('click', close);
  }

  function injectHamburger() {
    var header = document.querySelector('header');
    if (!header) return;

    // Build the unified right-side cluster. Pulls every existing non-logo
    // header child into a single flex container so the cart, search, and
    // hamburger always anchor to the right edge regardless of how many
    // items the page contributes. Skips if already set up (e.g., SPA-style
    // re-mounts).
    var cluster = header.querySelector('.tt-header-right');
    if (!cluster) {
      cluster = document.createElement('div');
      cluster.className = 'tt-header-right';
      // Move every child that isn't the logo into the cluster
      Array.prototype.slice.call(header.children).forEach(function (child) {
        if (child.classList.contains('logo')) return;
        cluster.appendChild(child);
      });
      header.appendChild(cluster);
    }

    // If the page didn't ship its own search (Pattern B pages — fly
    // products, category pages, media-kit), inject a minimal one that
    // round-trips through the homepage's /?q= query.
    if (!cluster.querySelector('.header-search, .tt-search')) {
      var sf = document.createElement('form');
      sf.className = 'tt-search';
      sf.setAttribute('action', '/');
      sf.setAttribute('method', 'get');
      sf.innerHTML =
        '<button type="button" class="tt-search-toggle" aria-label="Search">🔍</button>' +
        '<div class="tt-search-panel">' +
          '<input type="text" name="q" class="tt-search-input" placeholder="Search flies & articles…" autocomplete="off">' +
          '<button type="submit" class="tt-search-submit">Go</button>' +
        '</div>';
      sf.querySelector('.tt-search-toggle').addEventListener('click', function (e) {
        e.preventDefault();
        var open = sf.classList.toggle('open');
        if (open) {
          var inp = sf.querySelector('.tt-search-input');
          setTimeout(function () { inp && inp.focus(); }, 30);
        }
      });
      // Close on outside click
      document.addEventListener('click', function (e) {
        if (!sf.contains(e.target)) sf.classList.remove('open');
      });
      // Prepend before the cart so order is: [search] [cart] [hamburger]
      cluster.insertBefore(sf, cluster.firstChild);
    }

    // Inject the hamburger as the last item in the cluster
    if (!header.querySelector('.tt-hamburger')) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tt-hamburger';
      btn.setAttribute('aria-label', 'Open menu');
      btn.setAttribute('aria-expanded', 'false');
      btn.textContent = '☰';
      btn.addEventListener('click', open);
      cluster.appendChild(btn);
    }
  }

  function open() {
    var d = document.getElementById('ttNavDrawer');
    var o = document.getElementById('ttNavOverlay');
    var h = document.querySelector('.tt-hamburger');
    if (!d || !o) return;
    d.classList.add('open');
    o.classList.add('open');
    d.setAttribute('aria-hidden', 'false');
    if (h) h.setAttribute('aria-expanded', 'true');
    document.body.classList.add('tt-nav-locked');
  }

  function close() {
    var d = document.getElementById('ttNavDrawer');
    var o = document.getElementById('ttNavOverlay');
    var h = document.querySelector('.tt-hamburger');
    if (!d || !o) return;
    d.classList.remove('open');
    o.classList.remove('open');
    d.setAttribute('aria-hidden', 'true');
    if (h) h.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('tt-nav-locked');
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
  });

  function init() {
    injectStyles();
    buildDrawer();
    injectHamburger();
    if (/^\/blog\/[^/]+\.html$/.test(location.pathname) && !document.querySelector('script[src="/js/blog-social.js"]')) {
      var blogSocial = document.createElement('script');
      blogSocial.src = '/js/blog-social.js';
      document.head.appendChild(blogSocial);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

// Shopping analytics (GA4) — instrumentation only, no cart/checkout logic.
// Product/category/homepage add_to_cart, begin_checkout, purchase,
// email_signup and drop_waitlist_signup already fire inline on those pages;
// this adds the missing pieces: view_item on product pages, view_item_list
// on category pages, and add_to_cart/view_cart on the stripped cart pages
// whose inline addToCart/openCart only sent Klaviyo events. Every call is
// guarded so analytics can never break shopping.
(function () {
  'use strict';
  if (window.__ttShoppingAnalytics) return;
  window.__ttShoppingAnalytics = true;

  function track(name, params) {
    try {
      if (typeof gtag === 'function') gtag('event', name, params || {});
    } catch (e) { /* never break shopping on analytics */ }
  }

  function flyById(id) {
    try {
      var list = (typeof flies !== 'undefined') ? flies : null;
      if (Array.isArray(list)) {
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].id === id) return list[i];
        }
      }
    } catch (e) {}
    return null;
  }

  function cartValue() {
    try {
      var c = (typeof cart !== 'undefined') ? cart : null;
      if (Array.isArray(c)) {
        var total = 0;
        for (var i = 0; i < c.length; i++) {
          var f = c[i].fly || flyById(c[i].flyId);
          if (f && f.price) total += f.price * (c[i].qty || 1);
        }
        return total;
      }
    } catch (e) {}
    return undefined;
  }

  function init() {
    var path = window.location.pathname || '/';
    var isHome = (path === '/' || path === '/index.html');
    // stickers.html already fires GA add_to_cart inline, like the homepage.
    var addAlreadyTracked = isHome || path === '/stickers.html';

    // view_item — product pages carry og:type=product + Product JSON-LD.
    try {
      var og = document.querySelector('meta[property="og:type"]');
      if (og && og.getAttribute('content') === 'product') {
        var name = document.title.replace(/\s*\|\s*Trout Tricks\s*$/, '');
        var price;
        var scripts = document.querySelectorAll('script[type="application/ld+json"]');
        for (var i = 0; i < scripts.length; i++) {
          try {
            var data = JSON.parse(scripts[i].textContent);
            if (data && data['@type'] === 'Product') {
              if (data.name) name = data.name;
              if (data.offers && data.offers.price != null) price = parseFloat(data.offers.price);
              break;
            }
          } catch (e) {}
        }
        var item = { item_name: name };
        if (!isNaN(price)) item.price = price;
        track('view_item', {
          currency: 'USD',
          value: isNaN(price) ? undefined : price,
          items: [item]
        });
      }
    } catch (e) {}

    // view_item_list — category / lake / sticker listing pages.
    var listPages = {
      '/flies/chironomids.html': 'Chironomids',
      '/flies/leeches.html': 'Leeches',
      '/flies/scuds.html': 'Scuds',
      '/flies/spinney-mountain-flies.html': 'Spinney Mountain Flies',
      '/flies/eleven-mile-reservoir-flies.html': 'Eleven Mile Reservoir Flies',
      '/flies/delaney-buttes-lake-john-flies.html': 'Delaney Buttes / Lake John Flies',
      '/flies/hand-tied-flies-golden-denver-pickup.html': 'Golden / Denver Pickup Flies',
      '/stickers.html': 'Stickers'
    };
    if (listPages[path]) {
      track('view_item_list', { item_list_name: listPages[path] });
    }

    // Stripped cart pages: inline addToCart/openCart sent Klaviyo only.
    // Homepage already fires GA add_to_cart/view_cart inline — skip it.
    if (!addAlreadyTracked && typeof window.addToCart === 'function' && !window.addToCart.__ttTracked) {
      var origAdd = window.addToCart;
      var wrappedAdd = function (id) {
        var result = origAdd.apply(this, arguments);
        try {
          var fly = flyById(id);
          var qty = 1;
          try {
            if (typeof quantities !== 'undefined' && quantities && quantities[id]) qty = quantities[id];
          } catch (e) {}
          if (fly) {
            track('add_to_cart', {
              currency: 'USD',
              value: fly.price * qty,
              items: [{ item_id: String(id), item_name: fly.name, price: fly.price, quantity: qty }]
            });
          }
        } catch (e) {}
        return result;
      };
      wrappedAdd.__ttTracked = true;
      window.addToCart = wrappedAdd;
    }

    if (!isHome && typeof window.openCart === 'function' && !window.openCart.__ttTracked) {
      var origOpen = window.openCart;
      var wrappedOpen = function () {
        var result = origOpen.apply(this, arguments);
        track('view_cart', { currency: 'USD', value: cartValue() });
        return result;
      };
      wrappedOpen.__ttTracked = true;
      window.openCart = wrappedOpen;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
