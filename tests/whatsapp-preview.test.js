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
    entries, team, date, lang: 'de', association: 'SPG', empty: 'leer', reminder: 'ok' });
  const all = make('2027-02-03', '');
  assert.ok(all.includes('01.02.–07.02.2027'));
  assert.ok(all.indexOf('*Montag 01.02.*') < all.indexOf('*Dienstag 02.02.*'));
  assert.ok(all.includes('• 16:00–17:30 U10 · Sportplatz') && !all.includes('Alt'));
  assert.ok(!make('2027-02-03', 'U9').includes('U10'));
  assert.ok(make('2027-01-20', 'U9').endsWith('leer'));
});
