const test = require('node:test');
const assert = require('node:assert/strict');
const { parseEuro, buildFeePayload, buildPaidCsv, exportPaidTransactions, render } = require('../pagamenti.js');

test('euro amounts are parsed to cents', () => {
  assert.equal(parseEuro('50'), 5000);
  assert.equal(parseEuro('12,5'), 1250);
  assert.equal(parseEuro(' 12.05 '), 1205);
  assert.equal(parseEuro('1'), 100);
});

test('invalid amounts are rejected', () => {
  for (const value of ['', '0,99', 'abc', '-5', '12,345', '10000,01', '1.234,50', '5 €']) {
    assert.equal(parseEuro(value), null, value);
  }
});

test('fee payload is validated and normalised', () => {
  const ok = buildFeePayload({ titolo: ' Beitrag ', importo: '50,00', squadra_id: '2', scadenza: '2027-01-31' });
  assert.deepEqual(ok, { titolo: 'Beitrag', importo_centesimi: 5000, squadra_id: 2, scadenza: '2027-01-31' });
  assert.equal(buildFeePayload({ titolo: '', importo: '50', squadra_id: '2' }), null);
  assert.equal(buildFeePayload({ titolo: 'x', importo: '0', squadra_id: '2' }), null);
  assert.equal(buildFeePayload({ titolo: 'x', importo: '50', squadra_id: '' }), null);
  assert.equal(buildFeePayload({ titolo: 'x', importo: '50', squadra_id: '2', scadenza: '31.01.2027' }), null);
});

test('rendering escapes text and only offers manual marking for open dues', () => {
  const html = render({
    collegato: true, attivo: true,
    quote: [{ id: 1, titolo: '<img src=x>', importo_centesimi: 5000, scadenza: null, dovute: [
      { id: 1, atleta: '<b>Anna</b>', stato: 'open', metodo: null },
      { id: 2, atleta: 'Berta', stato: 'paid', metodo: 'stripe' }
    ] }]
  }, [{ id: 1, nome: 'U17' }], 'de');
  assert.ok(!html.includes('<img') && !html.includes('<b>Anna'));
  assert.equal(html.split('data-action="mark-paid"').length - 1, 1);
  assert.equal(html.split('data-action="export-paid"').length - 1, 1);
  assert.ok(!html.includes('data-action="connect"'), 'active account needs no connect button');
});

test('manual payment marking persists through the administrator RPC and reloads the paid state', async t => {
  const oldConfirm = globalThis.confirm;
  globalThis.confirm = () => true;
  t.after(() => {
    if (oldConfirm === undefined) delete globalThis.confirm;
    else globalThis.confirm = oldConfirm;
  });
  const listeners = {};
  const container = {
    addEventListener: (name, handler) => { listeners[name] = handler; },
    querySelector: () => ({ textContent: '' })
  };
  const calls = [];
  const client = {
    rpc: async (name, args) => {
      calls.push([name, args]);
      if (name === 'pagamenti_amministratore' && args.p_azione === 'segna_pagato') {
        return { data: { ok: true }, error: null };
      }
      if (name === 'pagamenti_amministratore') {
        return { data: { collegato: false, attivo: false, quote: [{
          id: 1, titolo: 'Beitrag', importo_centesimi: 5000,
          dovute: [{ id: 9, atleta: 'Anna', stato: 'paid', metodo: 'manual' }]
        }] }, error: null };
      }
      return { data: { squadre: [], atleti: [] }, error: null };
    }
  };
  const { mount } = require('../pagamenti.js');
  mount(container, { client, code: 'my-club', getLang: () => 'de' });
  const button = {
    dataset: { action: 'mark-paid' },
    closest: () => ({ dataset: { due: '9' } })
  };
  await listeners.click({ target: { closest: () => button } });
  assert.ok(calls.some(([name, args]) =>
    name === 'pagamenti_amministratore' && args.p_azione === 'segna_pagato' && args.p_dati.id === 9));
  assert.doesNotMatch(container.innerHTML, /data-action="mark-paid"/);
  assert.match(container.innerHTML, /Anna/);
});

test('rendering of a missing Stripe account offers to connect', () => {
  const html = render({ collegato: false, attivo: false, quote: [] }, [], 'it');
  assert.ok(html.includes('data-action="connect"'));
  assert.ok(html.includes('Crea prima una squadra con atleti'));
});

test('CSV exports paid fees and link payments, deduplicates sessions and neutralizes spreadsheet formulas', () => {
  const csv = buildPaidCsv([{
    titolo: '=HYPERLINK("https://example.test")', importo_centesimi: 12345,
    dovute: [
      { id: 1, atleta: 'A; "B"', stato: 'paid', metodo: 'stripe', pagato_il: '2026-01-01', stripe_session_id: 'cs_duplicate' },
      { id: 2, atleta: 'Unpaid', stato: 'open' },
      { id: 3, atleta: '+Danger', stato: 'paid', metodo: 'manual', pagato_il: '2026-01-02', stripe_session_id: null }
    ]
  }], [
    { id: 'cs_duplicate', payment_link: 'plink_1', amount_total: 12345, currency: 'eur', created: 1 },
    { id: 'cs_link', payment_link: 'plink_1', amount_total: 2500, currency: 'eur', created: 1, customer_name: '@person', customer_email: 'user@example.test' },
    { id: 'cs_yen', payment_link: 'plink_2', amount_total: 2500, currency: 'jpy', created: 1 }
  ]);
  assert.ok(csv.startsWith('\ufeff"Quelle";'));
  assert.match(csv, /"A; ""B"""/);
  assert.match(csv, /"'=HYPERLINK\(""https:\/\/example.test""\)"/);
  assert.match(csv, /"'\+Danger"/);
  assert.match(csv, /"'@person"/);
  assert.match(csv, /"123,45";"12345";"EUR"/);
  assert.match(csv, /"cs_link"/);
  assert.match(csv, /"";"2500";"JPY"/);
  assert.doesNotMatch(csv, /"cs_duplicate"|"Unpaid"/);
  assert.throws(() => buildPaidCsv([{ titolo: 'x', importo_centesimi: 100, dovute: [{ stato: 'paid' }] }], []), /schema/);
});

test('export downloads only when both sources and the authenticated session succeed', async t => {
  let downloaded = '';
  let blob;
  t.mock.method(URL, 'createObjectURL', value => { blob = value; return 'blob:test'; });
  t.mock.method(URL, 'revokeObjectURL', () => {});
  const originalDocument = globalThis.document;
  globalThis.document = { createElement: () => ({ click() { downloaded = this.download; } }) };
  t.after(() => { globalThis.document = originalDocument; });
  let user = 'admin';
  let stripeError = null;
  const calls = [];
  const client = {
    auth: { getSession: async () => ({ data: { session: user && { user: { id: user } } } }) },
    rpc: async (name, args) => { calls.push([name, args]); return { data: { quote: [] }, error: null }; },
    functions: { invoke: async (name, args) => {
      calls.push([name, args]);
      return { data: { payments: [] }, error: stripeError };
    } }
  };
  await exportPaidTransactions(client, 'my-club');
  assert.equal(downloaded, 'zahlungen-my-club.csv');
  assert.match(await blob.text(), /Quelle/);
  assert.equal(calls[0][1].p_codice, 'my-club');
  assert.equal(calls[1][1].body.codice, 'my-club');
  downloaded = '';
  stripeError = new Error('Stripe unavailable');
  await assert.rejects(exportPaidTransactions(client, 'my-club'), /Stripe unavailable/);
  assert.equal(downloaded, '');
  stripeError = null;
  client.functions.invoke = async () => { user = null; return { data: { payments: [] } }; };
  await assert.rejects(exportPaidTransactions(client, 'my-club'), /Authentication changed/);
  assert.equal(downloaded, '');
});

test('only Stripe payment links are accepted for parents', () => {
  const { parsePayLink } = require('../pagamenti.js');
  assert.equal(parsePayLink(' https://buy.stripe.com/test_abc123 '), 'https://buy.stripe.com/test_abc123');
  assert.equal(parsePayLink(''), '');
  assert.equal(parsePayLink('https://buy.stripe.com.evil.example/x'), null);
  assert.equal(parsePayLink('javascript:alert(1)'), null);
  const html = render({ quote: [{ id: 1, titolo: 'U10', importo_centesimi: 15000, link: 'https://buy.stripe.com/x', dovute: [] }] }, [], 'de');
  assert.ok(html.includes('value="https://buy.stripe.com/x"'));
});

test('a season fee carries the team to move to after payment', () => {
  const payload = buildFeePayload({ titolo: 'U11', importo: '50', squadra_id: '1', squadra_dopo_id: '2' });
  assert.equal(payload.squadra_dopo_id, 2);
});
