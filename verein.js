/* Angaben eines Vereins: öffentlich anzeigen (ohne fremde Bibliotheken) und bearbeiten. */
(() => {
  const URL_ = 'https://qnwtpqwlovdwtjbuqppu.supabase.co';
  const KEY = 'sb_publishable_Jzvgwbb7TDlq_8U2dZPyww_hcjNvvV4';
  const params = new URLSearchParams(location.search);
  const code = params.get('associazione') || '';
  const valid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code);
  const lang = params.get('lang') === 'it' ? 'it' : 'de';
  const T = {
    de: { nome: 'Name des Vereins', indirizzo: 'Anschrift', codice_fiscale: 'Steuernummer', email: 'E-Mail', pec: 'PEC',
      rappresentante: 'Gesetzliche Vertretung', privacy: 'Datenschutzhinweise des Vereins',
      quote: 'Beiträge, Rücktritt und Erstattung', none: 'Der Verein hat diesen Text noch nicht hinterlegt.',
      bad: 'Bitte den Link Ihres Vereins öffnen.', edit: 'Angaben bearbeiten', other: 'Italiano' },
    it: { nome: 'Nome dell’associazione', indirizzo: 'Indirizzo', codice_fiscale: 'Codice fiscale', email: 'E-mail', pec: 'PEC',
      rappresentante: 'Legale rappresentante', privacy: 'Informativa privacy dell’associazione',
      quote: 'Quote, recesso e rimborsi', none: 'L’associazione non ha ancora inserito questo testo.',
      bad: 'Apra il link della sua associazione.', edit: 'Modifica i dati', other: 'Deutsch' }
  }[lang];
  const add = (parent, tag, text, className) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.appendChild(node);
    return node;
  };
  const read = async () => {
    const response = await fetch(URL_ + '/rest/v1/rpc/testi_associazione', {
      method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_codice: code })
    });
    if (!response.ok) throw new Error(response.status);
    return response.json();
  };

  async function show(box) {
    document.documentElement.lang = lang;
    const data = valid ? await read().catch(() => null) : null;
    if (!data) { add(box, 'p', T.bad); return; }
    add(box, 'h1', data.nome);
    for (const key of ['indirizzo', 'codice_fiscale', 'email', 'pec', 'rappresentante']) {
      if (data[key]) add(box, 'p', T[key] + ': ' + data[key]);
    }
    for (const key of ['privacy', 'quote']) {
      add(box, 'h2', T[key]);
      // Nur Text, niemals HTML aus der Datenbank.
      add(box, 'p', data[key + '_' + lang] || data[key + (lang === 'de' ? '_it' : '_de')] || T.none, 'free');
    }
    const links = add(box, 'nav', '');
    const href = (page, extra) => page + '?associazione=' + encodeURIComponent(code) + extra;
    add(links, 'a', T.other).href = href('verein.html', '&lang=' + (lang === 'de' ? 'it' : 'de'));
    add(links, 'a', T.edit).href = href('verein-bearbeiten.html', '');
  }

  async function edit(form, message) {
    const say = text => { message.textContent = text; };
    const client = window.supabase && window.supabase.createClient(URL_, KEY, { auth: { storageKey: 'athledo-certificati-auth' } });
    if (!client || !valid) { say('Bitte den Link Ihres Vereins öffnen. / Apra il link della sua associazione.'); return; }
    const { data: auth } = await client.auth.getSession();
    if (!auth.session) {
      say('Bitte zuerst im Vereinsbereich als Verwalter anmelden. / Acceda prima come amministratore.');
      return;
    }
    const data = await read().catch(() => null);
    if (!data) { say('Laden nicht möglich. / Caricamento non riuscito.'); return; }
    const fields = [...form.querySelectorAll('[name]')];
    for (const field of fields) field.value = data[field.name] || '';
    form.hidden = false;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const values = Object.fromEntries(fields.map(field => [field.name, field.value]));
      const { error } = await client.rpc('salva_testi_associazione', { p_codice: code, p_dati: values });
      say(error ? 'Nicht gespeichert: nur Verwalter dieses Vereins dürfen ändern. / Non salvato.' : 'Gespeichert. / Salvato.');
    });
  }

  const view = document.getElementById('verein');
  if (view) show(view);
  const form = document.getElementById('verein-form');
  if (form) edit(form, document.getElementById('message'));
})();
