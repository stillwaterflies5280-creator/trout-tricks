(() => {
  'use strict';
  const panel = document.getElementById('ss-app-install');
  if (!panel) return;
  const bar = document.getElementById('ss-install-bar');
  const barButton = document.getElementById('ss-install-btn');
  const barNote = document.getElementById('ss-install-note');
  const params = new URLSearchParams(window.location.search);
  if (location.hash === '#ss-app-install') panel.open = true;
  if (params.get('app') === '1') { panel.hidden = true; if (bar) bar.hidden = true; return; }
  const state = panel.querySelector('[data-app-state]');
  const practice = panel.querySelector('[data-app-practice]');
  const button = panel.querySelector('[data-app-button]');
  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const showInstructions = () => {
    panel.open = true;
    panel.scrollIntoView({behavior:'smooth', block:'start'});
  };
  if (installed) {
    panel.querySelector('summary').textContent = 'Offline practice';
    panel.querySelector('[data-app-instructions]').hidden = true;
    if (bar) bar.hidden = true;
  } else {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/.test(navigator.userAgent);
    panel.querySelector('[data-app-ios]').hidden = android;
    panel.querySelector('[data-app-android]').hidden = ios;
    if (barButton && ios) {
      barButton.textContent = '📲 Add Stillwater Strike to Home Screen';
      if (barNote) barNote.textContent = 'iPhone: tap the button for the 3 quick steps — Apple does not allow a direct download button.';
    } else if (barButton && android) {
      barButton.textContent = '📲 Install Stillwater Strike';
      if (barNote) barNote.textContent = 'Android: tap to install the game on your home screen. No Google Play listing needed.';
    }
    let installEvent;
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault(); installEvent = event; button.hidden = false;
      if (barNote && android) barNote.textContent = 'Android: tap Install and confirm — the game lands on your home screen.';
    });
    window.addEventListener('appinstalled', () => {
      installEvent = null; button.hidden = true;
      if (bar) bar.hidden = true;
    });
    const doInstall = async () => {
      if (!installEvent) { showInstructions(); return; }
      const current = installEvent; installEvent = null; button.hidden = true;
      try {
        await current.prompt();
        const choice = await current.userChoice;
        if (choice && choice.outcome === 'accepted' && bar) bar.hidden = true;
      } catch { showInstructions(); }
    };
    button.addEventListener('click', doInstall);
    if (barButton) barButton.addEventListener('click', doInstall);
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
