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

test('die Mannschaftsübersicht sammelt Spieler, Trainings und Kleinbus der richtigen Mannschaft', () => {
  const { teamOverview } = require('../sport.js');
  const data = { squadre: [{ id: 1, nome: 'U10' }, { id: 2, nome: 'U10 Gelb I' }], atleti: [], allenatori: [{ nome: 'T', squadre: [1] }], contenuti: [] };
  const booking = (titolo, date = '2027-02-05') => ({ mezzo_id: 9, titolo, data: date, inizio: '14:00', fine: '18:00' });
  const view = teamOverview({ data,
    roster: [{ nome: 'A', squadra_id: 1 }, { nome: 'B', squadra_id: 2, squadre_extra: [1] }, { nome: 'C', squadra_id: 2 }],
    plan: [{ squadra: 'u10', giorno: 1, inizio: '18:00' }, { squadra: 'U10 Gelb I', giorno: 2, inizio: '18:00' },
      { squadra: 'U10', giorno: 3, inizio: '18:00', data_fine: '2026-01-01' }],
    calendar: { mezzi: [{ id: 9, nome: 'Bus 1' }], prenotazioni: [booking('U10 Turnier'), booking('U10 Gelb I Spiel'),
      booking('U100'), booking('U10 alt', '2026-01-01')] } }, 1, '2027-01-01');
  assert.deepEqual(view.players.map(p => p.nome), ['A', 'B']);
  assert.equal(view.trainings.length, 1);
  assert.deepEqual(view.bus.map(b => [b.titolo, b.mezzo]), [['U10 Turnier', 'Bus 1']]);
});

test('Sektionsfarben sind fest und Initialen kurz', () => {
  const { sectionColor, initials } = require('../sport.js');
  const sections = [{ id: 7 }, { id: 3 }];
  assert.equal(sectionColor(sections, 3), sectionColor([{ id: 3 }], 3));
  assert.notEqual(sectionColor(sections, 3), sectionColor(sections, 7));
  assert.equal(sectionColor(sections, 99), '#8a7da3');
  assert.equal(initials('Anna Maria Muster'), 'AM');
  assert.equal(initials('Öz'), 'ÖZ');
  assert.equal(initials(''), '?');
});
