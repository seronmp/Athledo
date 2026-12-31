const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('edited WhatsApp text is encoded into the destination without HTML interpolation', () => {
  const elements = new Map();
  class Element {
    constructor() { this.children = []; this.handlers = {}; }
    set id(value) { elements.set(value, this); }
    appendChild(child) { this.children.push(child); }
    replaceChildren(...children) { this.children = children; }
    addEventListener(type, fn) { this.handlers[type] = fn; }
  }
  const context = {
    document: { getElementById: id => elements.get(id), createElement: () => new Element() },
    window: {}, encodeURIComponent
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('whatsapp-preview.js', 'utf8'), context);
  const container = new Element();
  context.window.AthledoWhatsAppPreview.show({ container, message: 'Training', title: 'Vorschau', send: 'Senden' });
  const [, input, link] = container.children[0].children;
  input.value = '<img src=x> & Hallo';
  input.handlers.input();
  assert.equal(link.href, 'https://wa.me/?text=' + encodeURIComponent(input.value));
  assert.equal(link.rel, 'noopener noreferrer');
});

test('der WhatsApp-Text listet die Trainings der gewählten Woche', () => {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('whatsapp-preview.js', 'utf8'), context);
  const row = (giorno, squadra, data_inizio, data_fine = null) => ({ giorno, inizio: '16:00', fine: '17:30', squadra, struttura: 'Sportplatz', data_inizio, data_fine });
  const entries = [row(2, 'U9', '2027-02-01'), row(1, 'U10', '2027-02-01'), row(1, 'Alt', null, '2027-01-31')];
  const make = (date, team) => context.window.AthledoWhatsAppPreview.planMessage({
    entries, team, from: date, lang: 'de', association: 'SPG', empty: 'leer', reminder: 'ok' });
  const all = make('2027-02-03', '');
  assert.ok(all.includes('01.02.–07.02.2027'));
  assert.ok(all.indexOf('*Montag 01.02.*') < all.indexOf('*Dienstag 02.02.*'));
  assert.ok(all.includes('• 16:00–17:30 U10 · Sportplatz') && !all.includes('Alt'));
  assert.ok(!make('2027-02-03', 'U9').includes('U10'));
  assert.ok(make('2027-01-20', 'U9').endsWith('leer'));
});

test('über mehrere Monate steht jeder Termin einmal, Ausnahmen sind gekennzeichnet', () => {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('whatsapp-preview.js', 'utf8'), context);
  const row = (inizio, data_inizio, data_fine = null) => ({ giorno: 1, inizio, fine: '18:00', squadra: 'U10', struttura: 'Platz', data_inizio, data_fine });
  const text = context.window.AthledoWhatsAppPreview.planMessage({
    entries: [row('16:00', '2027-02-01', '2027-02-07'), row('16:30', '2027-02-08', '2027-02-08'), row('16:00', '2027-02-15')],
    team: 'U10', from: '2027-02-01', to: '2027-03-31', lang: 'de', association: 'SPG', empty: 'leer', reminder: 'ok' });
  assert.ok(text.includes('01.02.–31.03.2027'));
  assert.equal(text.match(/\*Montag\*/g).length, 1);
  assert.ok(text.includes('16:00–18:00 Platz (nur am 01.02.)'));
  assert.ok(text.includes('16:30–18:00 Platz (nur am 08.02.)'));
  assert.ok(text.includes('16:00–18:00 Platz (ab 15.02.)'));
});

test('der Plan wird als Mitteilung nur bei verwalteten, passenden Mannschaften gespeichert', async () => {
  const context = { window: {}, console };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('whatsapp-preview.js', 'utf8'), context);
  const sent = [];
  const client = { rpc: async (name, args) => {
    if (args.p_azione === 'elenco') return { data: { squadre: [{ id: 5, nome: 'U10', gestita: true }, { id: 6, nome: 'U9', gestita: false }] } };
    sent.push(args.p_dati);
    return { data: { ok: true } };
  } };
  const result = await context.window.AthledoWhatsAppPreview.publishPlan({
    client, code: 'x', names: ['u10', 'U9', 'U12'], title: 'Trainings', text: 'Plan' });
  assert.deepEqual(sent.map(d => [d.squadra_id, d.tipo, d.titolo, d.descrizione]), [['5', 'message', 'Trainings', 'Plan']]);
  assert.deepEqual([...result.missing], ['U9', 'U12']);
  assert.equal(result.failed, false);
});

test('Übersicht je Mannschaft fasst die Tage pro Team zusammen', () => {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('whatsapp-preview.js', 'utf8'), context);
  const row = (giorno, squadra) => ({ giorno, inizio: '17:00', fine: '18:00', squadra, struttura: 'Platz' });
  const text = context.window.AthledoWhatsAppPreview.planMessage({
    entries: [row(1, 'U10'), row(2, 'U9'), row(4, 'U10')], team: '', from: '2027-02-01', lang: 'de',
    association: 'SPG', empty: 'leer', reminder: 'ok', byTeam: true });
  assert.ok(text.includes('*U9*\n• Dienstag 02.02. 17:00–18:00 Platz\n\n*U10*\n• Montag 01.02. 17:00–18:00 Platz\n• Donnerstag 04.02. 17:00–18:00 Platz'));
});
