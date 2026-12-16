const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { validate } = require('../strutture.js');

test('facility validation trims fields and rejects invalid input', () => {
  assert.deepEqual(validate({ nome: ' Halle ', tipo: 'winter', note: ' U17 ' }), { nome: 'Halle', tipo: 'winter', note: 'U17' });
  for (const values of [
    { nome: ' ', tipo: 'summer' }, { nome: 'A', tipo: 'other' },
    { nome: 'a'.repeat(151), tipo: 'summer' }, { nome: 'A', tipo: 'summer', note: 'x'.repeat(1001) }
  ]) assert.equal(validate(values), null);
});

function openFacilities(client) {
  class Element {
    constructor() {
      this.value = '';
      this.textContent = '';
      this.children = [];
      this.handlers = {};
      this.disabled = false;
      this.hidden = false;
      this.classList = {
        add: () => { this.hidden = true; },
        remove: () => { this.hidden = false; }
      };
    }
    addEventListener(type, handler) { this.handlers[type] = handler; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    focus() {}
    click() { return this.handlers.click?.(); }
  }
  const ids = ['facility-form', 'facility-id', 'facility-name', 'facility-type', 'facility-schedule',
    'facility-form-title', 'facility-submit-btn', 'facility-cancel-btn', 'facility-status', 'facilities-tbody'];
  const nodes = Object.fromEntries(ids.map(id => [id, new Element()]));
  const form = nodes['facility-form'];
  const controls = ['facility-id', 'facility-name', 'facility-type', 'facility-schedule', 'facility-submit-btn', 'facility-cancel-btn'].map(id => nodes[id]);
  form.querySelectorAll = () => controls;
  form.reset = () => {
    for (const id of ['facility-id', 'facility-name', 'facility-schedule']) nodes[id].value = '';
    nodes['facility-type'].value = 'summer';
  };
  form.reset();
  let season = 'summer';
  const context = {
    document: { getElementById: id => nodes[id], createElement: () => new Element() },
    window: { confirm: () => true },
    console: { error() {} }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('strutture.js', 'utf8'), context);
  const manager = context.window.AthledoStrutture.mount({
    client, code: 'club', getSeason: () => season, setSeason: value => { season = value; }, translate: key => key
  });
  return { manager, nodes, controls };
}

const tick = () => new Promise(resolve => setImmediate(resolve));

test('authorized facility list supports save, edit, delete, seasons and text-only rendering', async () => {
  const calls = [];
  let entries = [];
  const ui = openFacilities({
    async rpc(name, args) {
      calls.push({ name, args });
      if (args.p_azione === 'salva') entries = [{ id: 8, ...args.p_dati }];
      if (args.p_azione === 'elimina') entries = [];
      return { data: args.p_azione === 'elenco' ? entries : { ok: true }, error: null };
    }
  });
  assert.ok(ui.controls.every(control => control.disabled));
  await ui.manager.load();
  assert.ok(ui.controls.every(control => !control.disabled));
  ui.nodes['facility-name'].value = '<img src=x onerror=alert(1)>';
  ui.nodes['facility-type'].value = 'winter';
  ui.nodes['facility-schedule'].value = 'U17';
  ui.nodes['facility-form'].handlers.submit({ preventDefault() {} });
  await tick();
  assert.equal(calls[1].name, 'strutture_associazione');
  assert.equal(calls[1].args.p_codice, 'club');
  let row = ui.nodes['facilities-tbody'].children[0];
  assert.equal(row.children[0].textContent, '<img src=x onerror=alert(1)>');
  assert.equal(row.children[0].children.length, 0);
  row.children[3].children[0].click();
  ui.nodes['facility-name'].value = 'Sporthalle';
  ui.nodes['facility-form'].handlers.submit({ preventDefault() {} });
  await tick();
  assert.equal(calls[3].args.p_dati.id, 8);
  assert.equal(calls[3].args.p_dati.nome, 'Sporthalle');
  row = ui.nodes['facilities-tbody'].children[0];
  row.children[3].children[1].click();
  await tick();
  assert.equal(calls[5].args.p_azione, 'elimina');
  assert.equal(ui.nodes['facilities-tbody'].children[0].children[0].textContent, 'no_facilities');
});

test('failed loads remain disabled; failed refresh is not presented as an empty list', async () => {
  let reads = 0;
  const ui = openFacilities({
    async rpc(_name, args) {
      if (args.p_azione === 'salva') return { data: { ok: true }, error: null };
      reads++;
      return reads === 2 ? { data: [], error: null } : { error: new Error('unavailable') };
    }
  });
  await ui.manager.load();
  assert.equal(ui.nodes['facility-status'].textContent, 'load_facility_error');
  assert.ok(ui.controls.every(control => control.disabled));
  await ui.manager.load();
  ui.nodes['facility-name'].value = 'Halle';
  ui.nodes['facility-form'].handlers.submit({ preventDefault() {} });
  await tick();
  assert.equal(ui.nodes['facility-status'].textContent, 'refresh_facility_error');
  assert.equal(ui.nodes['facilities-tbody'].children.length, 0);
  assert.ok(ui.controls.every(control => control.disabled));
});

test('sign-out discards an in-flight response', async () => {
  let finish;
  const ui = openFacilities({ rpc() { return new Promise(resolve => { finish = resolve; }); } });
  const pending = ui.manager.load();
  ui.manager.clear();
  finish({ data: [{ id: 1, nome: 'Halle', tipo: 'summer', note: '' }], error: null });
  await pending;
  assert.equal(ui.nodes['facilities-tbody'].children.length, 0);
  assert.ok(ui.controls.every(control => control.disabled));
});

test('both dashboards mount facilities only after authorization and load on navigation', async () => {
  for (const file of ['index.html', 'index-plus.html']) {
    const html = fs.readFileSync(file, 'utf8');
    assert.match(html, /<script src="strutture\.js"><\/script>/);
    assert.doesNotMatch(html, /localhost:3000\/api\/facilities/);
    let mounted, loads = 0;
    const manager = { load() { loads++; }, render() {}, redraw() {}, clear() {} };
    const nodes = new Map();
    const element = id => {
      if (!nodes.has(id)) nodes.set(id, { classList: { add() {}, remove() {}, toggle() {} } });
      return nodes.get(id);
    };
    const context = {
      document: { getElementById: element },
      location: { href: 'https://example.test/dashboard?associazione=club' },
      supabase: { createClient: () => client },
      AthledoStrutture: { mount(options) { mounted = options; return manager; } },
      AthledoStripeLinks: { mount: () => ({}) },
      addEventListener() {},
      URL,
      console: { error() {} }
    };
    const client = {
      auth: { async getSession() { return { data: { session: {} }, error: null }; } },
      rpc: () => ({ range: async () => ({ error: null }) })
    };
    context.window = context;
    vm.createContext(context);
    const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
      .map(match => match[1]).find(Boolean);
    vm.runInContext(script, context);
    assert.equal(await vm.runInContext('checkAccess()', context), true, file);
    assert.equal(mounted.code, 'club');
    assert.equal(mounted.client, client);
    context.switchTab('facilities');
    assert.equal(loads, 1, file);
  }
});
