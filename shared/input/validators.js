/**
 * Pure, composable user-input validators returning { ok, value, warnings } or { ok, error, field }.
 * Never throw unhandled exceptions on malformed user input.
 */

export function ok(value, warnings = []) {
  return { ok: true, value, warnings };
}

export function fail(error, field = null) {
  return { ok: false, error, field };
}

/**
 * Parse and validate a number array from user text (supports "[10, 4, 7]", "10, 4, 7", "10 4 7")
 * or directly from a JS array.
 *
 * @param {string | number[]} raw
 * @param {object} [options]
 * @param {boolean} [options.allowEmpty=false]
 * @param {number} [options.minLength=1]
 * @param {number} [options.maxLength=24]
 * @param {number} [options.minValue=-999999]
 * @param {number} [options.maxValue=999999]
 * @param {boolean} [options.integerOnly=false]
 * @param {boolean} [options.allowDuplicates=true]
 * @param {'asc' | 'desc' | false} [options.requireSorted=false]
 * @param {string} [options.field='array']
 */
export function parseNumberArray(raw, options = {}) {
  const {
    allowEmpty = false,
    minLength = allowEmpty ? 0 : 1,
    maxLength = 24,
    minValue = -999999,
    maxValue = 999999,
    integerOnly = false,
    allowDuplicates = true,
    requireSorted = false,
    field = 'array'
  } = options;

  let tokens;
  if (Array.isArray(raw)) {
    tokens = raw;
  } else if (typeof raw === 'string') {
    let trimmed = raw.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      trimmed = trimmed.slice(1, -1).trim();
    } else if (trimmed.startsWith('[') || trimmed.endsWith(']')) {
      return fail('Unmatched bracket in array input. Use e.g. [10, 4, 7] or 10, 4, 7.', field);
    }

    if (trimmed.length === 0) {
      tokens = [];
    } else {
      tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
    }
  } else {
    return fail('Input must be a comma- or space-separated list of numbers.', field);
  }

  if (tokens.length === 0 && !allowEmpty) {
    return fail('Please enter at least one number.', field);
  }
  if (tokens.length < minLength) {
    return fail(`Please enter at least ${minLength} elements.`, field);
  }
  if (tokens.length > maxLength) {
    return fail(`Please enter at most ${maxLength} elements so the visualization stays legible.`, field);
  }

  const values = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const rawToken = tokens[i];
    const num = typeof rawToken === 'number' ? rawToken : Number(rawToken);
    if (typeof rawToken === 'string' && rawToken.trim() === '') {
      return fail(`Element ${i + 1} is empty.`, field);
    }
    if (!Number.isFinite(num)) {
      return fail(`Element ${i + 1} ("${String(rawToken)}") is not a valid finite number.`, field);
    }
    if (integerOnly && !Number.isInteger(num)) {
      return fail(`Element ${i + 1} (${num}) must be a whole integer.`, field);
    }
    if (num < minValue || num > maxValue) {
      return fail(`Element ${i + 1} (${num}) must be between ${minValue} and ${maxValue}.`, field);
    }
    values.push(Object.is(num, -0) ? 0 : num);
  }

  if (!allowDuplicates) {
    const seen = new Set();
    for (const val of values) {
      if (seen.has(val)) {
        return fail(`Duplicate value ${val} is not allowed here.`, field);
      }
      seen.add(val);
    }
  }

  if (requireSorted === 'asc') {
    for (let i = 1; i < values.length; i += 1) {
      if (values[i] < values[i - 1]) {
        return fail(
          `Array must be sorted in ascending order (${values[i - 1]} before ${values[i]} at index ${i}).`,
          field
        );
      }
    }
  } else if (requireSorted === 'desc') {
    for (let i = 1; i < values.length; i += 1) {
      if (values[i] > values[i - 1]) {
        return fail(
          `Array must be sorted in descending order (${values[i - 1]} before ${values[i]} at index ${i}).`,
          field
        );
      }
    }
  }

  return ok(values);
}

/**
 * Parse and validate a single number input.
 * @param {string | number} raw
 * @param {object} [options]
 */
export function parseSingleNumber(raw, options = {}) {
  const {
    label = 'Value',
    field = 'value',
    min = -999999,
    max = 999999,
    integerOnly = false
  } = options;

  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
    return fail(`${label} cannot be empty.`, field);
  }

  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num)) {
    return fail(`${label} ("${String(raw)}") must be a finite number.`, field);
  }
  if (integerOnly && !Number.isInteger(num)) {
    return fail(`${label} (${num}) must be a whole integer.`, field);
  }
  if (num < min || num > max) {
    return fail(`${label} (${num}) must be between ${min} and ${max}.`, field);
  }

  return ok(Object.is(num, -0) ? 0 : num);
}

/**
 * Parse comma- or whitespace-separated string tokens (e.g. for stack/queue/trie labels).
 * @param {string | string[]} raw
 * @param {object} [options]
 */
export function parseStringTokens(raw, options = {}) {
  const {
    allowEmpty = false,
    minLength = allowEmpty ? 0 : 1,
    maxLength = 20,
    maxTokenLength = 12,
    pattern = /^[a-zA-Z0-9_+-]+$/,
    field = 'tokens'
  } = options;

  let tokens;
  if (Array.isArray(raw)) {
    tokens = raw.map((t) => String(t).trim()).filter(Boolean);
  } else if (typeof raw === 'string') {
    let trimmed = raw.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      trimmed = trimmed.slice(1, -1).trim();
    }
    tokens = trimmed ? trimmed.split(/[\s,;]+/).filter(Boolean) : [];
  } else {
    return fail('Input must be a list of tokens.', field);
  }

  if (tokens.length === 0 && !allowEmpty) {
    return fail('Please enter at least one item.', field);
  }
  if (tokens.length < minLength) {
    return fail(`Please enter at least ${minLength} items.`, field);
  }
  if (tokens.length > maxLength) {
    return fail(`Please enter at most ${maxLength} items.`, field);
  }

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.length > maxTokenLength) {
      return fail(`Token "${token}" exceeds max length of ${maxTokenLength} characters.`, field);
    }
    if (pattern && !pattern.test(token)) {
      return fail(`Token "${token}" contains unsupported characters.`, field);
    }
  }

  return ok(tokens);
}

/**
 * Parse edge-list graph specifications:
 * Supports:
 * - "A-B, B-C, C-D" (undirected)
 * - "A->B, B->C" (directed)
 * - "A->B:4, B->C:7" (weighted)
 * - Isolated node: "E"
 *
 * @param {string} raw
 * @param {object} [options]
 */
export function parseGraphInput(raw, options = {}) {
  const {
    directed = false,
    weighted = false,
    allowEmpty = false,
    maxNodes = 16,
    maxEdges = 40,
    allowSelfLoops = false,
    allowNegativeWeights = false,
    field = 'graph'
  } = options;

  if (typeof raw !== 'string') {
    return fail('Graph input must be text such as "A-B, B-C" or "A->B:4".', field);
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return allowEmpty
      ? ok({ nodes: [], edges: [], directed, weighted })
      : fail('Please specify at least one node or edge (e.g. "A-B, B-C").', field);
  }

  const clauses = trimmed.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  const nodeSet = new Set();
  const edges = [];

  for (let i = 0; i < clauses.length; i += 1) {
    const clause = clauses[i];
    const edgeMatch = clause.match(/^([a-zA-Z0-9_]+)\s*(->|--|-)\s*([a-zA-Z0-9_]+)(?:\s*:\s*(-?\d+(?:\.\d+)?))?$/);
    if (edgeMatch) {
      const [, from, connector, to, weightStr] = edgeMatch;
      if (directed && connector !== '->') {
        return fail(`Edge "${clause}" must use "->" for directed graphs.`, field);
      }
      if (!directed && connector === '->') {
        return fail(`Edge "${clause}" uses "->", but this graph is undirected (use "-").`, field);
      }
      if (!allowSelfLoops && from === to) {
        return fail(`Self-loop "${clause}" is not allowed here.`, field);
      }

      let weight = 1;
      if (weightStr !== undefined) {
        weight = Number(weightStr);
        if (!Number.isFinite(weight)) {
          return fail(`Invalid weight in edge "${clause}".`, field);
        }
        if (!allowNegativeWeights && weight < 0) {
          return fail(`Negative weight (${weight}) in "${clause}" is not allowed.`, field);
        }
      } else if (weighted) {
        weight = 1;
      }

      nodeSet.add(from);
      nodeSet.add(to);
      edges.push({ from, to, weight });
    } else if (/^[a-zA-Z0-9_]+$/.test(clause)) {
      nodeSet.add(clause);
    } else {
      return fail(
        `Invalid graph entry "${clause}" at position ${i + 1}. Expected "U${directed ? '->' : '-'}V${weighted ? ':weight' : ''}" or node ID.`,
        field
      );
    }
  }

  if (nodeSet.size > maxNodes) {
    return fail(`Graph exceeds maximum of ${maxNodes} nodes (got ${nodeSet.size}).`, field);
  }
  if (edges.length > maxEdges) {
    return fail(`Graph exceeds maximum of ${maxEdges} edges (got ${edges.length}).`, field);
  }

  return ok({
    nodes: [...nodeSet],
    edges,
    directed,
    weighted
  });
}
