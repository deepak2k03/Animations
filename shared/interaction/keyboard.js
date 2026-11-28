import { SPEED_OPTIONS } from '../animation/timeline.js';

/**
 * Determine whether the keyboard event originated inside an interactive text/form control.
 * @param {EventTarget | null} target
 * @returns {boolean}
 */
export function isEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

/**
 * Bind accessible keyboard shortcuts for playback, speed, and help modal.
 *
 * @param {ReturnType<import('../animation/timeline.js').createTimelinePlayer>} player
 * @param {{ target?: EventTarget, onToggleHelp?: () => void }} [options]
 */
export function bindKeyboardShortcuts(player, options = {}) {
  const {
    target = typeof document !== 'undefined' ? document : null,
    onToggleHelp
  } = options;

  if (!target || typeof target.addEventListener !== 'function') {
    return () => {};
  }

  function stepSpeed(delta) {
    const current = player.getState().speed;
    let idx = SPEED_OPTIONS.indexOf(current);
    if (idx === -1) {
      idx = SPEED_OPTIONS.findIndex((s) => s >= current);
      if (idx === -1) idx = SPEED_OPTIONS.length - 1;
    }
    const nextIdx = Math.max(0, Math.min(SPEED_OPTIONS.length - 1, idx + delta));
    player.setSpeed(SPEED_OPTIONS[nextIdx]);
  }

  function onKeyDown(event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (isEditableTarget(event.target)) return;

    switch (event.key) {
      case ' ':
      case 'k':
      case 'K':
        event.preventDefault();
        player.togglePlay();
        break;
      case 'ArrowRight':
      case 'l':
      case 'L':
      case '.':
        event.preventDefault();
        player.stepForward();
        break;
      case 'ArrowLeft':
      case 'j':
      case 'J':
      case ',':
        event.preventDefault();
        player.stepBackward();
        break;
      case 'Home':
      case 'r':
      case 'R':
        event.preventDefault();
        player.restart();
        break;
      case 'End':
        event.preventDefault();
        player.jumpToEnd();
        break;
      case ']':
        event.preventDefault();
        stepSpeed(1);
        break;
      case '[':
        event.preventDefault();
        stepSpeed(-1);
        break;
      case '?':
        if (onToggleHelp) {
          event.preventDefault();
          onToggleHelp();
        }
        break;
      default:
        break;
    }
  }

  target.addEventListener('keydown', onKeyDown);
  return () => target.removeEventListener('keydown', onKeyDown);
}

export const KEYBOARD_SHORTCUTS = [
  { keys: 'Space / K', action: 'Play or pause animation' },
  { keys: '→ / L / .', action: 'Step forward one step' },
  { keys: '← / J / ,', action: 'Step backward one step' },
  { keys: 'Home / R', action: 'Restart to step 1' },
  { keys: 'End', action: 'Jump to final state' },
  { keys: '[ / ]', action: 'Decrease / increase speed' },
  { keys: '?', action: 'Show or close keyboard shortcuts' }
];
