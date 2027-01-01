// Moduli attivabili je Verein (moduli.sql). Blendet Bereiche aus; Mitglieder und Mannschaften bleiben immer.
(function (root) {
  const MODULES = [
    ['quote', 'Beiträge'], ['famiglie', 'Familienportal'], ['comunicazione', 'Kommunikation'], ['sport', 'Sport'],
    ['impianti', 'Plätze & Hallen'], ['pulmini', 'Kleinbusse'], ['certificati', 'Ärztliche Atteste'], ['cassa', 'Kassabuch'], ['sponsor', 'Sponsoren']
  ];
  const ALL = MODULES.map(([key]) => key);
  const PRESETS = [
    ['Nur Beiträge', ['quote']],
    ['Club', ['quote', 'famiglie', 'comunicazione', 'sport']],
    ['Komplett', ALL]
  ];
  // Was ohne das jeweilige Modul verschwindet (Dashboard und Elternportal).
  const HIDE = {
    quote: ['#tab-payments', '#tab-treasury', '#tab-fees', '#view-fees'],
    famiglie: ['#tab-manage'],
    comunicazione: ['#wa-container', '#tab-board', '[data-action="board"]', '#tab-news', '#view-news'],
    sport: ['#tab-calendar', '#view-calendar'],
    impianti: ['#tab-facilities'],
    pulmini: ['#tab-fleet'],
    certificati: ['.modulo-certificati', '#tab-certificates', '[data-action="certificates"]'],
    cassa: ['#tab-cassa'],
    sponsor: ['#tab-sponsor', '.ap-sponsoren']
  };

  function hiddenSelectors(active) {
    return ALL.filter(key => !active.includes(key)).flatMap(key => HIDE[key]);
  }

  // Ohne moduli.sql oder bei Fehlern bleibt alles sichtbar.
  async function load(client, code) {
    try {
      const { data, error } = await client.rpc('moduli', { p_codice: code });
      return !error && Array.isArray(data) ? data : ALL;
    } catch (error) { return ALL; }
  }

  function apply(active, doc) {
    let style = doc.getElementById('athledo-moduli');
    if (!style) {
      style = doc.createElement('style');
      style.id = 'athledo-moduli';
      doc.head.append(style);
    }
    const selectors = hiddenSelectors(active);
    style.textContent = selectors.length ? `${selectors.join(',')}{display:none!important}` : '';
  }

  // Dialog für den Superadmin: Module je Verein ein- und ausschalten.
  async function panel(client) {
    const el = (tag, props = {}, ...children) => {
      const node = Object.assign(document.createElement(tag), props);
      node.append(...children);
      return node;
    };
    const pill = 'padding:6px 12px;border-radius:999px;border:1px solid #c9b8ee;background:#fff;color:#5b21b6;font:600 13px sans-serif;cursor:pointer';
    const dialog = el('dialog', { style: 'max-width:560px;width:92%;box-sizing:border-box;border:0;border-radius:16px;padding:20px;color:#22182f;background:#fff;font:14px sans-serif' });
    const body = el('div');
    const status = el('p', { style: 'min-height:1.2em' });
    status.setAttribute('role', 'status');
    dialog.append(el('h2', { textContent: 'Module je Verein', style: 'margin:0 0 4px;font-size:18px;color:#22182f' }),
      el('p', { textContent: 'Mitglieder und Mannschaften sind immer dabei. Daten bleiben beim Ausschalten erhalten.', style: 'color:#5d5270' }),
      body, status, el('button', { type: 'button', textContent: 'Schließen', style: pill, onclick: () => dialog.remove() }));
    document.body.append(dialog);
    dialog.showModal();

    const call = async values => {
      const { data, error } = await client.rpc('moduli_gestione', values);
      if (error) throw error;
      return data;
    };
    let clubs;
    try { clubs = await call({}); } catch (error) {
      status.textContent = 'Nicht verfügbar. Wurde moduli.sql in Supabase ausgeführt?';
      return;
    }
    for (const club of clubs) {
      const boxes = MODULES.map(([key, label]) => {
        const input = el('input', { type: 'checkbox', value: key, checked: (club.moduli || ALL).includes(key) });
        return { input, label: el('label', { style: 'display:inline-flex;gap:5px;margin:3px 12px 3px 0;color:#22182f' }, input, label) };
      });
      const save = async () => {
        status.textContent = '…';
        try {
          await call({ p_codice: club.codice, p_moduli: boxes.filter(b => b.input.checked).map(b => b.input.value) });
          status.textContent = `${club.nome}: gespeichert. Seite neu laden, um es zu sehen.`;
        } catch (error) { status.textContent = `${club.nome}: konnte nicht gespeichert werden.`; }
      };
      const presets = PRESETS.map(([label, keys]) => el('button', { type: 'button', textContent: label, style: pill,
        onclick: () => { boxes.forEach(b => { b.input.checked = keys.includes(b.input.value); }); save(); } }));
      boxes.forEach(b => { b.input.onchange = save; });
      body.append(el('section', { style: 'border-top:1px solid #ded3f2;padding:10px 0' },
        el('h3', { textContent: `${club.nome} (${club.codice})`, style: 'margin:0 0 6px;font-size:15px;color:#22182f' }),
        el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px' }, ...presets), ...boxes.map(b => b.label)));
    }
  }

  const api = { ALL, load, apply, panel, hiddenSelectors };
  root.AthledoModuli = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
