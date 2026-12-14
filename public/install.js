// Install Pathwise as an app: registers the service worker and, on phones, offers "Add to Home Screen" once in a while.
(() => {
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
  const KEY = 'pathwise:install-dismissed', recentlyDismissed = Date.now() - (+localStorage.getItem(KEY) || 0) < 14 * 864e5;
  if (standalone || !phone || recentlyDismissed) return;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  let deferred = null;
  const show = text => {
    if (document.getElementById('pw-install')) return;
    const bar = document.createElement('div');
    bar.id = 'pw-install'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'Install Pathwise');
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:9000;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:#0F6B4F;color:#fff;font:600 15px/1.35 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25)';
    bar.innerHTML = '<img src="/icons/icon-192.png" alt="" width="40" height="40" style="border-radius:10px;flex:none">'
      + '<span style="flex:1">' + text + '</span>'
      + (deferred ? '<button id="pw-install-go" style="border:0;border-radius:999px;padding:9px 16px;background:#fff;color:#0F6B4F;font:700 14px system-ui,sans-serif">Install</button>' : '')
      + '<button id="pw-install-x" aria-label="Not now" style="border:0;background:none;color:#fff;font-size:22px;line-height:1;padding:4px 6px">×</button>';
    document.body.appendChild(bar);
    const close = () => { bar.remove(); localStorage.setItem(KEY, String(Date.now())); };
    bar.querySelector('#pw-install-x').onclick = close;
    const go = bar.querySelector('#pw-install-go');
    if (go) go.onclick = async () => { deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; close(); };
  };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; setTimeout(() => show('Add Pathwise to your home screen. It opens like an app.'), 1500); });
  addEventListener('appinstalled', () => { document.getElementById('pw-install')?.remove(); localStorage.setItem(KEY, String(Date.now())); });
  if (ios) addEventListener('load', () => setTimeout(() => show('Add Pathwise to your home screen: tap Share, then “Add to Home Screen”.'), 2000));
})();
