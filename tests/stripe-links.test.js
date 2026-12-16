const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { parseEuro } = require('../pagamenti.js');

function setup(invoke) {
  const handlers = {};
  const resultClasses = new Set(['hidden']);
  const form = {
    elements: { titolo: { value: ' Jahresbeitrag ' }, importo: { value: '50,00' } },
    addEventListener(type, fn) { handlers[type] = fn; },
    reset() { this.elements.titolo.value = ''; this.elements.importo.value = ''; }
  };
  const elements = {
    'stripe-link-form': form,
    'stripe-link-result': { classList: { add: name => resultClasses.add(name), remove: name => resultClasses.delete(name) } },
    'stripe-link-status': { textContent: '' },
    'stripe-link-url': { value: '', select() {} },
    'stripe-link-submit': { disabled: false },
    'stripe-link-copy': { addEventListener(type, fn) { handlers.copy = fn; } }
  };
  const context = {
    window: {
      AthledoPagamenti: { parseEuro },
      crypto: { randomUUID: () => '75648f66-cfb5-47cb-b8de-10bf415617bb' },
      navigator: { clipboard: { writeText: async () => {} } }
    },
    document: { getElementById: id => elements[id] },
    Response, URL, console
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('stripe-links.js', 'utf8'), context);
  const admin = context.window.AthledoStripeLinks.mount({
    client: { functions: { invoke } }, code: 'club', getLang: () => 'de'
  });
  return { elements, handlers, resultClasses, admin };
}

test('admin creates a fixed-amount link for the association', async () => {
  let invocation;
  const ui = setup(async (name, args) => {
    invocation = { name, args };
    return { data: { url: 'https://buy.stripe.com/test_123' }, error: null };
  });
  await ui.handlers.submit({ preventDefault() {} });
  assert.equal(invocation.name, 'crea-link-generale');
  assert.equal(invocation.args.body.codice, 'club');
  assert.equal(invocation.args.body.titolo, 'Jahresbeitrag');
  assert.equal(invocation.args.body.centesimi, 5000);
  assert.equal(ui.elements['stripe-link-url'].value, 'https://buy.stripe.com/test_123');
  assert.equal(ui.resultClasses.has('hidden'), false);
});

test('sign-out discards an in-flight link response', async () => {
  let finish;
  const ui = setup(() => new Promise(resolve => { finish = resolve; }));
  const pending = ui.handlers.submit({ preventDefault() {} });
  ui.admin.clear();
  finish({ data: { url: 'https://buy.stripe.com/test_123' }, error: null });
  await pending;
  assert.equal(ui.elements['stripe-link-url'].value, '');
  assert.equal(ui.resultClasses.has('hidden'), true);
});

test('warns when Stripe reports the sandbox account is not charge-enabled', async () => {
  const ui = setup(async () => ({
    data: { url: 'https://buy.stripe.com/test_123', charges_enabled: false },
    error: null
  }));
  await ui.handlers.submit({ preventDefault() {} });
  assert.equal(ui.resultClasses.has('hidden'), false);
  assert.match(ui.elements['stripe-link-status'].textContent, /nicht für Zahlungen freigeschaltet/);
});
