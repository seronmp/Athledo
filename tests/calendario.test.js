const test = require('node:test');
const assert = require('node:assert/strict');
const { lanes, runsOn } = require('../calendario.js');

test('overlapping entries are placed side by side', () => {
  const result = lanes([
    { inizio: '17:00', fine: '18:30' }, { inizio: '18:00', fine: '19:00' }, { inizio: '19:00', fine: '20:00' }
  ]);
  assert.deepEqual(result.map(e => [e.lane, e.lanes]), [[0, 2], [1, 2], [0, 1]]);
});

test('weekly trainings only appear inside their period, both days included', () => {
  const entry = { data_inizio: '2027-01-04', data_fine: '2027-02-28' };
  assert.deepEqual(['2027-01-03', '2027-01-04', '2027-02-28', '2027-03-01'].map(d => runsOn(entry, d)), [false, true, true, false]);
  assert.equal(runsOn({}, '2027-03-01'), true);
});
