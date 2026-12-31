(function (root) {
  function show({ container, message, title, send, portal }) {
    let box = document.getElementById('whatsapp-output');
    if (!box) {
      box = document.createElement('div');
      box.id = 'whatsapp-output';
      box.className = 'mt-4 p-4 bg-gray-50 rounded-md border';
      container.appendChild(box);
    }

    const label = document.createElement('label');
    label.htmlFor = 'whatsapp-message';
    label.className = 'block font-bold text-gray-800 mb-2';
    label.textContent = title;
    const input = document.createElement('textarea');
    input.id = 'whatsapp-message';
    input.rows = 7;
    input.className = 'w-full bg-white p-3 rounded border text-sm mb-3';
    input.value = message;
    const link = document.createElement('a');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'bg-green-500 text-white px-4 py-2 rounded text-sm inline-block font-bold hover:bg-green-600';
    link.textContent = send;
    const update = () => { link.href = 'https://wa.me/?text=' + encodeURIComponent(input.value); };
    input.addEventListener('input', update);
    update();
    const extra = [];
    if (portal) {
      // Beim Senden auch im Familienportal speichern (abwählbar); denselben Text nur einmal.
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = true;
      const option = document.createElement('label');
      option.className = 'flex items-center gap-2 text-sm mb-3';
      option.append(check, portal.label);
      const status = document.createElement('p');
      status.className = 'text-sm mt-2';
      status.setAttribute('role', 'status');
      let saved = null;
      link.addEventListener('click', async () => {
        const text = input.value;
        if (!check.checked || text === saved) return;
        saved = text;
        status.textContent = '…';
        const result = await portal.save(text);
        if (!result.ok) saved = null;
        status.textContent = result.message;
      });
      extra.push(status);
      box.replaceChildren(label, input, option, link, ...extra);
    } else {
      box.replaceChildren(label, input, link);
    }
  }

  const DAYS = {
    de: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
    it: ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
  };

  // Text mit allen Trainings aus dem Wochenplan. Ohne Enddatum: die Woche des Startdatums.
  // Mit Enddatum: jeder Termin einmal; gilt er nicht den ganzen Zeitraum, steht das dabei.
  function planMessage({ entries, team, from, to, lang, association, empty, reminder, byTeam }) {
    const parse = value => new Date(value + 'T12:00:00');
    const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
    const pad = n => String(n).padStart(2, '0');
    const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const short = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;
    const weekday = d => (d.getDay() + 6) % 7;
    const base = from ? parse(from) : add(new Date(), 0);
    const start = to ? base : add(base, -weekday(base));
    let end = to ? parse(to) : add(start, 6);
    if (end < start) end = start;
    const it = lang === 'it';
    const names = DAYS[lang] || DAYS.de;

    const days = names.map((name, i) => {
      const dates = [];
      for (let d = add(start, (i - weekday(start) + 7) % 7); d <= end; d = add(d, 7)) dates.push(d);
      const rows = entries
        .filter(e => e.giorno === i + 1 && (!team || e.squadra === team))
        .map(e => ({ e, runs: dates.filter(d => (!e.data_inizio || iso(d) >= e.data_inizio) && (!e.data_fine || iso(d) <= e.data_fine)) }))
        .filter(row => row.runs.length)
        .sort((a, b) => a.e.inizio.localeCompare(b.e.inizio) || a.e.squadra.localeCompare(b.e.squadra) || a.runs[0] - b.runs[0])
        .map(({ e, runs }) => {
          const late = runs[0] > dates[0];
          const early = runs[runs.length - 1] < dates[dates.length - 1];
          let note = '';
          if ((late || early) && runs.length === 1) note = `${it ? 'solo il' : 'nur am'} ${short(runs[0])}`;
          else if (late && early) note = `${short(runs[0])}–${short(runs[runs.length - 1])}`;
          else if (late) note = `${it ? 'dal' : 'ab'} ${short(runs[0])}`;
          else if (early) note = `${it ? 'fino al' : 'bis'} ${short(runs[runs.length - 1])}`;
          return { team: e.squadra, time: `${e.inizio}–${e.fine}`, place: `${e.struttura}${note ? ` (${note})` : ''}` };
        });
      // Eine einzelne Woche zeigt das Datum am Wochentag, ein längerer Zeitraum nur den Wochentag.
      const heading = !to && dates.length ? `${name} ${short(dates[0])}` : name;
      return { heading, rows };
    }).filter(day => day.rows.length);

    // Nach Tagen (Standard) oder als Übersicht je Mannschaft.
    const blocks = byTeam
      ? [...new Set(days.flatMap(day => day.rows.map(row => row.team)))]
        .sort((a, b) => a.localeCompare(b, 'de', { numeric: true }))
        .map(name => `*${name}*\n` + days.flatMap(day => day.rows.filter(row => row.team === name)
          .map(row => `• ${day.heading} ${row.time} ${row.place}`)).join('\n'))
      : days.map(day => `*${day.heading}*\n` + day.rows
        .map(row => `• ${row.time} ${team ? '' : row.team + ' · '}${row.place}`).join('\n'));

    const year = start.getFullYear() === end.getFullYear() ? '' : String(start.getFullYear());
    const title = `🏅 *${association}${team ? ' – ' + team : ''}*\n📅 ${it ? 'Allenamenti' : 'Trainings'} ${short(start)}${year}–${short(end)}${end.getFullYear()}`;
    return blocks.length ? `${title}\n\n${blocks.join('\n\n')}\n\n${reminder} 💪` : `${title}\n\n${empty}`;
  }

  // Veröffentlicht den Text als Mitteilung bei jeder genannten Mannschaft, die der Benutzer verwaltet.
  async function publishPlan({ client, code, names, title, text, textFor }) {
    const call = async (action, values) => {
      const { data, error } = await client.rpc('sport_gestione', { p_codice: code, p_azione: action, p_dati: values });
      if (error) throw error;
      return data;
    };
    const norm = value => String(value).trim().toLowerCase();
    const done = [], missing = [];
    try {
      const { squadre } = await call('elenco', {});
      for (const name of names) {
        const squad = squadre.find(s => s.gestita && norm(s.nome) === norm(name));
        if (!squad) { missing.push(name); continue; }
        await call('notizia', { squadra_id: String(squad.id), tipo: 'message', titolo: title.slice(0, 200),
          descrizione: (textFor ? textFor(name) : text).slice(0, 4000), inizio: '', luogo: '' });
        done.push(name);
      }
      return { done, missing, failed: false };
    } catch (error) {
      console.error('Speichern im Familienportal fehlgeschlagen:', error);
      return { done, missing, failed: true };
    }
  }

  function fillTeams(entries) {
    const select = document.getElementById('wa-team');
    if (!select) return;
    const chosen = select.value;
    const names = [...new Set(entries.map(e => e.squadra))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
    select.replaceChildren(select.options[0], ...names.map(name => new Option(name, name)));
    select.value = names.includes(chosen) ? chosen : '';
  }

  function clear() {
    document.getElementById('whatsapp-output')?.remove();
    document.getElementById('wa-from').value = '';
    document.getElementById('wa-to').value = '';
    fillTeams([]);
  }

  root.AthledoWhatsAppPreview = { show, clear, planMessage, fillTeams, publishPlan };
})(window);
