const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { validate } = require('../piano-settimanale.js');

const valid = { giorno: '2', inizio: '17:00', fine: '18:30', squadra: ' U17 ', struttura: ' Palestra ' };

test('weekly entries validate days, time order and required fields', () => {
  assert.deepEqual(validate(valid), { giorno: 2, inizio: '17:00', fine: '18:30', squadra: 'U17', struttura: 'Palestra' });
  for (const change of [
    { giorno: '0' }, { giorno: '8' }, { inizio: '18:30' }, { fine: '16:00' },
    { inizio: '25:00' }, { squadra: ' ' }, { struttura: 'x'.repeat(151) }
  ]) assert.equal(validate({ ...valid, ...change }), null);
});

function openPlan(client) {
  class Element {
    constructor() {
      this.value = '';
      this.textContent = '';
      this.children = [];
      this.handlers = {};
      this.dataset = {};
      this.hidden = false;
      this.classList = {
        add: () => { this.hidden = true; },
        remove: () => { this.hidden = false; },
        toggle: (_name, force) => { this.hidden = force; }
      };
    }
    addEventListener(type, fn) { this.handlers[type] = fn; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    click() { return this.handlers.click?.(); }
  }
  const form = new Element();
  form.elements = Object.fromEntries(['giorno', 'inizio', 'fine', 'squadra', 'struttura', 'data_inizio', 'data_fine'].map(name => [name, new Element()]));
  form.elements.giorno.value = '1';
  form.reset = () => { for (const input of Object.values(form.elements)) input.value = ''; form.elements.giorno.value = '1'; };
  const list = new Element(), empty = new Element(), status = new Element(), submit = new Element(), cancel = new Element();
  form.querySelector = query => query === 'button[type="submit"]' ? submit : cancel;
  const nodes = { form, '[data-plan-list]': list, '[data-plan-empty]': empty, '[data-plan-status]': status };
  const container = {
    innerHTML: '',
    querySelector: query => nodes[query],
    querySelectorAll: () => []
  };
  const context = {
    document: { createElement: () => new Element() },
    window: { confirm: () => true },
    console: { error() {} }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('piano-settimanale.js', 'utf8'), context);
  const plan = context.window.AthledoPiano.mount(container, { client, code: 'club', getLang: () => 'de' });
  return { plan, form, list, status, empty };
}

test('weekly plan saves and edits association-scoped entries', async () => {
  const calls = [];
  let entries = [];
  const ui = openPlan({
    async rpc(name, args) {
      calls.push({ name, args });
      if (args.p_azione === 'salva') entries = [{ id: 8, ...args.p_dati }];
      if (args.p_azione === 'elimina') entries = [];
      return { data: args.p_azione === 'elenco' ? entries : { ok: true }, error: null };
    }
  });
  await ui.plan.load();
  for (const [key, value] of Object.entries(valid)) ui.form.elements[key].value = value;
  ui.form.handlers.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls[1].args.p_codice, 'club');
  assert.equal(calls[1].args.p_dati.squadra, 'U17');
  assert.equal(ui.list.children[0].children[0].textContent, 'Dienstag · 17:00–18:30 · U17 · Palestra');
  ui.list.children[0].children[1].click();
  ui.form.elements.fine.value = '19:00';
  ui.form.handlers.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls[3].args.p_dati.id, 8);
  assert.equal(calls[3].args.p_dati.fine, '19:00');
  ui.list.children[0].children[2].click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls[5].args.p_azione, 'elimina');
  assert.equal(ui.list.children.length, 0);
});

test('a training period is validated, sent and shown in the list', async () => {
  const period = { data_inizio: '2027-01-04', data_fine: '2027-02-28' };
  assert.equal(validate({ ...valid, data_inizio: '2027-02-28', data_fine: '2027-01-04' }), null);
  let entries = [];
  const ui = openPlan({
    async rpc(_name, args) {
      if (args.p_azione === 'salva') entries = [{ id: 1, ...args.p_dati }];
      return { data: args.p_azione === 'elenco' ? entries : { ok: true }, error: null };
    }
  });
  await ui.plan.load();
  for (const [key, value] of Object.entries({ ...valid, ...period })) ui.form.elements[key].value = value;
  ui.form.handlers.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(ui.list.children[0].children[0].textContent, /04\.01\.2027 – 28\.02\.2027/);
  assert.equal(ui.status.textContent, '');
});

test('a failed load reports an error instead of showing an empty plan', async () => {
  const ui = openPlan({ async rpc() { return { error: new Error('unavailable') }; } });
  await ui.plan.load();
  assert.match(ui.status.textContent, /nicht geladen/);
  assert.equal(ui.empty.hidden, true);
});

test('a saved change with a failed refresh reports the partial failure', async () => {
  let reads = 0;
  const ui = openPlan({
    async rpc(_name, args) {
      if (args.p_azione === 'salva') return { data: { ok: true }, error: null };
      return ++reads === 1 ? { data: [], error: null } : { error: new Error('unavailable') };
    }
  });
  await ui.plan.load();
  for (const [key, value] of Object.entries(valid)) ui.form.elements[key].value = value;
  ui.form.handlers.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(ui.status.textContent, /gespeichert.*nicht aktualisiert/);
  assert.equal(ui.empty.hidden, true);
});

test('sign-out discards an in-flight plan response', async () => {
  let finish;
  const ui = openPlan({ rpc() { return new Promise(resolve => { finish = resolve; }); } });
  const pending = ui.plan.load();
  ui.plan.clear();
  finish({ data: [{ id: 1, giorno: 1, inizio: '17:00', fine: '18:00', squadra: 'U9', struttura: 'A' }], error: null });
  await pending;
  assert.equal(ui.list.children.length, 0);
});
