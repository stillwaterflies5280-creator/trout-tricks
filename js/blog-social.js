// One follow row per canonical blog article. Existing profile links stay in place.
(function () {
  'use strict';

  function addFollowRow() {
    var path = location.pathname;
    if (!/^\/blog\/[^/]+\.html$/.test(path) || document.getElementById('tt-blog-follow')) return;
    var canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && new URL(canonical.href, location.href).pathname !== path) return;
    var footer = document.querySelector('footer');
    if (!footer || !footer.parentNode) return;

    var links = [
      ['YouTube', 'https://www.youtube.com/channel/UCnv8GzMQSia0yrWMNXUFaog'],
      ['Instagram', 'https://www.instagram.com/trouttricks'],
      ['TikTok', 'https://www.tiktok.com/@trouttricks'],
      ['Facebook Page', 'https://www.facebook.com/profile.php?id=61585552670296']
    ];
    function identity(href) {
      var url = new URL(href, location.href);
      return url.hostname.replace(/^www\./, '').toLowerCase() + url.pathname.replace(/\/$/, '').toLowerCase() + url.search;
    }
    var existing = Array.prototype.map.call(document.querySelectorAll('a[href]'), function (a) {
      try { return identity(a.href); } catch (e) { return ''; }
    });
    links = links.filter(function (entry) { return existing.indexOf(identity(entry[1])) === -1; });
    if (!links.length) return;

    var row = document.createElement('nav');
    row.id = 'tt-blog-follow';
    row.setAttribute('aria-label', 'Follow Trout Tricks');
    row.style.cssText = 'box-sizing:border-box;max-width:760px;margin:28px auto;padding:16px 20px;' +
      'background:#181a19;color:#f4eee9;border:1px solid #48403b;border-radius:8px;text-align:left;' +
      'font:16px/1.4 system-ui,sans-serif;width:calc(100% - 32px);';
    var title = document.createElement('strong');
    title.textContent = 'Follow Trout Tricks';
    title.style.cssText = 'display:block;margin:0 0 8px;color:#f4eee9;';
    row.appendChild(title);

    var items = document.createElement('div');
    items.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;';
    links.forEach(function (entry) {
      var a = document.createElement('a');
      a.textContent = entry[0];
      a.href = entry[1];
      a.style.cssText = 'display:inline-flex;align-items:center;min-height:44px;color:#ffaea0;' +
        'text-decoration:underline;text-underline-offset:.17em;';
      items.appendChild(a);
    });
    row.appendChild(items);
    footer.parentNode.insertBefore(row, footer);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addFollowRow);
  } else {
    addFollowRow();
  }
})();
