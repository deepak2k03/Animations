import { el, svgEl } from '../utilities/dom.js';

function createChevronSvg() {
  const svg = svgEl('svg', {
    class: 'dsa-dropdown-chevron',
    viewBox: '0 0 16 16',
    width: '14',
    height: '14',
    'aria-hidden': 'true'
  });
  svg.appendChild(svgEl('path', {
    d: 'M4 6l4 4 4-4',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.75',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  }));
  return svg;
}

function createCheckSvg() {
  const svg = svgEl('svg', {
    class: 'dsa-dropdown-check',
    viewBox: '0 0 16 16',
    width: '13',
    height: '13',
    'aria-hidden': 'true'
  });
  svg.appendChild(svgEl('path', {
    d: 'M3.5 8.5l3 3 6-6.5',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.9',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  }));
  return svg;
}

/**
 * Create a styled, keyboard-accessible custom dropdown that auto-flips upward
 * when near the bottom of the viewport.
 *
 * @param {object} config
 * @param {string} [config.id]
 * @param {string} [config.ariaLabel]
 * @param {string} [config.placeholder='Select…']
 * @param {string} [config.value='']
 * @param {boolean} [config.compact=false]
 * @param {Array<{ value: string, label: string }>} config.options
 * @param {(value: string) => void} [config.onChange]
 */
export function createDropdown(config) {
  const {
    id,
    ariaLabel,
    placeholder = 'Select…',
    value: initialValue = '',
    compact = false,
    options = [],
    onChange
  } = config;

  let currentValue = String(initialValue ?? '');
  let isOpen = false;
  let focusedIndex = -1;

  const menuId = id ? `${id}-menu` : `dsa-dd-menu-${Math.random().toString(36).slice(2, 8)}`;
  const labelEl = el('span', { className: 'dsa-dropdown-label' }, '');

  const trigger = el('button', {
    id: id || undefined,
    type: 'button',
    className: compact ? 'dsa-dropdown-trigger dsa-dropdown-trigger--compact' : 'dsa-dropdown-trigger',
    'aria-haspopup': 'listbox',
    'aria-expanded': 'false',
    'aria-controls': menuId,
    'aria-label': ariaLabel || undefined,
    onClick: () => {
      if (isOpen) {
        close();
      } else {
        open();
      }
    },
    onKeydown: (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        if (!isOpen) {
          event.preventDefault();
          open();
          return;
        }
      }
      if (!isOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        moveFocus(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        moveFocus(-1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        setFocusedIndex(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setFocusedIndex(options.length - 1);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (focusedIndex >= 0 && focusedIndex < options.length) {
          selectValue(options[focusedIndex].value);
        }
        close();
      } else if (event.key === 'Tab') {
        close();
      }
    }
  }, [labelEl, createChevronSvg()]);

  const optionEls = options.map((opt, idx) => {
    const item = el('li', {
      role: 'option',
      className: 'dsa-dropdown-option',
      'aria-selected': 'false',
      dataset: { value: String(opt.value) },
      onMouseenter: () => setFocusedIndex(idx),
      onMousedown: (event) => {
        // Prevent trigger blur before click fires
        event.preventDefault();
      },
      onClick: () => {
        selectValue(opt.value);
        close();
        trigger.focus?.();
      }
    }, [
      el('span', { className: 'dsa-dropdown-option-text' }, opt.label),
      createCheckSvg()
    ]);
    return item;
  });

  const menuEl = el('ul', {
    id: menuId,
    role: 'listbox',
    className: 'dsa-dropdown-menu',
    'aria-label': ariaLabel || undefined,
    hidden: true
  }, optionEls);

  const root = el('div', {
    className: 'dsa-dropdown',
    dataset: { open: 'false', placement: 'bottom' }
  }, [trigger, menuEl]);

  function syncUI() {
    const matched = options.find((o) => String(o.value) === currentValue);
    if (matched) {
      labelEl.textContent = matched.label;
      trigger.dataset.placeholder = 'false';
    } else {
      labelEl.textContent = placeholder;
      trigger.dataset.placeholder = 'true';
    }
    for (let i = 0; i < options.length; i += 1) {
      const selected = String(options[i].value) === currentValue;
      optionEls[i].setAttribute('aria-selected', String(selected));
    }
  }

  function setFocusedIndex(idx) {
    if (options.length === 0) return;
    const clamped = Math.max(0, Math.min(options.length - 1, idx));
    focusedIndex = clamped;
    for (let i = 0; i < optionEls.length; i += 1) {
      if (i === clamped) {
        optionEls[i].classList.add('dsa-dropdown-option--focused');
      } else {
        optionEls[i].classList.remove('dsa-dropdown-option--focused');
      }
    }
  }

  function moveFocus(delta) {
    if (options.length === 0) return;
    if (focusedIndex < 0) {
      setFocusedIndex(delta > 0 ? 0 : options.length - 1);
    } else {
      setFocusedIndex((focusedIndex + delta + options.length) % options.length);
    }
  }

  function computePlacement() {
    if (typeof trigger.getBoundingClientRect !== 'function' || typeof window === 'undefined') {
      return 'bottom';
    }
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    return spaceBelow < 220 && spaceAbove > spaceBelow ? 'top' : 'bottom';
  }

  function open() {
    if (isOpen || options.length === 0) return;
    isOpen = true;
    root.dataset.placement = computePlacement();
    root.dataset.open = 'true';
    menuEl.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    const selectedIdx = options.findIndex((o) => String(o.value) === currentValue);
    setFocusedIndex(selectedIdx >= 0 ? selectedIdx : 0);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    root.dataset.open = 'false';
    menuEl.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    focusedIndex = -1;
    for (const item of optionEls) {
      item.classList.remove('dsa-dropdown-option--focused');
    }
  }

  function selectValue(val) {
    const next = String(val ?? '');
    if (next === currentValue) return;
    currentValue = next;
    syncUI();
    onChange?.(currentValue);
  }

  function setValue(val) {
    currentValue = String(val ?? '');
    syncUI();
  }

  const onDocPointerDown = (event) => {
    if (!isOpen) return;
    if (root.contains && !root.contains(event.target)) {
      close();
    }
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('pointerdown', onDocPointerDown);
  }

  syncUI();

  return {
    root,
    trigger,
    menu: menuEl,
    getValue: () => currentValue,
    setValue,
    open,
    close,
    destroy: () => {
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('pointerdown', onDocPointerDown);
      }
    }
  };
}
