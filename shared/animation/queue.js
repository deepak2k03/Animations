/**
 * Cancellable sequential micro-animation queue for multi-beat choreography within a step.
 */

export function createAnimationQueue() {
  /** @type {Array<(signal: { cancelled: boolean }) => Promise<void> | void>} */
  let tasks = [];
  let running = false;
  let activeSignal = { cancelled: false };

  /**
   * Enqueue a micro-step function.
   * @param {(signal: { cancelled: boolean }) => Promise<void> | void} taskFn
   */
  function enqueue(taskFn) {
    if (typeof taskFn !== 'function') {
      throw new TypeError('AnimationQueue.enqueue expects a function');
    }
    tasks.push(taskFn);
  }

  /**
   * Execute queued tasks sequentially until empty or cancelled.
   */
  async function run() {
    if (running) return;
    running = true;
    const signal = { cancelled: false };
    activeSignal = signal;

    try {
      while (tasks.length > 0 && !signal.cancelled) {
        const nextTask = tasks.shift();
        await nextTask(signal);
      }
    } finally {
      if (activeSignal === signal) {
        running = false;
      }
    }
  }

  /**
   * Cancel any in-flight and queued tasks immediately.
   */
  function cancel() {
    activeSignal.cancelled = true;
    tasks = [];
    running = false;
  }

  return {
    enqueue,
    run,
    cancel,
    isRunning: () => running,
    size: () => tasks.length
  };
}
