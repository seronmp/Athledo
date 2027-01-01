/* Athledo Plus: nuovo layout + Home, Appuntamenti/RSVP, Bacheca (IT/DE) + Footer + Google Drive.
   Includere dopo lo script principale della dashboard. */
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
  #app-content header nav.dashboard-nav button{border:1px solid rgba(233,213,255,.16);background:transparent!important;color:var(--ap-muted)!important;border-radius:999px;font-weight:700}
  #app-content header nav.dashboard-nav button:hover{background:var(--ap-raised)!important;border-color:rgba(233,213,255,.32);color:var(--ap-ink)!important}
  #app-content header nav.dashboard-nav button.bg-emerald-800,#app-content header nav.dashboard-nav button[aria-current=page]{background:var(--ap-purple)!important;border-color:var(--ap-purple);color:#fff!important}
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
  .ap-home{display:grid;gap:clamp(1.5rem,3vw,2.5rem)}
  .ap-hero{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(210px,.7fr);gap:2rem;align-items:end;overflow:hidden;background:radial-gradient(circle at 85% 15%,rgba(216,180,254,.18),transparent 40%),linear-gradient(125deg,#241631,#4d2b70);border:1px solid var(--ap-line);color:#fff;border-radius:28px;padding:clamp(1.5rem,5vw,3.5rem)}
  .ap-eyebrow{display:block;color:#e9d5ff;font-size:.72rem;font-weight:800;letter-spacing:.13em;text-transform:uppercase}
  .ap-hero h1{font-size:clamp(2rem,5vw,3.5rem);font-weight:800;line-height:1.05;letter-spacing:-.03em;max-width:15ch;margin-top:1rem}
  .ap-hero-copy{color:#e8ddf5;max-width:48ch;line-height:1.65;margin-top:1rem}
  .ap-hero-action{margin-top:1.5rem;min-height:44px}
  .ap-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem;padding:1rem;border:1px solid rgba(233,213,255,.2);border-radius:18px;background:rgba(16,11,27,.3)}
  .ap-stats b{display:block;font-size:clamp(1.4rem,3vw,2rem);line-height:1.1;color:var(--ap-accent)}
  .ap-stats span{display:block;margin-top:.35rem;color:#e8ddf5;font-size:.75rem;line-height:1.35}
  .ap-home-heading{display:flex;justify-content:space-between;align-items:baseline;gap:1rem;flex-wrap:wrap;margin-bottom:1rem}
  .ap-home-heading h2{font-size:clamp(1.25rem,2vw,1.55rem);font-weight:800}
  .ap-home-heading p{color:var(--ap-muted);font-size:.875rem}
  .ap-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}
  .ap-action{display:flex;flex-direction:column;align-items:flex-start;gap:.7rem;min-height:160px;padding:1.25rem;text-align:left;background:var(--ap-surface);border:1px solid var(--ap-line);border-radius:20px;color:var(--ap-ink);cursor:pointer;transition:border-color .15s,background .15s}
  .ap-action:hover{border-color:var(--ap-accent);background:var(--ap-raised)}
  .ap-action-top{display:flex;width:100%;justify-content:space-between;align-items:center;color:var(--ap-accent);font-size:.75rem;font-weight:800;letter-spacing:.08em}
  .ap-action-title{font-size:1rem;font-weight:800}
  .ap-action-description{color:var(--ap-muted);font-size:.875rem;line-height:1.5}
  .ap-home-demo{color:var(--ap-muted);font-size:.8rem;line-height:1.5}
  .ap-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1rem}
  .ap-card{background:var(--ap-surface);border:1px solid var(--ap-line);border-radius:20px;padding:1.25rem;text-align:left}
  .ap-card h3{font-weight:800}
  .ap-card input,.ap-card textarea,.ap-card select{width:100%;border:1px solid var(--ap-line);border-radius:12px;padding:.6rem;margin-top:.5rem}
  .ap-btn{border:1px solid var(--ap-line);border-radius:999px;padding:.4rem .9rem;margin:.5rem .4rem 0 0;font-weight:600;font-size:.8rem;display:inline-block;cursor:pointer}
  .ap-btn.on{background:var(--ap-accent);border-color:var(--ap-accent);color:#21112f}
  .ap-row{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;border-top:1px solid var(--ap-line);margin-top:.5rem;padding-top:.4rem}
  #tab-payments~#tab-treasury{display:none!important}
  :focus-visible{outline:3px solid var(--ap-accent);outline-offset:2px}
  @media(max-width:700px){.ap-hero{grid-template-columns:1fr}.ap-actions{grid-template-columns:1fr}.ap-action{min-height:0}}
  @media(prefers-reduced-motion:reduce){.ap-action{transition:none}}`;
  document.head.append(css);

  const getLang = () => (typeof currentLang === 'string' ? currentLang : 'it');
  const tFn = typeof translate === 'function' ? translate : (k) => k;

  // i18n della dashboard e' un const lessicale: va riusato, non sostituito da window.i18n.
  const dict = typeof i18n !== 'undefined' ? i18n : (window.i18n = window.i18n || { it: {}, de: {} });
  dict.it = dict.it || {};
  dict.de = dict.de || {};

  Object.assign(dict.it, {
    ap_home: 'Home', ap_board: 'Bacheca',
    ap_claim: 'Tutta la società, in un unico posto.', ap_workspace: 'Il tuo spazio società',
    ap_intro: 'Organizza la giornata della società e raggiungi rapidamente le attività più importanti.',
    ap_quick_actions: 'Accesso rapido', ap_quick_hint: 'Le attività principali, a portata di mano.',
    ap_coaches_description: 'Allenamenti, partite, presenze e notizie per i genitori.',
    ap_board_description: 'Prepara messaggi da condividere su WhatsApp.',
    ap_certificates: 'Certificati medici',
    ap_certificates_description: 'Apri l’archivio riservato della società.',
    ap_board_note: 'La bacheca serve per condividere su WhatsApp ed è salvata solo in questo browser. Per informare i genitori nel portale usa Trainer & Sektionen → Notizie.',
    ap_new_event: 'Nuovo appuntamento', ap_new_post: 'Nuova comunicazione', ap_pick: 'Riprendi da Trainer & Sektionen…',
    ap_title: 'Titolo', ap_place: 'Luogo', ap_text: 'Messaggio', ap_add: 'Pubblica',
    ap_template: 'Scegli un modello di messaggio…', ap_yes: 'Presente', ap_no: 'Assente', ap_share: 'Condividi su WhatsApp'
  });
  Object.assign(dict.de, {
    ap_home: 'Start', ap_board: 'Pinnwand',
    ap_claim: 'Der ganze Verein an einem Ort.', ap_workspace: 'Dein Vereinsbereich',
    ap_intro: 'Organisiere den Vereinsalltag und erreiche die wichtigsten Aufgaben auf einen Blick.',
    ap_quick_actions: 'Schnellzugriff', ap_quick_hint: 'Die wichtigsten Aufgaben direkt zur Hand.',
    ap_coaches_description: 'Trainings, Spiele, Anwesenheiten und Neuigkeiten für die Eltern.',
    ap_board_description: 'Mitteilungen zum Teilen über WhatsApp vorbereiten.',
    ap_certificates: 'Ärztliche Atteste',
    ap_certificates_description: 'Das geschützte Vereinsarchiv öffnen.',
    ap_board_note: 'Die Pinnwand dient zum Teilen über WhatsApp und wird nur in diesem Browser gespeichert. Um Eltern im Portal zu informieren: Trainer & Sektionen → Neuigkeiten.',
    ap_new_event: 'Neuer Termin', ap_new_post: 'Neue Mitteilung', ap_pick: 'Aus Trainer & Sektionen übernehmen…',
    ap_title: 'Titel', ap_place: 'Ort', ap_text: 'Nachricht', ap_add: 'Veröffentlichen',
    ap_template: 'Vorlage wählen…', ap_yes: 'Dabei', ap_no: 'Abwesend', ap_share: 'Über WhatsApp teilen'
  });

  const STORAGE_KEYS = {
    posts: 'athledo_plus_posts_v1'
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignora errori di quota storage
    }
  }

  const posts = loadJson(STORAGE_KEYS.posts, []);

  // Vorlagen für Nachrichten an die Eltern: immer deutsch, [Klammern] vor dem Senden ersetzen.
  const templates = (link) => [
    ['Sektion startet auf Athledo', `Liebe Eltern,\nab heute ist die Sektion [Sektion] von [Verein] auf Athledo registriert. Dort findet ihr Neuigkeiten, Termine und Spiele der Mannschaft eures Kindes an einem Ort.\n\nSo geht's:\n1. Link öffnen: ${link}\n2. „Konto erstellen“ (Passwort mit mindestens 8 Zeichen) und die E-Mail bestätigen\n3. Anmelden und unter „Meine Kinder“ Vor- und Nachname des Kindes senden\nDer Verein prüft jede Anfrage, danach seht ihr die Inhalte.\n\nSportliche Grüße\n[Name]`],
    ['Erinnerung zur Anmeldung', `Liebe Eltern, einige haben sich noch nicht bei Athledo angemeldet. Bitte holt das bis [Datum] nach: ${link}\nFragen beantwortet [Name, Telefon oder E-Mail]. Danke!`],
    ['Kind ist freigegeben', `Hallo [Name], dein Kind [Vorname] ist jetzt freigegeben. Melde dich an, um Termine und Neuigkeiten zu sehen: ${link}`],
    ['Training am [Datum] abgesagt', 'Das Training am [Datum] um [Uhrzeit] fällt aus ([Grund]). Nächstes Training: [Datum, Uhrzeit, Ort].'],
    ['Neue Trainingszeit ab [Datum]', 'Ab [Datum] trainieren wir am [Wochentag] von [Uhrzeit] bis [Uhrzeit] in [Ort].'],
    ['[Spiel / Turnier] am [Datum]', 'Treffpunkt: [Uhrzeit, Ort]. Beginn: [Uhrzeit]. Bitte mitbringen: [Ausrüstung]. Zu- oder Absage bis [Datum] an [Name].'],
    ['Atteste prüfen bis [Datum]', `Bitte prüft unter „Meine Kinder“, ob das ärztliche Attest noch gültig ist. Falls nicht, ladet das neue als PDF (höchstens 5 MB) mit Ablaufdatum hoch. Ist das Hochladen dort nicht möglich, gebt es bei [Name] ab.\n${link}`],
    ['Beitrag [Saison] bis [Datum]', 'Der Beitrag für die Saison [Saison] beträgt [Betrag] und ist bis [Datum] fällig. Details findet ihr unter „Beiträge“. Fragen an [Name].']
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
  const when = (d) => {
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return d;
    return dt.toLocaleString(getLang() === 'de' ? 'de-DE' : 'it-IT', {
      weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    });
  };
  const share = (text) => T('a', 'ap_share', {
    className: 'ap-btn',
    target: '_blank',
    rel: 'noopener',
    href: 'https://wa.me/?text=' + encodeURIComponent(text)
  });

  const mine = ['home', 'board'];
  const main = document.querySelector('#app-content main');
  const nav = document.querySelector('#app-content header nav');
  const sections = {};

  if (main && nav) {
    mine.forEach((name) => {
      sections[name] = h('div', { id: 'section-' + name, className: 'hidden space-y-6' });
      main.append(sections[name]);
    });

    nav.prepend(...mine.map((name) => {
      const b = T('button', 'ap_' + name, { id: 'tab-' + name, type: 'button', className: 'text-xs font-semibold' });
      b.onclick = () => switchTab(name);
      return b;
    }));
  }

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
    f.inputs = inputs;
    f.onsubmit = (e) => {
      e.preventDefault();
      onSave(inputs.map((i) => i.value));
      f.reset();
      render();
    };
    return f;
  };

  // Neuigkeiten und Termine aus "Trainer & Sektionen" als Vorlage für die Pinnwand.
  let picker = null;
  let published = [];
  const loadPublished = async () => {
    const client = typeof supabaseClient === 'undefined' ? null : supabaseClient;
    const code = new URL(location.href).searchParams?.get('associazione');
    if (!picker || !client?.rpc || !code) return;
    try {
      const { data, error } = await client.rpc('sport_gestione', { p_codice: code, p_azione: 'elenco', p_dati: {} });
      if (error) throw error;
      const teams = new Map(data.squadre.map((s) => [s.id, s.nome]));
      const byId = new Map();
      data.contenuti
        .filter((c) => c.tipo !== 'match' || new Date(c.inizio) >= new Date())
        .forEach((c) => {
          const entry = byId.get(c.id) || { ...c, teams: [] };
          entry.teams.push(teams.get(c.squadra_id));
          byId.set(c.id, entry);
        });
      published = [...byId.values()];
    } catch (error) {
      published = [];
    }
    const first = T('option', 'ap_pick', { value: '' });
    picker.replaceChildren(first, ...published.map((c, i) => h('option', { value: String(i) },
      [c.titolo, c.teams.join(', '), c.inizio ? when(c.inizio) : ''].filter(Boolean).join(' · '))));
    picker.hidden = !published.length;
  };

  const lists = { board: h('div', { className: 'ap-grid' }) };

  const action = (number, title, description, tab) => {
    const arrow = h('span', {}, '→');
    arrow.setAttribute('aria-hidden', 'true');
    const button = h('button', { type: 'button', className: 'ap-action' },
      h('span', { className: 'ap-action-top' }, h('span', {}, number), arrow),
      T('span', title, { className: 'ap-action-title' }),
      T('span', description, { className: 'ap-action-description' })
    );
    button.dataset.action = tab;
    button.onclick = () => window.switchTab(tab);
    return button;
  };

  if (sections.home && sections.board) {
    sections.home.className = 'hidden ap-home';
    sections.home.append(
      h('div', { className: 'ap-hero' },
        h('div', {}, T('span', 'ap_workspace', { className: 'ap-eyebrow' }),
          T('h1', 'ap_claim'), T('p', 'ap_intro', { className: 'ap-hero-copy' }))
      ),
      h('section', {},
        h('div', { className: 'ap-home-heading' },
          T('h2', 'ap_quick_actions'), T('p', 'ap_quick_hint')),
        h('div', { className: 'ap-actions' },
          action('01', 'nav_coaches', 'ap_coaches_description', 'coaches'),
          action('02', 'ap_board', 'ap_board_description', 'board'),
          action('03', 'ap_certificates', 'ap_certificates_description', 'certificates'))
      )
    );
    const postForm = form('ap_new_post', [['ap_title', 'text'], ['ap_text', 'textarea']],
      ([title, text]) => {
        posts.unshift({ title, text });
        saveJson(STORAGE_KEYS.posts, posts);
      });
    picker = h('select', { hidden: true });
    picker.onchange = () => {
      const c = published[picker.value];
      if (picker.value === '' || !c) return;
      const [title, text] = postForm.inputs;
      title.value = c.titolo;
      text.value = [c.descrizione, c.teams.join(', '), c.inizio && when(c.inizio), c.luogo].filter(Boolean).join('\n');
    };
    postForm.insertBefore ? postForm.insertBefore(picker, postForm.inputs[0]) : postForm.append(picker);
    const club = new URL(location.href).searchParams?.get('associazione');
    const parents = new URL('famiglie.html', location.href);
    if (club) parents.searchParams.set('associazione', club);
    const choices = templates(parents.href);
    const template = h('select', {}, T('option', 'ap_template', { value: '' }),
      ...choices.map(([name], i) => h('option', { value: String(i) }, name)));
    template.onchange = () => {
      const choice = choices[template.value];
      if (template.value === '' || !choice) return;
      const [title, text] = postForm.inputs;
      [title.value, text.value] = choice;
      text.rows = 10;
    };
    postForm.insertBefore ? postForm.insertBefore(template, postForm.inputs[0]) : postForm.append(template);
    sections.board.append(T('p', 'ap_board_note', { className: 'ap-home-demo' }), postForm, lists.board);
  }

  function render() {
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.placeholder = tFn(el.dataset.i18nPlaceholder);
    });

    lists.board.replaceChildren(...posts.map((p) => h('div', { className: 'ap-card' },
      h('h3', {}, p.title),
      h('p', { className: 'text-sm whitespace-pre-line' }, p.text),
      share(`${p.title}\n${p.text}`)
    )));
  }

  const baseSwitch = typeof window.switchTab === 'function' ? window.switchTab : () => {};
  window.switchTab = (tab) => {
    mine.forEach((n) => sections[n]?.classList.add('hidden'));
    if (mine.includes(tab)) {
      ['certificates', 'manage', 'coaches', 'payment-links', 'athletes', 'facilities', 'fleet', 'treasury', 'cassa', 'sponsor'].forEach((n) => {
        document.getElementById('section-' + n)?.classList.add('hidden');
      });
      sections[tab]?.classList.remove('hidden');
      document.getElementById('demo-notice')?.classList.remove('hidden');
      document.getElementById('manage-fields')?.classList.add('hidden');
      render();
      if (tab === 'board') loadPublished();
      if (tab === 'board') window.showSponsorBand?.();
    } else {
      baseSwitch(tab);
    }
    // Nur der gewählte Reiter bleibt violett; baseSwitch setzt die Klasse selbst wieder.
    if (mine.includes(tab)) nav?.querySelectorAll('button').forEach((b) => b.classList.remove('bg-emerald-800', 'text-white'));
    nav?.querySelectorAll('button').forEach((b) => b.toggleAttribute('aria-current', false));
    document.getElementById('tab-' + tab)?.setAttribute('aria-current', 'page');
  };

  const baseLang = typeof window.setLanguage === 'function' ? window.setLanguage : () => {};
  window.setLanguage = (lang) => {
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
          <a class="underline" href="verein.html${location.search || ''}">${de ? 'Vereinsangaben' : 'Dati dell’associazione'}</a>
          <a class="underline" href="impressum.html">${de ? 'Impressum' : 'Note legali'}</a>
          <a class="underline" href="mailto:${dati.email}">${dati.email}</a>
        </nav>
      </div>`;
  }

  const precedente = typeof window.setLanguage === 'function' ? window.setLanguage : () => {};
  window.setLanguage = (lingua) => {
    precedente(lingua);
    disegna();
  };
  disegna();
})();

(() => {
  const ENDPOINT = 'https://qnwtpqwlovdwtjbuqppu.supabase.co/functions/v1/google-drive';
  const DEFAULT_TENANT_KEY = 'athledo-default';
  const isText = (value) => typeof value === 'string' && value.trim() !== '';

  // Il default segue il link dell'associazione aperto (?associazione=...), che e' la chiave verificata dal server.
  const resolveTenant = (tenantKey) => {
    if (tenantKey !== DEFAULT_TENANT_KEY) return tenantKey;
    return new URL(location.href).searchParams.get('associazione') || tenantKey;
  };

  async function callDrive(body, fallbackMessage) {
    const client = typeof supabaseClient !== 'undefined' ? supabaseClient : window.supabaseClient;
    const { data: sessionData } = client ? await client.auth.getSession() : { data: null };
    const token = sessionData?.session?.access_token;
    if (!token) throw new Error('Anmeldung erforderlich / Accesso richiesto');

    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || `${fallbackMessage} (HTTP ${response.status})`);
    return data;
  }

  async function createAthledoDriveFolder(
    folderName,
    { tenantKey = DEFAULT_TENANT_KEY, parentFolderId = null, saveAs = null } = {}
  ) {
    const body = { action: 'create-folder', tenant_key: resolveTenant(tenantKey), folderName };
    if (isText(parentFolderId)) body.parentFolderId = parentFolderId.trim();
    if (isText(saveAs)) body.saveAs = saveAs; // "receipts" | "certificates"
    return (await callDrive(body, 'Errore durante la creazione della cartella su Google Drive')).folder;
  }

  async function uploadAthledoPdfToDrive({
    fileName,
    base64Pdf,
    folderId = null,
    folderType = null, // "receipts" | "certificates": senza folderId la cartella viene letta dal DB
    tenantKey = DEFAULT_TENANT_KEY
  }) {
    const body = { action: 'upload-pdf', tenant_key: resolveTenant(tenantKey), fileName, base64Pdf };
    if (isText(folderId)) body.folderId = folderId.trim();
    if (isText(folderType)) body.folderType = folderType;
    return (await callDrive(body, 'Errore durante il caricamento del PDF su Google Drive')).file;
  }

  window.createAthledoDriveFolder = createAthledoDriveFolder;
  window.uploadAthledoPdfToDrive = uploadAthledoPdfToDrive;
})();
