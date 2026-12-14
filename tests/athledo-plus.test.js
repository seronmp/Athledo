const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('Plus layout initializes, navigates and switches languages', () => {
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
        add: name => this.updateClass(name, true),
        remove: name => this.updateClass(name, false),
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
    console,
    alert() {},
    addEventListener() {}
  };
  context.window = context;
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

  context.switchTab('events');
  assert.equal(element('section-events').classList.contains('hidden'), false);
  assert.equal(element('section-home').classList.contains('hidden'), true);
  context.setLanguage('it');
  assert.equal(element('tab-events').textContent, 'Appuntamenti');
  assert.equal(element('section-events').children[0].children[1].attributes.placeholder, 'Titolo');
  context.switchTab('certificates');
  assert.equal(element('section-events').classList.contains('hidden'), true);
  assert.equal(element('section-certificates').classList.contains('hidden'), false);
});
