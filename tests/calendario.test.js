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

test('Wochenansicht zeigt nur die belegten Stunden mit etwas Rand', () => {
  const { hourRange } = require('../calendario.js');
  assert.deepEqual(hourRange([]), [7, 22]);
  assert.deepEqual(hourRange([{ inizio: '16:00', fine: '17:30' }, { inizio: '19:30', fine: '21:15' }]), [15, 23]);
});

test('Mannschaftsfarbe bleibt gleich und unterscheidet die Teams im Plan', () => {
  const { teamColor } = require('../calendario.js');
  const plan = [{ squadra: 'U9' }, { squadra: 'U10' }, { squadra: 'C-Jugend' }];
  assert.equal(teamColor('U9', plan), teamColor(' u9 ', plan));
  assert.equal(new Set(plan.map(p => teamColor(p.squadra, plan))).size, 3);
});
