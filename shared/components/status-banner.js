import { el } from '../utilities/dom.js';

/**
 * Concise stage status / completion summary banner.
 * @param {HTMLElement} container
 */
export function createStatusBanner(container) {
  const root = el('div', {
    className: 'dsa-status-banner',
    hidden: true
  });

  container.appendChild(root);

  /**
   * @param {string | null} message
   * @param {'info' | 'done' | 'warn'} [tone='info']
   */
  function setStatus(message, tone = 'info') {
    if (!message) {
      root.hidden = true;
      root.textContent = '';
      delete root.dataset.tone;
      return;
    }
    root.hidden = false;
    root.dataset.tone = tone;
    root.textContent = message;
  }

  return {
    root,
    setStatus,
    clear: () => setStatus(null)
  };
}
