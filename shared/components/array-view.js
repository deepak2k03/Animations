import { easings, lerp } from '../animation/easing.js';
import { capturePositions, createTweenRunner, playFlip } from '../animation/tween.js';
import { el } from '../utilities/dom.js';
import { formatCellValue } from '../utilities/format.js';

/**
 * Reusable 1D array visualizer with:
 * - Persistent keyed DOM reconciliation (preserving elements across steps for smooth state transitions)
 * - 60fps RAF-synchronized contracting range spotlight (left & right bounds locked per frame with zero edge wobble)
 * - 60fps RAF-gliding pointers with mid-flight interruption continuity
 * - GPU-composited FLIP swap choreography when element order changes
 * - Automatic ResizeObserver position sync across viewports
 *
 * @param {HTMLElement} container
 * @param {object} [options]
 * @param {'cells' | 'bars'} [options.mode='cells']
 * @param {boolean} [options.showIndices=true]
 * @param {boolean} [options.showAddresses=false]
 * @param {number} [options.baseAddress=0x100]
 * @param {number} [options.elementBytes=4]
 */
export function createArrayView(container, options = {}) {
  let mode = options.mode === 'bars' ? 'bars' : 'cells';
  const showIndices = options.showIndices !== false;
  const showAddresses = Boolean(options.showAddresses);
  const baseAddress = options.baseAddress ?? 0x100;
  const elementBytes = options.elementBytes ?? 4;

  const rangeBracketEl = el('div', {
    className: 'dsa-range-bracket',
    'aria-hidden': 'true'
  });
  const pointerLayerEl = el('div', {
    className: 'dsa-pointer-layer',
    'aria-hidden': 'true'
  });
  const trackEl = el('div', { className: 'dsa-array-track' }, [
    rangeBracketEl,
    pointerLayerEl
  ]);
  const emptyEl = el('div', {
    className: 'dsa-status-banner dsa-array-empty',
    hidden: true
  }, 'Empty array []');

  const wrapEl = el('div', { className: 'dsa-array-wrap' }, [trackEl, emptyEl]);
  container.appendChild(wrapEl);

  /** @type {Map<string, { slotEl: HTMLElement, boxEl: HTMLElement, indexEl: HTMLElement | null, addrEl: HTMLElement | null, prevState: string }>} */
  const slotRefs = new Map();
  /** @type {Map<string, { wrapEl: HTMLElement, badgeEl: HTMLElement, stemEl: HTMLElement, curX: number, curY: number, curOpacity: number, hasPlaced: boolean }>} */
  const pointerRefs = new Map();

  let lastOrderedSlots = [];
  let lastFrame = null;
  let lastReducedMotion = false;
  let hasRenderedAny = false;

  const bracketState = {
    hasValue: false,
    left: 0,
    right: 0,
    top: 74,
    height: 96,
    opacity: 0
  };

  const tweens = createTweenRunner({
    isReducedMotion: () => lastReducedMotion || typeof requestAnimationFrame !== 'function'
  });

  function setMode(nextMode) {
    const targetMode = nextMode === 'bars' ? 'bars' : 'cells';
    if (mode !== targetMode) {
      mode = targetMode;
      tweens.cancelAll();
      for (const ref of slotRefs.values()) {
        trackEl.removeChild(ref.slotEl);
      }
      slotRefs.clear();
      bracketState.hasValue = false;
    }
  }

  function normalizeItems(items) {
    return (items || []).map((entry, idx) => {
      if (entry && typeof entry === 'object' && 'value' in entry) {
        return {
          key: String(entry.id ?? idx),
          value: entry.value
        };
      }
      return {
        key: `idx-${idx}`,
        value: entry
      };
    });
  }

  function createSlot(key) {
    const boxEl = el('div', {
      className: mode === 'bars' ? 'dsa-bar' : 'dsa-cell',
      dataset: { state: 'idle' }
    });
    const indexEl = showIndices ? el('span', { className: 'dsa-cell-index' }, '') : null;
    const addrEl = showAddresses ? el('span', { className: 'dsa-cell-addr' }, '') : null;
    const slotEl = el('div', {
      className: mode === 'bars' ? 'dsa-array-slot dsa-array-slot--bars' : 'dsa-array-slot',
      dataset: { key }
    }, [boxEl, indexEl, addrEl]);

    return { slotEl, boxEl, indexEl, addrEl, prevState: 'idle' };
  }

  function applyBracketPaint(left, right, top, height, opacity) {
    bracketState.left = left;
    bracketState.right = right;
    bracketState.top = top;
    bracketState.height = height;
    bracketState.opacity = opacity;
    rangeBracketEl.style.top = `${top.toFixed(1)}px`;
    rangeBracketEl.style.height = `${height.toFixed(1)}px`;
    rangeBracketEl.style.transform = `translate3d(${left.toFixed(1)}px, 0, 0)`;
    rangeBracketEl.style.width = `${Math.max(0, right - left).toFixed(1)}px`;
    rangeBracketEl.style.opacity = String(Math.round(opacity * 1000) / 1000);
  }

  function applyPointerPaint(ref, x, y, opacity) {
    ref.curX = x;
    ref.curY = y;
    ref.curOpacity = opacity;
    ref.wrapEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateX(-50%)`;
    ref.wrapEl.style.opacity = String(Math.round(opacity * 1000) / 1000);
  }

  function updateOverlays(frame, orderedSlots, reducedMotion, durationMs, instant) {
    const animDur = instant || reducedMotion || durationMs <= 0 ? 0 : Math.max(480, durationMs);

    // 1. Active-window spotlight frame ([start .. end]) with left & right bounds interpolated together
    const range = frame?.range;
    const hasRange = Boolean(
      range && Number.isInteger(range.start) && Number.isInteger(range.end) &&
      range.start >= 0 && range.end >= range.start && range.end < orderedSlots.length
    );

    if (hasRange) {
      const startSlot = orderedSlots[range.start];
      const endSlot = orderedSlots[range.end];
      const targetLeft = (startSlot.offsetLeft ?? 0) - 8;
      const targetRight = (endSlot.offsetLeft ?? 0) + (endSlot.offsetWidth || 56) + 8;
      const slotTop = startSlot.offsetTop ?? 86;
      const slotH = startSlot.offsetHeight || 74;
      const targetTop = Math.max(4, slotTop - 12);
      const targetHeight = slotH + 22;

      if (!bracketState.hasValue || animDur <= 0) {
        tweens.cancel('range-bracket');
        bracketState.hasValue = true;
        applyBracketPaint(targetLeft, targetRight, targetTop, targetHeight, 1);
      } else {
        const fromLeft = bracketState.opacity > 0.05 ? bracketState.left : targetLeft;
        const fromRight = bracketState.opacity > 0.05 ? bracketState.right : targetRight;
        const fromTop = bracketState.top;
        const fromHeight = bracketState.height;
        const fromOpacity = bracketState.opacity;

        tweens.animate({
          key: 'range-bracket',
          duration: animDur,
          easing: easings.easeOutCubic,
          onUpdate(t) {
            applyBracketPaint(
              lerp(fromLeft, targetLeft, t),
              lerp(fromRight, targetRight, t),
              lerp(fromTop, targetTop, t),
              lerp(fromHeight, targetHeight, t),
              lerp(fromOpacity, 1, Math.min(1, t * 2))
            );
          }
        });
      }
    } else if (bracketState.hasValue && bracketState.opacity > 0.01) {
      const fromLeft = bracketState.left;
      const fromRight = bracketState.right;
      const fromTop = bracketState.top;
      const fromHeight = bracketState.height;
      const fromOpacity = bracketState.opacity;
      const midX = (fromLeft + fromRight) / 2;

      if (animDur <= 0) {
        tweens.cancel('range-bracket');
        applyBracketPaint(midX, midX, fromTop, fromHeight, 0);
      } else {
        tweens.animate({
          key: 'range-bracket',
          duration: Math.round(animDur * 0.75),
          easing: easings.easeOutCubic,
          onUpdate(t) {
            applyBracketPaint(
              lerp(fromLeft, midX, t * 0.25),
              lerp(fromRight, midX, t * 0.25),
              fromTop,
              fromHeight,
              lerp(fromOpacity, 0, t)
            );
          }
        });
      }
    } else {
      tweens.cancel('range-bracket');
      rangeBracketEl.style.opacity = '0';
    }

    // 2. Persistent gliding pointer markers with mid-flight continuity + boundary support (-1 / n)
    const pointers = frame?.pointers || [];
    const activePointerIds = new Set();
    const tierCounter = new Map();

    const firstSlot = orderedSlots[0];
    const lastSlot = orderedSlots[orderedSlots.length - 1];
    const refSlotTop = firstSlot?.offsetTop ?? 94;
    const refSlotHeight = firstSlot?.offsetHeight || 74;

    function resolveTargetGeometry(idx) {
      if (idx >= 0 && idx < orderedSlots.length) {
        const slotEl = orderedSlots[idx];
        return {
          x: (slotEl.offsetLeft ?? idx * 64) + ((slotEl.offsetWidth || 56) / 2),
          top: slotEl.offsetTop ?? refSlotTop,
          bottom: (slotEl.offsetTop ?? refSlotTop) + (slotEl.offsetHeight || refSlotHeight)
        };
      }
      if (idx < 0 && firstSlot) {
        return {
          x: Math.max(18, (firstSlot.offsetLeft ?? 36) - 18),
          top: firstSlot.offsetTop ?? refSlotTop,
          bottom: (firstSlot.offsetTop ?? refSlotTop) + (firstSlot.offsetHeight || refSlotHeight)
        };
      }
      if (idx >= orderedSlots.length && lastSlot) {
        return {
          x: (lastSlot.offsetLeft ?? 0) + (lastSlot.offsetWidth || 56) + 18,
          top: lastSlot.offsetTop ?? refSlotTop,
          bottom: (lastSlot.offsetTop ?? refSlotTop) + (lastSlot.offsetHeight || refSlotHeight)
        };
      }
      return null;
    }

    for (const p of pointers) {
      const side = p.position === 'below' ? 'below' : 'above';
      let targetIdx = null;
      if (typeof p.target === 'number') {
        targetIdx = p.target;
      } else {
        const found = orderedSlots.findIndex((s) => s.dataset.key === String(p.target));
        targetIdx = found >= 0 ? found : null;
      }

      if (targetIdx === null || targetIdx < -1 || targetIdx > orderedSlots.length || orderedSlots.length === 0) {
        continue;
      }

      const geom = resolveTargetGeometry(targetIdx);
      if (!geom) continue;

      const ptrId = `${p.name}:${side}`;
      activePointerIds.add(ptrId);

      const clampedBucket = targetIdx < 0 ? -1 : targetIdx >= orderedSlots.length ? orderedSlots.length : targetIdx;
      const groupKey = `${clampedBucket}:${side}`;
      const tier = tierCounter.get(groupKey) || 0;
      tierCounter.set(groupKey, tier + 1);

      const targetX = geom.x;
      const targetY = side === 'above'
        ? Math.max(4, geom.top - 44 - tier * 34)
        : geom.bottom + 10 + tier * 34;

      let ref = pointerRefs.get(ptrId);
      const tone = p.tone || 'active';
      const label = p.label || p.name;

      if (!ref) {
        const badgeEl = el('span', { className: 'dsa-pointer-badge', dataset: { tone } }, label);
        const stemEl = el('span', { className: 'dsa-pointer-stem' });
        const children = side === 'above' ? [badgeEl, stemEl] : [stemEl, badgeEl];
        const wrapPtrEl = el('div', {
          className: 'dsa-gliding-pointer',
          dataset: { pointer: p.name, side, tone }
        }, children);
        pointerLayerEl.appendChild(wrapPtrEl);
        ref = {
          wrapEl: wrapPtrEl,
          badgeEl,
          stemEl,
          curX: targetX,
          curY: targetY,
          curOpacity: 0,
          hasPlaced: false
        };
        pointerRefs.set(ptrId, ref);
      } else {
        if (ref.badgeEl.textContent !== label) {
          ref.badgeEl.textContent = label;
        }
        ref.badgeEl.dataset.tone = tone;
        ref.wrapEl.dataset.tone = tone;
      }

      if (!ref.hasPlaced || animDur <= 0) {
        tweens.cancel(`ptr:${ptrId}`);
        ref.hasPlaced = true;
        if (!hasRenderedAny || animDur <= 0) {
          applyPointerPaint(ref, targetX, targetY, 1);
        } else {
          // Brand new pointer appearing mid-run fades in smoothly while settling
          applyPointerPaint(ref, targetX, targetY - (side === 'above' ? 8 : -8), 0);
          const fromY = ref.curY;
          tweens.animate({
            key: `ptr:${ptrId}`,
            duration: Math.round(animDur * 0.8),
            easing: easings.easeOutCubic,
            onUpdate(t) {
              applyPointerPaint(ref, targetX, lerp(fromY, targetY, t), t);
            }
          });
        }
      } else {
        const fromX = ref.curX;
        const fromY = ref.curY;
        const fromOpacity = ref.curOpacity;
        tweens.animate({
          key: `ptr:${ptrId}`,
          duration: animDur,
          easing: easings.easeOutCubic,
          onUpdate(t) {
            applyPointerPaint(
              ref,
              lerp(fromX, targetX, t),
              lerp(fromY, targetY, t),
              lerp(fromOpacity, 1, Math.min(1, t * 2))
            );
          }
        });
      }
    }

    // Smoothly fade out pointers no longer active (preserving curX/curY so future returns glide smoothly!)
    for (const [ptrId, ref] of pointerRefs.entries()) {
      if (!activePointerIds.has(ptrId) && ref.curOpacity > 0.01) {
        const fromOpacity = ref.curOpacity;
        const holdX = ref.curX;
        const holdY = ref.curY;
        if (animDur <= 0) {
          tweens.cancel(`ptr:${ptrId}`);
          applyPointerPaint(ref, holdX, holdY, 0);
        } else {
          tweens.animate({
            key: `ptr:${ptrId}`,
            duration: Math.round(animDur * 0.65),
            easing: easings.easeOutCubic,
            onUpdate(t) {
              applyPointerPaint(ref, holdX, holdY, lerp(fromOpacity, 0, t));
            }
          });
        }
      }
    }
  }

  let resizeObserver = null;
  let lastTrackWidth = 0;
  let lastTrackHeight = 0;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver((entries) => {
      const rect = entries?.[0]?.contentRect;
      const w = rect ? rect.width : (trackEl.offsetWidth || 0);
      const h = rect ? rect.height : (trackEl.offsetHeight || 0);
      if (Math.abs(w - lastTrackWidth) < 1 && Math.abs(h - lastTrackHeight) < 1) return;
      const hadSize = lastTrackWidth > 0;
      lastTrackWidth = w;
      lastTrackHeight = h;
      if (hadSize && lastFrame && lastOrderedSlots.length > 0 && !tweens.isActive()) {
        updateOverlays(lastFrame, lastOrderedSlots, true, 0, true);
      }
    });
    resizeObserver.observe(trackEl);
  }

  /**
   * Render an array state frame cleanly using persistent keyed reconciliation + FLIP + 60fps RAF overlays.
   *
   * @param {object} frame
   * @param {Array<unknown | { id: string | number, value: unknown }>} frame.items
   * @param {Record<string | number, string>} [frame.highlights={}]
   * @param {Array<{ name: string, target: number | string, label?: string, tone?: string, position?: 'above' | 'below' }>} [frame.pointers=[]]
   * @param {{ start: number, end: number } | null} [frame.range]
   * @param {{ type?: string, payload?: { swappedKeys?: string[], arcY?: number } }} [frame.transition]
   * @param {{ durationMs?: number, reducedMotion?: boolean, direction?: string }} [context]
   */
  function render(frame, context = {}) {
    const items = normalizeItems(frame?.items);
    const highlights = frame?.highlights || {};
    const durationMs = context.durationMs ?? 460;
    const reducedMotion = Boolean(context.reducedMotion);
    const isReset = context.direction === 'reset';

    lastFrame = frame;
    lastReducedMotion = reducedMotion;

    if (items.length === 0) {
      tweens.cancelAll();
      for (const ref of slotRefs.values()) {
        trackEl.removeChild(ref.slotEl);
      }
      slotRefs.clear();
      lastOrderedSlots = [];
      bracketState.hasValue = false;
      updateOverlays({ pointers: [], range: null }, [], reducedMotion, 0, true);
      trackEl.hidden = true;
      emptyEl.hidden = false;
      return;
    }

    trackEl.hidden = false;
    emptyEl.hidden = true;

    const incomingKeys = items.map((i) => i.key);
    const currentKeys = [...slotRefs.keys()];
    const orderChanged = currentKeys.length !== incomingKeys.length ||
      incomingKeys.some((k, idx) => currentKeys[idx] !== k);

    const shouldAnimateFlip = orderChanged && !reducedMotion && durationMs > 0 &&
      slotRefs.size > 0 && context.direction === 'forward';

    const prevRects = shouldAnimateFlip
      ? capturePositions([...slotRefs.entries()].map(([k, ref]) => [k, ref.slotEl]))
      : null;

    // Remove obsolete slots
    const incomingSet = new Set(incomingKeys);
    for (const [k, ref] of slotRefs.entries()) {
      if (!incomingSet.has(k)) {
        trackEl.removeChild(ref.slotEl);
        slotRefs.delete(k);
      }
    }

    const numericValues = items.map((it) => Number(it.value)).filter((n) => Number.isFinite(n));
    const minVal = numericValues.length ? Math.min(...numericValues, 0) : 0;
    const maxVal = numericValues.length ? Math.max(...numericValues, 1) : 1;
    const span = Math.max(1, maxVal - minVal);

    const orderedEntries = [];
    const orderedSlots = [];

    // Count newly muted cells to create a subtle directional cascade ripple on forward discard
    const newlyMutedIndices = [];
    items.forEach((item, index) => {
      const ref = slotRefs.get(item.key);
      const nextState = highlights[item.key] || highlights[index] || highlights[String(index)] || 'idle';
      if (ref && ref.prevState !== 'muted' && nextState === 'muted') {
        newlyMutedIndices.push(index);
      }
    });

    items.forEach((item, index) => {
      let ref = slotRefs.get(item.key);
      if (!ref) {
        ref = createSlot(item.key);
        slotRefs.set(item.key, ref);
        trackEl.appendChild(ref.slotEl);
      }
      orderedEntries.push([item.key, ref.slotEl]);
      orderedSlots.push(ref.slotEl);

      const state = highlights[item.key] || highlights[index] || highlights[String(index)] || 'idle';
      const displayVal = formatCellValue(item.value);

      // Subtle directional cascade when a contiguous slice transitions to 'muted'
      if (!reducedMotion && !isReset && context.direction === 'forward' &&
          ref.prevState !== 'muted' && state === 'muted' && newlyMutedIndices.length > 1) {
        const orderPos = newlyMutedIndices.indexOf(index);
        const fromEnd = newlyMutedIndices[0] === 0
          ? newlyMutedIndices.length - 1 - orderPos
          : orderPos;
        ref.boxEl.style.transitionDelay = `${Math.min(140, fromEnd * 24)}ms`;
      } else {
        ref.boxEl.style.transitionDelay = '0ms';
      }

      ref.prevState = state;
      ref.slotEl.dataset.index = String(index);
      ref.boxEl.dataset.state = state;
      if (ref.boxEl.textContent !== displayVal) {
        ref.boxEl.textContent = displayVal;
      }
      ref.boxEl.setAttribute('aria-label', `Index ${index}, value ${displayVal}, state ${state}`);

      if (mode === 'bars') {
        const num = Number(item.value);
        const ratio = Number.isFinite(num) ? (num - minVal) / span : 0.4;
        const heightPx = Math.round(28 + ratio * 124);
        ref.boxEl.style.height = `${heightPx}px`;
      }

      if (ref.indexEl) {
        const idxLabel = `[${index}]`;
        if (ref.indexEl.textContent !== idxLabel) ref.indexEl.textContent = idxLabel;
      }
      if (ref.addrEl) {
        const addrLabel = `0x${(baseAddress + index * elementBytes).toString(16).toUpperCase()}`;
        if (ref.addrEl.textContent !== addrLabel) ref.addrEl.textContent = addrLabel;
      }
    });

    if (orderChanged) {
      for (const [, slotEl] of orderedEntries) {
        trackEl.appendChild(slotEl);
      }
    }

    if (shouldAnimateFlip && prevRects) {
      const swapped = frame?.transition?.payload?.swappedKeys;
      const arcKeys = Array.isArray(swapped) ? new Set(swapped.map(String)) : null;
      const arcY = frame?.transition?.type === 'swap' ? (frame?.transition?.payload?.arcY ?? 18) : 0;
      playFlip(orderedEntries, prevRects, {
        duration: durationMs,
        reducedMotion,
        arcY,
        arcKeys
      });
    }

    lastOrderedSlots = orderedSlots;
    updateOverlays(frame, orderedSlots, reducedMotion, durationMs, !hasRenderedAny || isReset);
    panActiveFocusIntoView(frame, orderedSlots, !hasRenderedAny || isReset || reducedMotion);
    hasRenderedAny = true;
  }

  function panActiveFocusIntoView(frame, orderedSlots, instant) {
    if (orderedSlots.length === 0) return;
    let scrollHost = null;
    let node = container;
    for (let depth = 0; depth < 4 && node; depth += 1) {
      if (typeof node.scrollWidth === 'number' && typeof node.clientWidth === 'number' &&
          node.scrollWidth > node.clientWidth + 4 && typeof node.scrollTo === 'function') {
        scrollHost = node;
        break;
      }
      node = node.parentElement;
    }
    if (!scrollHost) return;

    const highlights = frame?.highlights || {};
    const focusIndices = [];
    orderedSlots.forEach((slotEl, idx) => {
      const st = highlights[slotEl.dataset.key] || highlights[idx] || highlights[String(idx)];
      if (st === 'compare' || st === 'target' || st === 'done' || st === 'mutate') {
        focusIndices.push(idx);
      }
    });

    let centerIdx = null;
    if (focusIndices.length > 0) {
      centerIdx = focusIndices[0];
    } else if (frame?.range && Number.isInteger(frame.range.start) && Number.isInteger(frame.range.end)) {
      centerIdx = Math.floor((frame.range.start + frame.range.end) / 2);
    } else if ((frame?.pointers || []).length > 0) {
      const pTarget = frame.pointers[0].target;
      if (typeof pTarget === 'number') {
        centerIdx = Math.max(0, Math.min(orderedSlots.length - 1, pTarget));
      }
    }
    if (centerIdx === null || centerIdx < 0 || centerIdx >= orderedSlots.length) return;

    const targetSlot = orderedSlots[centerIdx];
    const slotCenter = (targetSlot.offsetLeft ?? 0) + ((targetSlot.offsetWidth || 56) / 2);
    const maxScroll = Math.max(0, scrollHost.scrollWidth - scrollHost.clientWidth);
    const desired = Math.max(0, Math.min(maxScroll, slotCenter - scrollHost.clientWidth / 2));
    if (Math.abs((scrollHost.scrollLeft || 0) - desired) > 10) {
      scrollHost.scrollTo({ left: desired, behavior: instant ? 'auto' : 'smooth' });
    }
  }

  return {
    root: wrapEl,
    setMode,
    getMode: () => mode,
    render,
    destroy: () => {
      tweens.cancelAll();
      resizeObserver?.disconnect();
    }
  };
}
