const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, choose } = require('../partita.js');

test('winner comes from the home-away result', () => {
  assert.equal(parse('A – B', '3:1').vincitore, 'casa');
  assert.equal(parse('A – B', '0:2').vincitore, 'ospiti');
  assert.equal(parse('A – B', '1:1').vincitore, 'pari');
  assert.equal(parse('A – B', '').vincitore, null);
  assert.equal(parse('A – B', 'abgesagt').vincitore, null);
});

test('the latest match with a result is preselected', () => {
  const list = [{ id: 1, inizio: '2026-09-01', risultato: '1:0' }, { id: 2, inizio: '2026-10-01', risultato: '2:0' },
    { id: 3, inizio: '2027-03-01', risultato: '' }];
  assert.equal(choose(list, null).id, 2);
  assert.equal(choose(list, 3).id, 3);
  assert.equal(choose([], null), null);
});
