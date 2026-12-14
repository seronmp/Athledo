/* Athledo Plus: nuovo layout + Home, Appuntamenti/RSVP, Bacheca (IT/DE) + Footer.
   Includere dopo lo script principale della dashboard.
   I dati dei nuovi moduli sono demo in memoria. */
(() => {
  document.body.classList.add('athledo-plus');
  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&display=swap';
  document.head.append(font);

  const css = document.createElement('style');
  css.textContent = `
  :root{--ap-ink:#f4efff;--ap-muted:#c4b8d8;--ap-purple:#6941a5;--ap-accent:#d8b4fe;--ap-paper:#100b1b;--ap-surface:#21172f;--ap-raised:#302141;--ap-line:#514065}
  body.athledo-plus{font-family:Manrope,system-ui,sans-serif!important;background:radial-gradient(ellipse at 15% 0%,#302048 0%,transparent 38rem),var(--ap-paper)!important;color:var(--ap-ink)}
  .pitch-watermark{display:none}
  #app-content>header{background:rgba(26,17,40,.96)!important;color:var(--ap-ink)!important;box-shadow:none!important;border-bottom:1px solid var(--ap-line);backdrop-filter:blur(10px)}
  #app-content header nav button{background:transparent!important;color:var(--ap-muted)!important;border-radius:999px;padding:.5rem .9rem;white-space:nowrap}
  #app-content header nav button:hover{background:var(--ap-raised)!important;color:var(--ap-ink)!important}
  #app-content header nav button[aria-current=page]{background:var(--ap-purple)!important;color:#fff!important}
  #tenant-label,#manage-fields{background:var(--ap-raised)!important;color:var(--ap-ink)!important;border-color:var(--ap-line)!important}
  #lang-it,#lang-de{background:var(--ap-raised)!important;color:var(--ap-ink)!important}
  #app-content header button.bg-white{background:var(--ap-accent)!important;color:#21112f!important}
  #login-container,#app-content main .bg-white,#checkoutModal>.bg-white,#fieldBuilderModal>.bg-white{background:var(--ap-surface)!important;border-color:var(--ap-line)!important;color:var(--ap-ink);box-shadow:0 18px 55px rgba(0,0,0,.2)}
  #app-content main .bg-slate-50,#app-content main .bg-slate-100,#checkoutModal .bg-slate-100{background:var(--ap-raised)!important}
  #login-container .text-slate-800,#login-container .text-slate-600,#app-content main .text-slate-900,#app-content main .text-slate-800,#app-content main .text-slate-700,#app-content main .text-slate-600,#app-content main .text-slate-500,#app-content main .text-slate-400,#checkoutModal .text-slate-800,#checkoutModal .text-slate-700,#checkoutModal .text-slate-600,#fieldBuilderModal .text-slate-800,#fieldBuilderModal .text-slate-600{color:var(--ap-muted)!important}
  #login-container h3,#app-content main h2,#app-content main h3,#checkoutModal h3,#fieldBuilderModal h3{color:var(--ap-ink)!important}
  #app-content main .text-emerald-700,#app-content main .text-emerald-600{color:var(--ap-accent)!important}
  #login-message,#app-content main button.text-rose-600{color:#fda4af!important}
  #login-container input,#app-content input:not([type=checkbox]):not([type=radio]),#app-content select,#app-content textarea,#checkoutModal input:not([type=radio]),#fieldBuilderModal input,#fieldBuilderModal select{background:#171020!important;color:var(--ap-ink)!important;border-color:var(--ap-line)!important;color-scheme:dark}
  #login-container input::placeholder,#app-content input::placeholder,#app-content textarea::placeholder,#checkoutModal input::placeholder,#fieldBuilderModal input::placeholder{color:#aa9bbd}
  #login-container input:focus,#app-content input:focus,#app-content select:focus,#app-content textarea:focus,#checkoutModal input:focus,#fieldBuilderModal input:focus,#fieldBuilderModal select:focus{border-color:var(--ap-accent)!important;box-shadow:0 0 0 3px rgba(216,180,254,.2)}
  #app-content main .border-slate-100,#app-content main .border-slate-200,#app-content main .border-slate-300{border-color:var(--ap-line)!important}
  main .rounded-xl{border-radius:20px;box-shadow:none}
  main button.bg-emerald-600,#login-container button[type=submit],#checkoutModal button[type=submit],#fieldBuilderModal button[type=submit]{background:var(--ap-purple)!important;color:#fff!important;border-radius:999px;box-shadow:none}
  #login-container{border-radius:24px;padding:2rem}
  .ap-hero{background:linear-gradient(125deg,#2c1a42,#4d2b70);border:1px solid var(--ap-line);color:#fff;border-radius:28px;padding:clamp(1.5rem,5vw,3.5rem)}
  .ap-hero h1{font-size:clamp(2rem,5vw,3.5rem);font-weight:800;line-height:1.05;letter-spacing:-.03em;max-width:15ch}
  .ap-stats{display:flex;flex-wrap:wrap;gap:2.5rem;margin-top:2rem}
  .ap-stats b{display:block;font-size:2rem;color:var(--ap-accent)}
  .ap-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1rem}
  .ap-card{background:var(--ap-surface);border:1px solid var(--ap-line);border-radius:20px;padding:1.25rem;text-align:left}
  .ap-card h3{font-weight:800}
  .ap-card input,.ap-card textarea{width:100%;border:1px solid var(--ap-line);border-radius:12px;padding:.6rem;margin-top:.5rem}
  .ap-btn{border:1px solid var(--ap-line);border-radius:999px;padding:.4rem .9rem;margin:.5rem .4rem 0 0;font-weight:600;font-size:.8rem;display:inline-block}
  .ap-btn.on{background:var(--ap-accent);border-color:var(--ap-accent);color:#21112f}
  .ap-row{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;border-top:1px solid var(--ap-line);margin-top:.5rem;padding-top:.4rem}
  :focus-visible{outline:3px solid var(--ap-accent);outline-offset:2px}`;
  document.head.append(css);

  const getLang = () => currentLang;
  const tFn = translate;

  Object.assign(i18n.it, {
    ap_home: 'Home', ap_events: 'Appuntamenti', ap_board: 'Bacheca',
    ap_claim: 'Tutta la società, in un unico posto.', ap_next: 'Prossimi appuntamenti',
    ap_new_event: 'Nuovo appuntamento', ap_new_post: 'Nuova comunicazione',
    ap_title: 'Titolo', ap_place: 'Luogo', ap_text: 'Messaggio', ap_add: 'Pubblica',
    ap_yes: 'Presente', ap_no: 'Assente', ap_share: 'Condividi su WhatsApp'
  });
  Object.assign(i18n.de, {
    ap_home: 'Start', ap_events: 'Termine', ap_board: 'Pinnwand',
    ap_claim: 'Der ganze Verein an einem Ort.', ap_next: 'Nächste Termine',
    ap_new_event: 'Neuer Termin', ap_new_post: 'Neue Mitteilung',
    ap_title: 'Titel', ap_place: 'Ort', ap_text: 'Nachricht', ap_add: 'Veröffentlichen',
    ap_yes: 'Dabei', ap_no: 'Abwesend', ap_share: 'Über WhatsApp teilen'
  });

  const players = ['Jonas Kofler', 'Lukas Hofer', 'Matthias Peer'];
  const events = [
    { title: 'Training U17', date: '2026-12-15T18:00', place: 'Gemeindesporthalle', rsvp: {} },
    { title: 'ASV Mals – FC Obermais', date: '2026-12-19T15:00', place: 'Sportplatz Mals', rsvp: {} }
  ];
  const posts = [
    { title: 'Ärztliche Atteste / Certificati medici', text: 'Bitte rechtzeitig erneuern. / Rinnovare in tempo.' }
  ];

  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const T = (tag, key, props = {}) => {
    const el = h(tag, props, tFn(key));
    el.dataset.i18n = key;
    return el;
  };
  const when = d => new Date(d).toLocaleString(getLang() === 'de' ? 'de-DE' : 'it-IT', {
    weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
  });
  const share = text => T('a', 'ap_share', {
    className: 'ap-btn',
    target: '_blank',
    rel: 'noopener',
    href: 'https://wa.me/?text=' + encodeURIComponent(text)
  });

  const mine = ['home', 'events', 'board'];
  const main = document.querySelector('#app-content main');
  const nav = document.querySelector('#app-content header nav');
  const sections = {};

  if (main && nav) {
    mine.forEach(name => {
      sections[name] = h('div', { id: 'section-' + name, className: 'hidden space-y-6' });
      main.append(sections[name]);
    });

    nav.prepend(...mine.map(name => {
      const b = T('button', 'ap_' + name, { id: 'tab-' + name, type: 'button', className: 'text-xs font-semibold' });
      b.onclick = () => switchTab(name);
      return b;
    }));
  }

  const eventCard = (ev, withRsvp) => {
    const card = h('div', { className: 'ap-card' },
      h('h3', {}, ev.title),
      h('p', { className: 'text-sm' }, `${when(ev.date)} · ${ev.place}`)
    );
    if (!withRsvp) return card;

    players.forEach(p => {
      const buttons = ['yes', 'no'].map(v => {
        const b = T('button', 'ap_' + v, {
          type: 'button',
          className: 'ap-btn' + (ev.rsvp[p] === v ? ' on' : '')
        });
        b.onclick = () => { ev.rsvp[p] = v; render(); };
        return b;
      });
      card.append(h('div', { className: 'ap-row' }, h('span', { className: 'text-sm' }, p), h('span', {}, ...buttons)));
    });

    card.append(share(`${ev.title}\n${when(ev.date)}\n${ev.place}`));
    return card;
  };

  const form = (heading, fields, onSave) => {
    const inputs = fields.map(([key, type]) => {
      const el = h(type === 'textarea' ? 'textarea' : 'input', {
        required: true,
        placeholder: key ? tFn(key) : ''
      });
      if (type !== 'textarea') el.type = type;
      if (key) el.dataset.i18nPlaceholder = key;
      return el;
    });
    const f = h('form', { className: 'ap-card' }, T('h3', heading), ...inputs, T('button', 'ap_add', { className: 'ap-btn on' }));
    f.onsubmit = e => {
      e.preventDefault();
      onSave(inputs.map(i => i.value));
      f.reset();
      render();
    };
    return f;
  };

  const lists = {
    home: h('div', { className: 'ap-grid' }),
    events: h('div', { className: 'ap-grid' }),
    board: h('div', { className: 'ap-grid' })
  };
  const stats = h('div', { className: 'ap-stats' });

  if (sections.home && sections.events && sections.board) {
    sections.home.append(
      h('div', { className: 'ap-hero' }, T('h1', 'ap_claim'), stats),
      T('h2', 'ap_next', { className: 'text-xl font-extrabold' }),
      lists.home
    );
    sections.events.append(
      form('ap_new_event', [['ap_title', 'text'], ['', 'datetime-local'], ['ap_place', 'text']],
        ([title, date, place]) => events.push({ title, date, place, rsvp: {} })),
      lists.events
    );
    sections.board.append(
      form('ap_new_post', [['ap_title', 'text'], ['ap_text', 'textarea']],
        ([title, text]) => posts.unshift({ title, text })),
      lists.board
    );
  }

  function render() {
    const athletesRef = Array.isArray(window.athletes) ? window.athletes : (typeof athletes !== 'undefined' ? athletes : players);
    const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));

    stats.replaceChildren(...[
      [athletesRef.length, 'total_athletes'],
      [events.length, 'ap_events'],
      [posts.length, 'ap_board']
    ].map(([n, key]) => h('div', {}, h('b', {}, String(n)), T('span', key))));

    lists.home.replaceChildren(...sorted.slice(0, 3).map(e => eventCard(e, false)));
    lists.events.replaceChildren(...sorted.map(e => eventCard(e, true)));
    lists.board.replaceChildren(...posts.map(p => h('div', { className: 'ap-card' },
      h('h3', {}, p.title),
      h('p', { className: 'text-sm' }, p.text),
      share(`${p.title}\n${p.text}`)
    )));
  }

  const baseSwitch = typeof window.switchTab === 'function' ? window.switchTab : () => {};
  window.switchTab = tab => {
    mine.forEach(n => sections[n]?.classList.add('hidden'));
    if (mine.includes(tab)) {
      ['certificates', 'athletes', 'facilities', 'fleet', 'treasury'].forEach(n => {
        document.getElementById('section-' + n)?.classList.add('hidden');
      });
      sections[tab]?.classList.remove('hidden');
      document.getElementById('demo-notice')?.classList.remove('hidden');
      document.getElementById('manage-fields')?.classList.add('hidden');
      render();
    } else {
      baseSwitch(tab);
    }
    nav?.querySelectorAll('button').forEach(b => b.toggleAttribute('aria-current', false));
    document.getElementById('tab-' + tab)?.setAttribute('aria-current', 'page');
  };

  const baseLang = typeof window.setLanguage === 'function' ? window.setLanguage : () => {};
  window.setLanguage = lang => {
    baseLang(lang);
    render();
  };

  render();
  switchTab('home');
})();

(() => {
  const dati = {
    nome: 'seron srl',
    indirizzo: 'Via Glorenza 20, 39024, Malles Venosta',
    piva: '03215630215',
    email: 'info@seron-app.com'
  };
  const footer = document.createElement('footer');
  footer.style.cssText = 'margin-top:auto;background:#1a1128;color:#f4efff;border-top:1px solid #514065;padding:2rem 1rem';
  document.body.append(footer);

  function disegna() {
    const de = (typeof currentLang === 'string' ? currentLang : (document.getElementById('lang-switch')?.value || 'it')) === 'de';
    footer.innerHTML = `
      <div class="max-w-7xl mx-auto flex flex-wrap justify-between gap-6 text-sm">
        <p><b>ATHLEDO</b><br>${dati.nome}<br>${dati.indirizzo}<br>${de ? 'MwSt.-Nr.' : 'P. IVA'} ${dati.piva}</p>
        <nav class="flex flex-col gap-1">
          <a class="underline" href="privacy.html">${de ? 'Datenschutz' : 'Privacy'}</a>
          <a class="underline" href="agb.html">${de ? 'AGB' : 'Condizioni generali'}</a>
          <a class="underline" href="kontakt.html">${de ? 'Kontakt' : 'Contatti'}</a>
          <a class="underline" href="impressum.html">${de ? 'Impressum' : 'Note legali'}</a>
          <a class="underline" href="mailto:${dati.email}">${dati.email}</a>
        </nav>
      </div>`;
  }

  const precedente = typeof window.setLanguage === 'function' ? window.setLanguage : () => {};
  window.setLanguage = lingua => {
    precedente(lingua);
    disegna();
  };
  disegna();
})();