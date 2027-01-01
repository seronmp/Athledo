// Umschalter Verein / Trainer / Eltern für Superadmin-Konten (superadmin.sql) und Vereinsmenü
// für Konten mit Rollen in mehreren Vereinen (moduli.sql). Nur Links; die Rechte prüft weiterhin die Datenbank.
(function () {
  const pages = [['index.html', 'Verein'], ['allenatori.html', 'Trainer'], ['famiglie.html', 'Eltern']];
  function mount(client) {
    if (!client || window.top !== window.self) return;
    let bar = null;
    async function update() {
      let allowed = false, clubs = [];
      try { allowed = (await client.rpc('e_superadmin')).data === true; } catch (error) { allowed = false; }
      // Ohne moduli.sql gibt es mie_associazioni nicht: dann kein Vereinsmenü.
      try {
        const result = await client.rpc('mie_associazioni');
        if (Array.isArray(result.data)) clubs = result.data;
      } catch (error) { clubs = []; }
      if (!allowed && clubs.length < 2) { if (bar) bar.remove(); bar = null; return; }
      if (bar) return;
      const code = new URL(location.href).searchParams.get('associazione');
      const current = location.pathname.split('/').pop().replace('.html', '');
      bar = document.createElement('nav');
      bar.setAttribute('aria-label', 'Bereich wechseln');
      bar.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:1000;display:flex;flex-wrap:wrap;max-width:calc(100vw - 24px);gap:4px;padding:5px;border-radius:999px;background:#2b1a4a;box-shadow:0 4px 14px rgba(0,0,0,.3);font:600 13px sans-serif';
      if (clubs.length > 1) {
        const select = document.createElement('select');
        select.setAttribute('aria-label', 'Verein wechseln');
        select.style.cssText = 'max-width:180px;padding:6px 8px;border-radius:999px;border:0;background:#fff;color:#2b1a4a;font:inherit';
        for (const club of clubs) {
          const option = document.createElement('option');
          option.value = club.codice;
          option.textContent = club.nome;
          option.selected = club.codice === code;
          select.append(option);
        }
        if (!clubs.some(club => club.codice === code)) select.selectedIndex = -1;
        select.onchange = () => {
          const url = new URL(location.href);
          url.searchParams.set('associazione', select.value);
          location.assign(url.href);
        };
        bar.append(select);
      }
      for (const [page, label] of allowed ? pages : []) {
        const link = document.createElement('a');
        const name = page.replace('.html', '');
        const active = current === name || (name === 'index' && (current === '' || current === 'dashboard' || current === 'Athledo'));
        link.href = page + (code ? '?associazione=' + encodeURIComponent(code) : '');
        link.textContent = label;
        link.style.cssText = 'padding:7px 12px;border-radius:999px;text-decoration:none;color:' + (active ? '#2b1a4a;background:#fff' : '#fff');
        bar.append(link);
      }
      if (allowed && window.AthledoModuli) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Module';
        button.style.cssText = 'padding:7px 12px;border-radius:999px;border:0;background:#7c3aed;color:#fff;font:inherit;cursor:pointer';
        button.onclick = () => window.AthledoModuli.panel(client);
        bar.append(button);
      }
      document.body.append(bar);
    }
    // setTimeout: in onAuthStateChange darf Supabase nicht direkt erneut aufgerufen werden.
    client.auth.onAuthStateChange(() => setTimeout(update, 0));
    setTimeout(update, 0);
  }
  window.AthledoRuoli = { mount };
})();
