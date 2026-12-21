// A small runtime for the interactive pieces of the site.
//
// Each piece is a template (HTML with {{ value }} holes, <sc-for> loops and
// <sc-if> conditions) plus a class that extends DCLogic and returns the values
// for the template from renderVals(). Calling setState() re-renders, and the
// result is patched into the page so focus and hover are kept.

export class DCLogic {
  constructor(props) {
    this.props = props || {};
    this.state = {};
  }
  setState(patch) {
    const next = typeof patch === 'function' ? patch(this.state) : patch;
    this.state = Object.assign({}, this.state, next);
    if (this._schedule) this._schedule();
  }
}

const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
// onChange in a template means "as the value changes", so it listens to input events.
const EVENTS = ['click', 'input', 'keydown', 'submit', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel'];

function lookup(expr, scope) {
  if (expr === 'true') return true;
  if (expr === 'false') return false;
  let v = scope;
  for (const key of expr.split('.')) {
    if (v == null) return undefined;
    v = v[key];
  }
  return v;
}

function fill(text, scope) {
  return text.replace(HOLE, (_, expr) => {
    const v = lookup(expr, scope);
    return v == null || v === false ? '' : String(v);
  });
}

function build(node, scope, out) {
  if (node.nodeType === Node.TEXT_NODE) {
    out.appendChild(document.createTextNode(fill(node.data, scope)));
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const tag = node.localName;
  if (tag === 'helmet') return;
  if (tag === 'sc-for') {
    const list = lookup(node.getAttribute('list').replace(HOLE, '$1').trim(), scope) || [];
    const as = node.getAttribute('as');
    for (const item of list) {
      const inner = Object.create(scope);
      inner[as] = item;
      for (const child of node.childNodes) build(child, inner, out);
    }
    return;
  }
  if (tag === 'sc-if') {
    if (lookup(node.getAttribute('value').replace(HOLE, '$1').trim(), scope)) {
      for (const child of node.childNodes) build(child, scope, out);
    }
    return;
  }
  const el = document.createElementNS(node.namespaceURI, node.nodeName.toLowerCase() === tag ? tag : node.nodeName);
  for (const attr of node.attributes) {
    const name = attr.name;
    if (name.startsWith('hint-')) continue;
    const whole = attr.value.match(/^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/);
    // ref="{{ fn }}": fn gets the element once, and owns everything inside it.
    if (name === 'ref' && whole) {
      const fn = lookup(whole[1], scope);
      if (typeof fn === 'function') el._ref = fn;
      continue;
    }
    if (name.startsWith('on') && whole) {
      const fn = lookup(whole[1], scope);
      if (typeof fn === 'function') (el._dc || (el._dc = {}))[name.slice(2).toLowerCase()] = fn;
      continue;
    }
    if (whole) {
      const v = lookup(whole[1], scope);
      // aria-pressed and friends need the word "true" or "false", not a bare attribute.
      if (typeof v === 'boolean' && name.startsWith('aria-')) { el.setAttribute(name, String(v)); continue; }
      if (v === false || v == null) continue;
      el.setAttribute(name, v === true ? '' : String(v));
    } else {
      el.setAttribute(name, fill(attr.value, scope));
    }
  }
  for (const child of node.childNodes) build(child, scope, el);
  out.appendChild(el);
}

function patch(from, to) {
  const a = Array.from(from.childNodes);
  const b = Array.from(to.childNodes);
  for (let i = 0; i < b.length; i++) {
    const want = b[i];
    const have = a[i];
    if (!have) {
      from.appendChild(want);
    } else if (have.nodeType !== want.nodeType || have.nodeName !== want.nodeName) {
      from.replaceChild(want, have);
    } else if (want.nodeType === Node.TEXT_NODE) {
      if (have.data !== want.data) have.data = want.data;
    } else {
      for (const attr of Array.from(have.attributes)) {
        if (!want.hasAttribute(attr.name)) have.removeAttribute(attr.name);
      }
      for (const attr of want.attributes) {
        if (have.getAttribute(attr.name) !== attr.value) have.setAttribute(attr.name, attr.value);
      }
      if ('value' in have && want.hasAttribute('value') && have.value !== want.getAttribute('value')) {
        have.value = want.getAttribute('value');
      }
      if (have.type === 'checkbox' && have.checked !== want.hasAttribute('checked')) {
        have.checked = want.hasAttribute('checked');
      }
      have._dc = want._dc;
      if (!have._ref || !want._ref) {
        have._ref = want._ref;
        have._refDone = false;
        patch(have, want);
      }
    }
  }
  for (let i = a.length - 1; i >= b.length; i--) from.removeChild(a[i]);
}

/** Mount a piece: `name` matches <template id="dc-NAME"> and <div data-dc="NAME">. */
export function mount(name, Component, props) {
  const template = document.getElementById('dc-' + name);
  document.querySelectorAll(`[data-dc="${name}"]`).forEach((root) => {
    const logic = new Component(props || {});
    let queued = false;
    const render = () => {
      queued = false;
      const next = document.createDocumentFragment();
      const scope = logic.renderVals();
      for (const child of template.content.childNodes) build(child, scope, next);
      patch(root, next);
      // scripts/prerender.mjs only wants the markup, not the live parts.
      if (globalThis.__PRERENDER__) return;
      for (const el of root.querySelectorAll('*')) {
        if (el._ref && !el._refDone) {
          el._refDone = true;
          el._ref(el);
        }
      }
    };
    logic._schedule = () => {
      if (queued) return;
      queued = true;
      queueMicrotask(render);
    };
    for (const type of EVENTS) {
      root.addEventListener(type, (event) => {
        for (let n = event.target; n && n !== root; n = n.parentNode) {
          if (n.disabled) return;
          const fn = n._dc && (n._dc[type] || (type === 'input' && n._dc.change));
          if (fn) {
            fn(event);
            return;
          }
        }
      });
    }
    root.textContent = '';
    render();
    if (logic.componentDidMount && !globalThis.__PRERENDER__) logic.componentDidMount();
  });
}
