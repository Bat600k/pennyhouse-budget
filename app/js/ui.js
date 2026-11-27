// DOM helpers: an escaping html`` template, modals, confirmations, toasts and file downloads.

import { icon } from './icons.js';

const RAW = Symbol('raw');

/** Marks a string as trusted markup so html`` inserts it unescaped. */
export const raw = (value) => ({ [RAW]: String(value) });

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

function toMarkup(value) {
  if (value == null || value === false) return '';
  if (Array.isArray(value)) return value.map(toMarkup).join('');
  if (typeof value === 'object' && RAW in value) return value[RAW];
  return escapeHtml(value);
}

/** Tagged template: interpolations are escaped unless wrapped in raw() or produced by html``. */
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((value, i) => { out += toMarkup(value) + strings[i + 1]; });
  return raw(out);
}

export const markup = (fragment) => toMarkup(fragment);

/** Replaces an element's content with an html`` fragment. */
export function mount(el, fragment) {
  el.innerHTML = toMarkup(fragment);
}

/** Runs `handler(target, event)` for clicks on descendants carrying data-action="name". */
export function onAction(root, handlers) {
  const listener = (event) => {
    const target = event.target.closest('[data-action]');
    if (!target || !root.contains(target)) return;
    const handler = handlers[target.dataset.action];
    if (handler) { event.preventDefault(); handler(target, event); }
  };
  root.addEventListener('click', listener);
  return () => root.removeEventListener('click', listener);
}

export function toast(message) {
  const region = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  region.append(el);
  setTimeout(() => el.remove(), 2800);
}

/**
 * Opens a modal with a form body. `onSubmit(formData, form)` returns false to keep it open.
 * Resolves when it closes. Extra footer buttons come from `actions` ({ label, cls, run }).
 */
export function openModal({ title, body, submitLabel = 'Save', onSubmit, actions = [] }) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = toMarkup(html`
      <form class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" novalidate>
        <div class="modal-head">
          <h2 id="modal-title">${title}</h2>
          <button class="icon-btn" type="button" data-close aria-label="Close">${raw(icon('close'))}</button>
        </div>
        <div class="modal-body">${body}</div>
        <div class="modal-foot">
          ${actions.map((a, i) => html`<button class="btn ${a.cls ?? ''}" type="button" data-extra="${i}">${a.label}</button>`)}
          <button class="btn" type="button" data-close>Cancel</button>
          <button class="btn btn-primary" type="submit">${submitLabel}</button>
        </div>
      </form>`);
    const form = backdrop.querySelector('form');
    const previous = document.activeElement;
    const close = (result) => {
      backdrop.remove();
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
      resolve(result);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(null); };
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-close]')) close(null);
      const extra = e.target.closest('[data-extra]');
      if (extra && actions[extra.dataset.extra].run() !== false) close('extra');
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      if (onSubmit(new FormData(form), form) !== false) close('saved');
    });
    document.addEventListener('keydown', onKey);
    document.body.append(backdrop);
    form.querySelector('input:not([type=hidden]), select, textarea')?.focus();
  });
}

/** A yes/no confirmation; resolves true when confirmed. */
export async function confirmAction(title, message, confirmLabel = 'Confirm') {
  let ok = false;
  await openModal({
    title,
    body: html`<p class="muted">${message}</p>`,
    submitLabel: confirmLabel,
    onSubmit: () => { ok = true; },
  });
  return ok;
}

/** Saves text as a file through a temporary object URL (no network involved). */
export function downloadFile(filename, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A money input with the currency symbol drawn inside it. */
export function moneyInput(name, value, symbol, attrs = '') {
  return html`<div class="input-money" data-symbol="${symbol}"><input class="input" name="${name}" type="number" inputmode="decimal" step="0.01" min="0" value="${value}" ${raw(attrs)}></div>`;
}

/** A budget bar: amber near the limit, red past it. A `color` makes it a plain progress bar in that colour. */
export function progressBar(ratio, { thick = false, color = '' } = {}) {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  const state = color ? '' : ratio > 1.001 ? 'over' : ratio > 0.9 && ratio < 0.995 ? 'near' : '';
  return html`<div class="bar ${thick ? 'thick' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(ratio * 100)}"><i class="${state}" style="width:${pct.toFixed(1)}%${color ? `;background:${color}` : ''}"></i></div>`;
}
