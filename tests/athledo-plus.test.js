const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('Plus layout initializes, navigates and switches languages', async () => {
  const elements = new Map();
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag;
      this.children = [];
      this.dataset = {};
      this.attributes = {};
      this.className = '';
      this.style = {};
      this.value = '';
      this.classList = {
        add: (...names) => names.forEach(name => this.updateClass(name, true)),
        remove: (...names) => names.forEach(name => this.updateClass(name, false)),
        toggle: (name, force) => this.updateClass(name, force ?? !this.classList.contains(name)),
        contains: name => this.className.split(/\s+/).includes(name)
      };
    }
    set id(value) { this._id = value; elements.set(value, this); }
    get id() { return this._id; }
    updateClass(name, enabled) {
      const classes = new Set(this.className.split(/\s+/).filter(Boolean));
      if (enabled) classes.add(name); else classes.delete(name);
      this.className = [...classes].join(' ');
    }
    append(...children) { this.children.push(...children); }
    appendChild(child) { this.append(child); }
    prepend(...children) { this.children.unshift(...children); }
    replaceChildren(...children) { this.children = children; }
    setAttribute(name, value) { this.attributes[name] = value; }
    getAttribute(name) {
      if (name === 'data-i18n') return this.dataset.i18n;
      if (name === 'data-i18n-placeholder') return this.dataset.i18nPlaceholder;
      return this.attributes[name];
    }
    toggleAttribute(name, force) {
      if (force) this.attributes[name] = ''; else delete this.attributes[name];
    }
    querySelectorAll(selector) {
      const descendants = this.children.flatMap(child =>
        child instanceof Element ? [child, ...child.querySelectorAll('*')] : []);
      if (selector === '*') return descendants;
      if (selector === 'button') return descendants.filter(el => el.tagName === 'button');
      if (selector === '[data-i18n]') return descendants.filter(el => el.dataset.i18n);
      if (selector === '[data-i18n-placeholder]') return descendants.filter(el => el.dataset.i18nPlaceholder);
      return [];
    }
  }
  const element = id => {
    if (!elements.has(id)) { const el = new Element(); el.id = id; }
    return elements.get(id);
  };
  const main = new Element('main');
  const nav = new Element('nav');
  const body = new Element('body');
  body.append(nav, main);
  const context = {
    document: {
      head: new Element('head'),
      body,
      createElement: tag => new Element(tag),
      getElementById: element,
      querySelector: selector => selector === '#app-content main' ? main : nav,
      querySelectorAll: selector => body.querySelectorAll(selector)
    },
    location: { href: 'https://example.test/index-plus.html' },
    URL,
    console: { error() {} },
    alert() {},
    addEventListener() {}
  };
  context.window = context;
  const paymentClient = {};
  context.supabase = { createClient: () => paymentClient };
  vm.createContext(context);
  const html = fs.readFileSync('index-plus.html', 'utf8');
  const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).find(Boolean);
  vm.runInContext(script, context);
  vm.runInContext(fs.readFileSync('athledo-plus.js', 'utf8'), context);

  assert.equal(element('section-home').classList.contains('hidden'), false);
  assert.equal(element('section-certificates').classList.contains('hidden'), true);
  assert.equal(element('tab-home').children[0], 'Start');
  assert.equal(element('tab-home').attributes['aria-current'], 'page');
  assert.ok(context.document.head.children.some(el => el.tagName === 'style' && el.textContent.includes('.ap-hero')));
  const actions = element('section-home').querySelectorAll('button').filter(button => button.dataset.action);
  assert.deepEqual(actions.map(button => button.dataset.action), ['coaches', 'board', 'certificates']);
  actions[1].onclick();
  assert.equal(element('section-board').classList.contains('hidden'), false);
  context.switchTab('home');

  context.setLanguage('it');
  assert.equal(element('tab-board').textContent, 'Bacheca');
  assert.equal(element('section-board').children[1].children[1].attributes.placeholder, 'Titolo');
  const postForm = element('section-board').children[1];
  const template = postForm.children.find(child => child.tagName === 'select' && child.children.length === 9);
  template.value = '1';
  template.onchange();
  const [title, text] = postForm.inputs;
  assert.equal(title.value, 'Erinnerung zur Anmeldung');
  assert.match(text.value, /https:\/\/example\.test\/famiglie\.html/);
  assert.equal(actions[2].children[1].textContent, 'Certificati medici');
  actions[2].onclick();
  assert.equal(element('section-certificates').classList.contains('hidden'), false);
  context.switchTab('certificates');
  assert.equal(element('section-board').classList.contains('hidden'), true);
  assert.equal(element('section-certificates').classList.contains('hidden'), false);
  context.switchTab('payment-links');
  assert.equal(element('section-payment-links').classList.contains('hidden'), false);
  context.switchTab('home');
  assert.equal(element('section-payment-links').classList.contains('hidden'), true);
});

test('both dashboards use the persistent payment module for treasury instead of demo actions', () => {
  for (const file of ['index.html', 'index-plus.html']) {
    const html = fs.readFileSync(file, 'utf8');
    assert.match(html, /id="section-treasury" class="hidden space-y-6"><\/div>/);
    assert.match(html, /AthledoPagamenti\.mount\(document\.getElementById\('section-treasury'\)/);
    assert.doesNotMatch(html, /onclick="markAsPaid\(this\)"/);
    assert.doesNotMatch(html, /ap_treasury_demo/);
  }
});

test('Plus dashboard checks the authenticated association administrator', async () => {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      const classes = new Set(id === 'app-content' ? ['hidden'] : []);
      elements.set(id, {
        value: '', textContent: '', src: '', href: '',
        classList: {
          add: value => classes.add(value),
          remove: value => classes.delete(value),
          contains: value => classes.has(value)
        }
      });
    }
    return elements.get(id);
  }
  let allowed = false;
  const paymentMounts = [];
  const client = {
    auth: { getSession: async () => ({ data: { session: {} }, error: null }) },
    rpc: () => ({ range: async () => ({ error: allowed ? null : new Error('denied') }) })
  };
  const context = {
    window: {
      supabase: { createClient: () => client },
      AthledoStripeLinks: { mount: () => ({ clear() {} }) },
      AthledoPagamenti: {
        mount: (container, options) => {
          paymentMounts.push({ container, options });
          return { reload() {} };
        }
      },
      addEventListener() {}
    },
    document: { getElementById: element },
    location: { href: 'https://example.test/index-plus.html?associazione=club' },
    URL,
    console: { error() {} }
  };
  vm.createContext(context);
  const html = fs.readFileSync('index-plus.html', 'utf8');
  const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).find(Boolean);
  vm.runInContext(script, context);

  assert.equal(await vm.runInContext('checkAccess()', context), false);
  assert.equal(element('app-content').classList.contains('hidden'), true);
  assert.ok(element('login-message').textContent);
  allowed = true;
  assert.equal(await vm.runInContext('checkAccess()', context), true);
  assert.equal(element('app-content').classList.contains('hidden'), false);
  assert.equal(paymentMounts.length, 1);
  assert.equal(paymentMounts[0].container, element('section-treasury'));
  assert.equal(paymentMounts[0].options.code, 'club');
});

test('the board form takes over news written in Trainer & Sektionen', async () => {
  const source = fs.readFileSync('athledo-plus.js', 'utf8');
  assert.match(source, /rpc\('sport_gestione', \{ p_codice: code, p_azione: 'elenco'/);
  assert.match(source, /if \(tab === 'board'\) loadPublished\(\)/);
});
