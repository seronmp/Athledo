const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { certificateStatus } = require('../scheda-figlio.js');

test('certificate status distinguishes expired, expiring and valid', () => {
  const status = scadenza => certificateStatus({ scadenza }, '2026-12-22');
  assert.match(status('2026-12-21'), /Abgelaufen am 21\.12\.2026/);
  assert.match(status('2027-01-21'), /bald/);
  assert.match(status('2027-01-22'), /Gültig/);
  assert.match(certificateStatus(null, '2026-12-22'), /kein Attest/);
});

test('parent page loads the child record script and it is routed', () => {
  assert.match(fs.readFileSync('famiglie.html', 'utf8'), /<script src="scheda-figlio\.js">/);
  assert.match(fs.readFileSync('_redirects', 'utf8'), /\/athledo\/scheda-figlio\.js \/scheda-figlio\.js/);
});
