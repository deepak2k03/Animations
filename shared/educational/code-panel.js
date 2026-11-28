import { easings, lerp } from '../animation/easing.js';
import { createTweenRunner } from '../animation/tween.js';
import { clearElement, el } from '../utilities/dom.js';

const LANG_STORAGE_KEY = 'dsa-engine-code-lang';

const KEYWORDS_BY_LANG = {
  javascript: new Set([
    'function', 'let', 'const', 'var', 'while', 'if', 'else', 'return', 'for', 'of', 'in',
    'break', 'continue', 'true', 'false', 'null', 'undefined', 'new', 'typeof', 'throw'
  ]),
  python: new Set([
    'def', 'while', 'if', 'elif', 'else', 'return', 'for', 'in', 'break', 'continue',
    'True', 'False', 'None', 'and', 'or', 'not', 'is', 'class', 'pass', 'range', 'len'
  ]),
  cpp: new Set([
    'int', 'long', 'double', 'float', 'bool', 'void', 'char', 'auto', 'const', 'static',
    'while', 'if', 'else', 'return', 'for', 'break', 'continue', 'true', 'false', 'nullptr',
    'size_t', 'using', 'namespace', 'std', 'struct', 'class'
  ]),
  java: new Set([
    'public', 'private', 'protected', 'static', 'final', 'int', 'long', 'double', 'float',
    'boolean', 'void', 'char', 'while', 'if', 'else', 'return', 'for', 'break', 'continue',
    'true', 'false', 'null', 'new', 'class'
  ])
};

const TYPES_AND_BUILTINS = new Set([
  'Math', 'Array', 'Map', 'Set', 'Number', 'String', 'vector', 'string', 'pair', 'queue',
  'stack', 'unordered_map', 'unordered_set', 'List', 'Integer', 'Arrays', 'Collections'
]);

function readSavedLang() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(LANG_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

function saveLang(lang) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    }
  } catch {
    // Ignore storage restriction under sandboxed file:// origins
  }
}

/**
 * Tokenize one line of code into lightweight semantic tokens without innerHTML.
 * @param {string} line
 * @param {string} langKey
 * @returns {Array<{ type: string, text: string }>}
 */
export function tokenizeCodeLine(line, langKey = 'javascript') {
  const str = String(line ?? '');
  const keywords = KEYWORDS_BY_LANG[langKey] || KEYWORDS_BY_LANG.javascript;
  const commentPrefix = langKey === 'python' ? '#' : '//';
  const tokens = [];
  let i = 0;
  const n = str.length;

  while (i < n) {
    // Line comment
    if (str.startsWith(commentPrefix, i)) {
      tokens.push({ type: 'cm', text: str.slice(i) });
      break;
    }

    const ch = str[i];

    // String literal
    if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < n) {
        if (str[j] === '\\') { j += 2; continue; }
        if (str[j] === ch) { j += 1; break; }
        j += 1;
      }
      tokens.push({ type: 'str', text: str.slice(i, j) });
      i = j;
      continue;
    }

    // Whitespace
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < n && /\s/.test(str[j])) j += 1;
      tokens.push({ type: 'plain', text: str.slice(i, j) });
      i = j;
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[0-9._]/.test(str[j])) j += 1;
      tokens.push({ type: 'num', text: str.slice(i, j) });
      i = j;
      continue;
    }

    // Identifier / keyword / function call
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[a-zA-Z0-9_$]/.test(str[j])) j += 1;
      const word = str.slice(i, j);
      if (keywords.has(word)) {
        tokens.push({ type: 'kw', text: word });
      } else if (TYPES_AND_BUILTINS.has(word)) {
        tokens.push({ type: 'type', text: word });
      } else {
        let k = j;
        while (k < n && str[k] === ' ') k += 1;
        tokens.push({ type: str[k] === '(' ? 'fn' : 'plain', text: word });
      }
      i = j;
      continue;
    }

    // Operators / punctuation
    if ('=<>!+-*/%&|^~?:'.includes(ch)) {
      let j = i + 1;
      while (j < n && '=<>!+-*/%&|^~?:'.includes(str[j]) && !str.startsWith(commentPrefix, j)) {
        j += 1;
      }
      tokens.push({ type: 'op', text: str.slice(i, j) });
      i = j;
      continue;
    }

    tokens.push({ type: 'plain', text: ch });
    i += 1;
  }

  return tokens;
}

/**
 * Synchronized line-numbered code execution panel with:
 * - Smooth gliding highlight rail (dsa-code-glider)
 * - Multi-language switcher tabs (JavaScript, Python, C++, Java) with lineMap remapping
 * - Editorial syntax highlighting
 * - Inline step value annotations
 *
 * @param {HTMLElement} container
 * @param {{
 *   title?: string,
 *   language?: string,
 *   lines?: string[],
 *   defaultLanguage?: string,
 *   languages?: Record<string, { label: string, lines: string[], lineMap?: Record<number, number> }>
 * }} config
 */
export function createCodePanel(container, config) {
  const {
    title = 'Algorithm',
    language = 'Pseudocode',
    lines = [],
    defaultLanguage = 'javascript',
    languages = null
  } = config;

  let langMap = languages && Object.keys(languages).length > 0
    ? languages
    : {
        [String(language).toLowerCase()]: {
          label: language,
          lines
        }
      };

  let langKeys = Object.keys(langMap);
  const saved = readSavedLang();
  let currentLang = saved && langMap[saved]
    ? saved
    : langMap[defaultLanguage]
      ? defaultLanguage
      : langKeys[0];

  /** @type {Array<{ row: HTMLLIElement, note: HTMLSpanElement }>} */
  const rowRefs = [];
  let lastRawLines = null;
  let lastRawAnnotations = null;
  let lastMeta = { durationMs: 420, reducedMotion: false };
  let activeLineNums = [];
  let hasPlacedGlider = false;
  const gliderState = { top: 0, height: 24, opacity: 0 };

  const tweens = createTweenRunner({
    isReducedMotion: () => lastMeta.reducedMotion || typeof requestAnimationFrame !== 'function'
  });

  const gliderEl = el('div', {
    className: 'dsa-code-glider',
    'aria-hidden': 'true'
  });

  const listEl = el('ol', { className: 'dsa-code-list' }, [gliderEl]);

  // Language switcher or single label
  /** @type {Map<string, HTMLButtonElement>} */
  const tabRefs = new Map();
  let headerRightEl;

  if (langKeys.length > 1) {
    headerRightEl = el('div', {
      className: 'dsa-lang-tabs',
      role: 'tablist',
      'aria-label': 'Code language'
    }, langKeys.map((key) => {
      const btn = el('button', {
        type: 'button',
        role: 'tab',
        className: 'dsa-lang-tab',
        'aria-selected': String(key === currentLang),
        dataset: { lang: key },
        onClick: () => setLanguage(key)
      }, langMap[key].label || key);
      tabRefs.set(key, btn);
      return btn;
    }));
  } else {
    headerRightEl = el('span', { style: { fontWeight: 500, opacity: '0.85' } }, langMap[currentLang].label);
  }

  const titleEl = el('span', null, title);

  const panel = el('section', {
    className: 'dsa-panel',
    'aria-label': `${title} code execution`
  }, [
    el('div', { className: 'dsa-panel-header' }, [
      titleEl,
      headerRightEl
    ]),
    listEl
  ]);

  container.appendChild(panel);

  function renderCodeLines() {
    clearElement(listEl);
    listEl.appendChild(gliderEl);
    rowRefs.length = 0;

    const spec = langMap[currentLang] || { lines: [] };
    (spec.lines || []).forEach((lineText, idx) => {
      const lineNum = idx + 1;
      const note = el('span', { className: 'dsa-code-note', hidden: true });
      const tokens = tokenizeCodeLine(lineText, currentLang);
      const codeEl = el('code', { className: 'dsa-code-text' },
        tokens.map((tok) => tok.type === 'plain'
          ? tok.text
          : el('span', { className: `dsa-tok--${tok.type}` }, tok.text))
      );

      const row = el('li', {
        className: 'dsa-code-line',
        dataset: { line: String(lineNum) }
      }, [
        el('span', { className: 'dsa-code-num', 'aria-hidden': 'true' }, String(lineNum)),
        codeEl,
        note
      ]);
      rowRefs.push({ row, note });
      listEl.appendChild(row);
    });
  }

  function mapLineNumber(canonicalLine) {
    const lineMap = langMap[currentLang]?.lineMap;
    if (lineMap && Object.prototype.hasOwnProperty.call(lineMap, canonicalLine)) {
      return lineMap[canonicalLine];
    }
    return canonicalLine;
  }

  function applyGliderPaint(top, height, opacity, widthCss) {
    gliderState.top = top;
    gliderState.height = height;
    gliderState.opacity = opacity;
    gliderEl.style.transform = `translate3d(0, ${top.toFixed(1)}px, 0)`;
    gliderEl.style.height = `${height.toFixed(1)}px`;
    gliderEl.style.opacity = String(Math.round(opacity * 1000) / 1000);
    if (widthCss) {
      gliderEl.style.width = widthCss;
    }
  }

  function positionGlider(instant = false) {
    if (activeLineNums.length === 0) {
      tweens.cancel('code-glider');
      applyGliderPaint(gliderState.top, gliderState.height, 0);
      return;
    }

    const valid = activeLineNums.filter((n) => n >= 1 && n <= rowRefs.length);
    if (valid.length === 0) {
      tweens.cancel('code-glider');
      applyGliderPaint(gliderState.top, gliderState.height, 0);
      return;
    }

    const minLine = Math.min(...valid);
    const maxLine = Math.max(...valid);
    const firstRow = rowRefs[minLine - 1].row;
    const lastRow = rowRefs[maxLine - 1].row;

    const targetTop = typeof firstRow.offsetTop === 'number' ? firstRow.offsetTop : (minLine - 1) * 24;
    const bottom = typeof lastRow.offsetTop === 'number'
      ? lastRow.offsetTop + (lastRow.offsetHeight || 24)
      : targetTop + (maxLine - minLine + 1) * 24;
    const targetHeight = Math.max(18, bottom - targetTop);
    const hasHorizOverflow = typeof listEl.scrollWidth === 'number' &&
      typeof listEl.clientWidth === 'number' &&
      listEl.scrollWidth > listEl.clientWidth + 2;
    const widthCss = hasHorizOverflow ? `${listEl.scrollWidth}px` : '100%';

    const animDur = instant || !hasPlacedGlider || lastMeta.reducedMotion || lastMeta.durationMs <= 0
      ? 0
      : Math.max(380, lastMeta.durationMs);

    if (animDur <= 0) {
      tweens.cancel('code-glider');
      hasPlacedGlider = true;
      applyGliderPaint(targetTop, targetHeight, 1, widthCss);
    } else {
      const fromTop = gliderState.top;
      const fromHeight = gliderState.height;
      const fromOpacity = gliderState.opacity;
      tweens.animate({
        key: 'code-glider',
        duration: animDur,
        easing: easings.easeOutCubic,
        onUpdate(t) {
          applyGliderPaint(
            lerp(fromTop, targetTop, t),
            lerp(fromHeight, targetHeight, t),
            lerp(fromOpacity, 1, Math.min(1, t * 2)),
            widthCss
          );
        }
      });
    }

    if (typeof firstRow.scrollIntoView === 'function') {
      firstRow.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
  }

  let resizeObserver = null;
  let lastListWidth = 0;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver((entries) => {
      const w = entries?.[0]?.contentRect?.width ?? (listEl.clientWidth || 0);
      if (Math.abs(w - lastListWidth) < 1) return;
      const hadWidth = lastListWidth > 0;
      lastListWidth = w;
      if (hadWidth && activeLineNums.length > 0 && !tweens.isActive()) positionGlider(true);
    });
    resizeObserver.observe(listEl);
  }

  /**
   * Highlight active 1-based canonical line(s) and optional inline annotations.
   * @param {number | number[] | null} activeLines
   * @param {Record<number, string> | string | null} [annotations]
   * @param {{ durationMs?: number, reducedMotion?: boolean, direction?: string }} [meta]
   */
  function highlight(activeLines, annotations = null, meta = {}) {
    lastRawLines = activeLines;
    lastRawAnnotations = annotations;
    if (meta && typeof meta === 'object') {
      lastMeta = {
        durationMs: meta.direction === 'reset' ? 0 : (meta.durationMs ?? 420),
        reducedMotion: Boolean(meta.reducedMotion)
      };
    }

    const rawArr = Array.isArray(activeLines)
      ? activeLines
      : activeLines !== null && activeLines !== undefined
        ? [activeLines]
        : [];
    activeLineNums = rawArr.map(mapLineNumber);
    const activeSet = new Set(activeLineNums);
    const firstActive = activeLineNums.length > 0 ? activeLineNums[0] : null;

    const mappedAnnotations = annotations && typeof annotations === 'object'
      ? Object.fromEntries(
          Object.entries(annotations).map(([ln, text]) => [String(mapLineNumber(Number(ln))), text])
        )
      : annotations;

    rowRefs.forEach(({ row, note }, idx) => {
      const lineNum = idx + 1;
      const isActive = activeSet.has(lineNum);
      row.classList.toggle('dsa-code-line--active', isActive);
      if (isActive) {
        row.setAttribute('aria-current', 'step');
      } else {
        row.removeAttribute('aria-current');
      }

      let noteText = '';
      if (mappedAnnotations && typeof mappedAnnotations === 'object') {
        noteText = mappedAnnotations[String(lineNum)] || '';
      } else if (typeof mappedAnnotations === 'string' && lineNum === firstActive) {
        noteText = mappedAnnotations;
      }

      if (noteText) {
        note.hidden = false;
        note.textContent = noteText;
      } else {
        note.hidden = true;
        note.textContent = '';
      }
    });

    positionGlider(meta?.direction === 'reset');
  }

  function setLanguage(langKey) {
    if (!langMap[langKey] || langKey === currentLang) return;
    currentLang = langKey;
    saveLang(langKey);
    for (const [k, btn] of tabRefs.entries()) {
      btn.setAttribute('aria-selected', String(k === currentLang));
    }
    hasPlacedGlider = false;
    renderCodeLines();
    highlight(lastRawLines, lastRawAnnotations, { durationMs: 0, reducedMotion: true, direction: 'reset' });
  }

  function setProgram(nextConfig = {}) {
    if (nextConfig.title) {
      titleEl.textContent = nextConfig.title;
      panel.setAttribute('aria-label', `${nextConfig.title} code execution`);
    }
    if (nextConfig.languages && Object.keys(nextConfig.languages).length > 0) {
      langMap = nextConfig.languages;
      langKeys = Object.keys(langMap);
      if (!langMap[currentLang]) {
        currentLang = langKeys[0];
      }
    } else if (Array.isArray(nextConfig.lines)) {
      const nextLabel = nextConfig.language || 'Pseudocode';
      langMap = { [String(nextLabel).toLowerCase()]: { label: nextLabel, lines: nextConfig.lines } };
      langKeys = Object.keys(langMap);
      currentLang = langKeys[0];
    }
    for (const [k, btn] of tabRefs.entries()) {
      btn.setAttribute('aria-selected', String(k === currentLang));
    }
    hasPlacedGlider = false;
    renderCodeLines();
    highlight(lastRawLines, lastRawAnnotations, { durationMs: 0, reducedMotion: true, direction: 'reset' });
  }

  function clear() {
    highlight(null, null);
  }

  renderCodeLines();

  return {
    root: panel,
    highlight,
    clear,
    setLanguage,
    setProgram,
    getLanguage: () => currentLang,
    getLanguages: () => langKeys.slice(),
    destroy: () => {
      tweens.cancelAll();
      resizeObserver?.disconnect();
    }
  };
}
