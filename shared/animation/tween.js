import { easings } from './easing.js';

/**
 * Cancellable RAF tween scheduler for Canvas, SVG coordinate interpolation, or numeric animations.
 * Automatically snaps to t = 1 synchronously when reducedMotion is active.
 *
 * @param {object} [options]
 * @param {() => boolean} [options.isReducedMotion]
 * @param {() => number} [options.now]
 * @param {(cb: (ts: number) => void) => number} [options.raf]
 * @param {(id: number) => void} [options.cancelRaf]
 */
export function createTweenRunner(options = {}) {
  const {
    isReducedMotion = () => false,
    now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
    raf = (cb) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(cb) : setTimeout(() => cb(now()), 16)),
    cancelRaf = (id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id))
  } = options;

  /** @type {Map<string, { rafId: number | null, onCancel?: () => void }>} */
  const active = new Map();
  let anonCounter = 0;

  function cancel(key) {
    const entry = active.get(key);
    if (!entry) return;
    if (entry.rafId !== null) {
      cancelRaf(entry.rafId);
    }
    active.delete(key);
    entry.onCancel?.();
  }

  function cancelAll() {
    for (const key of [...active.keys()]) {
      cancel(key);
    }
  }

  /**
   * Run a cancellable tween.
   * @param {object} params
   * @param {string} [params.key]
   * @param {number} [params.duration=300]
   * @param {(t: number) => number} [params.easing]
   * @param {(easedT: number, rawT: number) => void} params.onUpdate
   * @param {() => void} [params.onComplete]
   * @param {() => void} [params.onCancel]
   */
  function animate(params) {
    const {
      key = `__tween_${++anonCounter}`,
      duration = 300,
      easing = easings.easeOutCubic,
      onUpdate,
      onComplete,
      onCancel
    } = params;

    cancel(key);

    if (isReducedMotion() || duration <= 0) {
      onUpdate(1, 1);
      onComplete?.();
      return () => {};
    }

    let startTime = null;
    const record = { rafId: null, onCancel };
    active.set(key, record);

    function frame(timestamp) {
      if (active.get(key) !== record) return;
      if (startTime === null) startTime = timestamp;
      const elapsed = Math.max(0, timestamp - startTime);
      const rawT = Math.min(1, elapsed / duration);
      const easedT = easing(rawT);
      onUpdate(easedT, rawT);

      if (rawT >= 1) {
        active.delete(key);
        onComplete?.();
      } else {
        record.rafId = raf(frame);
      }
    }

    record.rafId = raf(frame);
    return () => cancel(key);
  }

  return {
    animate,
    cancel,
    cancelAll,
    isActive: () => active.size > 0
  };
}

/**
 * Capture bounding boxes of keyed DOM/SVG elements before mutating layout (FLIP "First").
 * @param {Iterable<[string, Element]>} keyedElements
 * @returns {Map<string, DOMRect>}
 */
export function capturePositions(keyedElements) {
  const map = new Map();
  for (const [key, element] of keyedElements) {
    if (!element || typeof element.getBoundingClientRect !== 'function') continue;
    if (typeof element.getAnimations === 'function') {
      for (const anim of element.getAnimations()) {
        anim.cancel();
      }
    }
    map.set(key, element.getBoundingClientRect());
  }
  return map;
}

/**
 * Play compositor-only FLIP animations after DOM reordering (FLIP "Last, Invert, Play").
 * Uses Web Animations API when available; optionally lifts swapped items along an arc.
 *
 * @param {Iterable<[string, Element]>} keyedElements
 * @param {Map<string, DOMRect>} prevRects
 * @param {object} [options]
 * @param {number} [options.duration=360]
 * @param {string} [options.easing='cubic-bezier(0.22, 1, 0.36, 1)']
 * @param {boolean} [options.reducedMotion=false]
 * @param {number} [options.arcY=0] - Optional vertical arc in px for swapped items
 * @param {Set<string>} [options.arcKeys] - Keys receiving opposing vertical arc lift
 */
export function playFlip(keyedElements, prevRects, options = {}) {
  const {
    duration = 360,
    easing = 'cubic-bezier(0.22, 1, 0.36, 1)',
    reducedMotion = false,
    arcY = 0,
    arcKeys = null
  } = options;

  if (reducedMotion || duration <= 0 || !prevRects || prevRects.size === 0) {
    return;
  }

  let arcSign = -1;
  /** @type {Array<{ el: Element, dx: number, dy: number, lift: number }>} */
  const moves = [];

  // Batch reads before writes to prevent layout thrashing.
  for (const [key, element] of keyedElements) {
    const prev = prevRects.get(key);
    if (!prev || !element || typeof element.getBoundingClientRect !== 'function') continue;
    const next = element.getBoundingClientRect();
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;

    let lift = 0;
    if (arcY !== 0 && (!arcKeys || arcKeys.has(key))) {
      lift = arcSign * arcY;
      arcSign *= -1;
    }
    moves.push({ el: element, dx, dy, lift });
  }

  for (const { el: element, dx, dy, lift } of moves) {
    if (typeof element.animate === 'function') {
      const keyframes = lift !== 0
        ? [
            { transform: `translate3d(${dx}px, ${dy}px, 0)` },
            { transform: `translate3d(${dx * 0.5}px, ${dy * 0.5 + lift}px, 0)`, offset: 0.5 },
            { transform: 'translate3d(0, 0, 0)' }
          ]
        : [
            { transform: `translate3d(${dx}px, ${dy}px, 0)` },
            { transform: 'translate3d(0, 0, 0)' }
          ];
      element.animate(keyframes, { duration, easing, fill: 'none' });
    }
  }
}
