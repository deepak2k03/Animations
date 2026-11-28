import { easings, lerp } from '../../../../shared/animation/easing.js';
import { createTweenRunner } from '../../../../shared/animation/tween.js';
import { createArrayView } from '../../../../shared/components/array-view.js';
import { el } from '../../../../shared/utilities/dom.js';
import { formatValue } from '../../../../shared/utilities/format.js';

export function createRenderer(stageContainer) {
  // Open Focal Header: Target Beacon + Proportional Halving Meter
  const targetValEl = el('span', { className: 'bs-target-num' }, '—');
  const targetBeacon = el('div', { className: 'bs-target-beacon', dataset: { found: 'false' } }, [
    el('span', { className: 'bs-target-kicker' }, 'Target'),
    targetValEl
  ]);

  const windowValEl = el('strong', null, '—');
  const budgetValEl = el('strong', null, '0 of ≤0');
  const remainingValEl = el('strong', null, '—');
  const meterFillEl = el('div', { className: 'bs-meter-fill', dataset: { tone: 'active' } });

  const hudEl = el('div', { className: 'bs-hud' }, [
    targetBeacon,
    el('div', { className: 'bs-meter' }, [
      el('div', { className: 'bs-meter-labels' }, [
        el('span', null, ['Window ', windowValEl]),
        el('span', { className: 'bs-meter-budget' }, ['Comparisons ', budgetValEl]),
        el('span', null, ['Remaining ', remainingValEl])
      ]),
      el('div', { className: 'bs-meter-track', 'aria-hidden': 'true' }, [meterFillEl])
    ])
  ]);

  const arrayMount = el('div', { style: { width: '100%' } });

  // Open Comparison Motion Strip
  const midLabelEl = el('span', null, '');
  const midChipEl = el('div', { className: 'bs-bridge-chip bs-bridge-chip--mid' }, [midLabelEl]);
  const opEl = el('span', { className: 'bs-bridge-op' }, '?');
  const targetChipEl = el('div', { className: 'bs-bridge-chip' }, '');
  const bridgeRowEl = el('div', { className: 'bs-bridge-row', dataset: { visible: 'false' } }, [
    midChipEl,
    opEl,
    targetChipEl
  ]);
  const captionEl = el('div', { className: 'bs-bridge-caption' }, '');

  const bridgeEl = el('div', { className: 'bs-bridge', dataset: { tone: 'info' } }, [
    bridgeRowEl,
    captionEl
  ]);

  const wrap = el('div', { className: 'bs-stage-wrap' }, [
    hudEl,
    arrayMount,
    bridgeEl
  ]);
  stageContainer.appendChild(wrap);

  const arrayView = createArrayView(arrayMount, {
    mode: 'cells',
    showIndices: true
  });

  let lastReducedMotion = false;

  const meterState = { hasValue: false, leftPct: 0, rightPct: 100, opacity: 1 };

  const tweens = createTweenRunner({
    isReducedMotion: () => lastReducedMotion || typeof requestAnimationFrame !== 'function'
  });

  function applyMeterPaint(leftPct, rightPct, opacity) {
    meterState.leftPct = leftPct;
    meterState.rightPct = rightPct;
    meterState.opacity = opacity;
    meterFillEl.style.left = `${leftPct.toFixed(2)}%`;
    meterFillEl.style.width = `${Math.max(0, rightPct - leftPct).toFixed(2)}%`;
    meterFillEl.style.opacity = String(Math.round(opacity * 1000) / 1000);
  }

  return {
    render(step, context) {
      if (!step) return;
      const state = step.state || {};
      const items = state.items || [];
      const n = items.length;
      const low = state.low ?? 0;
      const high = state.high ?? -1;
      const mid = state.mid;
      const remaining = low <= high ? high - low + 1 : 0;
      const durationMs = context?.durationMs ?? 460;
      const isReset = context?.direction === 'reset';

      lastReducedMotion = Boolean(context?.reducedMotion);

      // Update Target Beacon & Search-Space Halving Meter (locked left/right RAF tween!)
      targetValEl.textContent = formatValue(state.target);
      targetBeacon.dataset.found = step.operation === 'FOUND' ? 'true' : 'false';

      windowValEl.textContent = low <= high ? `[${low} .. ${high}]` : `crossed (${low} > ${high})`;
      const maxCmp = n > 0 ? Math.ceil(Math.log2(n + 1)) : 0;
      const curCmp = step.metrics?.comparisons ?? 0;
      budgetValEl.textContent = `${curCmp} of ≤${maxCmp}`;
      const pct = n > 0 ? Math.round((remaining / n) * 100) : 0;
      remainingValEl.textContent = `${remaining} / ${n} (${pct}%)`;

      const meterDur = isReset || lastReducedMotion || durationMs <= 0 ? 0 : Math.max(480, durationMs);
      if (n > 0 && remaining > 0) {
        const targetLeftPct = (low / n) * 100;
        const targetRightPct = ((high + 1) / n) * 100;
        meterFillEl.dataset.tone = step.operation === 'FOUND' ? 'done' : 'active';
        if (!meterState.hasValue || meterDur <= 0) {
          tweens.cancel('meter');
          meterState.hasValue = true;
          applyMeterPaint(targetLeftPct, targetRightPct, 1);
        } else {
          const fromLeft = meterState.leftPct;
          const fromRight = meterState.rightPct;
          const fromOp = meterState.opacity;
          tweens.animate({
            key: 'meter',
            duration: meterDur,
            easing: easings.easeOutCubic,
            onUpdate(t) {
              applyMeterPaint(
                lerp(fromLeft, targetLeftPct, t),
                lerp(fromRight, targetRightPct, t),
                lerp(fromOp, 1, Math.min(1, t * 2))
              );
            }
          });
        }
      } else {
        meterFillEl.dataset.tone = 'warn';
        if (!meterState.hasValue || meterDur <= 0) {
          tweens.cancel('meter');
          meterState.hasValue = true;
          applyMeterPaint(0, 0, 0.35);
        } else {
          const fromLeft = meterState.leftPct;
          const fromRight = meterState.rightPct;
          const fromOp = meterState.opacity;
          const midPct = (fromLeft + fromRight) / 2;
          tweens.animate({
            key: 'meter',
            duration: Math.round(meterDur * 0.8),
            easing: easings.easeOutCubic,
            onUpdate(t) {
              applyMeterPaint(
                lerp(fromLeft, midPct, t),
                lerp(fromRight, midPct, t),
                lerp(fromOp, 0.35, t)
              );
            }
          });
        }
      }

      // Render persistent keyed array cells + 60fps spotlight & gliding pointers
      arrayView.render({
        items,
        highlights: step.highlights,
        pointers: step.pointers,
        range: low <= high ? { start: low, end: high } : null,
        transition: step.transition
      }, context);

      // Update Comparison Strip
      bridgeEl.dataset.tone = state.calloutTone || 'info';
      if (mid !== null && mid !== undefined && items[mid] !== undefined) {
        const midVal = items[mid].value;
        bridgeRowEl.dataset.visible = 'true';
        midLabelEl.textContent = `arr[${mid}] = ${formatValue(midVal)}`;
        targetChipEl.textContent = `target = ${formatValue(state.target)}`;
        if (step.operation === 'COMPUTE_MID') {
          opEl.textContent = '?';
        } else if (midVal === state.target) {
          opEl.textContent = '===';
        } else if (midVal < state.target) {
          opEl.textContent = '<';
        } else {
          opEl.textContent = '>';
        }
      } else {
        bridgeRowEl.dataset.visible = 'false';
      }

      captionEl.textContent = state.callout || '';
    },
    destroy: () => {
      tweens.cancelAll();
      arrayView.destroy?.();
    }
  };
}
