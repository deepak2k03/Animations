import { clearElement, el } from '../utilities/dom.js';

/**
 * Render a semantic state legend bar.
 * @param {HTMLElement} container
 * @param {Array<{ state: 'idle' | 'active' | 'compare' | 'mutate' | 'target' | 'done' | 'muted', label: string }>} items
 */
export function createLegend(container, items = []) {
  const root = el('div', {
    className: 'dsa-legend',
    role: 'list',
    'aria-label': 'Visual state legend'
  });

  function setItems(nextItems) {
    clearElement(root);
    for (const item of nextItems) {
      root.appendChild(el('span', { className: 'dsa-legend-item', role: 'listitem' }, [
        el('span', {
          className: 'dsa-legend-swatch',
          'aria-hidden': 'true',
          dataset: { state: item.state || 'idle' }
        }),
        el('span', null, item.label)
      ]));
    }
  }

  setItems(items);
  container.appendChild(root);

  return {
    root,
    setItems
  };
}
