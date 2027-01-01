const test = require('node:test');
const assert = require('node:assert');
const { search } = require('../hilfe.js');

test('findet Themen auf Deutsch und Italienisch, auch ohne Umlaute', () => {
  assert.equal(search('index', 'uberweisung', 'de')[0].tab, 'tab-payments');
  assert.equal(search('index', 'pulmino', 'it')[0].tab, 'tab-fleet');
  assert.equal(search('famiglie', 'attest', 'de')[0].tab, 'tab-family');
  assert.deepEqual(search('index', 'xyz', 'de'), []);
  assert.ok(search('allenatori', '', 'it').length >= 3);
});
