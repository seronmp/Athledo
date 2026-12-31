// Wochen- und Monatskalender für Sportanlagen ('campo') und Kleinbusse ('mezzo').
(function (root) {
  const T = {
    de: { week: 'Woche', month: 'Monat', today: 'Heute', all: 'Alle', add: '+ Eintragen', campo: 'Belegung der Sportanlagen', mezzo: 'Kleinbus-Kalender',
      newCampo: 'Platz belegen', newMezzo: 'Kleinbus reservieren', edit: 'Eintrag bearbeiten', resCampo: 'Sportanlage', resMezzo: 'Kleinbus',
      titleCampo: 'Mannschaft / Anlass', titleMezzo: 'Fahrt / Ziel', driver: 'Fahrer/in', date: 'Datum', from: 'Von', to: 'Bis', note: 'Notiz',
      save: 'Speichern', del: 'Löschen', cancel: 'Abbrechen', confirmDel: 'Diesen Eintrag löschen?', overlap: 'Zu dieser Zeit ist bereits etwas eingetragen.',
      plan: 'Zu dieser Zeit steht im Wochenplan: {x}. Trotzdem eintragen?', times: 'Die Endzeit muss nach der Anfangszeit liegen.',
      error: 'Kalender nicht verfügbar. Wurde calendario.sql ausgeführt?', saveError: 'Speichern fehlgeschlagen.',
      noCampo: 'Bitte zuerst unten eine Sportanlage anlegen.', noMezzo: 'Bitte zuerst einen Kleinbus anlegen.', training: 'Wochenplan',
      vehicles: 'Unsere Kleinbusse', addVehicle: '+ Kleinbus', name: 'Name / Modell', plate: 'Kennzeichen', seats: 'Plätze',
      confirmVehicle: 'Kleinbus samt allen Reservierungen löschen?', days: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], locale: 'de-DE' },
    it: { week: 'Settimana', month: 'Mese', today: 'Oggi', all: 'Tutti', add: '+ Inserisci', campo: 'Occupazione campi', mezzo: 'Calendario pulmini',
      newCampo: 'Prenota campo', newMezzo: 'Prenota pulmino', edit: 'Modifica inserimento', resCampo: 'Campo / struttura', resMezzo: 'Pulmino',
      titleCampo: 'Squadra / evento', titleMezzo: 'Viaggio / destinazione', driver: 'Autista', date: 'Data', from: 'Dalle', to: 'Alle', note: 'Note',
      save: 'Salva', del: 'Elimina', cancel: 'Annulla', confirmDel: 'Eliminare questo inserimento?', overlap: 'In questo orario c’è già un inserimento.',
      plan: 'In questo orario il piano settimanale prevede: {x}. Inserire comunque?', times: 'La fine deve essere dopo l’inizio.',
      error: 'Calendario non disponibile. È stato eseguito calendario.sql?', saveError: 'Salvataggio non riuscito.',
      noCampo: 'Prima aggiungi un campo qui sotto.', noMezzo: 'Prima aggiungi un pulmino.', training: 'Piano settimanale',
      vehicles: 'I nostri pulmini', addVehicle: '+ Pulmino', name: 'Nome / modello', plate: 'Targa', seats: 'Posti',
      confirmVehicle: 'Eliminare il pulmino e tutte le sue prenotazioni?', days: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'], locale: 'it-IT' }
  };
  const COLORS = ['#7c3aed', '#0891b2', '#db2777', '#ea580c', '#16a34a', '#2563eb', '#a16207', '#be123c'];
  const TEAM_COLORS = ['#8b5cf6', '#06b6d4', '#ec4899', '#f97316', '#22c55e', '#3b82f6', '#eab308', '#ef4444', '#14b8a6', '#d946ef', '#84cc16', '#94a3b8'];
  const HOUR = 64; // Pixel pro Stunde in der Wochenansicht
  const CSS = `.cal *,.cal-back *{box-sizing:border-box}.cal h3{color:#f4efff!important;margin:0;font-size:15px}.cal-back button{font:inherit;cursor:pointer}.cal-modal h4{margin:0}.cal{background:#21172f;color:#f4efff;border:1px solid #514065;border-radius:16px;padding:14px;box-shadow:0 1px 3px rgba(43,26,74,.08)}
.cal button{font:inherit;cursor:pointer}.cal-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}.cal-bar h3{font-weight:700;margin-right:auto!important}
.cal-b{border:1px solid #514065;background:#302141;border-radius:999px;padding:5px 12px;font-size:12px;font-weight:600;color:#f4efff}
.cal-b.on,.cal-primary{background:#6d28d9;border-color:#6d28d9;color:#fff}.cal-range{font-weight:700;font-size:13px;color:#f4efff;min-width:150px;text-align:center}
.cal-chip{display:inline-flex;align-items:center;gap:6px}.cal-dot{width:9px;height:9px;border-radius:50%;display:inline-block}
.cal-scroll{overflow-x:auto}.cal-week{display:grid}
.cal-h{text-align:center;font-size:12px;font-weight:700;color:#c4b8d8;padding:6px 0;border-bottom:1px solid #514065}.cal-h.today{color:#fff;background:#6d28d9;border-radius:10px 10px 0 0}
.cal-hours div{height:64px;font-size:11px;color:#c4b8d8;text-align:right;padding-right:6px}
.cal-col{position:relative;border-left:1px solid #3d2e52;background:repeating-linear-gradient(#21172f,#21172f 31px,#2b203c 31px,#2b203c 32px,#21172f 32px,#21172f 63px,#3d2e52 63px,#3d2e52 64px);cursor:pointer}
.cal-ev{position:absolute;display:flex;flex-direction:column;justify-content:flex-start;gap:2px;overflow:hidden;border-radius:8px;padding:5px 6px;font-size:11px;line-height:1.25;text-align:left;border:0;border-left:4px solid var(--c);background:color-mix(in srgb,var(--c) 45%,#21172f);color:#fff}
.cal-ev.plan{background:color-mix(in srgb,var(--c) 30%,#21172f);cursor:default}
.cal-ev b{font-size:12px;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow-wrap:anywhere}.cal-ev span{color:#d9d0ea;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:none;max-width:100%}
.cal-month{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.cal-day{min-height:86px;border:1px solid #3d2e52;border-radius:10px;padding:4px;cursor:pointer;overflow:hidden}
.cal-day:hover,.cal-col:hover{background-color:#302141}.cal-day.out{opacity:.4}.cal-day.today{border:2px solid #d8b4fe}.cal-num{font-size:11px;font-weight:700;color:#c4b8d8}
.cal-mini{display:block;width:100%;margin-top:2px;border:0;border-left:3px solid var(--c);border-radius:5px;background:color-mix(in srgb,var(--c) 45%,#21172f);font-size:10px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:1px 4px;color:#fff}
.cal-back{position:fixed;inset:0;background:rgba(20,14,34,.55);display:flex;align-items:center;justify-content:center;z-index:1100;padding:12px}
.cal-modal{background:#21172f;color:#f4efff;border:1px solid #514065;border-radius:18px;width:100%;max-width:430px;max-height:92vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.cal-modal h4{background:linear-gradient(120deg,#4a2a86,#7c3aed);color:#fff;padding:16px 20px;font-weight:700}
.cal-modal form{padding:16px 20px;display:grid;gap:12px}.cal-modal label{display:grid;gap:4px;font-size:11px;font-weight:700;text-transform:uppercase;color:#c4b8d8}
.cal-modal select.hidden{display:none}.cal-modal input,.cal-modal textarea,.cal-modal select{border:1px solid #514065;background:#302141;color:#f4efff;color-scheme:dark;border-radius:10px;padding:9px;font-size:14px;width:100%;min-width:0}
.cal-row{display:flex;flex-wrap:wrap;gap:8px}.cal-row>label{flex:1;min-width:90px}.cal-msg{color:#fda4af;font-size:13px}
.cal-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;margin-top:12px}
.cal-card{border:1px solid #514065;border-left:5px solid var(--c);border-radius:12px;padding:8px 10px;text-align:left;background:#302141;color:#f4efff;font-size:12px}`;

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const monday = d => addDays(d, -((d.getDay() + 6) % 7));
  const minutes = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const clock = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

  // Überlappende Termine eines Tages nebeneinander anordnen.
  // Wochenplan-Einträge gelten nur in ihrem Zeitraum (ohne Datum: immer). Daten als JJJJ-MM-TT.
  function runsOn(entry, date) {
    return (!entry.data_inizio || date >= entry.data_inizio) && (!entry.data_fine || date <= entry.data_fine);
  }

  function lanes(events) {
    const sorted = [...events].sort((a, b) => minutes(a.inizio) - minutes(b.inizio));
    let group = [], ends = [], limit = 0;
    const close = () => { group.forEach(e => { e.lanes = ends.length; }); group = []; ends = []; };
    for (const e of sorted) {
      if (group.length && minutes(e.inizio) >= limit) close();
      let lane = ends.findIndex(end => end <= minutes(e.inizio));
      if (lane < 0) lane = ends.length;
      ends[lane] = minutes(e.fine);
      e.lane = lane; group.push(e);
      limit = Math.max(limit, minutes(e.fine));
    }
    close();
    return sorted;
  }

  // Sichtbare Stunden: eine Stunde Luft um die Einträge, ohne Einträge 07–22 Uhr.
  function hourRange(events) {
    if (!events.length) return [7, 22];
    const first = Math.min(...events.map(e => Math.floor(minutes(e.inizio) / 60)));
    const last = Math.max(...events.map(e => Math.ceil(minutes(e.fine) / 60)));
    return [Math.max(0, first - 1), Math.min(24, last + 1)];
  }

  // Jede Mannschaft aus dem Wochenplan bekommt in jeder Woche dieselbe Farbe.
  function teamColor(name, plan) {
    const norm = value => String(value).trim().toLowerCase();
    const names = [...new Set(plan.map(p => norm(p.squadra)))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
    let index = names.indexOf(norm(name));
    if (index < 0) index = [...norm(name)].reduce((sum, c) => sum + c.charCodeAt(0), 0);
    return TEAM_COLORS[index % TEAM_COLORS.length];
  }

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === 'style') node.style.cssText = value; else node[key] = value;
    }
    node.append(...children);
    return node;
  }

  function mount(container, { type, client, code, getLang, getRole }) {
    if (!document.getElementById('cal-css')) document.head.append(el('style', { id: 'cal-css', textContent: CSS }));
    const field = type === 'campo';
    const key = field ? 'struttura_id' : 'mezzo_id';
    let view = 'week', anchor = new Date(), filter = null, data = null, failed = false, request = 0, modal = null;
    const t = () => T[getLang()] || T.de;
    const resources = () => (data ? (field ? data.strutture : data.mezzi) : []);
    const color = id => COLORS[Math.max(0, resources().findIndex(r => r.id === id)) % COLORS.length];

    function range() {
      if (view === 'week') { const start = monday(anchor); return [start, addDays(start, 6)]; }
      const start = monday(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
      const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
      return [start, addDays(monday(last), 6)];
    }

    async function call(action, values) {
      const { data: result, error } = await client.rpc('calendario', { p_codice: code, p_azione: action, p_dati: values });
      if (error) throw error;
      return result;
    }

    async function load() {
      const current = ++request;
      const [from, to] = range();
      try {
        const result = await call('elenco', { da: iso(from), a: iso(to) });
        if (current !== request) return;
        data = result; failed = false;
      } catch (error) {
        if (current !== request) return;
        console.error('Kalender nicht verfügbar:', error);
        data = null; failed = true;
      }
      draw();
    }

    // Einträge eines Tages: Reservierungen und (bei Plätzen) der Wochenplan.
    function eventsOf(day) {
      const date = iso(day);
      const list = data.prenotazioni.filter(p => p[key] && p.data === date && (!filter || p[key] === filter))
        .map(p => ({ ...p, color: field ? teamColor(p.titolo, data.piano) : color(p[key]), resource: resources().find(r => r.id === p[key])?.nome || '' }));
      if (field) {
        for (const p of data.piano.filter(p => p.giorno === ((day.getDay() + 6) % 7) + 1 && runsOn(p, date))) {
          const match = resources().find(r => r.nome.trim().toLowerCase() === p.struttura.trim().toLowerCase());
          if (filter && match?.id !== filter) continue;
          list.push({ inizio: p.inizio, fine: p.fine, titolo: p.squadra, resource: p.struttura, plan: true, color: teamColor(p.squadra, data.piano) });
        }
      }
      return list.sort((a, b) => a.inizio.localeCompare(b.inizio));
    }

    function eventButton(e, className) {
      const b = el('button', { type: 'button', className: className + (e.plan ? ' plan' : ''),
        title: `${e.inizio}–${e.fine} · ${e.titolo} · ${e.resource}${e.autista ? ' · ' + e.autista : ''}${e.plan ? ' · ' + t().training : ''}` });
      b.style.setProperty('--c', e.color);
      b.onclick = event => { event.stopPropagation(); if (!e.plan && e.modificabile !== false) openEntry(e); };
      return b;
    }

    function weekView() {
      const [start] = range();
      const all = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map(day => {
        const events = lanes(eventsOf(day));
        return { day, events, width: Math.max(0, ...events.map(e => e.lanes)) };
      });
      const times = all.flatMap(d => d.events);
      const [first, last] = hourRange(times);
      const places = new Set(times.map(e => e.resource)).size;
      // Tage mit parallelen Trainings werden breiter, leere Tage schmaler.
      const columns = all.map(d => d.width ? `minmax(${Math.max(96, d.width * 84)}px,${d.width}fr)` : 'minmax(48px,.5fr)');
      const minWidth = all.reduce((sum, d) => sum + (d.width ? Math.max(96, d.width * 84) : 48), 48);
      const grid = el('div', { className: 'cal-week', style: `grid-template-columns:48px ${columns.join(' ')};min-width:${minWidth}px` },
        el('div', { className: 'cal-h' }));
      all.forEach(({ day }, i) => grid.append(el('div', { className: 'cal-h' + (iso(day) === iso(new Date()) ? ' today' : ''), textContent: `${t().days[i]} ${day.getDate()}.` })));
      grid.append(el('div', { className: 'cal-hours' }, ...Array.from({ length: last - first }, (_, i) => el('div', { textContent: `${pad(first + i)}:00` }))));
      for (const { day, events } of all) {
        const column = el('div', { className: 'cal-col', style: `height:${(last - first) * HOUR}px` });
        column.onclick = event => {
          const offset = event.clientY - column.getBoundingClientRect().top;
          const begin = Math.min(first * 60 + Math.floor(offset / (HOUR / 2)) * 30, 22 * 60 + 30);
          openEntry({ data: iso(day), inizio: clock(begin), fine: clock(begin + 60) });
        };
        for (const e of events) {
          const block = eventButton(e, 'cal-ev');
          block.style.top = `${(minutes(e.inizio) - first * 60) * HOUR / 60}px`;
          block.style.height = `${Math.max(22, (minutes(e.fine) - minutes(e.inizio)) * HOUR / 60 - 3)}px`;
          block.style.left = `calc(${e.lane * 100 / e.lanes}% + 2px)`;
          block.style.width = `calc(${100 / e.lanes}% - 4px)`;
          block.append(el('b', { textContent: e.titolo }), el('span', { textContent: `${e.inizio.slice(0, 5)}–${e.fine.slice(0, 5)}` }));
          if (places > 1) block.append(el('span', { textContent: e.resource }));
          column.append(block);
        }
        grid.append(column);
      }
      return el('div', { className: 'cal-scroll' }, grid);
    }

    function monthView() {
      const [start, end] = range();
      const grid = el('div', { className: 'cal-month' }, ...t().days.map(d => el('div', { className: 'cal-h', textContent: d })));
      for (let day = start; day <= end; day = addDays(day, 1)) {
        const current = day;
        const cell = el('div', { className: 'cal-day' + (day.getMonth() !== anchor.getMonth() ? ' out' : '') + (iso(day) === iso(new Date()) ? ' today' : '') },
          el('div', { className: 'cal-num', textContent: String(day.getDate()) }));
        cell.onclick = () => openEntry({ data: iso(current), inizio: '17:00', fine: '18:30' });
        const events = eventsOf(day);
        for (const e of events.slice(0, 3)) {
          const chip = eventButton(e, 'cal-mini');
          chip.textContent = `${e.inizio} ${e.titolo}`;
          cell.append(chip);
        }
        if (events.length > 3) {
          const more = el('button', { type: 'button', className: 'cal-mini', textContent: `+${events.length - 3}` });
          more.onclick = event => { event.stopPropagation(); anchor = current; view = 'week'; load(); };
          cell.append(more);
        }
        grid.append(cell);
      }
      return el('div', { className: 'cal-scroll' }, grid);
    }

    function pill(text, on, onclick, dot) {
      const b = el('button', { type: 'button', className: 'cal-b cal-chip' + (on ? ' on' : ''), onclick });
      if (dot) b.append(el('span', { className: 'cal-dot', style: `background:${dot}` }));
      b.append(text);
      return b;
    }

    function draw() {
      const s = t();
      const box = el('div', { className: 'cal' });
      if (failed || !data) {
        box.append(el('p', { className: 'cal-msg', textContent: failed ? s.error : '…' }));
        container.replaceChildren(box);
        return;
      }
      const [from, to] = range();
      const label = view === 'month' ? anchor.toLocaleDateString(s.locale, { month: 'long', year: 'numeric' })
        : `${from.toLocaleDateString(s.locale, { day: 'numeric', month: 'short' })} – ${to.toLocaleDateString(s.locale, { day: 'numeric', month: 'short', year: 'numeric' })}`;
      const step = n => { anchor = view === 'week' ? addDays(anchor, 7 * n) : new Date(anchor.getFullYear(), anchor.getMonth() + n, 1); load(); };
      box.append(
        el('div', { className: 'cal-bar' }, el('h3', { textContent: s[type] }),
          pill(s.week, view === 'week', () => { view = 'week'; load(); }), pill(s.month, view === 'month', () => { view = 'month'; load(); }),
          pill(s.add, true, () => openEntry({ data: iso(anchor), inizio: '17:00', fine: '18:30' }))),
        el('div', { className: 'cal-bar' }, pill('‹', false, () => step(-1)), el('span', { className: 'cal-range', textContent: label }),
          pill('›', false, () => step(1)), pill(s.today, false, () => { anchor = new Date(); load(); })),
        el('div', { className: 'cal-bar' }, pill(s.all, !filter, () => { filter = null; draw(); }),
          ...resources().map(r => pill(r.nome, filter === r.id, () => { filter = r.id; draw(); }, color(r.id)))),
        view === 'week' ? weekView() : monthView());
      if (!field) {
        box.append(el('div', { className: 'cal-bar', style: 'margin-top:16px' }, el('h3', { textContent: s.vehicles }), pill(s.addVehicle, true, () => openVehicle({ posti: 9 }))),
          el('div', { className: 'cal-cards' }, ...data.mezzi.map(m => {
            const card = el('button', { type: 'button', className: 'cal-card', onclick: () => { if (m.modificabile !== false) openVehicle(m); } },
              el('b', { textContent: m.nome }), el('br'), `${m.targa || '–'} · ${m.posti} ${s.seats}`, el('br'), m.note || '');
            card.style.setProperty('--c', color(m.id));
            return card;
          })));
      }
      container.replaceChildren(box);
    }

    function close() { modal?.remove(); modal = null; }

    function dialog(title, fields, { onSave, onDelete, confirmText, message }) {
      close();
      const s = t();
      const info = el('p', { className: 'cal-msg', textContent: message || '' });
      const buttons = el('div', { className: 'cal-row' }, el('button', { type: 'submit', className: 'cal-b cal-primary', textContent: s.save }),
        el('button', { type: 'button', className: 'cal-b', textContent: s.cancel, onclick: close }));
      const form = el('form', {}, ...fields, info, buttons);
      let busy = false;
      const run = async work => {
        if (busy) return;
        busy = true;
        try {
          const problem = await work();
          if (problem) info.textContent = problem; else if (problem !== false) { close(); await load(); }
        } catch (error) {
          console.error('Speichern fehlgeschlagen:', error);
          info.textContent = String(error.message).includes('sovrapposta') ? s.overlap : s.saveError;
        } finally { busy = false; }
      };
      form.onsubmit = event => { event.preventDefault(); run(onSave); };
      if (onDelete) buttons.append(el('button', { type: 'button', className: 'cal-b', style: 'margin-left:auto;color:#fda4af', textContent: s.del,
        onclick: () => { if (window.confirm(confirmText)) run(onDelete); } }));
      modal = el('div', { className: 'cal-back' }, el('div', { className: 'cal-modal' }, el('h4', { textContent: title }), form));
      modal.onclick = event => { if (event.target === modal) close(); };
      document.body.append(modal);
    }

    const input = (label, props) => {
      const control = el(props.rows ? 'textarea' : 'input', props);
      return { control, node: el('label', {}, label, control) };
    };

    function openEntry(entry) {
      const s = t();
      if (!data) return;
      if (!resources().length) { window.alert(field ? s.noCampo : s.noMezzo); return; }
      let chosen = entry[key] || filter || resources()[0].id;
      const picker = el('div', { className: 'cal-row' });
      const paint = () => picker.replaceChildren(...resources().map(r => pill(r.nome, r.id === chosen, () => { chosen = r.id; paint(); }, color(r.id))));
      paint();
      const title = input(field ? s.titleCampo : s.titleMezzo, { value: entry.titolo || '', required: true, maxLength: 150 });
      if (field) title.control.setAttribute('list', 'cal-teams');
      const driver = input(s.driver, { value: entry.autista || '', maxLength: 150 });
      const date = input(s.date, { type: 'date', value: entry.data, required: true });
      const from = input(s.from, { type: 'time', value: entry.inizio, required: true, step: 300 });
      const to = input(s.to, { type: 'time', value: entry.fine > '23:59' ? '23:59' : entry.fine, required: true, step: 300 });
      const note = input(s.note, { value: entry.note || '', rows: 2, maxLength: 1000 });
      const teams = el('datalist', { id: 'cal-teams' }, ...data.squadre.map(name => el('option', { value: name })));
      dialog(entry.id ? s.edit : (field ? s.newCampo : s.newMezzo), [
        el('label', {}, field ? s.resCampo : s.resMezzo), picker, title.node, teams, ...(field ? [] : [driver.node]),
        el('div', { className: 'cal-row' }, date.node, from.node, to.node), note.node
      ], {
        confirmText: s.confirmDel,
        onDelete: entry.id ? () => call('elimina', { id: entry.id }).then(() => null) : null,
        onSave: async () => {
          if (from.control.value >= to.control.value) return s.times;
          if (field) {
            const name = resources().find(r => r.id === chosen).nome.trim().toLowerCase();
            const [y, m, d] = date.control.value.split('-').map(Number);
            const weekday = ((new Date(y, m - 1, d).getDay() + 6) % 7) + 1;
            const clash = data.piano.find(p => p.giorno === weekday && runsOn(p, date.control.value) && p.struttura.trim().toLowerCase() === name
              && p.inizio < to.control.value && p.fine > from.control.value);
            if (clash && !window.confirm(s.plan.replace('{x}', `${clash.squadra} ${clash.inizio}–${clash.fine}`))) return false;
          }
          await call('salva', { id: entry.id || '', [key]: chosen, data: date.control.value, inizio: from.control.value,
            fine: to.control.value, titolo: title.control.value, autista: driver.control.value, note: note.control.value });
          return null;
        }
      });
    }

    function openVehicle(vehicle) {
      const s = t();
      const name = input(s.name, { value: vehicle.nome || '', required: true, maxLength: 150 });
      const plate = input(s.plate, { value: vehicle.targa || '', maxLength: 20 });
      const seats = input(s.seats, { type: 'number', value: vehicle.posti, min: 1, max: 60, required: true });
      const note = input(s.note, { value: vehicle.note || '', rows: 2, maxLength: 1000 });
      const section = el('select', { ariaLabel: 'Sektion' });
      root.AthledoSektion?.fill(section, getRole?.(), getLang(), vehicle.sezione_id ?? undefined);
      dialog(vehicle.id ? vehicle.nome : s.addVehicle, [name.node, el('div', { className: 'cal-row' }, plate.node, seats.node), section, note.node], {
        confirmText: s.confirmVehicle,
        onDelete: vehicle.id ? () => call('elimina_mezzo', { id: vehicle.id }).then(() => { filter = null; return null; }) : null,
        onSave: () => call('salva_mezzo', { id: vehicle.id || '', nome: name.control.value, targa: plate.control.value,
          posti: seats.control.value, note: note.control.value, sezione_id: section.value }).then(() => null)
      });
    }

    draw();
    return { load, redraw: () => { close(); draw(); }, clear() { request++; close(); data = null; failed = false; container.replaceChildren(); } };
  }

  root.AthledoCalendario = { mount, lanes, runsOn, hourRange, teamColor };
  if (typeof module !== 'undefined') module.exports = root.AthledoCalendario;
})(typeof window !== 'undefined' ? window : globalThis);
