import { createDropdown } from '../components/dropdown.js';
import { el } from '../utilities/dom.js';
import { SPEED_OPTIONS } from '../animation/timeline.js';

/**
 * Create accessible transport playback controls wired to a TimelinePlayer.
 *
 * @param {HTMLElement} container
 * @param {ReturnType<import('../animation/timeline.js').createTimelinePlayer>} player
 * @param {{ speedOptions?: number[] }} [options]
 */
export function createPlaybackControls(container, player, options = {}) {
  const speedOptions = options.speedOptions || SPEED_OPTIONS;

  const restartBtn = el('button', {
    type: 'button',
    className: 'dsa-btn dsa-btn--icon',
    'aria-label': 'Restart animation (Home)',
    title: 'Restart (Home)',
    onClick: () => player.restart()
  }, '⏮');

  const backBtn = el('button', {
    type: 'button',
    className: 'dsa-btn dsa-btn--icon',
    'aria-label': 'Step backward (Left Arrow)',
    title: 'Step backward (←)',
    onClick: () => player.stepBackward()
  }, '◀');

  const playBtn = el('button', {
    type: 'button',
    className: 'dsa-btn dsa-btn--primary',
    'aria-label': 'Play animation (Space)',
    title: 'Play / Pause (Space)',
    onClick: () => player.togglePlay()
  }, 'Play');

  const forwardBtn = el('button', {
    type: 'button',
    className: 'dsa-btn dsa-btn--icon',
    'aria-label': 'Step forward (Right Arrow)',
    title: 'Step forward (→)',
    onClick: () => player.stepForward()
  }, '▶');

  const endBtn = el('button', {
    type: 'button',
    className: 'dsa-btn dsa-btn--icon',
    'aria-label': 'Jump to final step (End)',
    title: 'Jump to end (End)',
    onClick: () => player.jumpToEnd()
  }, '⏭');

  const scrubber = el('input', {
    type: 'range',
    className: 'dsa-range',
    min: '0',
    max: '0',
    value: '0',
    'aria-label': 'Timeline step scrubber',
    onInput: (event) => {
      const idx = Number(event.target.value);
      player.seek(idx);
    }
  });

  const counterEl = el('span', {
    className: 'dsa-step-counter',
    'aria-live': 'off'
  }, 'Step 0 / 0');

  const speedDropdown = createDropdown({
    id: 'dsa-speed-select',
    ariaLabel: 'Playback speed',
    compact: true,
    value: String(player.getState().speed ?? 1),
    options: speedOptions.map((spd) => ({ value: String(spd), label: `${spd}×` })),
    onChange: (val) => {
      player.setSpeed(Number(val));
    }
  });

  function sync(state) {
    const hasSteps = state.total > 0;
    restartBtn.disabled = !hasSteps || state.isAtStart;
    backBtn.disabled = !state.canStepBack;
    forwardBtn.disabled = !state.canStepForward;
    endBtn.disabled = !hasSteps || state.isAtEnd;
    playBtn.disabled = !hasSteps;

    const isPlaying = state.status === 'playing';
    playBtn.textContent = isPlaying ? 'Pause' : state.isAtEnd && state.total > 1 ? 'Replay' : 'Play';
    playBtn.setAttribute('aria-label', isPlaying ? 'Pause animation (Space)' : 'Play animation (Space)');

    scrubber.max = String(Math.max(0, state.total - 1));
    scrubber.value = String(Math.max(0, state.currentIndex));
    scrubber.disabled = state.total <= 1;

    const displayStep = hasSteps ? state.currentIndex + 1 : 0;
    counterEl.textContent = `Step ${displayStep} / ${state.total}`;

    if (speedDropdown.getValue() !== String(state.speed)) {
      speedDropdown.setValue(String(state.speed));
    }
  }

  const root = el('div', {
    className: 'dsa-transport',
    role: 'region',
    'aria-label': 'Playback controls'
  }, [
    el('div', { className: 'dsa-transport-buttons' }, [
      restartBtn,
      backBtn,
      playBtn,
      forwardBtn,
      endBtn
    ]),
    el('div', { className: 'dsa-scrubber-wrap' }, [
      scrubber,
      counterEl
    ]),
    el('div', { className: 'dsa-speed-group' }, [
      el('label', { for: 'dsa-speed-select' }, 'Speed'),
      speedDropdown.root
    ])
  ]);

  container.appendChild(root);
  const unsub = player.on('stateChange', sync);
  sync(player.getState());

  return {
    root,
    destroy: () => {
      unsub();
      speedDropdown.destroy();
    }
  };
}
