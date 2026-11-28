import { el } from '../utilities/dom.js';

const OPERATION_LABELS = {
  INIT: 'Initialize',
  COMPUTE_MID: 'Midpoint',
  COMPARE: 'Compare',
  DISCARD_LEFT: 'Narrow Right',
  DISCARD_RIGHT: 'Narrow Left',
  FOUND: 'Matched',
  NOT_FOUND: 'Not Found',
  LOOP_EXIT: 'Bounds Crossed',
  BOUND_END: 'End Index',
  SWAP: 'Swap',
  SHIFT: 'Shift',
  INSERT: 'Insert',
  DELETE: 'Delete',
  VISIT: 'Visit',
  DONE: 'Complete'
};

function formatOperationLabel(op) {
  if (!op) return 'Step';
  if (OPERATION_LABELS[op]) return OPERATION_LABELS[op];
  return String(op)
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Synchronized What / Why / Next algorithmic narration panel with subtle micro-transition cues.
 * Uses aria-live="polite" cleanly when stepping so screen readers announce updates without noise.
 *
 * @param {HTMLElement} container
 * @param {{ title?: string }} [options]
 */
export function createExplanationPanel(container, options = {}) {
  const { title = 'Current Step' } = options;

  const pillEl = el('span', { className: 'dsa-op-pill', dataset: { phase: 'init' } }, 'Ready');
  const titleEl = el('span', { className: 'dsa-step-counter' }, '');
  const whatEl = el('p', { className: 'dsa-explain-what' }, 'Load or apply input to begin.');
  const whyTextEl = el('span', null, '');
  const whyEl = el('p', { className: 'dsa-explain-why', hidden: true }, [
    el('span', { className: 'dsa-explain-label' }, 'Why: '),
    whyTextEl
  ]);
  const nextTextEl = el('span', null, '');
  const nextEl = el('p', { className: 'dsa-explain-next', hidden: true }, [
    el('span', { className: 'dsa-explain-label' }, 'Next: '),
    nextTextEl
  ]);

  const bodyEl = el('div', {
    className: 'dsa-panel-body dsa-explanation',
    'aria-live': 'polite',
    'aria-atomic': 'true'
  }, [
    el('div', { className: 'dsa-op-row' }, [pillEl, titleEl]),
    whatEl,
    whyEl,
    nextEl
  ]);

  const panel = el('section', {
    className: 'dsa-panel',
    'aria-label': 'Step explanation'
  }, [
    el('div', { className: 'dsa-panel-header' }, [
      el('span', null, title)
    ]),
    bodyEl
  ]);

  container.appendChild(panel);
  let lastStepId = null;

  function pulseContent(reducedMotion) {
    if (reducedMotion || typeof whatEl.animate !== 'function') return;
    for (const anim of whatEl.getAnimations?.() || []) anim.cancel();
    whatEl.animate(
      [
        { opacity: 0.55, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ],
      { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  }

  /**
   * Render a step's educational narration.
   * @param {any} step
   * @param {{ index?: number, total?: number, isPlaying?: boolean, reducedMotion?: boolean }} [meta]
   */
  function renderStep(step, meta = {}) {
    bodyEl.setAttribute('aria-live', meta.isPlaying ? 'off' : 'polite');

    if (!step) {
      pillEl.dataset.phase = 'init';
      pillEl.textContent = 'Ready';
      titleEl.textContent = '';
      whatEl.textContent = 'Enter input or press Play to begin.';
      whyEl.hidden = true;
      nextEl.hidden = true;
      lastStepId = null;
      return;
    }

    pillEl.dataset.phase = step.phase || 'inspect';
    pillEl.textContent = step.operationLabel || formatOperationLabel(step.operation);
    titleEl.textContent = step.title && step.title !== step.operation ? step.title : '';

    const nextWhat = step.explanation?.what || '';
    if (whatEl.textContent !== nextWhat || step.id !== lastStepId) {
      whatEl.textContent = nextWhat;
      if (lastStepId !== null) {
        pulseContent(Boolean(meta.reducedMotion));
      }
    }
    lastStepId = step.id ?? null;

    if (step.explanation?.why) {
      whyEl.hidden = false;
      whyTextEl.textContent = step.explanation.why;
    } else {
      whyEl.hidden = true;
      whyTextEl.textContent = '';
    }

    if (step.explanation?.next) {
      nextEl.hidden = false;
      nextTextEl.textContent = step.explanation.next;
    } else {
      nextEl.hidden = true;
      nextTextEl.textContent = '';
    }
  }

  return {
    root: panel,
    renderStep
  };
}
