import { createDropdown } from '../components/dropdown.js';
import { el } from '../utilities/dom.js';

/**
 * Build a reusable custom-input bar with labeled fields, presets dropdown, deterministic Randomize,
 * Apply submit, and accessible inline error reporting (role="alert").
 *
 * @param {HTMLElement} container
 * @param {object} config
 * @param {Array<{ id: string, label: string, value?: string, placeholder?: string, compact?: boolean, ariaLabel?: string }>} config.fields
 * @param {Array<{ id: string, label: string, values: Record<string, string> }>} [config.presets]
 * @param {(values: Record<string, string>) => { ok: boolean, error?: string }} config.onApply
 * @param {() => Record<string, string>} [config.onRandomize]
 */
export function createInputBar(container, config) {
  const { fields = [], presets = [], onApply, onRandomize } = config;

  /** @type {Map<string, HTMLInputElement>} */
  const inputs = new Map();
  let errorEl;
  let presetDropdown = null;

  function setError(message) {
    if (!message) {
      errorEl.hidden = true;
      errorEl.textContent = '';
    } else {
      errorEl.hidden = false;
      errorEl.textContent = message;
    }
  }

  function getValues() {
    const out = {};
    for (const [id, input] of inputs.entries()) {
      out[id] = input.value;
    }
    return out;
  }

  function setValues(nextValues) {
    for (const [id, val] of Object.entries(nextValues)) {
      const input = inputs.get(id);
      if (input && val !== undefined) {
        input.value = String(val);
      }
    }
  }

  function submitValues(values) {
    const outcome = onApply(values);
    if (outcome && outcome.ok === false) {
      setError(outcome.error || 'Invalid input.');
      return false;
    }
    setError('');
    return true;
  }

  const formEl = el('form', {
    className: 'dsa-input-form',
    onSubmit: (event) => {
      event.preventDefault();
      submitValues(getValues());
    }
  });

  for (const field of fields) {
    const inputId = `dsa-field-${field.id}`;
    const input = el('input', {
      id: inputId,
      type: 'text',
      className: 'dsa-input',
      value: field.value ?? '',
      placeholder: field.placeholder ?? '',
      'aria-label': field.ariaLabel || field.label
    });
    inputs.set(field.id, input);

    const wrap = el('div', {
      className: field.compact ? 'dsa-field dsa-field--compact' : 'dsa-field'
    }, [
      el('label', { for: inputId }, field.label),
      input
    ]);
    formEl.appendChild(wrap);
  }

  if (presets.length > 0) {
    presetDropdown = createDropdown({
      id: 'dsa-preset-select',
      ariaLabel: 'Input presets',
      placeholder: 'Load preset…',
      value: '',
      options: presets.map((p) => ({ value: p.id, label: p.label })),
      onChange: (presetId) => {
        const selected = presets.find((p) => p.id === presetId);
        if (!selected) return;
        setValues(selected.values);
        submitValues(getValues());
      }
    });

    formEl.appendChild(el('div', { className: 'dsa-field dsa-field--compact' }, [
      el('label', { for: 'dsa-preset-select' }, 'Preset'),
      presetDropdown.root
    ]));
  }

  const actions = el('div', { className: 'dsa-input-actions' }, [
    el('button', { type: 'submit', className: 'dsa-btn dsa-btn--primary' }, 'Apply'),
    onRandomize
      ? el('button', {
          type: 'button',
          className: 'dsa-btn',
          onClick: () => {
            const generated = onRandomize();
            if (generated) {
              setValues(generated);
              presetDropdown?.setValue('');
              submitValues(getValues());
            }
          }
        }, 'Randomize')
      : null
  ]);
  formEl.appendChild(actions);

  errorEl = el('div', {
    className: 'dsa-error-banner',
    role: 'alert',
    hidden: true
  });

  const root = el('div', { className: 'dsa-input-bar' }, [formEl, errorEl]);
  container.appendChild(root);

  return {
    root,
    getValues,
    setValues,
    setError,
    clearError: () => setError('')
  };
}
