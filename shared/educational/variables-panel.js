import { el } from '../utilities/dom.js';
import { formatValue } from '../utilities/format.js';

/**
 * Live variable and operation-metric watch panel preserving mounted DOM chips across steps
 * so value changes transition smoothly without element flicker.
 *
 * @param {HTMLElement} container
 * @param {{ title?: string }} [options]
 */
export function createVariablesPanel(container, options = {}) {
  const { title = 'State & Variables' } = options;

  const gridEl = el('div', { className: 'dsa-vars-grid' });
  const metricsEl = el('div', {
    className: 'dsa-vars-grid',
    style: { marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' },
    hidden: true
  });

  const panel = el('section', {
    className: 'dsa-panel',
    'aria-label': 'Variable state inspector'
  }, [
    el('div', { className: 'dsa-panel-header' }, [
      el('span', null, title)
    ]),
    el('div', { className: 'dsa-panel-body dsa-vars-panel-body' }, [gridEl, metricsEl])
  ]);

  container.appendChild(panel);

  /** @type {Map<string, { chip: HTMLElement, valEl: HTMLElement }>} */
  const varChips = new Map();
  /** @type {Map<string, { chip: HTMLElement, valEl: HTMLElement }>} */
  const metricChips = new Map();
  let emptyEl = null;

  function reconcileGroup(parentEl, chipMap, entries, changedSet, suffix) {
    const incomingKeys = new Set(entries.map(([name]) => name));
    for (const [name, entry] of chipMap.entries()) {
      if (!incomingKeys.has(name)) {
        parentEl.removeChild(entry.chip);
        chipMap.delete(name);
      }
    }

    entries.forEach(([name, val]) => {
      const isChanged = changedSet ? changedSet.has(name) : false;
      const formatted = formatValue(val);
      let entry = chipMap.get(name);
      if (!entry) {
        const valEl = el('span', { className: 'dsa-var-value' }, formatted);
        const chip = el('div', {
          className: isChanged ? 'dsa-var-chip dsa-var-chip--changed' : 'dsa-var-chip',
          dataset: { varName: name }
        }, [
          el('span', { className: 'dsa-var-name' }, `${name}${suffix}`),
          valEl
        ]);
        entry = { chip, valEl };
        chipMap.set(name, entry);
      } else {
        if (entry.valEl.textContent !== formatted) {
          entry.valEl.textContent = formatted;
        }
        entry.chip.classList.toggle('dsa-var-chip--changed', isChanged);
      }
      parentEl.appendChild(entry.chip);
    });
  }

  /**
   * Render current step variables, diff highlights, and optional counters/metrics.
   * @param {Record<string, unknown>} variables
   * @param {readonly string[]} [changedVars=[]]
   * @param {Record<string, number>} [metrics]
   */
  function render(variables = {}, changedVars = [], metrics = undefined) {
    const changedSet = new Set(changedVars || []);
    const entries = Object.entries(variables || {});

    if (entries.length === 0) {
      for (const entry of varChips.values()) {
        gridEl.removeChild(entry.chip);
      }
      varChips.clear();
      if (!emptyEl) {
        emptyEl = el('span', { style: { fontSize: '0.82rem', color: 'var(--ink-muted)' } }, 'No active variables');
        gridEl.appendChild(emptyEl);
      }
    } else {
      if (emptyEl && emptyEl.parentNode === gridEl) {
        gridEl.removeChild(emptyEl);
        emptyEl = null;
      }
      reconcileGroup(gridEl, varChips, entries, changedSet, ' =');
    }

    const metricEntries = metrics ? Object.entries(metrics) : [];
    if (metricEntries.length > 0) {
      metricsEl.hidden = false;
      reconcileGroup(metricsEl, metricChips, metricEntries, null, ':');
    } else {
      metricsEl.hidden = true;
      for (const entry of metricChips.values()) {
        metricsEl.removeChild(entry.chip);
      }
      metricChips.clear();
    }
  }

  return {
    root: panel,
    render
  };
}
