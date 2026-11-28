import { clamp, el } from '../utilities/dom.js';

/**
 * Attach an accessible, viewport-clamped tooltip to an interactive element.
 * @param {HTMLElement | SVGElement} target
 * @param {() => string} getText
 * @returns {() => void} cleanup function
 */
export function attachTooltip(target, getText) {
  if (typeof document === 'undefined' || !target) return () => {};

  let tooltipEl = null;

  function ensureTooltip() {
    if (!tooltipEl) {
      tooltipEl = el('div', {
        className: 'dsa-tooltip',
        role: 'tooltip',
        dataset: { visible: 'false' }
      });
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }

  function show() {
    const text = getText?.();
    if (!text) return;
    const tip = ensureTooltip();
    tip.textContent = text;
    tip.dataset.visible = 'true';

    const rect = target.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const margin = 8;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

    const left = clamp(rect.left + rect.width / 2 - tipRect.width / 2, margin, Math.max(margin, vw - tipRect.width - margin));
    let top = rect.top - tipRect.height - 8;
    if (top < margin) {
      top = Math.min(vh - tipRect.height - margin, rect.bottom + 8);
    }

    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function hide() {
    if (tooltipEl) {
      tooltipEl.dataset.visible = 'false';
    }
  }

  target.addEventListener('mouseenter', show);
  target.addEventListener('mouseleave', hide);
  target.addEventListener('focus', show);
  target.addEventListener('blur', hide);

  return () => {
    target.removeEventListener('mouseenter', show);
    target.removeEventListener('mouseleave', hide);
    target.removeEventListener('focus', show);
    target.removeEventListener('blur', hide);
    if (tooltipEl && tooltipEl.parentNode) {
      tooltipEl.parentNode.removeChild(tooltipEl);
      tooltipEl = null;
    }
  };
}
