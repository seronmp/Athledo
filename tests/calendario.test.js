const test = require('node:test');
const assert = require('node:assert/strict');
const { lanes } = require('../calendario.js');

test('overlapping entries are placed side by side', () => {
  const result = lanes([
    { inizio: '17:00', fine: '18:30' }, { inizio: '18:00', fine: '19:00' }, { inizio: '19:00', fine: '20:00' }
  ]);
  assert.deepEqual(result.map(e => [e.lane, e.lanes]), [[0, 2], [1, 2], [0, 1]]);
});
