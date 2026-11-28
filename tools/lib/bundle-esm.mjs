import fs from 'node:fs';
import path from 'node:path';

/**
 * Lexer-aware zero-dependency ES Module & CSS bundler.
 * Compiles modular src/ + shared/ files into one self-contained inline <style> + <script>
 * that opens cleanly via file:// with zero external requests or CORS issues.
 */

const REGEX_PREV_KEYWORDS = new Set([
  'return', 'throw', 'case', 'delete', 'void', 'typeof', 'instanceof', 'in', 'of', 'new', 'else', 'await', 'yield'
]);

/**
 * Scan JS source and return top-level statements (at brace depth 0) cleanly skipping
 * comments, single/double strings, nested template literals, and regex literals.
 *
 * @param {string} code
 * @returns {Array<{ start: number, end: number, text: string }>}
 */
export function scanTopLevelStatements(code) {
  const n = code.length;
  const statements = [];
  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let stmtStart = 0;
  let i = 0;

  /** Stack of template literal brace depths so `${ { a: 1 } }` resumes template properly */
  const templateBraceStack = [];
  let lastSigChar = '';
  let lastWord = '';

  function pushStatement(endIdx) {
    const raw = code.slice(stmtStart, endIdx);
    if (raw.trim().length > 0) {
      statements.push({ start: stmtStart, end: endIdx, text: raw });
    }
    stmtStart = endIdx;
  }

  function skipString(quote) {
    i += 1;
    while (i < n) {
      const ch = code[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === quote) {
        i += 1;
        return;
      }
      i += 1;
    }
  }

  function skipRegex() {
    i += 1;
    let inClass = false;
    while (i < n) {
      const ch = code[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '[') {
        inClass = true;
      } else if (ch === ']') {
        inClass = false;
      } else if (ch === '/' && !inClass) {
        i += 1;
        while (i < n && /[a-z]/i.test(code[i])) i += 1;
        return;
      }
      i += 1;
    }
  }

  function scanTemplateText() {
    while (i < n) {
      const ch = code[i];
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '`') {
        i += 1;
        return false; // closed template
      }
      if (ch === '$' && code[i + 1] === '{') {
        templateBraceStack.push(braceDepth);
        braceDepth += 1;
        i += 2;
        return true; // entered expression
      }
      i += 1;
    }
    return false;
  }

  function canStartRegex() {
    if (REGEX_PREV_KEYWORDS.has(lastWord)) return true;
    return lastSigChar === '' || '(=,:;[!&|?{};+-*%^~<>!'.includes(lastSigChar);
  }

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];

    // Line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < n && code[i] !== '\n') i += 1;
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }

    if (ch === "'" || ch === '"') {
      skipString(ch);
      lastSigChar = ch;
      lastWord = '';
      if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0) {
        const stmtBody = splitLeadingTrivia(code.slice(stmtStart, i)).body;
        if (/^(?:import\b|export\s+(?:\*|\{[\s\S]*\})\s+from\b)/.test(stmtBody)) {
          let j = i;
          while (j < n && (code[j] === ' ' || code[j] === '\t')) j += 1;
          if (code[j] === ';') {
            i = j + 1;
            pushStatement(i);
            lastSigChar = ';';
          } else if (j >= n || code[j] === '\r' || code[j] === '\n') {
            i = j;
            pushStatement(i);
            lastSigChar = ';';
          }
        }
      }
      continue;
    }

    if (ch === '`') {
      i += 1;
      scanTemplateText();
      lastSigChar = '`';
      lastWord = '';
      continue;
    }

    if (ch === '/' && canStartRegex()) {
      skipRegex();
      lastSigChar = '/';
      lastWord = '';
      continue;
    }

    if (/[a-zA-Z_$]/.test(ch)) {
      const wStart = i;
      i += 1;
      while (i < n && /[a-zA-Z0-9_$]/.test(code[i])) i += 1;
      lastWord = code.slice(wStart, i);
      lastSigChar = lastWord[lastWord.length - 1];
      continue;
    }

    if (ch === '(') parenDepth += 1;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth += 1;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth += 1;
    else if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      if (templateBraceStack.length > 0 && templateBraceStack[templateBraceStack.length - 1] === braceDepth) {
        templateBraceStack.pop();
        i += 1;
        scanTemplateText();
        lastSigChar = '`';
        lastWord = '';
        continue;
      }
      if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0) {
        const previewBody = splitLeadingTrivia(code.slice(stmtStart, i + 1)).body;
        if (/^(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function\*?\b|class\b)/.test(previewBody)) {
          // Consume optional trailing semicolon after function/class declaration block
          let j = i + 1;
          while (j < n && (code[j] === ' ' || code[j] === '\t')) j += 1;
          if (code[j] === ';') i = j;
          pushStatement(i + 1);
          lastSigChar = ';';
          lastWord = '';
          i += 1;
          continue;
        }
      }
    } else if (ch === ';' && braceDepth === 0 && parenDepth === 0 && bracketDepth === 0) {
      pushStatement(i + 1);
      lastSigChar = ';';
      lastWord = '';
      i += 1;
      continue;
    }

    if (!/\s/.test(ch)) {
      lastSigChar = ch;
      if (!/[0-9.]/.test(ch)) lastWord = '';
    }
    i += 1;
  }

  if (stmtStart < n) {
    pushStatement(n);
  }
  return statements;
}

/**
 * Strip leading line/block comments and whitespace from a statement to inspect its directive keyword.
 * @param {string} stmtText
 */
function splitLeadingTrivia(stmtText) {
  let i = 0;
  const n = stmtText.length;
  while (i < n) {
    if (/\s/.test(stmtText[i])) {
      i += 1;
    } else if (stmtText[i] === '/' && stmtText[i + 1] === '/') {
      i += 2;
      while (i < n && stmtText[i] !== '\n') i += 1;
    } else if (stmtText[i] === '/' && stmtText[i + 1] === '*') {
      i += 2;
      while (i < n && !(stmtText[i] === '*' && stmtText[i + 1] === '/')) i += 1;
      i += 2;
    } else {
      break;
    }
  }
  return {
    leading: stmtText.slice(0, i),
    body: stmtText.slice(i).trim()
  };
}

function parseNamedBindings(listStr) {
  return listStr
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)\s+as\s+([a-zA-Z_$][a-zA-Z0-9_$]*)$/);
      return m ? { imported: m[1], local: m[2] } : { imported: part, local: part };
    });
}

function extractDeclaredNames(declTail) {
  const names = [];
  let depth = 0;
  let inStr = null;
  let current = '';

  function flushSegment(seg) {
    const clean = seg.trim();
    if (!clean) return;
    const eqIdx = clean.indexOf('=');
    const lhs = (eqIdx >= 0 ? clean.slice(0, eqIdx) : clean).trim();
    if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(lhs)) {
      names.push(lhs);
    } else if (lhs.startsWith('{') || lhs.startsWith('[')) {
      // Destructuring pattern: capture identifiers before ':' or '=' or standalone
      const stripped = lhs.replace(/[{}[\]]/g, ',');
      for (const piece of stripped.split(',')) {
        const p = piece.trim().replace(/^\.\.\./, '');
        if (!p) continue;
        const colonIdx = p.indexOf(':');
        const rhs = colonIdx >= 0 ? p.slice(colonIdx + 1).trim() : p;
        const target = rhs.split('=')[0].trim();
        if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(target)) {
          names.push(target);
        }
      }
    }
  }

  for (let i = 0; i < declTail.length; i += 1) {
    const ch = declTail[i];
    if (inStr) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === inStr) inStr = null;
      current += ch;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inStr = ch;
      current += ch;
      continue;
    }
    if ('({['.includes(ch)) depth += 1;
    else if (')}]'.includes(ch)) depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      flushSegment(current);
      current = '';
      continue;
    } else if (ch === ';' && depth === 0) {
      break;
    }
    current += ch;
  }
  flushSegment(current);
  return names;
}

/**
 * Transform a single ES module source string into a CommonJS-like factory body
 * and extract its static relative dependency specifiers.
 *
 * @param {string} code
 * @param {(specifier: string) => string} resolveSpecifier
 */
export function transformEsModule(code, resolveSpecifier) {
  const statements = scanTopLevelStatements(code);
  const deps = [];
  const outputChunks = [];
  let importCounter = 0;

  for (const stmt of statements) {
    const { leading, body } = splitLeadingTrivia(stmt.text);
    if (!body) {
      outputChunks.push(stmt.text);
      continue;
    }

    // 1. import ...
    if (/^import\b/.test(body) && !/^import\s*\(/.test(body) && !/^import\.meta\b/.test(body)) {
      const noSemi = body.replace(/;\s*$/, '');
      // Side-effect import: import './foo.js'
      let m = noSemi.match(/^import\s+(['"])([^'"]+)\1$/);
      if (m) {
        const depId = resolveSpecifier(m[2]);
        deps.push(depId);
        outputChunks.push(`${leading}__require(${JSON.stringify(depId)});\n`);
        continue;
      }

      // import clause from 'spec'
      m = noSemi.match(/^import\s+([\s\S]+?)\s+from\s+(['"])([^'"]+)\2$/);
      if (!m) {
        throw new SyntaxError(`Unsupported import syntax: ${body}`);
      }
      const clause = m[1].trim();
      const depId = resolveSpecifier(m[3]);
      deps.push(depId);
      const varRef = `__imp_${importCounter++}`;
      const lines = [`const ${varRef} = __require(${JSON.stringify(depId)});`];

      if (clause.startsWith('*')) {
        const nsMatch = clause.match(/^\*\s+as\s+([a-zA-Z_$][a-zA-Z0-9_$]*)$/);
        if (!nsMatch) throw new SyntaxError(`Invalid namespace import: ${body}`);
        lines.push(`const ${nsMatch[1]} = ${varRef};`);
      } else if (clause.startsWith('{')) {
        const inner = clause.slice(1, -1);
        for (const { imported, local } of parseNamedBindings(inner)) {
          lines.push(`const ${local} = ${varRef}[${JSON.stringify(imported)}];`);
        }
      } else {
        const commaIdx = clause.indexOf(',');
        if (commaIdx === -1) {
          lines.push(`const ${clause} = ${varRef}.default;`);
        } else {
          const defName = clause.slice(0, commaIdx).trim();
          const rest = clause.slice(commaIdx + 1).trim();
          lines.push(`const ${defName} = ${varRef}.default;`);
          if (rest.startsWith('*')) {
            const nsMatch = rest.match(/^\*\s+as\s+([a-zA-Z_$][a-zA-Z0-9_$]*)$/);
            lines.push(`const ${nsMatch[1]} = ${varRef};`);
          } else if (rest.startsWith('{')) {
            const inner = rest.slice(1, -1);
            for (const { imported, local } of parseNamedBindings(inner)) {
              lines.push(`const ${local} = ${varRef}[${JSON.stringify(imported)}];`);
            }
          }
        }
      }
      outputChunks.push(`${leading}${lines.join(' ')}\n`);
      continue;
    }

    // 2. export ...
    if (/^export\b/.test(body)) {
      // export * from './x.js' or export * as ns from './x.js'
      let m = body.match(/^export\s+\*\s+(?:as\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s+)?from\s+(['"])([^'"]+)\2\s*;?$/);
      if (m) {
        const alias = m[1];
        const depId = resolveSpecifier(m[3]);
        deps.push(depId);
        const varRef = `__imp_${importCounter++}`;
        if (alias) {
          outputChunks.push(`${leading}const ${varRef} = __require(${JSON.stringify(depId)}); exports[${JSON.stringify(alias)}] = ${varRef};\n`);
        } else {
          outputChunks.push(
            `${leading}const ${varRef} = __require(${JSON.stringify(depId)}); ` +
            `for (const __k of Object.keys(${varRef})) { if (__k !== 'default') exports[__k] = ${varRef}[__k]; }\n`
          );
        }
        continue;
      }

      // export { a, b as c } from './x.js'
      m = body.match(/^export\s+\{([\s\S]*?)\}\s+from\s+(['"])([^'"]+)\2\s*;?$/);
      if (m) {
        const depId = resolveSpecifier(m[3]);
        deps.push(depId);
        const varRef = `__imp_${importCounter++}`;
        const assigns = parseNamedBindings(m[1]).map(
          ({ imported, local }) => `exports[${JSON.stringify(local)}] = ${varRef}[${JSON.stringify(imported)}];`
        );
        outputChunks.push(`${leading}const ${varRef} = __require(${JSON.stringify(depId)}); ${assigns.join(' ')}\n`);
        continue;
      }

      // export { a, b as c };
      m = body.match(/^export\s+\{([\s\S]*?)\}\s*;?$/);
      if (m) {
        const assigns = parseNamedBindings(m[1]).map(
          ({ imported, local }) => `exports[${JSON.stringify(local)}] = ${imported};`
        );
        outputChunks.push(`${leading}${assigns.join(' ')}\n`);
        continue;
      }

      // export default ...
      if (/^export\s+default\b/.test(body)) {
        const rest = body.replace(/^export\s+default\s+/, '');
        const namedFnOrClass = rest.match(/^(?:async\s+)?(?:function\*?|class)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/);
        if (namedFnOrClass) {
          outputChunks.push(`${leading}${rest}\nexports.default = ${namedFnOrClass[1]};\n`);
        } else {
          const expr = rest.replace(/;\s*$/, '');
          outputChunks.push(`${leading}exports.default = (${expr});\n`);
        }
        continue;
      }

      // export [async] function[*]? name ... or export class name ...
      m = body.match(/^export\s+((?:async\s+)?function\*?|class)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/);
      if (m) {
        const stripped = body.replace(/^export\s+/, '');
        outputChunks.push(`${leading}${stripped}\nexports[${JSON.stringify(m[2])}] = ${m[2]};\n`);
        continue;
      }

      // export const/let/var ...
      m = body.match(/^export\s+(const|let|var)\s+([\s\S]+)$/);
      if (m) {
        const stripped = body.replace(/^export\s+/, '');
        const names = extractDeclaredNames(m[2]);
        const assigns = names.map((name) => `exports[${JSON.stringify(name)}] = ${name};`).join(' ');
        outputChunks.push(`${leading}${stripped}\n${assigns}\n`);
        continue;
      }

      throw new SyntaxError(`Unsupported export syntax: ${body}`);
    }

    outputChunks.push(stmt.text);
  }

  return {
    code: outputChunks.join(''),
    deps
  };
}

/**
 * Recursively bundle an ES module entrypoint and all relative imports into one self-contained IIFE script.
 *
 * @param {string} entryPath
 * @param {string} rootDir
 * @returns {{ script: string, files: string[] }}
 */
export function bundleJsEntry(entryPath, rootDir) {
  const absEntry = path.resolve(entryPath);
  const absRoot = path.resolve(rootDir);
  /** @type {Map<string, { id: string, code: string, deps: string[] }>} */
  const modules = new Map();
  const orderedIds = [];
  const visiting = new Set();

  function toModuleId(absFile) {
    return path.relative(absRoot, absFile).replace(/\\/g, '/');
  }

  function visit(absFile) {
    const normalized = path.resolve(absFile);
    if (modules.has(normalized)) return;
    if (visiting.has(normalized)) {
      throw new Error(`Circular ES module dependency detected involving ${toModuleId(normalized)}`);
    }
    if (!fs.existsSync(normalized)) {
      throw new Error(`Imported module not found: ${normalized}`);
    }

    visiting.add(normalized);
    const source = fs.readFileSync(normalized, 'utf8');
    const id = toModuleId(normalized);

    const depAbsPaths = [];
    const transformed = transformEsModule(source, (specifier) => {
      if (!specifier.startsWith('.')) {
        throw new Error(`External bare import "${specifier}" is forbidden in standalone animations (in ${id})`);
      }
      const target = path.resolve(path.dirname(normalized), specifier);
      depAbsPaths.push(target);
      return toModuleId(target);
    });

    for (const depAbs of depAbsPaths) {
      visit(depAbs);
    }

    visiting.delete(normalized);
    modules.set(normalized, { id, code: transformed.code, deps: transformed.deps });
    orderedIds.push(normalized);
  }

  visit(absEntry);

  const safeEscapeScriptEnd = (js) => js.replace(/<\/script/gi, '<\\/script');

  const registrations = orderedIds.map((absFile) => {
    const mod = modules.get(absFile);
    return `__dsaDefine(${JSON.stringify(mod.id)}, function(exports, __require) {\n${safeEscapeScriptEnd(mod.code)}\n});`;
  });

  const entryId = toModuleId(absEntry);
  const script = [
    '(function() {',
    '  "use strict";',
    '  const __modules = Object.create(null);',
    '  const __cache = Object.create(null);',
    '  function __dsaDefine(id, factory) { __modules[id] = factory; }',
    '  function __require(id) {',
    '    if (__cache[id]) return __cache[id].exports;',
    '    const factory = __modules[id];',
    '    if (!factory) throw new Error("Missing bundled module: " + id);',
    '    const mod = { exports: {} };',
    '    __cache[id] = mod;',
    '    factory(mod.exports, __require);',
    '    return mod.exports;',
    '  }',
    registrations.join('\n\n'),
    `  __require(${JSON.stringify(entryId)});`,
    '})();'
  ].join('\n');

  return {
    script,
    files: orderedIds
  };
}

/**
 * Recursively inline CSS @import statements in topological order with deduplication.
 *
 * @param {string} entryCssPath
 * @returns {{ css: string, files: string[] }}
 */
export function bundleCssEntry(entryCssPath) {
  const absEntry = path.resolve(entryCssPath);
  const visited = new Set();
  const visiting = new Set();
  const chunks = [];
  const files = [];

  function visit(absFile) {
    const norm = path.resolve(absFile);
    if (visited.has(norm)) return;
    if (visiting.has(norm)) {
      throw new Error(`Circular CSS @import detected: ${norm}`);
    }
    if (!fs.existsSync(norm)) {
      throw new Error(`Imported CSS file not found: ${norm}`);
    }

    visiting.add(norm);
    const raw = fs.readFileSync(norm, 'utf8');
    const importRegex = /@import\s+(?:url\(\s*)?(['"])([^'"]+)\1\s*\)?\s*;/g;

    let lastIndex = 0;
    let body = '';
    for (const match of raw.matchAll(importRegex)) {
      body += raw.slice(lastIndex, match.index);
      lastIndex = match.index + match[0].length;
      const spec = match[2];
      if (/^https?:\/\//i.test(spec)) {
        throw new Error(`External CSS @import "${spec}" is forbidden in standalone animations (in ${norm})`);
      }
      visit(path.resolve(path.dirname(norm), spec));
    }
    body += raw.slice(lastIndex);

    visiting.delete(norm);
    visited.add(norm);
    files.push(norm);
    if (body.trim()) {
      chunks.push(body.trim());
    }
  }

  visit(absEntry);
  return {
    css: chunks.join('\n\n'),
    files
  };
}

/**
 * Assemble a complete self-contained index.html string for an animation directory.
 *
 * @param {string} animationDir
 * @param {string} repoRoot
 * @returns {{ html: string, jsFiles: string[], cssFiles: string[] }}
 */
export function compileAnimationHtml(animationDir, repoRoot) {
  const absAnimDir = path.resolve(animationDir);
  const srcDir = path.join(absAnimDir, 'src');
  const templatePath = path.join(srcDir, 'template.html');
  const stylesPath = path.join(srcDir, 'styles.css');
  const mainPath = path.join(srcDir, 'main.js');

  if (!fs.existsSync(templatePath)) throw new Error(`Missing src/template.html in ${absAnimDir}`);
  if (!fs.existsSync(stylesPath)) throw new Error(`Missing src/styles.css in ${absAnimDir}`);
  if (!fs.existsSync(mainPath)) throw new Error(`Missing src/main.js in ${absAnimDir}`);

  const template = fs.readFileSync(templatePath, 'utf8');
  const { css, files: cssFiles } = bundleCssEntry(stylesPath);
  const { script, files: jsFiles } = bundleJsEntry(mainPath, repoRoot);

  const banner = '<!-- Self-contained DSA Animation compiled from src/ and shared/. Edit src/ and run `npm run build` to regenerate. -->';
  const html = template
    .replace('<!-- {{BUILD_BANNER}} -->', banner)
    .replace('/* {{STYLES}} */', () => css)
    .replace('/* {{APP_SCRIPT}} */', () => script);

  return { html, jsFiles, cssFiles };
}
