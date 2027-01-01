const test = require('node:test');
const assert = require('node:assert');
const { ALL, load, hiddenSelectors } = require('../moduli.js');

test('nur Beiträge blendet die anderen Bereiche aus, Mitglieder bleiben', () => {
  const hidden = hiddenSelectors(['quote']);
  assert.ok(hidden.includes('#tab-fleet') && hidden.includes('#tab-facilities'));
  assert.ok(!hidden.includes('#tab-payments') && !hidden.includes('#tab-athletes') && !hidden.includes('#tab-coaches'));
  assert.deepEqual(hiddenSelectors(ALL), []);
});

test('ohne moduli.sql bleibt alles aktiv', async () => {
  assert.deepEqual(await load({ rpc: async () => ({ error: new Error('fehlt') }) }, 'x'), ALL);
  assert.deepEqual(await load({ rpc: async () => ({ data: null }) }, 'x'), ALL);
  assert.deepEqual(await load({ rpc: async () => ({ data: ['quote'] }) }, 'x'), ['quote']);
});
