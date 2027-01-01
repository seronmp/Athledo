// Kassabuch (cassa.sql): Anfangssaldo, Einnahmen, Ausgaben, Umbuchungen, Jahresübersicht, CSV. Nur Hauptadmins.
(function (root) {
  const T = {
    de: { title: 'Kassabuch', bank: 'Bank', contanti: 'Bargeld', total: 'Gesamt', year: 'Jahr', carry: 'Übertrag aus dem Vorjahr',
      start: 'Anfangssaldo', startHint: 'Stand von Konto und Kasse am Stichtag. Ab diesem Tag zählen alle Buchungen und bezahlten Beiträge.',
      startDate: 'Stichtag', editStart: 'Anfangssaldo ändern', save: 'Speichern', add: 'Neue Buchung', entrata: 'Einnahme', uscita: 'Ausgabe',
      giroconto: 'Umbuchung', toBank: 'Bargeld → Bank', toCash: 'Bank → Bargeld', date: 'Datum', amount: 'Betrag (€)', account: 'Konto', category: 'Kategorie',
      section: 'Sektion', common: 'Ganzer Verein', desc: 'Beschreibung', book: 'Buchen', entries: 'Buchungen', none: 'Noch keine Buchungen in diesem Jahr.',
      cancel: 'Stornieren', cancelled: 'storniert', confirm: 'Diese Buchung stornieren? Sie bleibt sichtbar, zählt aber nicht mehr.',
      summary: 'Jahresübersicht', income: 'Einnahmen', expense: 'Ausgaben', result: 'Ergebnis', byCategory: 'Nach Kategorie', bySection: 'Nach Sektion',
      other: 'Ohne Kategorie', export: 'CSV herunterladen', fees: 'Beitrag', badAmount: 'Bitte einen Betrag wie 12,50 eingeben.',
      badDate: 'Das Datum muss zwischen Stichtag und heute liegen.', error: 'Speichern fehlgeschlagen.',
      unavailable: 'Kassabuch nicht verfügbar. Wurde cassa.sql in Supabase ausgeführt?',
      categories: { entrata: ['Mitgliedsbeiträge', 'Sponsoring', 'Beiträge und Förderungen', 'Spenden', 'Veranstaltungen'],
        uscita: ['Material', 'Hallen- und Platzmiete', 'Schiedsrichter', 'Trainerentschädigungen', 'Fahrten und Kleinbusse', 'Versicherung', 'Verbandsgebühren', 'Bankspesen'] } },
    it: { title: 'Libro cassa', bank: 'Banca', contanti: 'Contanti', total: 'Totale', year: 'Anno', carry: 'Riporto dall’anno precedente',
      start: 'Saldo iniziale', startHint: 'Saldo di conto e cassa alla data scelta. Da quel giorno contano registrazioni e quote pagate.',
      startDate: 'Data di partenza', editStart: 'Modifica saldo iniziale', save: 'Salva', add: 'Nuova registrazione', entrata: 'Entrata', uscita: 'Uscita',
      giroconto: 'Giroconto', toBank: 'Contanti → Banca', toCash: 'Banca → Contanti', date: 'Data', amount: 'Importo (€)', account: 'Conto', category: 'Categoria',
      section: 'Sezione', common: 'Tutta l’associazione', desc: 'Descrizione', book: 'Registra', entries: 'Registrazioni', none: 'Nessuna registrazione in questo anno.',
      cancel: 'Annulla', cancelled: 'annullata', confirm: 'Annullare questa registrazione? Resta visibile ma non conta più.',
      summary: 'Riepilogo annuale', income: 'Entrate', expense: 'Uscite', result: 'Risultato', byCategory: 'Per categoria', bySection: 'Per sezione',
      other: 'Senza categoria', export: 'Scarica CSV', fees: 'Quota', badAmount: 'Inserire un importo come 12,50.',
      badDate: 'La data deve essere tra la data di partenza e oggi.', error: 'Salvataggio non riuscito.',
      unavailable: 'Libro cassa non disponibile. È stato eseguito cassa.sql in Supabase?',
      categories: { entrata: ['Quote associative', 'Sponsorizzazioni', 'Contributi', 'Donazioni', 'Manifestazioni'],
        uscita: ['Materiale', 'Affitto palestre e campi', 'Arbitri', 'Compensi allenatori', 'Trasferte e pulmini', 'Assicurazione', 'Tasse federali', 'Spese bancarie'] } }
  };

  // „1.234,56“, „1234.56“ oder „12“ → Cent; sonst null.
  function parseAmount(text) {
    let value = String(text).replace(/[\s€']/g, '');
    if (value.includes(',')) value = value.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(value)) value = value.replace(/\./g, '');
    return /^-?\d+(\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : null;
  }

  // Einnahmen und Ausgaben ohne Stornos und Umbuchungen; Beiträge zählen zur ersten Einnahmen-Kategorie der Sprache.
  function summary(movements, lang = 'de') {
    const t = T[lang] || T.de;
    const total = { entrata: 0, uscita: 0 }, categories = new Map(), sections = new Map();
    const add = (map, key, type, cents) => {
      const row = map.get(key) || { entrata: 0, uscita: 0 };
      row[type] += cents;
      map.set(key, row);
    };
    for (const m of movements) {
      if (m.annullato || m.tipo === 'giroconto') continue;
      total[m.tipo] += m.importo_centesimi;
      add(categories, m.dovuta_id ? t.categories.entrata[0] : (m.categoria || t.other), m.tipo, m.importo_centesimi);
      add(sections, m.sezione_id || 0, m.tipo, m.importo_centesimi);
    }
    return { total, categories, sections };
  }

  function csv(movements, sections, lang = 'de') {
    const t = T[lang] || T.de;
    const cell = value => {
      let text = String(value ?? '');
      if (/^[=+\-@\t\r]/.test(text) && !/^-\d+,\d\d$/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const rows = [[t.date, t.entrata + '/' + t.uscita, t.account, t.category, t.section, t.desc, t.amount]];
    for (const m of [...movements].reverse()) {
      if (m.annullato) continue;
      const amount = ((m.tipo === 'uscita' ? -m.importo_centesimi : m.importo_centesimi) / 100).toFixed(2).replace('.', ',');
      const account = m.tipo === 'giroconto' ? (m.conto === 'contanti' ? t.toBank : t.toCash) : t[m.conto === 'banca' ? 'bank' : 'contanti'];
      rows.push([m.data.split('-').reverse().join('.'), t[m.tipo], account, m.dovuta_id ? t.categories.entrata[0] : m.categoria,
        sections.find(s => s.id === m.sezione_id)?.nome || '', m.descrizione, amount]);
    }
    return '\ufeff' + rows.map(row => row.map(cell).join(';')).join('\r\n') + '\r\n';
  }

  const CSS = `.kb{display:grid;gap:14px;color:#f4efff}.kb-box{background:#21172f;border:1px solid #514065;border-radius:20px;padding:16px}
.kb h3{font-weight:800;margin-bottom:10px}.kb h4{font-weight:700;font-size:13px;margin:12px 0 4px;color:#d8b4fe}
.kb-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.kb-card{background:#302141;border:1px solid #514065;border-radius:16px;padding:12px}
.kb-card span{display:block;font-size:12px;color:#c4b8d8}.kb-card b{font-size:22px;white-space:nowrap}
.kb form{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;align-items:end}.kb label{display:grid;gap:4px;font-size:12px;color:#c4b8d8}
.kb input,.kb select{width:100%;min-width:0;border:1px solid #514065;border-radius:10px;padding:9px;font-size:14px;background:#171020;color:#f4efff;color-scheme:dark}
.kb button{border:1px solid #514065;border-radius:999px;padding:8px 14px;font-weight:700;font-size:13px;background:transparent;color:#f4efff;cursor:pointer}
.kb button.kb-primary{background:#6941a5;border-color:#6941a5;color:#fff}.kb button:disabled{opacity:.5}
.kb-row{display:grid;grid-template-columns:78px minmax(0,1fr) auto;gap:10px;align-items:center;border-top:1px solid #3a2c4d;padding:9px 0;font-size:13px}
.kb-row small{display:block;color:#c4b8d8}.kb-row.off{opacity:.45;text-decoration:line-through}.kb-amount{text-align:right;font-weight:800;white-space:nowrap}
.kb-in{color:#86efac}.kb-out{color:#fda4af}.kb-msg{color:#fda4af;font-size:13px;min-height:1em}
.kb table{width:100%;border-collapse:collapse;font-size:13px}.kb td,.kb th{padding:5px 4px;border-top:1px solid #3a2c4d;text-align:right}.kb td:first-child,.kb th:first-child{text-align:left}`;

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  function mount(container, { client, code, getLang }) {
    if (!document.getElementById('kb-css')) document.head.append(el('style', { id: 'kb-css', textContent: CSS }));
    let data = null, failed = false, year = null, request = 0, editStart = false, type = 'uscita', message = '', busy = false;
    const lang = () => (getLang() === 'it' ? 'it' : 'de');
    const t = () => T[lang()];
    const money = cents => new Intl.NumberFormat(lang() === 'it' ? 'it-IT' : 'de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
    const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
    const day = iso => iso.split('-').reverse().join('.');

    async function call(action, values = {}) {
      const { data: result, error } = await client.rpc('cassa', { p_codice: code, p_azione: action, p_dati: values });
      if (error) throw error;
      return result;
    }

    async function load() {
      const current = ++request;
      try {
        const result = await call('elenco', year ? { anno: year } : {});
        if (current !== request) return;
        data = result; year = result.anno; failed = false;
      } catch (error) {
        if (current !== request) return;
        console.error('Kassabuch nicht verfügbar:', error);
        data = null; failed = true;
      }
      draw();
    }

    async function change(action, values) {
      if (busy) return;
      busy = true;
      try {
        await call(action, values);
        message = ''; editStart = false;
        await load();
      } catch (error) {
        console.error('Speichern fehlgeschlagen:', error);
        message = String(error.message).includes('Data non valida') ? t().badDate : t().error;
        draw();
      } finally { busy = false; }
    }

    const field = (label, control) => el('label', {}, label, control);
    const input = props => el('input', props);
    const select = (options, value) => {
      const node = el('select', {}, ...options.map(([v, text]) => el('option', { value: String(v), textContent: text })));
      if (value !== undefined) node.value = String(value);
      return node;
    };
    const button = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className });
    const box = (title, ...children) => el('section', { className: 'kb-box' }, el('h3', { textContent: title }), ...children);
    const warn = text => { message = text; container.querySelectorAll('.kb-msg').forEach(node => { node.textContent = text; }); };

    function startForm() {
      const s = t(), old = data.impostazioni;
      const amount = cents => (old ? (cents / 100).toFixed(2).replace('.', ',') : '');
      const date = input({ type: 'date', required: true, max: today(), value: old?.data_inizio || `${today().slice(0, 4)}-01-01` });
      const bank = input({ inputMode: 'decimal', required: true, value: amount(old?.banca_centesimi) });
      const cash = input({ inputMode: 'decimal', required: true, value: amount(old?.contanti_centesimi) });
      const form = el('form', {}, field(s.startDate, date), field(`${s.bank} (€)`, bank), field(`${s.contanti} (€)`, cash),
        el('button', { type: 'submit', className: 'kb-primary', textContent: s.save }));
      form.onsubmit = event => {
        event.preventDefault();
        const values = [parseAmount(bank.value), parseAmount(cash.value)];
        if (values[0] === null || values[1] === null || values[1] < 0) return warn(s.badAmount);
        change('impostazioni', { data_inizio: date.value, banca_centesimi: values[0], contanti_centesimi: values[1] });
      };
      return box(s.start, el('p', { textContent: s.startHint, style: 'font-size:13px;color:#c4b8d8;margin-bottom:10px' }), form,
        el('p', { className: 'kb-msg', textContent: message }));
    }

    function entryForm() {
      const s = t();
      const kind = select(['uscita', 'entrata', 'giroconto'].map(k => [k, s[k]]), type);
      kind.onchange = () => { type = kind.value; message = ''; draw(); };
      const date = input({ type: 'date', required: true, min: data.impostazioni.data_inizio, max: today(), value: today() });
      const amount = input({ inputMode: 'decimal', required: true, placeholder: '0,00' });
      const account = select(type === 'giroconto' ? [['contanti', s.toBank], ['banca', s.toCash]] : [['banca', s.bank], ['contanti', s.contanti]]);
      const category = input({ maxLength: 80 });
      category.setAttribute('list', 'kb-categories');
      const section = select([['', s.common], ...data.sezioni.map(z => [z.id, z.nome])]);
      const description = input({ required: true, maxLength: 300 });
      const fields = [field(`${s.entrata} / ${s.uscita}`, kind), field(s.date, date), field(s.amount, amount), field(s.account, account)];
      if (type !== 'giroconto') {
        fields.push(field(s.category, category), el('datalist', { id: 'kb-categories' }, ...s.categories[type].map(c => el('option', { value: c }))));
        if (data.sezioni.length) fields.push(field(s.section, section));
      }
      const form = el('form', {}, ...fields, field(s.desc, description), el('button', { type: 'submit', className: 'kb-primary', textContent: s.book }));
      form.onsubmit = event => {
        event.preventDefault();
        const cents = parseAmount(amount.value);
        if (cents === null || cents <= 0) return warn(s.badAmount);
        change('aggiungi', { tipo: type, data: date.value, importo_centesimi: cents, conto: account.value,
          categoria: category.value, sezione_id: section.value, descrizione: description.value });
      };
      return box(s.add, form, el('p', { className: 'kb-msg', textContent: message }));
    }

    function row(m) {
      const s = t();
      const sign = m.tipo === 'uscita' ? '−' : m.tipo === 'entrata' ? '+' : '';
      const where = m.tipo === 'giroconto' ? (m.conto === 'contanti' ? s.toBank : s.toCash) : (m.conto === 'banca' ? s.bank : s.contanti);
      const info = [m.dovuta_id ? s.fees : (m.categoria || s[m.tipo]), where, data.sezioni.find(z => z.id === m.sezione_id)?.nome,
        m.annullato ? s.cancelled : ''].filter(Boolean).join(' · ');
      const actions = el('div', { className: 'kb-amount' },
        el('div', { className: m.tipo === 'entrata' ? 'kb-in' : m.tipo === 'uscita' ? 'kb-out' : '', textContent: `${sign}${money(m.importo_centesimi)}` }));
      if (m.dovuta_id) {
        const other = m.conto === 'banca' ? 'contanti' : 'banca';
        actions.append(button(`→ ${other === 'banca' ? s.bank : s.contanti}`, () => change('conto_quota', { id: m.dovuta_id, conto: other })));
      } else if (!m.annullato) {
        actions.append(button(s.cancel, () => { if (window.confirm(s.confirm)) change('annulla', { id: m.id }); }));
      }
      return el('div', { className: 'kb-row' + (m.annullato ? ' off' : '') }, el('span', { textContent: day(m.data) }),
        el('div', {}, m.descrizione, el('small', { textContent: info })), actions);
    }

    function table(head, rows) {
      const s = t();
      const line = (cells, tag = 'td') => el('tr', {}, ...cells.map(text => el(tag, { textContent: text })));
      return el('table', {}, line([head, s.income, s.expense], 'th'),
        ...rows.map(([label, v]) => line([label, money(v.entrata), money(v.uscita)])));
    }

    function overview() {
      const s = t(), sum = summary(data.movimenti, lang());
      const children = [el('p', { textContent: `${s.carry}: ${money(data.riporto_centesimi)}`, style: 'font-size:13px;color:#c4b8d8' }),
        table('', [[s.total, sum.total]]),
        el('p', { textContent: `${s.result}: ${money(sum.total.entrata - sum.total.uscita)}`, style: 'font-weight:800;margin-top:6px' }),
        el('h4', { textContent: s.byCategory }), table(s.category, [...sum.categories].sort((a, b) => a[0].localeCompare(b[0])))];
      if (data.sezioni.length) {
        children.push(el('h4', { textContent: s.bySection }),
          table(s.section, [...sum.sections].map(([id, v]) => [data.sezioni.find(z => z.id === id)?.nome || s.common, v])));
      }
      children.push(button(s.export, () => {
        const url = URL.createObjectURL(new Blob([csv(data.movimenti, data.sezioni, lang())], { type: 'text/csv;charset=utf-8' }));
        el('a', { href: url, download: `${lang() === 'it' ? 'libro-cassa' : 'kassabuch'}-${code}-${year}.csv` }).click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }));
      return box(`${s.summary} ${year}`, ...children);
    }

    function draw() {
      const s = t();
      const page = el('div', { className: 'kb' });
      if (failed || !data) {
        page.append(el('p', { className: 'kb-msg', textContent: failed ? s.unavailable : '…' }));
        return container.replaceChildren(page);
      }
      if (!data.impostazioni) {
        page.append(startForm());
        return container.replaceChildren(page);
      }
      const { banca, contanti } = data.saldo;
      const card = (label, cents) => el('div', { className: 'kb-card' }, el('span', { textContent: label }), el('b', { textContent: money(cents) }));
      const first = Number(data.impostazioni.data_inizio.slice(0, 4)), last = Number(today().slice(0, 4));
      const years = select(Array.from({ length: Math.max(1, last - first + 1) }, (_, i) => [last - i, String(last - i)]), year);
      years.onchange = () => { year = Number(years.value); load(); };
      page.append(
        box(s.title, el('div', { className: 'kb-cards' }, card(s.bank, banca), card(s.contanti, contanti), card(s.total, banca + contanti)),
          el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px' }, field(s.year, years),
            button(s.editStart, () => { editStart = !editStart; message = ''; draw(); }))),
        ...(editStart ? [startForm()] : []),
        entryForm(),
        box(s.entries, ...(data.movimenti.length ? data.movimenti.map(row) : [el('p', { textContent: s.none, style: 'font-size:13px' })])),
        overview());
      container.replaceChildren(page);
    }

    draw();
    return { load, redraw: () => { message = ''; draw(); }, clear() { request++; data = null; failed = false; year = null; message = ''; editStart = false; container.replaceChildren(); } };
  }

  const api = { mount, parseAmount, summary, csv };
  root.AthledoCassa = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
