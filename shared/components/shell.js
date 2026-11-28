import { createTimelinePlayer } from '../animation/timeline.js';
import { createCodePanel } from '../educational/code-panel.js';
import { createExplanationPanel } from '../educational/explanation-panel.js';
import { createVariablesPanel } from '../educational/variables-panel.js';
import { createPlaybackControls } from '../interaction/controls.js';
import { bindKeyboardShortcuts, KEYBOARD_SHORTCUTS } from '../interaction/keyboard.js';
import { createThemeManager } from '../interaction/theme.js';
import { el } from '../utilities/dom.js';
import { createLegend } from './legend.js';
import { createStatusBanner } from './status-banner.js';

/**
 * Assemble the complete responsive editorial workspace shell for any DSA animation.
 * Connects theme, reduced-motion, player, synchronized educational panels, controls,
 * keyboard shortcuts, and shortcuts help modal.
 *
 * @param {HTMLElement} root
 * @param {object} config
 * @param {string} config.title
 * @param {string} config.category
 * @param {string} [config.subtitle]
 * @param {Array<{ state: string, label: string }>} [config.legend]
 * @param {{ title?: string, language?: string, lines: string[] }} config.code
 * @param {number} [config.baseStepDurationMs=700]
 */
export function createAnimationShell(root, config) {
  const {
    title,
    category,
    subtitle = '',
    legend = [],
    code,
    baseStepDurationMs = 1150
  } = config;

  let player;
  const themeManager = createThemeManager({
    onReducedMotionChange: (flag) => {
      player?.setReducedMotion(flag);
    }
  });

  player = createTimelinePlayer({
    baseStepDurationMs,
    reducedMotion: themeManager.isReducedMotion()
  });

  // Top Header Controls
  const themeBtn = el('button', {
    type: 'button',
    className: 'dsa-btn dsa-btn--ghost',
    'aria-label': 'Toggle light or dark theme',
    onClick: () => {
      const next = themeManager.toggleTheme();
      themeBtn.textContent = next === 'dark' ? 'Light theme' : 'Dark theme';
    }
  }, themeManager.getTheme() === 'dark' ? 'Light theme' : 'Dark theme');

  let shortcutsBackdrop;
  function setHelpOpen(open) {
    if (!shortcutsBackdrop) return;
    shortcutsBackdrop.hidden = !open;
  }

  const headerEl = el('header', { className: 'dsa-header' }, [
    el('div', { className: 'dsa-title-group' }, [
      el('span', { className: 'dsa-category-pill' }, category),
      el('h1', { className: 'dsa-title' }, title),
      subtitle ? el('p', { className: 'dsa-subtitle' }, subtitle) : null
    ]),
    el('div', { className: 'dsa-header-actions' }, [
      themeBtn
    ])
  ]);

  // Stage Area
  const stageToolbarLeft = el('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' } });
  const stageToolbarRight = el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } });
  const stageToolbar = el('div', { className: 'dsa-stage-toolbar' }, [
    stageToolbarLeft,
    stageToolbarRight
  ]);

  const legendControl = createLegend(stageToolbarLeft, legend);
  const stageCanvas = el('div', { className: 'dsa-stage-canvas' });
  const statusContainer = el('div', { style: { padding: '0 14px 10px' } });
  const statusBanner = createStatusBanner(statusContainer);

  const stageCard = el('section', {
    className: 'dsa-stage-card',
    'aria-label': `${title} visual stage`
  }, [
    stageToolbar,
    stageCanvas,
    statusContainer
  ]);

  // Bottom Dock (Compact Custom Input Bar tucked below Transport in Stage Column)
  const inputMount = el('div');
  const dockEl = el('div', { className: 'dsa-dock' }, [
    inputMount
  ]);

  // Transport and Input Bar sit directly beneath the visual stage so everything fits above the fold.
  const transportMount = el('div');
  const stageColumn = el('div', { className: 'dsa-stage-column' }, [stageCard, transportMount, dockEl]);

  // Cohesive Hairline-Divided Educational Inspector Column
  const inspectorColumn = el('aside', {
    className: 'dsa-inspector',
    'aria-label': 'Explanation, variables, and code trace'
  });

  const explanationPanel = createExplanationPanel(inspectorColumn);
  const variablesPanel = createVariablesPanel(inspectorColumn);
  const codePanel = createCodePanel(inspectorColumn, code || { title: 'Algorithm', lines: [] });

  const mainWorkspace = el('main', { className: 'dsa-workspace' }, [
    stageColumn,
    inspectorColumn
  ]);

  const controls = createPlaybackControls(transportMount, player);

  // Shortcuts Help Modal
  const closeHelpBtn = el('button', {
    type: 'button',
    className: 'dsa-btn',
    onClick: () => setHelpOpen(false)
  }, 'Close');

  shortcutsBackdrop = el('div', {
    className: 'dsa-modal-backdrop',
    hidden: true,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'Keyboard shortcuts',
    onClick: (event) => {
      if (event.target === shortcutsBackdrop) setHelpOpen(false);
    }
  }, [
    el('div', { className: 'dsa-modal' }, [
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' } }, [
        el('strong', null, 'Keyboard Shortcuts'),
        closeHelpBtn
      ]),
      el('div', { style: { display: 'grid', gap: '8px' } }, KEYBOARD_SHORTCUTS.map((item) =>
        el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', fontSize: '0.86rem' } }, [
          el('span', null, item.action),
          el('kbd', { className: 'dsa-kbd' }, item.keys)
        ])
      ))
    ])
  ]);

  const shellEl = el('div', { className: 'dsa-shell' }, [
    headerEl,
    mainWorkspace,
    shortcutsBackdrop
  ]);

  root.appendChild(shellEl);

  // Synchronize Educational Panels cleanly on every step event.
  const unsubStep = player.on('step', ({ step, index, total, reducedMotion, durationMs, direction }) => {
    const isPlaying = player.getState().status === 'playing';
    explanationPanel.renderStep(step, { index, total, isPlaying, reducedMotion });
    variablesPanel.render(step?.variables, step?.changedVars, step?.metrics);
    codePanel.highlight(step?.codeLine ?? null, step?.codeAnnotations || null, {
      durationMs,
      reducedMotion,
      direction
    });

    if (step?.phase === 'complete' && step?.summary) {
      statusBanner.setStatus(step.summary, step.summaryTone || 'done');
    } else {
      statusBanner.clear();
    }
  });

  const unsubKeyboard = bindKeyboardShortcuts(player, {
    onToggleHelp: () => setHelpOpen(shortcutsBackdrop.hidden)
  });

  const onEscape = (event) => {
    if (event.key === 'Escape' && !shortcutsBackdrop.hidden) {
      setHelpOpen(false);
    }
  };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('keydown', onEscape);
  }

  return {
    root: shellEl,
    player,
    themeManager,
    stageCanvas,
    stageToolbarRight,
    inputMount,
    legendControl,
    statusBanner,
    explanationPanel,
    variablesPanel,
    codePanel,
    controls,
    destroy: () => {
      unsubStep();
      unsubKeyboard();
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('keydown', onEscape);
      }
      controls.destroy();
      codePanel.destroy?.();
      themeManager.destroy();
      player.destroy();
    }
  };
}
