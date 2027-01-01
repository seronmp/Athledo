const test = require('node:test');
const assert = require('node:assert/strict');
const { fit, safeLink, safeLogo } = require('../sponsor.js');

test('Nur https-Links und Rasterbilder werden angezeigt', () => {
  assert.equal(safeLink('https://example.com/a'), 'https://example.com/a');
  assert.equal(safeLink('javascript:alert(1)'), '');
  assert.equal(safeLink('http://example.com'), '');
  assert.equal(safeLogo('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(safeLogo('data:image/svg+xml;base64,AAAA'), '');
  assert.equal(safeLogo('https://example.com/logo.png'), '');
});

test('Logos werden eingepasst, nie vergrößert', () => {
  assert.deepEqual(fit(1000, 500), [360, 180]);
  assert.deepEqual(fit(2000, 200), [360, 36]);
  assert.deepEqual(fit(100, 50), [100, 50]);
});
