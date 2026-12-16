const test = require('node:test');
const assert = require('node:assert/strict');
const { buildContentPayload, buildFieldPayload, render, suggestAthlete, escapeHtml } = require('../gestione.js');

const base = { squadra_id: '3', tipo: 'match', titolo: ' Heimspiel ', descrizione: '', inizio: '2026-12-20T15:00', luogo: 'Mals', risultato: '2:1', convocati: ['5', '7'] };

test('payload for a match keeps call-ups and converts types', () => {
  const dati = buildContentPayload(base);
  assert.equal(dati.squadra_id, 3);
  assert.equal(dati.titolo, 'Heimspiel');
  assert.deepEqual(dati.convocati, [5, 7]);
  assert.match(dati.inizio, /^\d{4}-\d{2}-\d{2}T.*Z$/);
});

test('payload drops fields that do not apply to the type', () => {
  const dati = buildContentPayload({ ...base, tipo: 'message', id: '9' });
  assert.equal(dati.inizio, '');
  assert.equal(dati.luogo, '');
  assert.equal(dati.risultato, '');
  assert.deepEqual(dati.convocati, []);
  assert.equal(dati.id, 9);
});

test('payload rejects invalid input', () => {
  assert.equal(buildContentPayload({ ...base, titolo: '  ' }), null);
  assert.equal(buildContentPayload({ ...base, titolo: 'x'.repeat(201) }), null);
  assert.equal(buildContentPayload({ ...base, tipo: 'other' }), null);
  assert.equal(buildContentPayload({ ...base, squadra_id: '' }), null);
  assert.equal(buildContentPayload({ ...base, inizio: '' }), null);
  assert.equal(buildContentPayload({ ...base, risultato: 'x'.repeat(101) }), null);
});

test('request is matched to the athlete with the same name', () => {
  const athletes = [{ id: 1, nome: 'Anna Rossi' }, { id: 2, nome: 'Luca Hofer' }];
  assert.equal(suggestAthlete({ nome: ' luca hofer ' }, athletes), 2);
  assert.equal(suggestAthlete({ nome: 'Unbekannt' }, athletes), '');
});

test('rendering escapes user supplied text', () => {
  const html = render({
    squadre: [{ id: 1, nome: '<b>U17</b>' }],
    atleti: [{ id: 1, nome: '"><img src=x onerror=alert(1)>', squadra_id: 1 }],
    richieste: [{ id: 4, nome: '<script>x</script>', email: 'a@b.c' }],
    contenuti: [{ id: 2, squadra_id: 1, tipo: 'message', titolo: '<i>t</i>', descrizione: '', inizio: null, luogo: '', risultato: '', convocati: [] }]
  }, 'de', null);
  assert.ok(!html.includes('<script>x'));
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<b>U17'));
  assert.ok(html.includes(escapeHtml('<script>x</script>')));
});

test('rendering asks for a team first when none exists', () => {
  const html = render({ squadre: [], atleti: [], richieste: [], contenuti: [] }, 'it', null);
  assert.ok(html.includes('Crea prima una squadra.'));
  assert.ok(!html.includes('data-form="content"'));
});

test('field payload derives a safe key and rejects invalid input', () => {
  assert.deepEqual(buildFieldPayload({ nome_it: ' Maglia Ordinata ', nome_de: 'Trikot bestellt', tipo: 'checkbox' }),
    { chiave: 'maglia_ordinata', nome_it: 'Maglia Ordinata', nome_de: 'Trikot bestellt', tipo: 'checkbox' });
  assert.equal(buildFieldPayload({ nome_it: '  ', tipo: 'text' }), null);
  assert.equal(buildFieldPayload({ nome_it: 'x', tipo: 'other' }), null);
});

test('athlete list shows custom fields next to each athlete and escapes them', () => {
  const html = render({
    squadre: [{ id: 1, nome: 'U17' }],
    atleti: [{ id: 5, nome: 'Anna', squadra_id: 1, campi: { trikot: true, note: '"><img src=x>' } }],
    campi: [
      { id: 1, chiave: 'trikot', nome_it: 'Maglia ordinata', nome_de: 'Trikot bestellt', tipo: 'checkbox' },
      { id: 2, chiave: 'note', nome_it: 'Note', nome_de: '', tipo: 'text' }
    ],
    richieste: [], contenuti: []
  }, 'de', null);
  assert.match(html, /data-field="trikot" data-athlete="5" data-type="checkbox" checked/);
  assert.ok(html.includes('Trikot bestellt'));
  assert.ok(!html.includes('<img'));
});
