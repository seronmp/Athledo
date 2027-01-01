// Scheda allenatori e sezioni. Usa solo la funzione sport_gestione: i permessi sono verificati dal server.
(function (root) {
  const T = {
    it: { overview: 'Panoramica', players: 'Giocatori', weekly: 'Allenamenti programmati', bus: 'Pulmino (prossimi 60 giorni)',
      upcoming: 'Prossimi appuntamenti', latest: 'Ultime notizie', unavailable: 'Non disponibile.', certUntil: 'certificato fino al', noCert: 'manca il certificato',
      unpaid: 'ordine non pagato', noTeams: 'Ancora nessuna squadra.', since: 'dal', until: 'fino al', busHint: 'Vengono mostrate le prenotazioni con il nome della squadra in "Viaggio / destinazione".', trainings: 'Allenamenti', matches: 'Partite', stats: 'Statistiche', news: 'Notizie', org: 'Organizzazione',
      team: 'Squadra', date: 'Data', minutes: 'Minuti', note: 'Note', presente: 'Presente', assente: 'Assente',
      giustificato: 'Giustificato', save: 'Salva', newTraining: 'Nuovo allenamento', edit: 'Modifica', remove: 'Elimina',
      confirm: 'Eliminare davvero?', result: 'Risultato', callUps: 'Convocati', athlete: 'Atleta', present: 'Presenze',
      absent: 'Assenze', excused: 'Giustificate', played: 'Convocazioni', done: 'Allenamenti svolti', played_m: 'Partite disputate',
      chooseMatch: 'Scegli la partita', standing: 'Classifica', columns: 'Squadra|G|V|N|P|Gol|Diff|Pt', winner: 'Vincitore', draw: 'Pareggio',
      coach: 'Allenatore', coaches: 'Allenatori', section: 'Sezione', sections: 'Sezioni', name: 'Nome', email: 'E-mail',
      add: 'Aggiungi', heads: 'Responsabili di sezione', addSection: 'Nuova sezione', addTeam: 'Nuova squadra',
      addAthlete: 'Nuovo atleta', addCoach: 'Assegna allenatore', assign: 'Assegna squadra a una sezione', title: 'Titolo',
      text: 'Testo', type: 'Tipo', message: 'Notizia', event: 'Appuntamento', match: 'Partita', start: 'Inizio',
      place: 'Luogo', publish: 'Pubblica', to: 'Destinatari', wholeSection: 'Tutta la sezione', none: 'Ancora niente.',
      noTeam: 'Nessuna squadra assegnata.', failed: 'Operazione non riuscita. Controllare i dati.',
      conflict: 'Un altro utente ha modificato questo allenamento. I dati sono stati ricaricati.',
      unknown: 'Questa e-mail non ha ancora un account confermato.', saved: 'Salvato.',
      roster: 'Atleti', chooseTeam: 'Aggiungi squadra…', mainTeam: 'Squadra principale', extraTeams: 'Gioca anche in', shirt: 'Taglia maglia',
      pants: 'Taglia pantaloni', delivered: 'Ordine ricevuto', paid: 'Ordine pagato', parents: 'Genitori collegati',
      unlink: 'Scollega', certificates: 'Certificati', deleteAthlete: 'Elimina atleta',
      confirmAthlete: 'Eliminare atleta, dati, presenze e certificati?',
      hasPayments: 'Non eliminabile: ci sono pagamenti registrati o in corso.',
      emailHint: 'facoltativa, per dare l’accesso', records: 'Dati compilati dai genitori', show: 'Mostra' },
    de: { overview: 'Übersicht', players: 'Spieler', weekly: 'Trainings laut Wochenplan', bus: 'Kleinbus (nächste 60 Tage)',
      upcoming: 'Nächste Termine', latest: 'Letzte Mitteilungen', unavailable: 'Nicht verfügbar.', certUntil: 'Attest bis', noCert: 'Attest fehlt',
      unpaid: 'Bestellung offen', noTeams: 'Noch keine Mannschaft.', since: 'ab', until: 'bis', busHint: 'Angezeigt werden Reservierungen mit dem Mannschaftsnamen unter „Fahrt / Ziel“.', trainings: 'Trainings', matches: 'Spiele', stats: 'Statistik', news: 'Neuigkeiten', org: 'Organisation',
      team: 'Mannschaft', date: 'Datum', minutes: 'Minuten', note: 'Notizen', presente: 'Anwesend', assente: 'Abwesend',
      giustificato: 'Entschuldigt', save: 'Speichern', newTraining: 'Neues Training', edit: 'Bearbeiten', remove: 'Löschen',
      confirm: 'Wirklich löschen?', result: 'Ergebnis', callUps: 'Aufgebot', athlete: 'Athlet', present: 'Anwesend',
      absent: 'Abwesend', excused: 'Entschuldigt', played: 'Aufgebote', done: 'Durchgeführte Trainings', played_m: 'Gespielte Spiele',
      chooseMatch: 'Spiel auswählen', standing: 'Tabelle', columns: 'Mannschaft|Sp|S|U|N|Tore|Diff|Pkt', winner: 'Sieger', draw: 'Unentschieden',
      coach: 'Trainer', coaches: 'Trainer', section: 'Sektion', sections: 'Sektionen', name: 'Name', email: 'E-Mail',
      add: 'Hinzufügen', heads: 'Sektionsleiter', addSection: 'Neue Sektion', addTeam: 'Neue Mannschaft',
      addAthlete: 'Neuer Athlet', addCoach: 'Trainer zuweisen', assign: 'Mannschaft einer Sektion zuordnen', title: 'Titel',
      text: 'Text', type: 'Art', message: 'Mitteilung', event: 'Termin', match: 'Spiel', start: 'Beginn',
      place: 'Ort', publish: 'Veröffentlichen', to: 'Empfänger', wholeSection: 'Ganze Sektion', none: 'Noch nichts.',
      noTeam: 'Keine Mannschaft zugewiesen.', failed: 'Der Vorgang ist fehlgeschlagen. Bitte die Angaben prüfen.',
      conflict: 'Jemand anderes hat dieses Training geändert. Die Daten wurden neu geladen.',
      unknown: 'Für diese E-Mail gibt es noch kein bestätigtes Konto.', saved: 'Gespeichert.',
      roster: 'Athleten', chooseTeam: 'Mannschaft hinzufügen…', mainTeam: 'Hauptmannschaft', extraTeams: 'Spielt auch in', shirt: 'Trikotgröße',
      pants: 'Hosengröße', delivered: 'Bestellung erhalten', paid: 'Bestellung bezahlt', parents: 'Verknüpfte Eltern',
      unlink: 'Trennen', certificates: 'Atteste', deleteAthlete: 'Athlet löschen',
      confirmAthlete: 'Athlet mit Daten, Anwesenheiten und Attesten löschen?',
      hasPayments: 'Nicht löschbar: Es gibt erfasste oder laufende Zahlungen.',
      emailHint: 'optional, für den Zugang', records: 'Von Eltern ausgefüllte Daten', show: 'Anzeigen' }
  };

  // Jede Sektion bekommt eine feste Farbe (in der Reihenfolge, in der sie angelegt wurde).
  const COLORS = ['#3b82f6', '#22c55e', '#f97316', '#ec4899', '#14b8a6', '#eab308', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16'];
  function sectionColor(sections, id) {
    const index = sections.map(s => s.id).sort((a, b) => a - b).indexOf(id);
    return index < 0 ? '#8a7da3' : COLORS[index % COLORS.length];
  }
  // Initialen für den Avatar: „Anna Maria Muster“ → „AM“.
  function initials(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    const letters = words.length > 1 ? [words[0], words[words.length - 1]].map(w => Array.from(w)[0]) : Array.from(words[0] || '?').slice(0, 2);
    return letters.join('').toUpperCase();
  }

  function stats(data, teamId, now) {
    const trainings = data.allenamenti.filter(a => a.squadra_id === teamId);
    const matches = data.contenuti.filter(c => c.squadra_id === teamId && c.tipo === 'match'
      && c.inizio && new Date(c.inizio) <= now);
    const athletes = data.atleti.filter(a => a.squadra_id === teamId).map(a => {
      const count = state => trainings.filter(t => t.presenze[a.id] === state).length;
      return { nome: a.nome, presente: count('presente'), assente: count('assente'),
        giustificato: count('giustificato'), convocazioni: matches.filter(m => m.convocati.includes(a.id)).length };
    });
    return { allenamenti: trainings.length, partite: matches.length, atleti: athletes };
  }

  // Alles zu einer Mannschaft auf einen Blick. Heute als JJJJ-MM-TT.
  function teamOverview({ data, roster, plan, calendar }, teamId, today) {
    const norm = value => String(value || '').toLowerCase();
    const squad = data.squadre.find(s => s.id === teamId);
    const players = roster
      ? roster.filter(a => a.squadra_id === teamId || (a.squadre_extra || []).includes(teamId))
      : data.atleti.filter(a => a.squadra_id === teamId);
    const trainings = plan && plan
      .filter(p => norm(p.squadra).trim() === norm(squad.nome).trim() && (!p.data_fine || p.data_fine >= today))
      .sort((a, b) => a.giorno - b.giorno || a.inizio.localeCompare(b.inizio));
    // Eine Reservierung gehört zum längsten Mannschaftsnamen, der als Wort im Titel steht ("U10 Gelb I" vor "U10").
    const names = [...data.squadre].sort((a, b) => b.nome.length - a.nome.length);
    const word = (title, name) => new RegExp('(^|[^\\p{L}\\p{N}])' + norm(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}\\p{N}])', 'u').test(norm(title));
    const bus = calendar && calendar.prenotazioni
      .filter(p => p.mezzo_id && p.data >= today && (names.find(s => word(p.titolo, s.nome)) || {}).id === teamId)
      .sort((a, b) => (a.data + a.inizio).localeCompare(b.data + b.inizio))
      .map(p => ({ ...p, mezzo: (calendar.mezzi.find(m => m.id === p.mezzo_id) || {}).nome || '' }));
    const contents = data.contenuti.filter(c => c.squadra_id === teamId);
    return {
      players,
      coaches: (data.allenatori || []).filter(c => c.squadre.includes(teamId)),
      trainings,
      bus,
      upcoming: contents.filter(c => c.inizio && c.inizio.slice(0, 10) >= today).sort((a, b) => a.inizio.localeCompare(b.inizio)),
      news: contents.filter(c => c.tipo === 'message').slice(0, 3)
    };
  }

  function mount({ doc, client, code, box, message }) {
    let data = null, roster = null, lang = 'de', tab = 'overview', teamId = null, editing = null, matchId = null, standings = [], plan = null, calendar = null, modules = null;
    const t = key => T[lang][key] || key;

    function el(tag, props, ...children) {
      const node = doc.createElement(tag);
      Object.assign(node, props);
      for (const child of children) if (child != null) node.appendChild(child);
      return node;
    }
    const text = (tag, value, className) => el(tag, { textContent: value, className: className || '' });
    const card = (title, ...children) => el('div', { className: 'bg-white p-5 rounded-xl border space-y-3' },
      text('h2', title, 'font-bold'), ...children);
    const inputClass = 'block w-full mt-1 p-2 border rounded-lg bg-white';
    const field = (label, control) => el('label', { className: 'block text-sm font-medium' }, text('span', label), control);
    const input = (type, value, extra) => el('input', Object.assign({ type, value: value || '', className: inputClass }, extra));
    const select = (options, value) => {
      const node = el('select', { className: inputClass }, ...options.map(([v, l]) => el('option', { value: String(v), textContent: l })));
      if (value != null) node.value = String(value);
      return node;
    };
    const button = (label, onclick, plain) => el('button', { type: 'button', textContent: label, onclick,
      className: plain ? 'text-sm font-semibold text-emerald-700 px-2 py-1'
        : 'bg-emerald-700 text-white font-semibold px-4 py-2 rounded-lg text-sm' });
    function form(title, fields, submit, onsubmit) {
      const node = el('form', { className: 'grid gap-3 sm:grid-cols-2' }, ...fields,
        el('div', { className: 'sm:col-span-2' }, el('button', { textContent: submit,
          className: 'bg-emerald-700 text-white font-semibold px-4 py-2 rounded-lg text-sm' })));
      node.onsubmit = event => { event.preventDefault(); onsubmit(); };
      return card(title, node);
    }

    async function call(action, payload) {
      const result = await client.rpc('sport_gestione', { p_codice: code, p_azione: action, p_dati: payload || {} });
      if (result.error) throw result.error;
      return result.data;
    }
    async function manage(action, payload) {
      const result = await client.rpc('gestione_atleti', { p_codice: code, p_azione: action, p_dati: payload || {} });
      if (result.error) throw result.error;
      return result.data;
    }
    async function load() {
      data = await call('elenco');
      // Ohne Modul „Sport“ bleiben nur Athleten und Organisation (moduli.sql).
      try {
        const active = await client.rpc('moduli', { p_codice: code });
        modules = Array.isArray(active.data) ? active.data : null;
      } catch (error) { modules = null; }
      // Ohne classifiche.sql bleiben die übrigen Bereiche nutzbar.
      try { standings = (await client.rpc('classifiche', { p_codice: code })).data || []; } catch (error) { standings = []; }
      // Wochenplan und Kleinbus sind nur für Verwaltung und Sektionsleiter freigegeben.
      const today = new Date();
      const day = offset => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset).toLocaleDateString('sv');
      const optional = async (name, values) => {
        try {
          const result = await client.rpc(name, { p_codice: code, p_azione: 'elenco', p_dati: values });
          return result.error ? null : result.data;
        } catch (error) { return null; }
      };
      const planned = await optional('piano_settimanale', {});
      plan = Array.isArray(planned) ? planned : null;
      const booked = await optional('calendario', { da: day(0), a: day(60) });
      calendar = booked && booked.prenotazioni ? booked : null;
      roster = null;
      if (data.ruolo === 'admin') {
        // Fehlt das SQL-Update, bleiben die übrigen Bereiche nutzbar.
        try { roster = await manage('elenco'); } catch (error) { roster = null; }
      }
      draw();
    }
    async function change(action, payload) {
      message.textContent = '';
      try {
        await manage(action, payload);
        await load();
        message.textContent = t('saved');
      } catch (error) {
        message.textContent = t(/pagamenti/.test(error.message) ? 'hasPayments' : 'failed');
      }
    }
    async function act(action, payload) {
      message.textContent = '';
      try {
        await call(action, payload);
        editing = null;
        await load();
        message.textContent = t('saved');
        return true;
      } catch (error) {
        const conflict = /Modificato da un altro/.test(error.message);
        if (conflict) { editing = null; await load(); }
        message.textContent = t(conflict ? 'conflict' : /non registrato/.test(error.message) ? 'unknown' : 'failed');
        return false;
      }
    }

    const team = () => data.squadre.find(s => s.id === teamId);
    const athletes = () => data.atleti.filter(a => a.squadra_id === teamId);
    const sectionName = id => (data.sezioni.find(s => s.id === id) || {}).nome;
    const teamLabel = s => (sectionName(s.sezione_id) ? sectionName(s.sezione_id) + ' · ' : '') + s.nome;

    const colorOf = id => sectionColor(data.sezioni, id);
    const teamColor = id => colorOf((data.squadre.find(s => s.id === id) || {}).sezione_id);
    // Farbiger Rand in der Sektionsfarbe.
    const stripe = (node, color) => { node.style.cssText = `border-left:6px solid ${color};padding-left:10px`; return node; };
    const chip = (label, color, ...extra) => {
      const node = el('span', { className: 'inline-flex items-center gap-1 text-xs font-semibold' }, text('span', label), ...extra);
      node.style.cssText = `border:1px solid ${color};background:color-mix(in srgb,${color} 28%,#21172f);color:#fff;border-radius:999px;padding:3px 10px`;
      return node;
    };
    // Avatar mit Initialen; die Farbe zeigt die Sektion der ersten Mannschaft. Keine Fotos.
    function avatar(coach) {
      const color = teamColor(coach.squadre[0]);
      const node = text('span', initials(coach.nome));
      node.setAttribute('aria-hidden', 'true');
      node.style.cssText = `display:inline-flex;flex:none;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;`
        + `background:${color};color:#fff;font:800 14px sans-serif;text-shadow:0 1px 2px rgba(0,0,0,.6)`;
      return node;
    }
    const coachRow = (coach, ...details) => el('div', { className: 'border-t pt-2 flex gap-3 items-center text-sm' },
      avatar(coach), el('div', { className: 'flex-1' }, text('p', coach.nome, 'font-semibold'), ...details));

    function trainings() {
      const current = data.allenamenti.find(a => a.id === editing && a.squadra_id === teamId);
      const date = input('date', current ? current.data : new Date().toLocaleDateString('sv'), { required: true });
      const minutes = input('number', current ? current.durata : 90, { min: 1, max: 600, required: true });
      const note = input('text', current && current.note, { maxLength: 1000 });
      const marks = athletes().map(a => [a, select(['presente', 'assente', 'giustificato'].map(s => [s, t(s)]),
        (current && current.presenze[a.id]) || 'presente')]);
      const editor = form(current ? t('edit') : t('newTraining'),
        [field(t('date'), date), field(t('minutes'), minutes), field(t('note'), note), el('div', {}),
          ...marks.map(([a, control]) => field(a.nome, control))], t('save'),
        () => act('allenamento', { id: current ? current.id : '', versione: current ? current.versione : 0,
          squadra_id: teamId, data: date.value, durata: minutes.value, note: note.value,
          presenze: Object.fromEntries(marks.map(([a, control]) => [a.id, control.value])) }));
      const list = data.allenamenti.filter(a => a.squadra_id === teamId).map(a => {
        const missing = athletes().filter(x => a.presenze[x.id] && a.presenze[x.id] !== 'presente').map(x => x.nome);
        return el('div', { className: 'border-t pt-3 flex flex-wrap gap-2 items-center' },
          el('div', { className: 'flex-1 min-w-[12rem]' },
            text('p', new Date(a.data + 'T12:00').toLocaleDateString(lang) + ' · ' + a.durata + ' min', 'font-semibold text-sm'),
            text('p', [a.note, missing.length ? t('absent') + ': ' + missing.join(', ') : ''].filter(Boolean).join(' · '), 'text-sm text-slate-600')),
          button(t('edit'), () => { editing = a.id; draw(); }, true),
          button(t('remove'), () => root.confirm(t('confirm')) && act('elimina_allenamento', { id: a.id }), true));
      });
      return [editor, card(t('done'), ...(list.length ? list : [text('p', t('none'), 'text-sm text-slate-600')]))];
    }

    function matches() {
      const all = data.contenuti.filter(c => c.squadra_id === teamId && c.tipo === 'match');
      const chosen = root.AthledoPartita.choose(all, matchId);
      const list = (chosen ? [chosen] : []).map(match => {
        const result = input('text', match.risultato, { maxLength: 100 });
        const boxes = athletes().map(a => [a, el('input', { type: 'checkbox', checked: match.convocati.includes(a.id) })]);
        return card(t('matches'),
          root.AthledoPartita.picker(doc, all, match.id, id => { matchId = id; draw(); }, { lang, label: t('chooseMatch') }),
          root.AthledoPartita.pitch(doc, match, { winner: t('winner'), draw: t('draw') }),
          text('p', [match.inizio && new Date(match.inizio).toLocaleString(lang), match.luogo].filter(Boolean).join(' · '), 'text-sm text-slate-600'),
          field(t('result'), result), button(t('save'), () => act('risultato', { id: match.id, risultato: result.value })),
          text('p', t('callUps'), 'text-sm font-semibold'),
          el('div', { className: 'flex flex-wrap gap-3' }, ...boxes.map(([a, check]) =>
            el('label', { className: 'text-sm flex gap-1 items-center' }, check, text('span', a.nome)))),
          button(t('save') + ' ' + t('callUps'), () => act('convocati', { id: match.id,
            convocati: boxes.filter(([, check]) => check.checked).map(([a]) => a.id) })));
      });
      const views = list.length ? list : [card(t('matches'), text('p', t('none'), 'text-sm text-slate-600'))];
      const standing = Array.isArray(standings) && standings.find(s => s.squadra_id === teamId);
      if (standing) views.push(card(teamLabel(team()),
        root.AthledoPartita.table(doc, standing.classifica, t('columns').split('|'), t('standing'))));
      return views;
    }

    function statistics() {
      const s = stats(data, teamId, new Date());
      const row = (cells, tag) => el('tr', { className: 'border-t' }, ...cells.map(c => text(tag, String(c), 'p-2 text-left')));
      const coaches = data.allenatori.filter(c => c.squadre.includes(teamId));
      return [card(teamLabel(team()),
        text('p', t('coaches') + ': ' + (coaches.length ? '' : '–'), 'text-sm'),
        ...coaches.map(c => coachRow(c)),
        text('p', t('done') + ': ' + s.allenamenti + ' · ' + t('played_m') + ': ' + s.partite, 'text-sm font-semibold'),
        el('div', { className: 'overflow-x-auto' }, el('table', { className: 'w-full text-sm' },
          row([t('athlete'), t('present'), t('absent'), t('excused'), t('played')], 'th'),
          ...s.atleti.map(a => row([a.nome, a.presente, a.assente, a.giustificato, a.convocazioni], 'td')))))];
    }

    function news() {
      const managed = data.squadre.filter(s => s.gestita);
      const targets = [...managed.map(s => ['s' + s.id, teamLabel(s)]),
        ...data.sezioni.map(s => ['z' + s.id, t('wholeSection') + ': ' + s.nome])];
      const to = select(targets, team() && team().gestita ? 's' + teamId : null);
      const type = select(['message', 'event', 'match'].map(k => [k, t(k)]));
      const title = input('text', '', { required: true, maxLength: 200 });
      const body = el('textarea', { className: inputClass, rows: 3, maxLength: 4000 });
      const start = input('datetime-local');
      const place = input('text', '', { maxLength: 200 });
      const publish = form(t('news'), [field(t('to'), to), field(t('type'), type), field(t('title'), title),
        field(t('start'), start), field(t('place'), place), field(t('text'), body)], t('publish'),
        () => act('notizia', { [to.value[0] === 's' ? 'squadra_id' : 'sezione_id']: to.value.slice(1), tipo: type.value,
          titolo: title.value, descrizione: body.value, luogo: place.value,
          inizio: start.value ? new Date(start.value).toISOString() : '' }));
      const list = data.contenuti.filter(c => c.squadra_id === teamId).map(c => el('div', { className: 'border-t pt-3 flex gap-2' },
        el('div', { className: 'flex-1' }, text('p', t(c.tipo), 'text-xs text-slate-600'), text('p', c.titolo, 'font-semibold text-sm')),
        button(t('remove'), () => root.confirm(t('confirm')) && act('elimina_notizia', { id: c.id }), true)));
      return [publish, card(teamLabel(team()), ...list)];
    }

    function organisation() {
      const admin = data.ruolo === 'admin';
      const managed = data.squadre.filter(s => s.gestita);
      const sections = () => data.sezioni.map(s => [s.id, s.nome]);
      const teams = () => managed.map(s => [s.id, teamLabel(s)]);
      const nodes = [];
      if (admin) {
        const name = input('text', '', { required: true, maxLength: 100 });
        nodes.push(form(t('addSection'), [field(t('name'), name)], t('add'), () => act('sezione', { nome: name.value })));
      }
      // Alle Sektionen auflisten, auch solche ohne Mannschaft.
      if (data.sezioni.length) {
        nodes.push(card(`${t('sections')} (${data.sezioni.length})`, ...data.sezioni.map(z => {
          const names = data.squadre.filter(s => s.sezione_id === z.id).map(s => s.nome);
          return stripe(el('div', { className: 'border-t pt-2 text-sm' }, text('p', z.nome, 'font-semibold'),
            text('p', names.length ? names.join(', ') : t('noTeams'), 'text-slate-600')), colorOf(z.id));
        })));
      }
      const teamName = input('text', '', { required: true, maxLength: 150 });
      const inSection = select(admin ? [['', '–'], ...sections()] : sections());
      nodes.push(form(t('addTeam'), [field(t('name'), teamName), field(t('section'), inSection)], t('add'),
        () => act('squadra', { nome: teamName.value, sezione_id: inSection.value })));
      if (managed.length) {
        const athlete = input('text', '', { required: true, maxLength: 150 });
        const athleteTeam = select(teams(), teamId);
        nodes.push(form(t('addAthlete'), [field(t('name'), athlete), field(t('team'), athleteTeam)], t('add'),
          () => act('atleta', { nome: athlete.value, squadra_id: athleteTeam.value })));
        const coach = select([['', '+ ' + t('coach')], ...data.allenatori.map(c => [c.id, c.nome])]);
        const coachName = input('text', '', { maxLength: 150 });
        const coachMail = input('email', '', { placeholder: t('emailHint') });
        const coachTeam = select(teams(), teamId);
        nodes.push(form(t('addCoach'), [field(t('coach'), coach), field(t('team'), coachTeam), field(t('name'), coachName),
          field(t('email'), coachMail)], t('add'), () => act('allenatore', { allenatore_id: coach.value,
            squadra_id: coachTeam.value, nome: coachName.value, email: coachMail.value })));
        nodes.push(card(t('coaches'), ...data.allenatori.map(c => {
          const chips = c.squadre.map(id => managed.find(x => x.id === id)).filter(Boolean).map(x => {
            const remove = button('✕', () => root.confirm(t('confirm'))
              && act('rimuovi_allenatore', { allenatore_id: c.id, squadra_id: x.id }), true);
            remove.setAttribute('aria-label', t('remove') + ': ' + c.nome + ' – ' + teamLabel(x));
            remove.style.cssText = 'color:#fff;padding:0 2px';
            return chip(teamLabel(x), teamColor(x.id), remove);
          });
          return chips.length ? coachRow(c, el('div', { className: 'flex flex-wrap gap-2 mt-1' }, ...chips)) : null;
        })));
      }
      if (admin && data.sezioni.length) {
        if (data.squadre.length) {
          const which = select(data.squadre.map(s => [s.id, teamLabel(s)]), teamId);
          const target = select(sections());
          nodes.push(form(t('assign'), [field(t('team'), which), field(t('section'), target)], t('save'),
            () => act('squadra_sezione', { squadra_id: which.value, sezione_id: target.value })));
        }
        const mail = input('email', '', { required: true });
        const headOf = select(sections());
        nodes.push(form(t('heads'), [field(t('email'), mail), field(t('section'), headOf)], t('add'),
          () => act('responsabile', { email: mail.value, sezione_id: headOf.value })));
        nodes.push(card(t('heads'), ...data.responsabili.map(r => stripe(el('div', { className: 'border-t pt-2 flex gap-2 text-sm' },
          text('span', r.email + ' – ' + sectionName(r.sezione_id), 'flex-1'),
          button(t('remove'), () => act('rimuovi_responsabile', { sezione_id: r.sezione_id, user_id: r.user_id }), true)), colorOf(r.sezione_id)))));
      }
      if (admin) {
        const list = el('div', { className: 'space-y-2' });
        nodes.push(card(t('records'), button(t('show'), async () => {
          const { data: rows, error } = await client.rpc('scheda_figlio', { p_codice: code, p_azione: 'associazione', p_dati: {} });
          if (error) { message.textContent = t('failed'); return; }
          list.replaceChildren(...(rows.length ? rows.map(r => el('div', { className: 'border-t pt-2 text-sm' },
            text('p', r.nome + ' · ' + r.squadra, 'font-semibold'),
            text('p', [r.data_nascita, r.indirizzo, r.telefono, r.contatto_emergenza, r.taglia].filter(Boolean).join(' · '))))
            : [text('p', t('none'), 'text-sm')]));
        }), list));
      }
      return nodes;
    }

    function athleteList() {
      const list = roster.filter(a => a.squadra_id === teamId || a.squadre_extra.includes(teamId));
      if (!list.length) return [card(t('roster'), text('p', t('none'), 'text-sm'))];
      const teams = data.squadre.map(s => [s.id, teamLabel(s)]);
      const check = (label, checked) => {
        const node = el('input', { type: 'checkbox', checked });
        return [node, el('label', { className: 'text-sm flex gap-2 items-center' }, node, text('span', label))];
      };
      return list.map(a => {
        const name = input('text', a.nome, { required: true, maxLength: 150 });
        const main = select(teams, a.squadra_id);
        const extra = new Set(a.squadre_extra);
        const chosen = el('div', { className: 'flex flex-wrap gap-2' });
        const adder = select([['', t('chooseTeam')], ...teams.filter(([id]) => id !== a.squadra_id)], '');
        const showExtra = () => chosen.replaceChildren(...teams.filter(([id]) => extra.has(id)).map(([id, label]) =>
          button(label + ' ✕', () => { extra.delete(id); showExtra(); }, true)));
        adder.onchange = () => { if (adder.value) extra.add(Number(adder.value)); adder.value = ''; showExtra(); };
        showExtra();
        const shirt = input('text', a.taglia, { maxLength: 20 });
        const pants = input('text', a.taglia_pantaloni, { maxLength: 20 });
        const [delivered, deliveredRow] = check(t('delivered'), a.ordine_consegnato);
        const [paid, paidRow] = check(t('paid'), a.ordine_pagato);
        const editor = form(a.nome, [field(t('name'), name), field(t('mainTeam'), main), field(t('shirt'), shirt),
          field(t('pants'), pants), deliveredRow, paidRow,
          el('div', { className: 'sm:col-span-2 space-y-2' }, field(t('extraTeams'), adder), chosen)], t('save'),
          () => change('salva', { atleta_id: a.id, nome: name.value, squadra_id: main.value,
            squadre_extra: [...extra],
            taglia: shirt.value, taglia_pantaloni: pants.value,
            ordine_consegnato: delivered.checked, ordine_pagato: paid.checked }));
        const line = (label, action, onclick) => el('div', { className: 'border-t pt-2 flex gap-2 text-sm' },
          text('span', label, 'flex-1'), button(action, onclick, true));
        editor.appendChild(text('p', t('parents'), 'text-sm font-semibold'));
        for (const p of a.genitori) {
          editor.appendChild(line(p.email, t('unlink'), () => root.confirm(t('confirm'))
            && change('scollega_genitore', { atleta_id: a.id, user_id: p.user_id })));
        }
        if (a.certificati.length) editor.appendChild(text('p', t('certificates'), 'text-sm font-semibold'));
        for (const c of a.certificati) {
          editor.appendChild(line(c.scadenza, t('remove'), () => root.confirm(t('confirm'))
            && change('elimina_certificato', { atleta_id: a.id, id: c.id })));
        }
        editor.appendChild(button(t('deleteAthlete'), () => root.confirm(t('confirmAthlete'))
          && change('elimina_atleta', { atleta_id: a.id }), true));
        return editor;
      });
    }

    function overview() {
      const view = teamOverview({ data, roster, plan, calendar }, teamId, new Date().toLocaleDateString('sv'));
      const locale = lang === 'it' ? 'it-IT' : 'de-DE';
      const days = lang === 'it' ? ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'] : ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
      const date = value => value.slice(0, 10).split('-').reverse().join('.');
      const rows = (title, list, line) => card(title, ...(list === null ? [text('p', t('unavailable'), 'text-sm text-slate-600')]
        : list.length ? list.map(item => {
          const node = text('p', line(item), 'text-sm border-t pt-2');
          node.dataset.entry = '1';
          return node;
        })
          : [text('p', t('none'), 'text-sm text-slate-600')]));
      const player = a => {
        const notes = [];
        // Atteste und Bestellung kennt nur die Vereinsverwaltung.
        if (a.certificati) notes.push(a.certificati.length ? `${t('certUntil')} ${date(a.certificati.map(c => c.scadenza).sort().pop())}` : t('noCert'));
        if (a.ordine_pagato === false && (a.taglia || a.taglia_pantaloni)) notes.push(t('unpaid'));
        return [a.nome, ...notes].join(' · ');
      };
      const when = c => new Date(c.inizio).toLocaleString(locale, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      // Gleiche Mannschaftsfarbe und Blockform wie im Kalender.
      const color = root.AthledoCalendario?.teamColor(team().nome, plan || []);
      const tint = node => {
        if (color) for (const child of Array.from(node.children).slice(1)) {
          if (child.dataset?.entry) child.style.cssText = `border-left:4px solid ${color};border-radius:8px;padding:8px 10px;color:#fff;background:color-mix(in srgb,${color} 30%,#21172f)`;
        }
        return node;
      };
      const bus = rows(t('bus'), view.bus, b => `${date(b.data)} ${b.inizio.slice(0, 5)}–${b.fine.slice(0, 5)} · ${b.mezzo} · ${b.titolo}${b.autista ? ' · ' + b.autista : ''}`);
      if (view.bus) bus.appendChild(text('p', t('busHint'), 'text-xs text-slate-600'));
      // Jeder Block bekommt eine eigene Farbe, damit man ihn auf einen Blick findet.
      const accents = ['#3b82f6', '#8b5cf6', '#f97316', '#22c55e', '#ec4899', '#14b8a6'];
      const paint = (node, i) => {
        node.style.cssText = `border:1px solid ${accents[i]} !important;border-top:6px solid ${accents[i]} !important;`
          + `background:color-mix(in srgb,${accents[i]} 16%,#21172f) !important;color:#f4efff`;
        const title = node.children[0];
        if (title) title.style.cssText = `color:color-mix(in srgb,${accents[i]} 45%,#fff) !important`;
        return node;
      };
      return [
        rows(`${t('players')} (${view.players.length})`, view.players, player),
        tint(rows(t('weekly'), view.trainings, p => `${days[p.giorno - 1]} ${p.inizio}–${p.fine} · ${p.struttura}`
          + (p.data_inizio ? ` · ${t('since')} ${date(p.data_inizio)}` : '') + (p.data_fine ? ` ${t('until')} ${date(p.data_fine)}` : ''))),
        tint(bus),
        rows(t('upcoming'), view.upcoming, c => `${when(c)} · ${c.titolo}${c.luogo ? ' · ' + c.luogo : ''}`),
        rows(t('latest'), view.news, c => c.titolo),
        card(t('coaches'), ...(view.coaches.length ? view.coaches.map(c => coachRow(c))
          : [text('p', t('none'), 'text-sm text-slate-600')]))
      ].map(paint);
    }

    function draw() {
      box.replaceChildren();
      if (!data) return;
      if (!data.squadre.some(s => s.id === teamId)) teamId = data.squadre.length ? data.squadre[0].id : null;
      const manages = data.ruolo !== 'allenatore';
      const tabs = ['overview', 'trainings', 'matches', 'stats', ...(roster ? ['roster'] : []), ...(manages ? ['news', 'org'] : [])]
        .filter(name => !modules || modules.includes('sport') || name === 'roster' || name === 'org');
      if (!tabs.includes(tab)) tab = tabs[0];
      box.appendChild(el('nav', { className: 'flex flex-wrap gap-2' }, ...tabs.map(name =>
        el('button', { type: 'button', textContent: t(name), onclick: () => { tab = name; message.textContent = ''; draw(); },
          className: 'px-4 py-2 rounded-full text-sm font-semibold border ' + (name === tab ? 'bg-emerald-700 text-white' : 'bg-white text-emerald-800') }))));
      if (tab !== 'org') {
        if (!teamId) { box.appendChild(card(t('team'), text('p', t('noTeam'), 'text-sm'))); return; }
        const picker = select(data.squadre.map(s => [s.id, teamLabel(s)]), teamId);
        picker.onchange = () => { teamId = Number(picker.value); editing = null; draw(); };
        const section = sectionName(team().sezione_id);
        picker.style.cssText = `border-left:8px solid ${teamColor(teamId)}`;
        box.appendChild(field(t('team'), picker));
        if (section) box.appendChild(el('div', {}, chip(section, teamColor(teamId))));
      }
      const views = { overview, trainings, matches, stats: statistics, roster: athleteList, news, org: organisation };
      for (const node of views[tab]()) box.appendChild(node);
    }

    return { load, setLanguage(value) { lang = value; draw(); }, clear() { data = null; roster = null; plan = null; calendar = null; box.replaceChildren(); } };
  }

  const api = { mount, stats, teamOverview, sectionColor, initials, T };
  if (typeof module !== 'undefined') module.exports = api;
  root.AthledoSport = api;
})(typeof window !== 'undefined' ? window : globalThis);
