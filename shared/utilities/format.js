/**
 * Deterministic display formatting helpers for values, variables, and labels.
 */

/**
 * Format an arbitrary JS value concisely for educational variable panels and cell labels.
 * @param {unknown} value
 * @returns {string}
 */
export function formatValue(value) {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return 'NaN';
    if (value === Infinity) return '∞';
    if (value === -Infinity) return '-∞';
    return Object.is(value, -0) ? '0' : String(value);
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => formatValue(item)).join(', ')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value).map(([k, v]) => `${k}: ${formatValue(v)}`);
    return `{${entries.join(', ')}}`;
  }
  return String(value);
}

/**
 * Format a compact value suitable inside an array cell or graph node (strings unquoted).
 * @param {unknown} value
 * @returns {string}
 */
export function formatCellValue(value) {
  if (value === null) return '∅';
  if (value === undefined) return '—';
  if (typeof value === 'number') {
    if (value === Infinity) return '∞';
    if (value === -Infinity) return '-∞';
    return Object.is(value, -0) ? '0' : String(value);
  }
  if (typeof value === 'string') return value;
  return formatValue(value);
}

/**
 * Truncate text safely to maxLength with an ellipsis.
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
export function truncateText(text, maxLength = 24) {
  const str = String(text ?? '');
  if (maxLength < 1 || str.length <= maxLength) return str;
  if (maxLength === 1) return '…';
  return `${str.slice(0, maxLength - 1)}…`;
}

/**
 * Compare two values deeply for equality (plain primitives, arrays, plain objects).
 * Used for detecting changed watched variables between steps.
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
export function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (!deepEqual(a[key], b[key])) return false;
  }
  return true;
}
