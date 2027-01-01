const test = require('node:test');
const assert = require('node:assert/strict');
const { parseAmount, summary, csv } = require('../cassa.js');

test('Beträge in deutscher und englischer Schreibweise', () => {
  assert.equal(parseAmount('12'), 1200);
  assert.equal(parseAmount('12,5'), 1250);
  assert.equal(parseAmount('1.234,56 €'), 123456);
  assert.equal(parseAmount('1.234'), 123400);
  assert.equal(parseAmount('1234.56'), 123456);
  assert.equal(parseAmount('-20,00'), -2000);
  for (const bad of ['', 'abc', '1,234.5', '12,345']) assert.equal(parseAmount(bad), null, bad);
});

const rows = [
  { id: 1, data: '2027-01-02', tipo: 'uscita', importo_centesimi: 3000, conto: 'banca', categoria: 'Material', descrizione: '=Bälle', sezione_id: 7 },
  { id: 2, data: '2027-01-02', tipo: 'entrata', importo_centesimi: 900, conto: 'contanti', categoria: '', descrizione: 'Fest', annullato: true },
  { id: 3, data: '2027-01-02', tipo: 'giroconto', importo_centesimi: 500, conto: 'contanti', categoria: '', descrizione: 'Einzahlung' },
  { dovuta_id: 4, data: '2027-01-01', tipo: 'entrata', importo_centesimi: 5000, conto: 'banca', categoria: 'Mitgliedsbeiträge', descrizione: 'Beitrag · Kind' }
];

test('Übersicht zählt keine Stornos und Umbuchungen', () => {
  const { total, categories, sections } = summary(rows, 'de');
  assert.deepEqual(total, { entrata: 5000, uscita: 3000 });
  assert.deepEqual([...categories.keys()].sort(), ['Material', 'Mitgliedsbeiträge']);
  assert.equal(sections.get(7).uscita, 3000);
});

test('CSV: Ausgaben negativ, Formeln entschärft, Stornos fehlen', () => {
  const text = csv(rows, [{ id: 7, nome: 'Tennis' }], 'de');
  assert.ok(text.includes('"-30,00"') && text.includes('"\'=Bälle"') && text.includes('"Tennis"'));
  assert.ok(!text.includes('Fest'));
});
