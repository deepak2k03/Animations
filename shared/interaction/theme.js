import { createEmitter } from '../utilities/events.js';

const THEME_STORAGE_KEY = 'dsa-engine-theme';

function readStorage(key) {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage failures under sandboxed file:// origins.
  }
}

/**
 * Manage light/dark theme and automatic prefers-reduced-motion synchronization cleanly.
 *
 * @param {{ root?: HTMLElement, onReducedMotionChange?: (val: boolean) => void }} [options]
 */
export function createThemeManager(options = {}) {
  const root = options.root || (typeof document !== 'undefined' ? document.documentElement : null);
  const emitter = createEmitter();

  const colorQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
  const motionQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  const savedTheme = readStorage(THEME_STORAGE_KEY);
  let theme = savedTheme === 'dark' || savedTheme === 'light'
    ? savedTheme
    : (colorQuery?.matches ? 'dark' : 'light');

  // Always follow live OS/browser prefers-reduced-motion (never trap stale localStorage flags).
  let reducedMotion = Boolean(motionQuery?.matches);

  function apply() {
    if (root && root.setAttribute) {
      root.setAttribute('data-theme', theme);
      root.setAttribute('data-reduced-motion', reducedMotion ? 'true' : 'false');
    }
  }

  function setTheme(nextTheme) {
    theme = nextTheme === 'dark' ? 'dark' : 'light';
    writeStorage(THEME_STORAGE_KEY, theme);
    apply();
    emitter.emit('themeChange', { theme });
  }

  function toggleTheme() {
    setTheme(theme === 'dark' ? 'light' : 'dark');
    return theme;
  }

  function setReducedMotion(flag) {
    reducedMotion = Boolean(flag);
    apply();
    options.onReducedMotionChange?.(reducedMotion);
    emitter.emit('reducedMotionChange', { reducedMotion });
  }

  function toggleReducedMotion() {
    setReducedMotion(!reducedMotion);
    return reducedMotion;
  }

  const onMotionMediaChange = (event) => {
    reducedMotion = Boolean(event.matches);
    apply();
    options.onReducedMotionChange?.(reducedMotion);
    emitter.emit('reducedMotionChange', { reducedMotion });
  };

  if (motionQuery && typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', onMotionMediaChange);
  }

  apply();

  return {
    getTheme: () => theme,
    isReducedMotion: () => reducedMotion,
    setTheme,
    toggleTheme,
    setReducedMotion,
    toggleReducedMotion,
    on: emitter.on,
    destroy: () => {
      if (motionQuery && typeof motionQuery.removeEventListener === 'function') {
        motionQuery.removeEventListener('change', onMotionMediaChange);
      }
      emitter.clear();
    }
  };
}
