/**
 * Safe DOM and SVG element creation utilities.
 * Never uses innerHTML for untrusted text; safe under both Browser and test DOM stubs.
 */

export const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Append mixed child values (strings, numbers, Nodes, nested arrays, null/false) safely.
 * @param {Node} parent
 * @param {unknown} children
 * @param {Document} doc
 */
function appendChildren(parent, children, doc) {
  if (children === null || children === undefined || children === false) {
    return;
  }
  if (Array.isArray(children)) {
    for (const child of children) {
      appendChildren(parent, child, doc);
    }
    return;
  }
  if (typeof children === 'string' || typeof children === 'number') {
    parent.appendChild(doc.createTextNode(String(children)));
    return;
  }
  parent.appendChild(children);
}

/**
 * Apply attribute/property bag cleanly to an HTML or SVG element.
 * @param {Element} node
 * @param {Record<string, unknown>} props
 * @param {boolean} isSvg
 */
function applyProps(node, props, isSvg) {
  if (!props) return;
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;

    if (key === 'className' || key === 'class') {
      if (isSvg) {
        node.setAttribute('class', String(value));
      } else {
        node.className = String(value);
      }
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(node.style, value);
    } else if (key === 'dataset' && typeof value === 'object') {
      for (const [dataKey, dataVal] of Object.entries(value)) {
        if (dataVal !== undefined && dataVal !== null) {
          node.dataset[dataKey] = String(dataVal);
        }
      }
    } else if (key === 'textContent') {
      node.textContent = String(value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      const eventName = key.slice(2).toLowerCase();
      node.addEventListener(eventName, value);
    } else if (value === true) {
      node.setAttribute(key, '');
    } else if (key in node && !isSvg && !key.startsWith('aria-') && !key.startsWith('data-') && key !== 'for') {
      node[key] = value;
    } else {
      node.setAttribute(key, String(value));
    }
  }
}

/**
 * Create an HTML element with optional props and children.
 * @param {string} tag
 * @param {Record<string, unknown>} [props]
 * @param {unknown} [children]
 * @param {Document} [doc]
 * @returns {HTMLElement}
 */
export function el(tag, props = null, children = null, doc = globalThis.document) {
  const node = doc.createElement(tag);
  applyProps(node, props, false);
  appendChildren(node, children, doc);
  return node;
}

/**
 * Create an SVG element safely in the SVG namespace.
 * @param {string} tag
 * @param {Record<string, unknown>} [props]
 * @param {unknown} [children]
 * @param {Document} [doc]
 * @returns {SVGElement}
 */
export function svgEl(tag, props = null, children = null, doc = globalThis.document) {
  const node = doc.createElementNS(SVG_NS, tag);
  applyProps(node, props, true);
  appendChildren(node, children, doc);
  return node;
}

/**
 * Remove all child nodes from an element.
 * @param {Element} node
 */
export function clearElement(node) {
  if (!node) return;
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

/**
 * Clamp a number inclusively between min and max.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  if (min > max) {
    throw new RangeError(`clamp min (${min}) cannot exceed max (${max})`);
  }
  return Math.min(max, Math.max(min, value));
}

/**
 * Deep clone plain data safely (uses structuredClone when available).
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function deepClone(value) {
  if (typeof globalThis.structuredClone === 'function') {
    return globalThis.structuredClone(value);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return /** @type {T} */ (value.map((item) => deepClone(item)));
  }
  const copy = {};
  for (const [k, v] of Object.entries(value)) {
    copy[k] = deepClone(v);
  }
  return /** @type {T} */ (copy);
}
