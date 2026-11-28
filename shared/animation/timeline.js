import { createEmitter } from '../utilities/events.js';
import { clamp } from '../utilities/dom.js';

export const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2, 4];

/**
 * Create a deterministic timeline player over an immutable array of algorithm steps.
 * Stops all scheduling loops immediately when paused, completed, or destroyed.
 *
 * @param {object} [options]
 * @param {number} [options.baseStepDurationMs=700]
 * @param {number} [options.speed=1]
 * @param {boolean} [options.reducedMotion=false]
 * @param {() => number} [options.now]
 * @param {(cb: (ts: number) => void) => number} [options.raf]
 * @param {(id: number) => void} [options.cancelRaf]
 */
export function createTimelinePlayer(options = {}) {
  const {
    baseStepDurationMs = 1150,
    speed: initialSpeed = 1,
    reducedMotion: initialReducedMotion = false,
    now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
    raf = (cb) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(cb) : setTimeout(() => cb(now()), 16)),
    cancelRaf = (id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id))
  } = options;

  const emitter = createEmitter();

  /** @type {any[]} */
  let steps = [];
  let currentIndex = -1;
  /** @type {'idle' | 'playing' | 'paused' | 'completed'} */
  let status = 'idle';
  let speed = clamp(Number(initialSpeed) || 1, 0.25, 4);
  let reducedMotion = Boolean(initialReducedMotion);
  let meta = {};

  /** @type {number | null} */
  let rafId = null;
  let lastAdvanceAt = 0;
  let destroyed = false;

  function cancelSchedule() {
    if (rafId !== null) {
      cancelRaf(rafId);
      rafId = null;
    }
  }

  function getStepWaitMs(step) {
    const rawDuration = step?.transition?.durationMs;
    const baseMs = typeof rawDuration === 'number' && rawDuration > 0
      ? Math.max(baseStepDurationMs, rawDuration + 220)
      : baseStepDurationMs;
    // Under reduced motion, keep a readable cadence during auto-play while transitionDurationMs = 0.
    const cadenceBase = reducedMotion ? Math.max(550, baseMs) : baseMs;
    return Math.max(80, cadenceBase / speed);
  }

  function getVisualTransitionMs(step, direction) {
    if (reducedMotion || direction === 'reset') return 0;
    const raw = step?.transition?.durationMs;
    const base = typeof raw === 'number' && raw > 0 ? raw : 540;
    return Math.round(base / speed);
  }

  function snapshotState() {
    const total = steps.length;
    const step = currentIndex >= 0 && currentIndex < total ? steps[currentIndex] : null;
    return {
      status,
      currentIndex,
      total,
      speed,
      reducedMotion,
      step,
      meta,
      canStepBack: total > 0 && currentIndex > 0,
      canStepForward: total > 0 && currentIndex < total - 1,
      isAtStart: total === 0 || currentIndex <= 0,
      isAtEnd: total > 0 && currentIndex === total - 1
    };
  }

  function emitStateChange() {
    emitter.emit('stateChange', snapshotState());
  }

  function goToIndex(targetIndex, direction) {
    if (destroyed || steps.length === 0) return null;
    const nextIdx = clamp(Math.floor(targetIndex), 0, steps.length - 1);
    const previousStep = currentIndex >= 0 && currentIndex < steps.length ? steps[currentIndex] : null;
    const previousIndex = currentIndex;
    currentIndex = nextIdx;
    const step = steps[currentIndex];
    const durationMs = getVisualTransitionMs(step, direction);

    const payload = {
      step,
      previousStep,
      index: currentIndex,
      previousIndex,
      total: steps.length,
      direction,
      durationMs,
      reducedMotion,
      speed
    };

    emitter.emit('step', payload);
    emitStateChange();
    return payload;
  }

  function pauseInternal(reason = 'manual') {
    const wasPlaying = status === 'playing';
    cancelSchedule();
    if (steps.length === 0) {
      status = 'idle';
    } else if (currentIndex >= steps.length - 1) {
      status = 'completed';
    } else {
      status = 'paused';
    }
    if (wasPlaying) {
      emitter.emit('pause', { reason, ...snapshotState() });
    }
    emitStateChange();
  }

  function tick(timestamp) {
    if (destroyed || status !== 'playing') {
      rafId = null;
      return;
    }

    if (currentIndex >= steps.length - 1) {
      cancelSchedule();
      status = 'completed';
      emitter.emit('complete', snapshotState());
      emitStateChange();
      return;
    }

    const currentStep = steps[currentIndex];
    const waitMs = getStepWaitMs(currentStep);

    if (timestamp - lastAdvanceAt >= waitMs) {
      lastAdvanceAt = timestamp;
      goToIndex(currentIndex + 1, 'forward');

      if (currentIndex >= steps.length - 1) {
        cancelSchedule();
        status = 'completed';
        emitter.emit('complete', snapshotState());
        emitStateChange();
        return;
      }
    }

    rafId = raf(tick);
  }

  /**
   * Load a new immutable step trace and jump cleanly to initialIndex (default 0).
   * @param {any[]} nextSteps
   * @param {{ initialIndex?: number, meta?: Record<string, unknown> }} [loadOptions]
   */
  function setSteps(nextSteps, loadOptions = {}) {
    if (destroyed) return;
    if (!Array.isArray(nextSteps)) {
      throw new TypeError('TimelinePlayer.setSteps expects an array of steps');
    }
    cancelSchedule();
    steps = nextSteps.slice();
    meta = loadOptions.meta ? { ...loadOptions.meta } : {};
    currentIndex = -1;

    if (steps.length === 0) {
      status = 'idle';
      emitter.emit('stepsLoaded', snapshotState());
      emitStateChange();
      return;
    }

    const startIdx = clamp(loadOptions.initialIndex ?? 0, 0, steps.length - 1);
    status = startIdx === steps.length - 1 && steps.length > 1 ? 'completed' : 'paused';
    emitter.emit('stepsLoaded', { total: steps.length, meta });
    goToIndex(startIdx, 'reset');
  }

  function play() {
    if (destroyed || steps.length === 0) return;
    if (status === 'playing') return;

    if (steps.length === 1) {
      goToIndex(0, 'reset');
      status = 'completed';
      emitter.emit('complete', snapshotState());
      emitStateChange();
      return;
    }

    if (currentIndex >= steps.length - 1) {
      goToIndex(0, 'reset');
    }

    status = 'playing';
    lastAdvanceAt = now();
    emitter.emit('play', snapshotState());
    emitStateChange();
    cancelSchedule();
    rafId = raf(tick);
  }

  function pause() {
    if (destroyed) return;
    pauseInternal('manual');
  }

  function togglePlay() {
    if (status === 'playing') {
      pause();
    } else {
      play();
    }
  }

  function stepForward() {
    if (destroyed || steps.length === 0) return false;
    if (status === 'playing') pauseInternal('step');
    if (currentIndex >= steps.length - 1) return false;
    goToIndex(currentIndex + 1, 'forward');
    if (currentIndex >= steps.length - 1) {
      status = 'completed';
      emitter.emit('complete', snapshotState());
      emitStateChange();
    }
    return true;
  }

  function stepBackward() {
    if (destroyed || steps.length === 0) return false;
    if (status === 'playing') pauseInternal('step');
    if (currentIndex <= 0) return false;
    status = 'paused';
    goToIndex(currentIndex - 1, 'backward');
    return true;
  }

  function seek(index) {
    if (destroyed || steps.length === 0) return;
    if (status === 'playing') pauseInternal('seek');
    const target = clamp(Math.floor(index), 0, steps.length - 1);
    const direction = target > currentIndex ? 'jump' : target < currentIndex ? 'backward' : 'jump';
    status = target === steps.length - 1 && steps.length > 1 ? 'completed' : 'paused';
    goToIndex(target, direction);
  }

  function restart() {
    if (destroyed || steps.length === 0) return;
    cancelSchedule();
    status = 'paused';
    goToIndex(0, 'reset');
    emitter.emit('reset', snapshotState());
  }

  function jumpToEnd() {
    if (destroyed || steps.length === 0) return;
    cancelSchedule();
    status = 'completed';
    goToIndex(steps.length - 1, 'jump');
    emitter.emit('complete', snapshotState());
    emitStateChange();
  }

  function setSpeed(nextSpeed) {
    const parsed = Number(nextSpeed);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    speed = clamp(parsed, 0.25, 4);
    if (typeof document !== 'undefined' && document.documentElement) {
      const style = document.documentElement.style;
      style.setProperty('--anim-speed-scale', String(speed));
      style.setProperty('--dur-micro', `${Math.round(200 / speed)}ms`);
      style.setProperty('--dur-step', `${Math.round(460 / speed)}ms`);
      style.setProperty('--dur-mutation', `${Math.round(560 / speed)}ms`);
    }
    emitter.emit('speedChange', { speed });
    emitStateChange();
  }

  function setReducedMotion(flag) {
    reducedMotion = Boolean(flag);
    emitStateChange();
  }

  function destroy() {
    destroyed = true;
    cancelSchedule();
    emitter.clear();
  }

  return {
    setSteps,
    play,
    pause,
    togglePlay,
    stepForward,
    stepBackward,
    seek,
    restart,
    jumpToEnd,
    setSpeed,
    setReducedMotion,
    getState: snapshotState,
    getSteps: () => steps.slice(),
    on: emitter.on,
    once: emitter.once,
    off: emitter.off,
    destroy
  };
}
