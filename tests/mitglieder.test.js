const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv, buildRows } = require('../mitglieder.js');

test('reads Excel CSV with semicolon, BOM, quotes and CRLF', () => {
  const rows = buildRows(parseCsv('\uFEFFName;Mannschaft;E-Mail\r\n"Müller; Max";U10;Papa@Example.test\r\n\r\nAnna;U12;\r\n'));
  assert.deepEqual(rows, [
    { nome: 'Müller; Max', squadra: 'U10', email: 'papa@example.test', ok: true },
    { nome: 'Anna', squadra: 'U12', email: '', ok: true }
  ]);
});

test('joins first and last name columns in German and Italian', () => {
  assert.equal(buildRows(parseCsv('Vorname,Nachname,Team\nMax,Muster,U10'))[0].nome, 'Max Muster');
  assert.equal(buildRows(parseCsv('Cognome;Nome;Squadra\nRossi;Luca;U10'))[0].nome, 'Luca Rossi');
});

test('flags broken rows and rejects a file without the needed columns', () => {
  const rows = buildRows(parseCsv('Name;Mannschaft;Email\n;U10;\nMax;;\nMax;U10;keine-mail'));
  assert.deepEqual(rows.map(r => r.ok), [false, false, false]);
  assert.equal(buildRows(parseCsv('Name;E-Mail\nMax;a@b.it')), null);
});
