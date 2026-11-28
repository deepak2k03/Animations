/**
 * Minimal, dependency-free DOM & SVG stub for headless Node verification of UI components.
 */

class StubClassList {
  constructor(el) {
    this.el = el;
    this.set = new Set();
  }
  syncFromString(str) {
    this.set = new Set(String(str || '').split(/\s+/).filter(Boolean));
  }
  add(...tokens) {
    for (const t of tokens) this.set.add(t);
    this.el._className = [...this.set].join(' ');
  }
  remove(...tokens) {
    for (const t of tokens) this.set.delete(t);
    this.el._className = [...this.set].join(' ');
  }
  toggle(token, force) {
    if (force === true) this.set.add(token);
    else if (force === false) this.set.delete(token);
    else if (this.set.has(token)) this.set.delete(token);
    else this.set.add(token);
    this.el._className = [...this.set].join(' ');
    return this.set.has(token);
  }
  contains(token) {
    return this.set.has(token);
  }
}

class StubTextNode {
  constructor(text, ownerDocument) {
    this.nodeType = 3;
    this.textContent = String(text);
    this.parentNode = null;
    this.ownerDocument = ownerDocument;
  }
}

class StubElement {
  constructor(tagName, namespaceURI, ownerDocument) {
    this.nodeType = 1;
    this.tagName = String(tagName).toUpperCase();
    this.namespaceURI = namespaceURI || null;
    this.ownerDocument = ownerDocument;
    this.children = [];
    this.attributes = new Map();
    this.style = {
      _props: new Map(),
      setProperty(k, v) { this._props.set(k, String(v)); },
      getPropertyValue(k) { return this._props.get(k) || ''; }
    };
    this.listeners = new Map();
    this.parentNode = null;
    this.hidden = false;
    this.disabled = false;
    this.value = '';
    this.min = '';
    this.max = '';
    this._className = '';
    this.classList = new StubClassList(this);
    this.dataset = new Proxy({}, {
      set: (target, prop, val) => {
        target[prop] = String(val);
        const attr = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
        this.attributes.set(attr, String(val));
        return true;
      },
      deleteProperty: (target, prop) => {
        delete target[prop];
        const attr = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
        this.attributes.delete(attr);
        return true;
      }
    });
  }

  get className() {
    return this._className;
  }
  set className(val) {
    this._className = String(val || '');
    this.classList.syncFromString(this._className);
    this.attributes.set('class', this._className);
  }

  get firstChild() {
    return this.children[0] || null;
  }

  get textContent() {
    if (this.children.length === 0) return this._text || '';
    return this.children.map((c) => c.textContent).join('');
  }
  set textContent(val) {
    this.children = [];
    this._text = String(val ?? '');
  }

  appendChild(child) {
    if (!child) return child;
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  insertBefore(child, ref) {
    if (!ref) return this.appendChild(child);
    const idx = this.children.indexOf(ref);
    if (idx === -1) return this.appendChild(child);
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.splice(idx, 0, child);
    return child;
  }

  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }

  setAttribute(name, value) {
    const str = String(value);
    this.attributes.set(name, str);
    if (name === 'class') {
      this._className = str;
      this.classList.syncFromString(str);
    } else if (name === 'hidden') {
      this.hidden = true;
    } else if (name.startsWith('data-')) {
      const camel = name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      this.dataset[camel] = str;
    }
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
    if (name === 'hidden') this.hidden = false;
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }

  removeEventListener(type, fn) {
    this.listeners.get(type)?.delete(fn);
  }

  dispatchEvent(event) {
    const evt = event || { type: '' };
    if (!evt.target) evt.target = this;
    if (typeof evt.preventDefault !== 'function') {
      evt.defaultPrevented = false;
      evt.preventDefault = () => { evt.defaultPrevented = true; };
    }
    const set = this.listeners.get(evt.type);
    if (set) {
      for (const fn of [...set]) fn(evt);
    }
    return !evt.defaultPrevented;
  }

  querySelector(selector) {
    if (selector.startsWith('#')) {
      const id = selector.slice(1);
      return this.findFirst((el) => el.getAttribute('id') === id || el.id === id);
    }
    const tagUpper = selector.toUpperCase();
    return this.findFirst((el) => el.tagName === tagUpper);
  }

  querySelectorAll(selector) {
    const results = [];
    const visit = (node) => {
      for (const child of node.children || []) {
        if (child.nodeType === 1) {
          if (selector.startsWith('.') && child.classList.contains(selector.slice(1))) {
            results.push(child);
          } else if (child.tagName === selector.toUpperCase()) {
            results.push(child);
          }
          visit(child);
        }
      }
    };
    visit(this);
    return results;
  }

  findFirst(predicate) {
    for (const child of this.children || []) {
      if (child.nodeType === 1) {
        if (predicate(child)) return child;
        const deeper = child.findFirst(predicate);
        if (deeper) return deeper;
      }
    }
    return null;
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, width: 60, height: 40, right: 60, bottom: 40 };
  }
}

export function createDomStub() {
  const doc = {
    documentElement: null,
    body: null,
    listeners: new Map(),
    createElement(tag) {
      return new StubElement(tag, null, doc);
    },
    createElementNS(ns, tag) {
      return new StubElement(tag, ns, doc);
    },
    createTextNode(text) {
      return new StubTextNode(text, doc);
    },
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      this.listeners.get(type)?.delete(fn);
    },
    dispatchEvent(evt) {
      const set = this.listeners.get(evt.type);
      if (set) {
        for (const fn of [...set]) fn(evt);
      }
    }
  };
  doc.documentElement = new StubElement('html', null, doc);
  doc.body = new StubElement('body', null, doc);
  return doc;
}
