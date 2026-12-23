// Spiele als Auswahlliste und als kleines Fußballfeld. Gemeinsam für Trainer- und Elternseite.
(function (root) {
  // "Heim – Gast" und "3:1" (Heim zuerst). Unbekannte Formate werden nicht ausgewertet.
  function parse(titolo, risultato) {
    const [casa, ...resto] = String(titolo || '').split(' – ');
    const score = /^\s*(\d{1,3})\s*[:-]\s*(\d{1,3})\s*$/.exec(String(risultato || ''));
    const golCasa = score ? Number(score[1]) : null, golOspiti = score ? Number(score[2]) : null;
    return { casa, ospiti: resto.join(' – '), golCasa, golOspiti,
      vincitore: !score ? null : golCasa > golOspiti ? 'casa' : golOspiti > golCasa ? 'ospiti' : 'pari' };
  }

  const byDate = (a, b) => String(b.inizio || '').localeCompare(String(a.inizio || ''));
  // Vorausgewählt: das letzte Spiel mit Ergebnis, sonst das neueste.
  function choose(matches, id) {
    const list = [...matches].sort(byDate);
    return list.find(m => m.id === id) || list.find(m => m.risultato) || list[0] || null;
  }

  function node(doc, tag, className, content) {
    const element = doc.createElement(tag);
    element.className = className || '';
    if (content !== undefined) element.textContent = content;
    return element;
  }

  function picker(doc, matches, selectedId, onChange, { lang, label, group }) {
    const select = node(doc, 'select', 'block w-full mt-1 p-2 border rounded-lg text-sm');
    const groups = new Map();
    for (const match of [...matches].sort(byDate)) {
      const name = group ? group(match) : '';
      if (name && !groups.has(name)) {
        const optgroup = node(doc, 'optgroup');
        optgroup.label = name;
        groups.set(name, optgroup);
        select.appendChild(optgroup);
      }
      const day = match.inizio ? new Date(match.inizio).toLocaleDateString(lang, { day: '2-digit', month: '2-digit' }) : '';
      const option = node(doc, 'option', '', [day, match.titolo, match.risultato].filter(Boolean).join(' · '));
      option.value = match.id;
      (name ? groups.get(name) : select).appendChild(option);
    }
    select.value = String(selectedId);
    select.onchange = () => onChange(Number(select.value));
    const wrapper = node(doc, 'label', 'block text-sm font-medium', label);
    wrapper.appendChild(select);
    return wrapper;
  }

  function pitch(doc, match, { winner, draw }) {
    const info = parse(match.titolo, match.risultato);
    const field = node(doc, 'div', 'ap-pitch');
    const side = (key, name, goals) => {
      const state = info.vincitore === key ? ' ap-winner' : info.vincitore && info.vincitore !== 'pari' ? ' ap-loser' : '';
      const box = node(doc, 'div', 'ap-side' + state);
      box.appendChild(node(doc, 'span', 'ap-goals', goals === null ? '–' : String(goals)));
      box.appendChild(node(doc, 'span', 'ap-team', name));
      if (info.vincitore === key) box.appendChild(node(doc, 'span', 'ap-badge', '🏆 ' + winner));
      return box;
    };
    field.appendChild(side('casa', info.casa, info.golCasa));
    field.appendChild(side('ospiti', info.ospiti, info.golOspiti));
    if (info.vincitore === 'pari') field.appendChild(node(doc, 'span', 'ap-draw', draw));
    // Ein Ergebnis in anderem Format bleibt trotzdem lesbar.
    if (match.risultato && !info.vincitore) field.appendChild(node(doc, 'span', 'ap-draw', match.risultato));
    return field;
  }

  // Zeile: [Mannschaft, Spiele, Siege, Unentschieden, Niederlagen, Tore, Gegentore, Punkte]
  function table(doc, standing, head, title) {
    const box = node(doc, 'div', 'mt-4');
    box.appendChild(node(doc, 'p', 'text-sm font-semibold', title + ' · ' + standing.stand));
    const scroll = node(doc, 'div', 'overflow-x-auto');
    const grid = node(doc, 'table', 'ap-table');
    const row = (cells, tag, className) => {
      const tr = node(doc, 'tr', className);
      for (const cell of cells) tr.appendChild(node(doc, tag, '', String(cell)));
      grid.appendChild(tr);
    };
    row(['#', ...head], 'th');
    standing.righe.forEach((r, i) => {
      const [name, sp, w, d, l, f, a, pt] = r;
      row([i + 1, name, sp, w, d, l, f + ':' + a, f - a, pt], 'td', name === standing.eigene ? 'ap-own' : '');
    });
    scroll.appendChild(grid);
    box.appendChild(scroll);
    return box;
  }

  const api = { parse, choose, picker, pitch, table };
  if (typeof module !== 'undefined') module.exports = api;
  root.AthledoPartita = api;
})(typeof window !== 'undefined' ? window : globalThis);
