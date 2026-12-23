// Umschalter Verein / Trainer / Eltern, nur für Superadmin-Konten (superadmin.sql).
// Er zeigt nur Links; die Rechte prüft weiterhin die Datenbank.
(function () {
  const pages = [['index.html', 'Verein'], ['allenatori.html', 'Trainer'], ['famiglie.html', 'Eltern']];
  function mount(client) {
    if (!client || window.top !== window.self) return;
    let bar = null;
    async function update() {
      let allowed = false;
      try { allowed = (await client.rpc('e_superadmin')).data === true; } catch (error) { allowed = false; }
      if (!allowed) { if (bar) bar.remove(); bar = null; return; }
      if (bar) return;
      const code = new URL(location.href).searchParams.get('associazione');
      const current = location.pathname.split('/').pop().replace('.html', '');
      bar = document.createElement('nav');
      bar.setAttribute('aria-label', 'Bereich wechseln');
      bar.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:1000;display:flex;gap:4px;padding:5px;border-radius:999px;background:#2b1a4a;box-shadow:0 4px 14px rgba(0,0,0,.3);font:600 13px sans-serif';
      for (const [page, label] of pages) {
        const link = document.createElement('a');
        const name = page.replace('.html', '');
        const active = current === name || (name === 'index' && (current === '' || current === 'dashboard' || current === 'Athledo'));
        link.href = page + (code ? '?associazione=' + encodeURIComponent(code) : '');
        link.textContent = label;
        link.style.cssText = 'padding:7px 12px;border-radius:999px;text-decoration:none;color:' + (active ? '#2b1a4a;background:#fff' : '#fff');
        bar.append(link);
      }
      document.body.append(bar);
    }
    // setTimeout: in onAuthStateChange darf Supabase nicht direkt erneut aufgerufen werden.
    client.auth.onAuthStateChange(() => setTimeout(update, 0));
    setTimeout(update, 0);
  }
  window.AthledoRuoli = { mount };
})();
