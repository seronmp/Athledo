(function (root) {
  function show({ container, message, title, send }) {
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
    box.replaceChildren(label, input, link);
  }

  const DAYS = {
    de: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
    it: ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
  };

  // Text mit allen Trainings aus dem Wochenplan, die in der gewählten Woche gelten.
  function planMessage({ entries, team, date, lang, association, empty, reminder }) {
    const base = date ? new Date(date + 'T12:00:00') : new Date();
    const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - ((base.getDay() + 6) % 7), 12);
    const days = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12));
    const pad = n => String(n).padStart(2, '0');
    const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const short = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;
    const names = DAYS[lang] || DAYS.de;
    const blocks = days.map((day, i) => {
      const today = iso(day);
      const rows = entries
        .filter(e => e.giorno === i + 1 && (!team || e.squadra === team)
          && (!e.data_inizio || today >= e.data_inizio) && (!e.data_fine || today <= e.data_fine))
        .sort((a, b) => a.inizio.localeCompare(b.inizio) || a.squadra.localeCompare(b.squadra))
        .map(e => `• ${e.inizio}–${e.fine} ${team ? '' : e.squadra + ' · '}${e.struttura}`);
      return rows.length ? `*${names[i]} ${short(day)}*\n${rows.join('\n')}` : '';
    }).filter(Boolean);
    const title = `🏅 *${association}${team ? ' – ' + team : ''}*\n📅 ${lang === 'it' ? 'Allenamenti' : 'Trainings'} ${short(days[0])}–${short(days[6])}${days[6].getFullYear()}`;
    return blocks.length ? `${title}\n\n${blocks.join('\n\n')}\n\n${reminder} 💪` : `${title}\n\n${empty}`;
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
    document.getElementById('wa-week').value = '';
    fillTeams([]);
  }

  root.AthledoWhatsAppPreview = { show, clear, planMessage, fillTeams };
})(window);
