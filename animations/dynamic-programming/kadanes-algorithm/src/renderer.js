import { easings, lerp } from '../../../../shared/animation/easing.js';
import { createTweenRunner } from '../../../../shared/animation/tween.js';
import { createArrayView } from '../../../../shared/components/array-view.js';
import { el } from '../../../../shared/utilities/dom.js';
import { formatValue } from '../../../../shared/utilities/format.js';

export function createRenderer(stageContainer) {
  const currSumValEl = el('span', { className: 'kd-beacon-val' }, '—');
  const currBeacon = el('div', { className: 'kd-beacon' }, [
    el('span', { className: 'kd-beacon-kicker' }, 'Current'),
    currSumValEl
  ]);

  const bestSumValEl = el('span', { className: 'kd-beacon-val' }, '—');
  const bestBeacon = el('div', {
    className: 'kd-beacon kd-beacon--best',
    dataset: { updated: 'false' }
  }, [
    el('span', { className: 'kd-beacon-kicker' }, 'Best Sum'),
    bestSumValEl
  ]);

  const currRangeValEl = el('strong', null, '—');
  const bestRangeValEl = el('strong', null, '—');
  const meterFillEl = el('div', { className: 'kd-meter-fill', dataset: { tone: 'active' } });

  const hudEl = el('div', { className: 'kd-hud' }, [
    el('div', { className: 'kd-beacons' }, [currBeacon, bestBeacon]),
    el('div', { className: 'kd-meter' }, [
      el('div', { className: 'kd-meter-labels' }, [
        el('span', null, ['Active ', currRangeValEl]),
        el('span', null, ['Best ', bestRangeValEl])
      ]),
      el('div', { className: 'kd-meter-track', 'aria-hidden': 'true' }, [meterFillEl])
    ])
  ]);

  const arrayMount = el('div', { style: { width: '100%' } });

  const leftChipEl = el('div', { className: 'kd-bridge-chip kd-bridge-chip--left' }, '');
  const opEl = el('span', { className: 'kd-bridge-op' }, 'vs');
  const rightChipEl = el('div', { className: 'kd-bridge-chip kd-bridge-chip--right' }, '');
  const bridgeRowEl = el('div', { className: 'kd-bridge-row', dataset: { visible: 'false' } }, [
    leftChipEl,
    opEl,
    rightChipEl
  ]);
  const captionEl = el('div', { className: 'kd-bridge-caption' }, '');

  const bridgeEl = el('div', { className: 'kd-bridge', dataset: { tone: 'info' } }, [
    bridgeRowEl,
    captionEl
  ]);

  const wrap = el('div', { className: 'kd-stage-wrap' }, [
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
  const meterState = { hasValue: false, leftPct: 0, rightPct: 0 };

  const tweens = createTweenRunner({
    isReducedMotion: () => lastReducedMotion || typeof requestAnimationFrame !== 'function'
  });

  function applyMeterPaint(leftPct, rightPct) {
    meterState.leftPct = leftPct;
    meterState.rightPct = rightPct;
    meterFillEl.style.left = `${leftPct.toFixed(2)}%`;
    meterFillEl.style.width = `${Math.max(0, rightPct - leftPct).toFixed(2)}%`;
  }

  return {
    render(step, context) {
      if (!step) return;
      const state = step.state || {};
      const items = state.items || [];
      const n = items.length;
      const currStart = state.currStart ?? 0;
      const activeEnd = state.activeEnd ?? 0;
      const bestStart = state.bestStart ?? 0;
      const bestEnd = state.bestEnd ?? 0;
      const durationMs = context?.durationMs ?? 460;
      const isReset = context?.direction === 'reset';

      lastReducedMotion = Boolean(context?.reducedMotion);

      currSumValEl.textContent = formatValue(state.currSum);
      bestSumValEl.textContent = formatValue(state.bestSum);
      bestBeacon.dataset.updated = state.bestUpdated ? 'true' : 'false';

      currRangeValEl.textContent = `[${currStart} .. ${activeEnd}]`;
      bestRangeValEl.textContent = `[${bestStart} .. ${bestEnd}]`;

      const targetLeftPct = n > 0 ? (currStart / n) * 100 : 0;
      const targetRightPct = n > 0 ? ((activeEnd + 1) / n) * 100 : 0;
      meterFillEl.dataset.tone = state.calloutTone === 'done'
        ? 'done'
        : state.calloutTone === 'warn'
          ? 'warn'
          : 'active';

      const meterDur = isReset || lastReducedMotion || durationMs <= 0 ? 0 : Math.max(420, durationMs);
      if (!meterState.hasValue || meterDur <= 0) {
        tweens.cancel('meter');
        meterState.hasValue = true;
        applyMeterPaint(targetLeftPct, targetRightPct);
      } else {
        const fromLeft = meterState.leftPct;
        const fromRight = meterState.rightPct;
        tweens.animate({
          key: 'meter',
          duration: meterDur,
          easing: easings.easeOutCubic,
          onUpdate(t) {
            applyMeterPaint(
              lerp(fromLeft, targetLeftPct, t),
              lerp(fromRight, targetRightPct, t)
            );
          }
        });
      }

      arrayView.render({
        items,
        highlights: step.highlights,
        pointers: step.pointers,
        range: n > 0 ? { start: currStart, end: activeEnd } : null,
        transition: step.transition
      }, context);

      bridgeEl.dataset.tone = state.calloutTone || 'info';
      const expr = state.compareExpr;
      if (expr) {
        bridgeRowEl.dataset.visible = 'true';
        leftChipEl.textContent = `${expr.leftLabel}: ${expr.leftVal}`;
        opEl.textContent = expr.op;
        rightChipEl.textContent = `${expr.rightLabel}: ${expr.rightVal}`;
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
