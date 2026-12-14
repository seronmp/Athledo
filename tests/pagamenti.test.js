const test = require('node:test');
const assert = require('node:assert/strict');
const { parseEuro, buildFeePayload, render } = require('../pagamenti.js');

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
  assert.ok(!html.includes('data-action="connect"'), 'active account needs no connect button');
});

test('rendering of a missing Stripe account offers to connect', () => {
  const html = render({ collegato: false, attivo: false, quote: [] }, [], 'it');
  assert.ok(html.includes('data-action="connect"'));
  assert.ok(html.includes('Crea prima una squadra con atleti'));
});
