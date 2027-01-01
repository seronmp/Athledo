// Sponsoren (sponsor.sql): Verwaltung für Hauptadmins und Logoleiste „Unsere Sponsoren“.
(function (root) {
  const T = {
    de: { title: 'Sponsoren', band: 'Unsere Sponsoren', add: 'Neuer Sponsor', edit: 'Sponsor ändern', name: 'Name', link: 'Webseite (https://…, freiwillig)',
      logo: 'Logo (PNG, JPG oder WebP)', from: 'Anzeigen ab', to: 'bis (freiwillig)', save: 'Speichern', cancel: 'Abbrechen', change: 'Ändern', remove: 'Löschen',
      confirm: 'Diesen Sponsor löschen?', none: 'Noch keine Sponsoren.', active: 'wird angezeigt', inactive: 'zurzeit nicht sichtbar',
      hint: 'Die Logos erscheinen im Familienportal und auf der Pinnwand, nicht bei den Daten der Kinder. Bitte keine Werbung für Wetten, Alkohol oder Tabak. Sponsoring wird steuerlich anders behandelt als eine Spende.',
      needLogo: 'Bitte ein Logo auswählen.', badImage: 'Dieses Bild kann nicht verwendet werden.', badLink: 'Die Webseite muss mit https:// beginnen.',
      badDate: 'Das Enddatum liegt vor dem Beginn.', error: 'Speichern fehlgeschlagen.', unavailable: 'Sponsoren nicht verfügbar. Wurde sponsor.sql in Supabase ausgeführt?' },
    it: { title: 'Sponsor', band: 'I nostri sponsor', add: 'Nuovo sponsor', edit: 'Modifica sponsor', name: 'Nome', link: 'Sito (https://…, facoltativo)',
      logo: 'Logo (PNG, JPG o WebP)', from: 'Mostra dal', to: 'fino al (facoltativo)', save: 'Salva', cancel: 'Annulla', change: 'Modifica', remove: 'Elimina',
      confirm: 'Eliminare questo sponsor?', none: 'Nessuno sponsor.', active: 'visibile', inactive: 'al momento non visibile',
      hint: 'I loghi compaiono nel portale famiglie e nella bacheca, non accanto ai dati dei bambini. Niente pubblicità di scommesse, alcol o tabacco. La sponsorizzazione ha un trattamento fiscale diverso dalla donazione.',
      needLogo: 'Scegliere un logo.', badImage: 'Questa immagine non si può usare.', badLink: 'Il sito deve iniziare con https://.',
      badDate: 'La data finale precede quella iniziale.', error: 'Salvataggio non riuscito.', unavailable: 'Sponsor non disponibili. È stato eseguito sponsor.sql in Supabase?' }
  };

  const LOGO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
  const safeLink = link => (/^https:\/\/[^\s"<>]+$/.test(link || '') && link.length <= 300 ? link : '');
  const safeLogo = logo => (LOGO.test(logo || '') ? logo : '');
  // Größe, in die ein Logo eingepasst wird (nie vergrößern).
  function fit(width, height, maxWidth = 360, maxHeight = 180) {
    const scale = Math.min(1, maxWidth / width, maxHeight / height);
    return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
  }

  const CSS = `.ap-sponsoren{margin-top:8px;text-align:center}.ap-sponsoren h2{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.7;margin-bottom:8px}
.ap-sponsoren ul{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;list-style:none;padding:0;margin:0}
.ap-sponsoren li{background:#fff;border-radius:12px;padding:8px 12px;display:flex;align-items:center;justify-content:center;width:140px;height:72px}
.ap-sponsoren img{max-width:116px;max-height:56px}
.sp{display:grid;gap:14px;color:#f4efff}.sp-box{background:#21172f;border:1px solid #514065;border-radius:20px;padding:16px}.sp h3{font-weight:800;margin-bottom:10px}
.sp p{font-size:13px;color:#c4b8d8;margin-bottom:10px}.sp form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;align-items:end}
.sp label{display:grid;gap:4px;font-size:12px;color:#c4b8d8}.sp input{width:100%;min-width:0;border:1px solid #514065;border-radius:10px;padding:9px;font-size:14px;background:#171020;color:#f4efff;color-scheme:dark}
.sp button{border:1px solid #514065;border-radius:999px;padding:8px 14px;font-weight:700;font-size:13px;background:transparent;color:#f4efff;cursor:pointer}
.sp button.sp-primary{background:#6941a5;border-color:#6941a5;color:#fff}.sp-msg{color:#fda4af!important;min-height:1em}
.sp-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;border-top:1px solid #3a2c4d;padding:9px 0;font-size:13px}
.sp-row img{width:90px;height:48px;object-fit:contain;background:#fff;border-radius:8px;padding:4px}.sp-row div{flex:1;min-width:140px}.sp-row small{display:block;color:#c4b8d8}`;

  function styles() {
    if (document.getElementById('sp-css')) return;
    const style = document.createElement('style');
    style.id = 'sp-css';
    style.textContent = CSS;
    document.head.append(style);
  }
  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }
  async function call(client, code, action, values = {}) {
    const { data, error } = await client.rpc('sponsor', { p_codice: code, p_azione: action, p_dati: values });
    if (error) throw error;
    return data;
  }

  // Logoleiste. Bei Fehlern oder ohne Sponsoren bleibt sie leer.
  async function band(box, { client, code, lang = 'de' }) {
    styles();
    let list = [];
    try { list = await call(client, code, 'attivi'); } catch (error) { list = []; }
    const items = (Array.isArray(list) ? list : []).filter(s => safeLogo(s.logo)).map(s => {
      const image = el('img', { src: s.logo, alt: s.nome });
      const link = safeLink(s.link);
      return el('li', {}, link ? el('a', { href: link, target: '_blank', rel: 'noopener noreferrer sponsored', referrerPolicy: 'no-referrer' }, image) : image);
    });
    box.classList.add('ap-sponsoren');
    box.replaceChildren(...(items.length ? [el('h2', { textContent: (T[lang] || T.de).band }), el('ul', {}, ...items)] : []));
  }

  // Bild verkleinern und neu zeichnen (entfernt auch Zusatzdaten aus Fotos).
  async function readLogo(file) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('image');
    const image = await createImageBitmap(file);
    const [width, height] = fit(image.width, image.height);
    const canvas = el('canvas', { width, height });
    canvas.getContext('2d').drawImage(image, 0, 0, width, height);
    const result = canvas.toDataURL('image/webp', 0.9);
    const logo = result.startsWith('data:image/webp') ? result : canvas.toDataURL('image/png');
    if (logo.length > 200000) throw new Error('image');
    return logo;
  }

  function mount(container, { client, code, getLang }) {
    styles();
    let list = null, failed = false, editing = null, message = '', busy = false, request = 0;
    const lang = () => (getLang() === 'it' ? 'it' : 'de');
    const t = () => T[lang()];
    const day = iso => iso.split('-').reverse().join('.');
    const button = (textContent, onclick) => el('button', { type: 'button', textContent, onclick });

    async function load() {
      const current = ++request;
      try {
        const result = await call(client, code, 'elenco');
        if (current !== request) return;
        list = result; failed = false;
      } catch (error) {
        if (current !== request) return;
        console.error('Sponsoren nicht verfügbar:', error);
        list = null; failed = true;
      }
      draw();
    }

    async function change(action, values) {
      if (busy) return;
      busy = true;
      try {
        await call(client, code, action, values);
        message = ''; editing = null;
        await load();
      } catch (error) {
        console.error('Speichern fehlgeschlagen:', error);
        warn(t().error);
      } finally { busy = false; }
    }

    function warn(text) {
      message = text;
      const node = container.querySelector('.sp-msg');
      if (node) node.textContent = text;
    }

    function form() {
      const s = t(), old = editing;
      const name = el('input', { required: true, maxLength: 100, value: old?.nome || '' });
      const link = el('input', { type: 'url', maxLength: 300, value: old?.link || '' });
      const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
      const from = el('input', { type: 'date', value: old?.dal || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }) });
      const to = el('input', { type: 'date', value: old?.al || '' });
      const field = (label, control) => el('label', {}, label, control);
      const node = el('form', {}, field(s.name, name), field(s.link, link), field(s.logo, file), field(s.from, from), field(s.to, to),
        el('button', { type: 'submit', className: 'sp-primary', textContent: s.save }));
      if (old) node.append(button(s.cancel, () => { editing = null; message = ''; draw(); }));
      node.onsubmit = async event => {
        event.preventDefault();
        if (link.value && !safeLink(link.value.trim())) return warn(s.badLink);
        if (to.value && from.value && to.value < from.value) return warn(s.badDate);
        let logo = '';
        if (file.files[0]) {
          try { logo = await readLogo(file.files[0]); } catch (error) { return warn(s.badImage); }
        } else if (!old) return warn(s.needLogo);
        change('salva', { id: old?.id || '', nome: name.value, link: link.value.trim(), logo, dal: from.value, al: to.value });
      };
      return el('section', { className: 'sp-box' }, el('h3', { textContent: old ? s.edit : s.add }), el('p', { textContent: s.hint }), node,
        el('p', { className: 'sp-msg', textContent: message }));
    }

    function row(sponsor) {
      const s = t();
      const period = day(sponsor.dal) + (sponsor.al ? ` – ${day(sponsor.al)}` : ' →');
      return el('div', { className: 'sp-row' }, el('img', { src: safeLogo(sponsor.logo), alt: '' }),
        el('div', {}, sponsor.nome, el('small', { textContent: `${period} · ${sponsor.attivo ? s.active : s.inactive}` })),
        button(s.change, () => { editing = sponsor; message = ''; draw(); container.scrollIntoView(); }),
        button(s.remove, () => { if (window.confirm(s.confirm)) change('elimina', { id: sponsor.id }); }));
    }

    function draw() {
      const s = t();
      if (failed || !list) {
        return container.replaceChildren(el('div', { className: 'sp' }, el('p', { className: 'sp-msg', textContent: failed ? s.unavailable : '…' })));
      }
      container.replaceChildren(el('div', { className: 'sp' }, form(),
        el('section', { className: 'sp-box' }, el('h3', { textContent: s.title }),
          ...(list.length ? list.map(row) : [el('p', { textContent: s.none })]))));
    }

    draw();
    return { load, redraw: () => { message = ''; draw(); }, clear() { request++; list = null; failed = false; editing = null; message = ''; container.replaceChildren(); } };
  }

  const api = { mount, band, fit, safeLink, safeLogo };
  root.AthledoSponsor = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
