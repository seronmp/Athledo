// Scheda del figlio: il server verifica che il genitore sia approvato per quell'atleta.
(function (root) {
  const FIELDS = [['data_nascita', 'Geburtsdatum', 'date'], ['indirizzo', 'Adresse', 'text', 300],
    ['telefono', 'Telefon', 'tel', 50], ['contatto_emergenza', 'Notfallkontakt (Name und Telefon)', 'text', 200],
    ['taglia', 'Trikotgröße', 'text', 20], ['taglia_pantaloni', 'Hosengröße', 'text', 20]];

  function certificateStatus(certificate, today) {
    if (!certificate) return 'Noch kein Attest hochgeladen.';
    const days = Math.round((Date.parse(certificate.scadenza) - Date.parse(today)) / 86400000);
    const date = certificate.scadenza.split('-').reverse().join('.');
    if (days < 0) return '🔴 Abgelaufen am ' + date;
    if (days <= 30) return '🟠 Läuft bald ab: ' + date;
    return '🟢 Gültig bis ' + date;
  }

  function mount({ doc, client, code, box }) {
    let generation = 0;
    function el(tag, props, ...children) {
      const node = doc.createElement(tag);
      Object.assign(node, props);
      for (const child of children) node.appendChild(child);
      return node;
    }
    const text = (tag, value, className) => el(tag, { textContent: value, className: className || '' });
    const input = (type, props) => el('input', Object.assign({ type, className: 'block w-full mt-1 p-2 border rounded-lg' }, props));
    const field = (label, control) => el('label', { className: 'block text-sm font-medium' }, text('span', label), control);
    const submit = label => el('button', { textContent: label, className: 'bg-emerald-700 text-white font-semibold px-4 py-2 rounded-lg text-sm' });
    const rpc = async (action, payload) => {
      const { data, error } = await client.rpc('scheda_figlio', { p_codice: code, p_azione: action, p_dati: payload || {} });
      if (error) throw error;
      return data;
    };

    function card(child, uploadEnabled) {
      const controls = FIELDS.map(([key, label, type, max]) =>
        [key, label, input(type, Object.assign({ value: child[key] || '' }, max ? { maxLength: max } : {}))]);
      const saved = text('p', '', 'text-sm font-semibold');
      const data = el('form', { className: 'grid gap-3 sm:grid-cols-2' },
        ...controls.map(([, label, control]) => field(label, control)),
        el('div', { className: 'sm:col-span-2' }, submit('Daten speichern'), saved));
      data.onsubmit = async event => {
        event.preventDefault();
        try {
          await rpc('salva', Object.assign({ atleta_id: child.id },
            Object.fromEntries(controls.map(([key, , control]) => [key, control.value]))));
          saved.textContent = 'Gespeichert.';
        } catch (error) {
          console.error(error);
          saved.textContent = 'Nicht gespeichert. Bitte die Angaben prüfen.';
        }
      };

      const node = el('div', { className: 'bg-white p-6 rounded-xl border space-y-4' },
        text('h3', child.nome + ' · ' + child.squadra, 'font-bold'), data,
        text('p', 'Bestellung: ' + (child.ordine_consegnato ? 'erhalten' : 'noch nicht erhalten') + ' · '
          + (child.ordine_pagato ? 'bezahlt' : 'nicht bezahlt'), 'text-sm'),
        text('h4', 'Ärztliches Attest', 'modulo-certificati font-bold border-t pt-4'),
        text('p', certificateStatus(child.certificato, new Date().toLocaleDateString('sv')), 'modulo-certificati text-sm'));
      if (!uploadEnabled) {
        node.appendChild(text('p', 'Das Hochladen ist vom Verein noch nicht freigeschaltet.', 'modulo-certificati text-sm text-slate-600'));
        return node;
      }
      const expiry = input('date', { required: true });
      const file = input('file', { required: true, accept: 'application/pdf' });
      const status = text('p', '', 'text-sm font-semibold');
      const button = submit('Attest hochladen');
      const upload = el('form', { className: 'modulo-certificati grid gap-3 sm:grid-cols-2' }, field('Ablaufdatum', expiry),
        field('PDF (max. 5 MB)', file), el('div', { className: 'sm:col-span-2' }, button, status));
      upload.onsubmit = async event => {
        event.preventDefault();
        const pdf = file.files[0];
        if (!pdf || pdf.size > 5 * 1024 * 1024) {
          status.textContent = 'Bitte eine PDF-Datei bis 5 MB wählen.';
          return;
        }
        button.disabled = true;
        status.textContent = 'Wird hochgeladen …';
        try {
          const bytes = new Uint8Array(await pdf.arrayBuffer());
          let binary = '';
          for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
          await rpc('certificato', { atleta_id: child.id, scadenza: expiry.value, pdf: root.btoa(binary) });
          await load();
        } catch (error) {
          console.error(error);
          button.disabled = false;
          status.textContent = 'Nicht hochgeladen. Bitte Datei und Datum prüfen.';
        }
      };
      node.appendChild(upload);
      return node;
    }

    async function load() {
      const current = ++generation;
      try {
        const data = await rpc('elenco');
        if (current !== generation) return;
        box.replaceChildren(...data.figli.map(child => card(child, data.invio_attivo)));
      } catch (error) {
        if (current !== generation) return;
        console.error(error);
        box.replaceChildren(text('p', 'Die Daten des Kindes sind zurzeit nicht verfügbar.', 'text-sm'));
      }
    }
    return { load, clear() { generation++; box.replaceChildren(); } };
  }

  const api = { mount, certificateStatus };
  if (typeof module !== 'undefined') module.exports = api;
  root.AthledoScheda = api;
})(typeof window !== 'undefined' ? window : globalThis);
