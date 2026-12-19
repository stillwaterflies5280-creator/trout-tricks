(() => {
  'use strict';
  const panel = document.getElementById('ss-app-install');
  if (!panel) return;
  const params = new URLSearchParams(window.location.search);
  if (location.hash === '#ss-app-install') panel.open = true;
  if (params.get('app') === '1') { panel.hidden = true; return; }
  const state = panel.querySelector('[data-app-state]');
  const practice = panel.querySelector('[data-app-practice]');
  const button = panel.querySelector('[data-app-button]');
  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (installed) {
    panel.querySelector('summary').textContent = 'Offline practice';
    panel.querySelector('[data-app-instructions]').hidden = true;
  } else {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/.test(navigator.userAgent);
    panel.querySelector('[data-app-ios]').hidden = android;
    panel.querySelector('[data-app-android]').hidden = ios;
    let installEvent;
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault(); installEvent = event; button.hidden = false;
    });
    button.addEventListener('click', async () => {
      if (!installEvent) return;
      const current = installEvent; installEvent = null; button.hidden = true;
      try { await current.prompt(); } catch { /* Instructions are still available. */ }
    });
  }
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const showReady = () => {
    if (!navigator.serviceWorker.controller) return;
    state.textContent = installed
      ? 'Practice is saved for offline play. Rankings, Dock Talk and store links need internet.'
      : 'Open the new home screen icon once while online. After that, you can practice without a signal. Rankings, Dock Talk and shop links need internet.';
    practice.hidden = false;
  };
  navigator.serviceWorker.addEventListener('controllerchange', showReady);
  navigator.serviceWorker.register('/stillwater-app-sw.js', {scope:'/the-game.html'}).then(showReady).catch(()=>{
    state.textContent = 'The offline copy could not be saved in this browser. The online game still works.';
  });
})();
