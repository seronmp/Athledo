const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function openPage(file, search, client) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        value: '', files: [], textContent: '', disabled: false, children: [], handlers: {},
        classList: { add() {}, remove() {}, toggle() {} },
        addEventListener(type, handler) { this.handlers[type] = handler; },
        appendChild(child) { this.children.push(child); },
        replaceChildren() { this.children = []; },
        reset() { this.wasReset = true; },
        click() { return this.handlers.click?.(); }
      });
    }
    return elements.get(id);
  }
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) element(match[1]);
  const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).find(Boolean);
  vm.runInNewContext(script, {
    document: { getElementById: element, createElement: () => element(Symbol()) },
    window: { location: { search }, supabase: { createClient: () => client } },
    URLSearchParams, Uint8Array, String, Date, Blob,
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} },
    setTimeout, console: { error() {} },
    btoa: value => Buffer.from(value, 'binary').toString('base64'),
    atob: value => Buffer.from(value, 'base64').toString('binary')
  });
  return Object.fromEntries(elements);
}

test('links without a valid association cannot submit or log in', async () => {
  const client = { rpc() { assert.fail('unexpected RPC'); } };
  for (const search of ['', '?associazione=Invalid!']) {
    const form = openPage('certificato-mals.html', search, client);
    assert.equal(form.submit.disabled, true);
    await form.form.handlers.submit({ preventDefault() {} });
    assert.match(form.message.textContent, /Vereinslink ist ungültig/);

    const archive = openPage('archivio-certificati.html', search, client);
    assert.equal(archive['login-button'].disabled, true);
    await archive.login.handlers.submit({ preventDefault() {} });
    assert.match(archive.message.textContent, /Vereinslink ist ungültig/);
  }
});

test('submission sends the association code with the PDF', async () => {
  const calls = [];
  const form = openPage('certificato-mals.html', '?associazione=spg-obervinschgau', {
    async rpc(name, args) { calls.push({ name, args }); return { error: null }; }
  });
  form.atleta.value = 'Test';
  form.genitore.value = 'Eltern';
  form.email.value = 'test@example.test';
  form.scadenza.value = '2027-01-01';
  form.pdf.files = [{ name: 'test.pdf', size: 8, async arrayBuffer() { return Buffer.from('%PDF-1.0'); } }];
  await form.form.handlers.submit({ preventDefault() {} });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, 'invia_certificato_associazione');
  assert.equal(calls[0].args.p_codice, 'spg-obervinschgau');
  assert.equal(Buffer.from(calls[0].args.p_pdf_base64, 'base64').toString(), '%PDF-1.0');
  assert.equal(form.form.wasReset, true);
});

test('archive requests and downloads use the selected association', async () => {
  const calls = [];
  const client = {
    auth: {
      async getSession() { return { data: { session: null } }; },
      async signInWithPassword() { return { error: null }; }
    },
    rpc(name, args) {
      calls.push({ name, args });
      if (name === 'elenco_certificati_associazione') {
        return { async range() { return { data: [{ id: 7, atleta: 'Test', genitore: 'Eltern', email: 'test@example.test', scadenza: '2027-01-01' }], error: null }; } };
      }
      return Promise.resolve({ data: Buffer.from('%PDF-1.0').toString('base64'), error: null });
    }
  };
  const archive = openPage('archivio-certificati.html', '?associazione=spg-obervinschgau', client);
  await archive.login.handlers.submit({ preventDefault() {} });
  assert.equal(calls[0].name, 'elenco_certificati_associazione');
  assert.equal(calls[0].args.p_codice, 'spg-obervinschgau');
  await archive.rows.children[0].children[4].children[0].click();
  assert.equal(calls[1].name, 'scarica_certificato_associazione');
  assert.equal(calls[1].args.p_codice, 'spg-obervinschgau');
  assert.equal(calls[1].args.p_id, 7);
});

test('an unauthorized archive response is shown as an error', async () => {
  const client = {
    auth: {
      async getSession() { return { data: { session: null } }; },
      async signInWithPassword() { return { error: null }; }
    },
    rpc() { return { async range() { return { error: new Error('Accesso non autorizzato') }; } }; }
  };
  const archive = openPage('archivio-certificati.html', '?associazione=asv-mals', client);
  await archive.login.handlers.submit({ preventDefault() {} });
  assert.equal(archive.rows.children.length, 0);
  assert.match(archive.message.textContent, /nicht berechtigt/);
});
