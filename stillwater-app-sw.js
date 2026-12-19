'use strict';

// Only the game URL is registered under this worker. Keep caches away from
// the rest of Trout Tricks, and never cache requests to the scores API.
const CACHE = 'stillwater-strike-practice-v1';
const GAME = '/the-game.html';
const SNAPSHOT = '/the-game.html?__practice_snapshot';

function practiceMarkup(html, base) {
  if (!html.includes('id="ss-play"') || !html.includes('stillwater:unranked-finished')) {
    throw new Error('The practice copy must include the real game.');
  }
  let copy = html
    .replace(/<script\b[^>]*\bsrc=[^>]*>\s*<\/script>/gi, '')
    .replace(/<meta\s+name="stillwater-(?:api|turnstile|counter)"[^>]*>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace('<head>', `<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<style>#ss-app-install,#ss-board-panel,#ss-challenge,#ss-entry{display:none!important}.ss-practice{border:1px solid #95a88a;border-radius:.65rem;background:#1c3027;color:#f0ead4;padding:.8rem 1rem;line-height:1.4;margin:.7rem 0 1rem}.ss-practice strong{color:#f6cf92}.ss-practice a{color:#f6cf92;text-underline-offset:3px}</style>`)
    .replace('Ranked play is unavailable. You can still fish unranked.', 'Practice only. Nothing from this round is posted.');
  const reconnect = base
    ? ' Use Online game in the app to return to the live boards.'
    : ` <a href="${GAME}">Back to online game</a>`;
  copy = copy.replace('<section class="ss-game"', `<p class="ss-practice"><strong>Practice mode.</strong> Play without posting scores. Live boards and Dock Talk need a connection.${reconnect}</p>\n<section class="ss-game"`);
  if (base) copy = copy.replace(/\bhref="(\/(?!\/)[^"]*)"/gi, (_, path) => `href="${base}${path}"`);
  // Native browsers redirect these tapped links into the device browser.
  if (base) copy = copy.replace(/ target="_blank"/gi, '');
  return copy;
}

if (typeof module === 'object') module.exports = { practiceMarkup };
if (typeof self !== 'undefined' && self.registration && typeof self.skipWaiting === 'function') {
  const fromGame = async response => {
    if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')) {
      throw new Error('Invalid game response');
    }
    const html = practiceMarkup(await response.text());
    return new Response(html, {headers:{'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store'}});
  };
  const savePractice = async response => {
    const practice = await fromGame(response);
    await (await caches.open(CACHE)).put(SNAPSHOT, practice);
  };
  self.addEventListener('install', event => event.waitUntil((async () => {
    await savePractice(await fetch(GAME, {cache:'reload', credentials:'omit', redirect:'error'}));
    await self.skipWaiting();
  })()));
  self.addEventListener('activate', event => event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('stillwater-strike-practice-') && key !== CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })()));
  const cachedPractice = async () => {
    const saved = await (await caches.open(CACHE)).match(SNAPSHOT);
    if (saved) return saved;
    return new Response('Stillwater Strike needs one online visit to save practice mode. Reconnect and open the game again.', {status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}});
  };
  self.addEventListener('fetch', event => {
    const request = event.request, url = new URL(request.url);
    if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname !== GAME) return;
    if (url.searchParams.get('practice') === '1') { event.respondWith(cachedPractice()); return; }
    const online = fetch(request);
    event.waitUntil(online.then(response=>savePractice(response.clone())).catch(()=>{}));
    event.respondWith(online.then(response=>response.status >= 500 ? cachedPractice() : response).catch(cachedPractice));
  });
}
