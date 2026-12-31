const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function openPage(file, search, client, hooks = {}) {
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
    URL: { createObjectURL() { hooks.downloaded = true; return 'blob:test'; }, revokeObjectURL() {} },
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
  assert.match(fs.readFileSync('certificato-mals.html', 'utf8'), /id="scadenza" type="date" required/);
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
  assert.equal(calls[0].args.p_scadenza, '2027-01-01');
  assert.equal(Buffer.from(calls[0].args.p_pdf_base64, 'base64').toString(), '%PDF-1.0');
  assert.equal(form.form.wasReset, true);
});

test('archive requests and downloads use the selected association', async () => {
  const calls = [];
  const client = {
    auth: {
      onAuthStateChange() {},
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

test('archive shows expired, expiring and valid certificates using the supplied expiry date', async () => {
  const dateAtOffset = days => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + days);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  };
  const records = [-1, 0, 30, 31].map((days, index) => ({
    id: index + 1, atleta: 'Test', genitore: 'Test', email: 'test@example.test', scadenza: dateAtOffset(days)
  }));
  const client = {
    auth: {
      onAuthStateChange() {},
      async getSession() { return { data: { session: null } }; },
      async signInWithPassword() { return { error: null }; }
    },
    rpc() { return { async range() { return { data: records, error: null }; } }; }
  };
  const archive = openPage('archivio-certificati.html', '?associazione=club', client);
  await archive.login.handlers.submit({ preventDefault() {} });
  assert.deepEqual(archive.rows.children.map(row => row.children[3].textContent),
    ['Abgelaufen', 'Läuft bald ab', 'Läuft bald ab', 'Noch nicht abgelaufen']);
});

test('an unauthorized archive response is shown as an error', async () => {
  const client = {
    auth: {
      onAuthStateChange() {},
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

test('signing out discards an archive response that is still in flight', async () => {
  let onAuthChange;
  let finishRequest;
  const client = {
    auth: {
      onAuthStateChange(callback) { onAuthChange = callback; },
      async getSession() { return { data: { session: null } }; },
      async signInWithPassword() { return { error: null }; }
    },
    rpc() {
      return { range() { return new Promise(resolve => { finishRequest = resolve; }); } };
    }
  };
  const archive = openPage('archivio-certificati.html', '?associazione=asv-mals', client);
  const pending = archive.login.handlers.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  onAuthChange('SIGNED_OUT');
  finishRequest({ data: [{ id: 1, atleta: 'Test' }], error: null });
  await pending;
  assert.equal(archive.rows.children.length, 0);
});

test('refreshing the archive does not cancel an in-flight download', async () => {
  let finishDownload;
  const record = { id: 1, atleta: 'Test', genitore: 'Test', email: 'test@example.test', scadenza: '2027-01-01' };
  const client = {
    auth: {
      onAuthStateChange() {},
      async getSession() { return { data: { session: null } }; },
      async signInWithPassword() { return { error: null }; }
    },
    rpc(name) {
      if (name === 'elenco_certificati_associazione') {
        return { async range() { return { data: [record], error: null }; } };
      }
      return new Promise(resolve => { finishDownload = resolve; });
    }
  };
  const hooks = {};
  const archive = openPage('archivio-certificati.html', '?associazione=asv-mals', client, hooks);
  await archive.login.handlers.submit({ preventDefault() {} });
  const download = archive.rows.children[0].children[4].children[0].click();
  await archive.refresh.handlers.click();
  finishDownload({ data: Buffer.from('%PDF-1.0').toString('base64'), error: null });
  await download;
  assert.equal(hooks.downloaded, true);
});

function openDashboard(search, client) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      const classes = new Set(id === 'app-content' ? ['hidden'] : []);
      elements.set(id, {
        value: '', textContent: '', src: '', href: '', className: '', innerHTML: '',
        children: [], controls: [{ disabled: false }],
        appendChild(child) { this.children.push(child); },
        querySelectorAll() { return this.controls; },
        classList: {
          add(name) { classes.add(name); },
          remove(name) { classes.delete(name); },
          toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
          contains(name) { return classes.has(name); }
        }
      });
    }
    return elements.get(id);
  }
  let clientOptions;
  const handlers = {};
  const context = {
    document: {
      getElementById: element,
      createElement: () => element(Symbol()),
      querySelectorAll: () => []
    },
    location: {
      href: `https://example.test/athledo/dashboard${search}`,
      assign(value) { this.destination = value; },
      reload() { this.reloaded = true; }
    },
    URL,
    console: { error() {} },
    alert() {},
    addEventListener(type, handler) { handlers[type] = handler; },
    fetch() { assert.fail('demo sections must not call local APIs'); },
    supabase: { createClient(url, key, options) { clientOptions = options; return client; } }
  };
  context.window = context;
  vm.createContext(context);
  const html = fs.readFileSync('index.html', 'utf8');
  const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).find(Boolean);
  vm.runInContext(script, context);
  return { context, element, clientOptions, handlers };
}

test('dashboard initialization opens the archive and keeps demo API forms disabled', async () => {
  const client = {
    auth: {
      onAuthStateChange() {},
      async getSession() { return { data: { session: {} }, error: null }; }
    },
    rpc() { return { async range() { return { data: [], error: null }; } }; }
  };
  const dashboard = openDashboard('?associazione=spg-obervinschgau', client);
  await dashboard.handlers.DOMContentLoaded();
  assert.equal(dashboard.element('app-content').classList.contains('hidden'), false);
  assert.equal(dashboard.element('facility-form').controls[0].disabled, true);
});

test('dashboard has no association picker and requires an association-specific link', async () => {
  const client = {
    auth: { async getSession() { return { data: { session: {} }, error: null }; } },
    rpc() { assert.fail('must not authorize without an association code'); }
  };
  const dashboard = openDashboard('', client);
  const html = fs.readFileSync('index.html', 'utf8');
  assert.doesNotMatch(html, /id="login-club"/);
  assert.equal(await vm.runInContext('checkAccess()', dashboard.context), false);
  assert.match(dashboard.element('login-message').textContent, /Zugangslink/);
});

test('WhatsApp schedule preview follows the German interface language', () => {
  const dashboard = openDashboard('', {});
  let preview;
  const real = { window: {} };
  vm.createContext(real);
  vm.runInContext(fs.readFileSync('whatsapp-preview.js', 'utf8'), real);
  dashboard.context.AthledoWhatsAppPreview = { planMessage: real.window.AthledoWhatsAppPreview.planMessage, show(data) { preview = data.message; } };
  dashboard.context.weeklyPlan = { entries: () => [{ giorno: 1, inizio: '17:00', fine: '18:00', squadra: 'U10', struttura: 'Halle' }] };
  dashboard.context.generateWhatsAppPreview();
  assert.match(preview, /Montag/);
  assert.match(preview, /17:00–18:00 U10 · Halle/);
  assert.match(preview, /Bitte die angegebenen Zeiten einhalten/);
  assert.doesNotMatch(preview, /Lunedì|Si prega di rispettare/);
});

test('dashboard authorizes the selected association and embeds its archive', async () => {
  const calls = [];
  const client = {
    auth: { async getSession() { return { data: { session: {} }, error: null }; } },
    rpc(name, args) {
      calls.push({ name, args });
      return { async range(start, end) {
        assert.equal(start, 0);
        assert.equal(end, 0);
        return { data: [], error: null };
      } };
    }
  };
  const dashboard = openDashboard('?associazione=spg-obervinschgau', client);
  assert.equal(dashboard.clientOptions.auth.storageKey, 'athledo-certificati-auth');
  assert.equal(await vm.runInContext('checkAccess()', dashboard.context), true);
  assert.equal(calls[0].name, 'elenco_certificati_associazione');
  assert.equal(calls[0].args.p_codice, 'spg-obervinschgau');
  assert.equal(dashboard.element('app-content').classList.contains('hidden'), false);
  assert.equal(dashboard.element('certificates-frame').src,
    'https://example.test/athledo/archivio-certificati.html?associazione=spg-obervinschgau');
  assert.equal(dashboard.element('parent-link').href,
    'https://example.test/athledo/certificato-mals.html?associazione=spg-obervinschgau');
  dashboard.context.switchTab('athletes');
  assert.equal(dashboard.element('demo-notice').classList.contains('hidden'), false);
  dashboard.context.switchTab('certificates');
  assert.equal(dashboard.element('demo-notice').classList.contains('hidden'), true);
});

test('dashboard does not show content when the selected association denies access', async () => {
  const client = {
    auth: { async getSession() { return { data: { session: {} }, error: null }; } },
    rpc() { return { async range() { return { error: new Error('Accesso non autorizzato') }; } }; }
  };
  const dashboard = openDashboard('?associazione=asv-mals', client);
  assert.equal(await vm.runInContext('checkAccess()', dashboard.context), false);
  assert.equal(dashboard.element('app-content').classList.contains('hidden'), true);
  assert.equal(dashboard.element('certificates-frame').src, '');
  assert.match(dashboard.element('login-message').textContent, /nicht berechtigt/);
});

test('changing the selection during authorization cannot change the authorized association', async () => {
  let finishRequest;
  const client = {
    auth: { async getSession() { return { data: { session: {} }, error: null }; } },
    rpc() { return { range() { return new Promise(resolve => { finishRequest = resolve; }); } }; }
  };
  const dashboard = openDashboard('?associazione=spg-obervinschgau', client);
  const pending = vm.runInContext('checkAccess()', dashboard.context);
  await new Promise(resolve => setImmediate(resolve));
  dashboard.context.location.href = 'https://example.test/athledo/dashboard?associazione=asv-mals';
  finishRequest({ data: [], error: null });
  assert.equal(await pending, true);
  assert.equal(dashboard.element('tenant-label').textContent, 'spg-obervinschgau');
  assert.match(dashboard.element('certificates-frame').src, /associazione=spg-obervinschgau$/);
});

test('dashboard sign-in carries the selected association to the authorization check', async () => {
  let credentials;
  const client = {
    auth: {
      async signInWithPassword(value) { credentials = value; return { error: null }; }
    }
  };
  const dashboard = openDashboard('?associazione=spg-obervinschgau', client);
  dashboard.element('login-email').value = 'admin@example.test';
  dashboard.element('login-password').value = 'test-password';
  await dashboard.context.handleLogin();
  assert.equal(credentials.email, 'admin@example.test');
  assert.equal(dashboard.element('login-password').value, '');
  assert.equal(dashboard.context.location.destination,
    'https://example.test/athledo/dashboard?associazione=spg-obervinschgau');
});

function parentClient(portal, calls = []) {
  return {
    auth: {
      onAuthStateChange() {},
      async getSession() { return { data: { session: null } }; },
      async signInWithPassword() { return { error: null }; },
      async signUp() { return { data: { session: null }, error: null }; }
    },
    async rpc(name, args) {
      calls.push({ name, args });
      return { data: name === 'portale_genitore' ? portal : null, error: null };
    }
  };
}

test('parent portal links without a valid association cannot log in', async () => {
  for (const search of ['', '?associazione=Invalid!']) {
    const page = openPage('famiglie.html', search, parentClient({}));
    assert.equal(page['login-button'].disabled, true);
    await page.login.handlers.submit({ preventDefault() {} });
    assert.match(page.message.textContent, /Vereinslink ist ungültig/);
  }
});

test('parent portal loads children and team content for the association', async () => {
  const calls = [];
  const portal = {
    figli: [{ id: 1, nome: 'Test Kind', squadra: 'U17' }],
    richieste: [{ nome: 'Anderes Kind', stato: 'pending' }],
    contenuti: [{ id: 5, tipo: 'match', titolo: 'Heimspiel', descrizione: '', inizio: '2027-01-10T15:00:00Z',
      luogo: 'Mals', risultato: '', squadra: 'U17', convocati: ['Test Kind'] }]
  };
  const page = openPage('famiglie.html', '?associazione=spg-obervinschgau', parentClient(portal, calls));
  await page.login.handlers.submit({ preventDefault() {} });
  assert.equal(calls[0].name, 'portale_genitore');
  assert.equal(calls[0].args.p_codice, 'spg-obervinschgau');
  assert.equal(page.children.children.length, 1);
  assert.equal(page.children.children[0].textContent, 'Test Kind (U17)');
  assert.match(page.requests.children[0].textContent, /Anderes Kind: in Prüfung/);
  assert.equal(page.contents.children.length, 1);
});

test('parent portal sends a child request and reloads', async () => {
  const calls = [];
  const page = openPage('famiglie.html', '?associazione=spg-obervinschgau',
    parentClient({ figli: [], richieste: [], contenuti: [] }, calls));
  page['child-name'].value = '  Neues Kind ';
  await page['request-form'].handlers.submit({ preventDefault() {} });
  assert.equal(calls[0].name, 'portale_richiesta_figlio');
  assert.equal(calls[0].args.p_codice, 'spg-obervinschgau');
  assert.equal(calls[0].args.p_nome, 'Neues Kind');
  assert.equal(calls[1].name, 'portale_genitore');
});

test('parent registration asks for e-mail confirmation when no session is returned', async () => {
  const page = openPage('famiglie.html', '?associazione=spg-obervinschgau', parentClient({}));
  await page['register-button'].click();
  assert.match(page.message.textContent, /bestätigen/);
});

test('installable app files exist and the pages load them', () => {
  for (const file of ['sw.js', 'pwa.js', 'icon-192.png', 'icon-512.png']) {
    assert.ok(fs.existsSync(file), file + ' is missing');
  }
  for (const page of ['famiglie.html', 'index.html']) {
    assert.match(fs.readFileSync(page, 'utf8'), /<script src="pwa\.js"><\/script>/);
  }
  const redirects = fs.readFileSync('_redirects', 'utf8');
  for (const file of ['sw.js', 'pwa.js', 'icon-192.png', 'icon-512.png']) {
    assert.ok(redirects.includes('/athledo/' + file + ' /' + file), file + ' is not routed on Cloudflare');
  }
});

test('pwa.js builds a manifest scoped to the current page and registers the service worker', () => {
  const head = [];
  const registered = [];
  let manifestText;
  const context = {
    window: {
      location: { href: 'https://example.test/athledo/famiglie?associazione=spg-obervinschgau#x' },
      matchMedia: () => ({ matches: false }),
      addEventListener() {}
    },
    document: {
      head: { append: el => head.push(el) },
      body: { append() {} },
      createElement: () => ({ style: {}, append() {}, addEventListener() {} })
    },
    navigator: {
      userAgent: 'Mozilla/5.0 (Linux; Android 14)',
      serviceWorker: { register: async url => { registered.push(url); } }
    },
    URL: class extends URL { static createObjectURL(blob) { manifestText = blob.text(); return 'blob:test'; } },
    Blob, JSON, Object, console
  };
  vm.runInNewContext(fs.readFileSync('pwa.js', 'utf8'), context);
  assert.deepEqual(registered, ['https://example.test/athledo/sw.js']);
  assert.equal(head.find(el => el.rel === 'manifest').href, 'blob:test');
  return manifestText.then(text => {
    const manifest = JSON.parse(text);
    assert.equal(manifest.start_url, 'https://example.test/athledo/famiglie?associazione=spg-obervinschgau');
    assert.equal(manifest.scope, 'https://example.test/athledo/');
    assert.equal(manifest.icons[0].src, 'https://example.test/athledo/icon-192.png');
  });
});
