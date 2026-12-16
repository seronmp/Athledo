const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('edited WhatsApp text is encoded into the destination without HTML interpolation', () => {
  const elements = new Map();
  class Element {
    constructor() { this.children = []; this.handlers = {}; }
    set id(value) { elements.set(value, this); }
    appendChild(child) { this.children.push(child); }
    replaceChildren(...children) { this.children = children; }
    addEventListener(type, fn) { this.handlers[type] = fn; }
  }
  const context = {
    document: { getElementById: id => elements.get(id), createElement: () => new Element() },
    window: {}, encodeURIComponent
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('whatsapp-preview.js', 'utf8'), context);
  const container = new Element();
  context.window.AthledoWhatsAppPreview.show({ container, message: 'Training', title: 'Vorschau', send: 'Senden' });
  const [, input, link] = container.children[0].children;
  input.value = '<img src=x> & Hallo';
  input.handlers.input();
  assert.equal(link.href, 'https://wa.me/?text=' + encodeURIComponent(input.value));
  assert.equal(link.rel, 'noopener noreferrer');
});
