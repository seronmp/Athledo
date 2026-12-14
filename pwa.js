/* Macht die Seite als App installierbar: Manifest, Service Worker und Button "App installieren". */
(() => {
  const base = new URL('.', window.location.href).href;
  const start = window.location.href.split('#')[0];

  const manifest = {
    name: 'Athledo',
    short_name: 'Athledo',
    start_url: start,
    scope: base,
    display: 'standalone',
    background_color: '#f8fafc',
    theme_color: '#047857',
    icons: [
      { src: base + 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: base + 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: base + 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };

  const add = (tag, attrs) => {
    const el = document.createElement(tag);
    Object.assign(el, attrs);
    document.head.append(el);
  };
  add('link', {
    rel: 'manifest',
    href: URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' }))
  });
  add('link', { rel: 'apple-touch-icon', href: base + 'icon-192.png' });
  add('meta', { name: 'theme-color', content: '#047857' });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(base + 'sw.js').catch(error => console.error('Service Worker:', error));
  }

  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (installed) return;

  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:1rem;bottom:1rem;z-index:50;max-width:20rem;display:none;font:14px system-ui,sans-serif';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'App installieren';
  button.style.cssText = 'background:#047857;color:#fff;font-weight:600;padding:.6rem 1rem;border:0;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer';
  const hint = document.createElement('p');
  hint.style.cssText = 'display:none;margin:.5rem 0 0;padding:.6rem .8rem;background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:.75rem';
  box.append(button, hint);
  document.body.append(box);

  let promptEvent = null;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    box.style.display = 'block';
  });
  window.addEventListener('appinstalled', () => { box.style.display = 'none'; promptEvent = null; });

  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (ios) box.style.display = 'block';

  button.addEventListener('click', async () => {
    if (promptEvent) {
      promptEvent.prompt();
      await promptEvent.userChoice;
      promptEvent = null;
      box.style.display = 'none';
    } else {
      hint.textContent = ios
        ? 'Im Safari auf "Teilen" tippen und "Zum Home-Bildschirm" wählen.'
        : 'Im Browsermenü "App installieren" oder "Zum Startbildschirm hinzufügen" wählen.';
      hint.style.display = 'block';
    }
  });
})();
