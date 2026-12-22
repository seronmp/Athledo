const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { stats, T } = require('../sport.js');

test('statistics count attendance and only matches already played', () => {
  const data = {
    atleti: [{ id: 1, nome: 'A', squadra_id: 7 }],
    allenamenti: [{ squadra_id: 7, presenze: { 1: 'presente' } }, { squadra_id: 7, presenze: { 1: 'assente' } },
      { squadra_id: 8, presenze: {} }],
    contenuti: [{ squadra_id: 7, tipo: 'match', inizio: '2026-11-01T10:00:00Z', convocati: [1] },
      { squadra_id: 7, tipo: 'match', inizio: '2027-03-01T10:00:00Z', convocati: [1] }]
  };
  assert.deepEqual(stats(data, 7, new Date('2026-12-22')), { allenamenti: 2, partite: 1,
    atleti: [{ nome: 'A', presente: 1, assente: 1, giustificato: 0, convocazioni: 1 }] });
});

test('Italian and German labels are complete and the page is routed', () => {
  assert.deepEqual(Object.keys(T.it).sort(), Object.keys(T.de).sort());
  assert.match(fs.readFileSync('_redirects', 'utf8'), /\/athledo\/sport\.js \/sport\.js/);
});
