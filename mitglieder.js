// Mitglieder: Import aus CSV und Mitgliederkarte. Nur für die Vereinsverwaltung.
(function (root) {
  'use strict';

  const HEAD = {
    nome: ['name', 'nome', 'nome e cognome', 'vor- und nachname', 'vor und nachname', 'nominativo', 'athlet'],
    vorname: ['vorname', 'nome proprio'],
    nachname: ['nachname', 'familienname', 'cognome'],
    squadra: ['mannschaft', 'team', 'squadra', 'gruppe'],
    email: ['e-mail', 'email', 'mail', 'e-mail eltern', 'email genitore']
  };

  // Excel speichert je nach Sprache mit ; , oder Tabulator; Felder können in Anführungszeichen stehen.
  function parseCsv(content) {
    const s = String(content || '').replace(/^\uFEFF/, '');
    const first = s.split(/\r?\n/, 1)[0];
    const sep = [';', '\t', ','].find(c => first.includes(c)) || ';';
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quoted) {
        if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"' && !cell) quoted = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && s[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim()));
  }

  // Liefert null, wenn die Spalten für Name und Mannschaft fehlen.
  function buildRows(table) {
    if (!table.length) return null;
    const head = table[0].map(h => h.trim().toLowerCase());
    const at = key => head.findIndex(h => HEAD[key].includes(h));
    const split = at('vorname') >= 0 || at('nachname') >= 0;
    // "Nome" + "Cognome" (italienisch) bedeutet Vor- und Nachname in zwei Spalten.
    const first = at('vorname') >= 0 ? at('vorname') : at('nome');
    const last = at('nachname');
    const name = at('nome'), team = at('squadra'), mail = at('email');
    if (team < 0 || (split ? first < 0 || last < 0 : name < 0)) return null;
    return table.slice(1).map(r => {
      const get = i => (i >= 0 ? String(r[i] || '').trim() : '');
      const row = { nome: split ? (get(first) + ' ' + get(last)).trim() : get(name),
        squadra: get(team), email: get(mail).toLowerCase() };
      row.ok = !!row.nome && row.nome.length <= 150 && !!row.squadra && row.squadra.length <= 150 &&
        (!row.email || (row.email.length <= 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)));
      return row;
    });
  }

  const LABELS = {
    de: { import: 'CSV importieren', card: 'Karte', hint: 'Erste Zeile: Name;Mannschaft;E-Mail (höchstens 1000 Mitglieder). Die E-Mail ist freiwillig.',
      columns: 'Spalten „Name“ und „Mannschaft“ nicht gefunden.', tooMany: 'Höchstens 1000 Zeilen.', preview: 'Vorschau', invalid: 'fehlerhaft, wird übersprungen',
      createTeams: 'Fehlende Mannschaften anlegen', start: 'Importieren', close: 'Schließen', result: (r) => `${r.nuovi} neu, ${r.presenti} schon vorhanden, ${r.saltati} übersprungen, ${r.squadre_nuove} Mannschaften angelegt.`,
      name: 'Name', email: 'E-Mail (Eltern)', number: 'Trikotnummer', shirt: 'Trikotgröße', pants: 'Hosengröße', delivered: 'Bestellung erhalten', paid: 'Bestellung bezahlt',
      birth: 'Geburtsdatum', address: 'Adresse', phone: 'Telefon', emergency: 'Notfallkontakt', save: 'Speichern', saved: 'Gespeichert.',
      certs: 'Ärztliche Atteste', none: 'Noch kein Attest.', expiry: 'Gültig bis', pdf: 'PDF (max. 5 MB)', upload: 'Attest hochladen', needFile: 'Bitte Datum und ein PDF bis 5 MB wählen.',
      failed: 'Der Vorgang ist fehlgeschlagen.' },
    it: { import: 'Importa CSV', card: 'Scheda', hint: 'Prima riga: Nome e cognome;Squadra;E-Mail (massimo 1000 soci). L’e-mail è facoltativa.',
      columns: 'Colonne “Nome” e “Squadra” non trovate.', tooMany: 'Massimo 1000 righe.', preview: 'Anteprima', invalid: 'non valida, viene saltata',
      createTeams: 'Crea le squadre mancanti', start: 'Importa', close: 'Chiudi', result: (r) => `${r.nuovi} nuovi, ${r.presenti} già presenti, ${r.saltati} saltati, ${r.squadre_nuove} squadre create.`,
      name: 'Nome', email: 'E-Mail (genitori)', number: 'Numero di maglia', shirt: 'Taglia maglia', pants: 'Taglia pantaloni', delivered: 'Ordine consegnato', paid: 'Ordine pagato',
      birth: 'Data di nascita', address: 'Indirizzo', phone: 'Telefono', emergency: 'Contatto di emergenza', save: 'Salva', saved: 'Salvato.',
      certs: 'Certificati medici', none: 'Nessun certificato.', expiry: 'Valido fino al', pdf: 'PDF (max. 5 MB)', upload: 'Carica certificato', needFile: 'Scegliere data e un PDF fino a 5 MB.',
      failed: 'Operazione non riuscita.' }
  };

  function mount({ doc, client, code, getLang, reload }) {
    const t = key => (LABELS[getLang()] || LABELS.de)[key];
    const el = (tag, props, ...children) => {
      const node = Object.assign(doc.createElement(tag), props || {});
      node.append(...children.filter(Boolean));
      return node;
    };
    const INPUT = 'w-full rounded-lg border border-slate-300 text-sm p-2';
    const button = (label, onclick, plain) => el('button', { type: 'button', textContent: label, onclick,
      className: 'px-4 py-2 rounded-lg text-sm font-semibold ' + (plain ? 'border border-slate-300' : 'bg-emerald-600 text-white') });
    const field = (label, control) => el('label', { className: 'block text-xs font-medium text-slate-600' }, label, control);
    const input = (type, value, extra) => el('input', Object.assign({ type, value: value || '', className: INPUT }, extra || {}));

    async function call(action, payload) {
      const { data, error } = await client.rpc('gestione_atleti', { p_codice: code, p_azione: action, p_dati: payload || {} });
      if (error) throw error;
      return data;
    }

    function open(title) {
      const dialog = el('dialog', { className: 'm-auto rounded-xl p-5 w-full max-w-xl text-slate-800 shadow-xl' });
      const body = el('div', { className: 'space-y-3' });
      const status = el('p', { className: 'text-sm text-rose-700' });
      status.setAttribute('role', 'status');
      dialog.append(el('div', { className: 'flex justify-between items-center gap-3 mb-3' },
        el('h3', { className: 'font-bold text-lg', textContent: title }), button(t('close'), () => dialog.close(), true)), body, status);
      dialog.addEventListener('close', () => dialog.remove());
      doc.body.append(dialog);
      dialog.showModal();
      return { body, status };
    }

    const fail = (status, error) => { console.error('Mitglieder:', error); status.textContent = t('failed'); };

    function openImport() {
      const { body, status } = open(t('import'));
      const preview = el('div', { className: 'space-y-2' });
      const file = input('file', '', { accept: '.csv,text/csv' });
      file.onchange = async () => {
        preview.replaceChildren();
        status.textContent = '';
        if (!file.files[0]) return;
        const bytes = await file.files[0].arrayBuffer();
        let content;
        // Excel unter Windows speichert oft nicht als UTF-8; Umlaute sollen erhalten bleiben.
        try { content = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
        catch (e) { content = new TextDecoder('windows-1252').decode(bytes); }
        const rows = buildRows(parseCsv(content));
        if (!rows || !rows.length) { status.textContent = t('columns'); return; }
        if (rows.length > 1000) { status.textContent = t('tooMany'); return; }
        const create = el('input', { type: 'checkbox' });
        const list = el('ul', { className: 'max-h-60 overflow-y-auto border rounded-lg divide-y text-sm' },
          ...rows.map(r => el('li', { className: 'p-2 ' + (r.ok ? '' : 'text-rose-700'),
            textContent: [r.nome, r.squadra, r.email].filter(Boolean).join(' · ') + (r.ok ? '' : ' — ' + t('invalid')) })));
        const start = button(t('start') + ' (' + rows.filter(r => r.ok).length + ')', async () => {
          start.disabled = true;
          try {
            const result = await call('importa', { righe: rows.filter(r => r.ok).map(({ nome, squadra, email }) => ({ nome, squadra, email })),
              crea_squadre: create.checked });
            preview.replaceChildren(el('p', { className: 'text-sm font-semibold text-emerald-700', textContent: t('result')(result) }));
            await reload();
          } catch (error) { start.disabled = false; fail(status, error); }
        });
        preview.append(el('p', { className: 'font-semibold text-sm', textContent: t('preview') }), list,
          el('label', { className: 'text-sm flex gap-2 items-center' }, create, t('createTeams')), start);
      };
      body.append(el('p', { className: 'text-sm text-slate-600', textContent: t('hint') }), file, preview);
    }

    async function openCard(id) {
      const { body, status } = open(t('card'));
      async function draw() {
        const athlete = (await call('elenco')).find(a => String(a.id) === String(id));
        if (!athlete || !athlete.scheda) throw new Error('Karte nicht verfügbar');
        const s = athlete.scheda;
        const fields = {
          email: input('email', s.email, { maxLength: 200 }), numero_maglia: input('text', s.numero_maglia, { maxLength: 10 }),
          taglia: input('text', athlete.taglia, { maxLength: 20 }), taglia_pantaloni: input('text', athlete.taglia_pantaloni, { maxLength: 20 }),
          data_nascita: input('date', s.data_nascita), telefono: input('tel', s.telefono, { maxLength: 50 }),
          indirizzo: input('text', s.indirizzo, { maxLength: 300 }), contatto_emergenza: input('text', s.contatto_emergenza, { maxLength: 200 })
        };
        const delivered = el('input', { type: 'checkbox', checked: athlete.ordine_consegnato });
        const paid = el('input', { type: 'checkbox', checked: athlete.ordine_pagato });
        const labels = { email: 'email', numero_maglia: 'number', taglia: 'shirt', taglia_pantaloni: 'pants',
          data_nascita: 'birth', telefono: 'phone', indirizzo: 'address', contatto_emergenza: 'emergency' };
        const form = el('form', { className: 'grid gap-3 sm:grid-cols-2' },
          ...Object.keys(fields).map(key => field(t(labels[key]), fields[key])),
          el('label', { className: 'text-sm flex gap-2 items-center' }, delivered, t('delivered')),
          el('label', { className: 'text-sm flex gap-2 items-center' }, paid, t('paid')),
          el('button', { textContent: t('save'), className: 'sm:col-span-2 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 text-white' }));
        form.onsubmit = async event => {
          event.preventDefault();
          try {
            const values = Object.fromEntries(Object.entries(fields).map(([key, control]) => [key, control.value]));
            await call('scheda', Object.assign(values, { atleta_id: athlete.id, ordine_consegnato: delivered.checked, ordine_pagato: paid.checked }));
            status.textContent = t('saved');
          } catch (error) { fail(status, error); }
        };

        const expiry = input('date', '');
        const pdf = input('file', '', { accept: '.pdf,application/pdf' });
        const upload = button(t('upload'), async () => {
          const chosen = pdf.files[0];
          if (!expiry.value || !chosen || chosen.size > 5242880) { status.textContent = t('needFile'); return; }
          upload.disabled = true;
          try {
            const bytes = new Uint8Array(await chosen.arrayBuffer());
            let binary = '';
            for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
            await call('carica_certificato', { atleta_id: athlete.id, scadenza: expiry.value, pdf: root.btoa(binary) });
            status.textContent = t('saved');
            await draw();
            await reload();
          } catch (error) { upload.disabled = false; fail(status, error); }
        });
        body.replaceChildren(el('p', { className: 'font-semibold', textContent: athlete.nome }), form,
          el('div', { className: 'border-t pt-3 space-y-2' },
            el('p', { className: 'font-semibold text-sm', textContent: t('certs') }),
            ...(athlete.certificati.length ? athlete.certificati.map(c => el('p', { className: 'text-sm', textContent: t('expiry') + ' ' + c.scadenza }))
              : [el('p', { className: 'text-sm text-slate-500', textContent: t('none') })]),
            field(t('expiry'), expiry), field(t('pdf'), pdf), upload));
      }
      try { await draw(); } catch (error) { fail(status, error); }
    }

    return { openImport, openCard, label: t };
  }

  const api = { parseCsv, buildRows, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AthledoMitglieder = api;
})(typeof window !== 'undefined' ? window : globalThis);
