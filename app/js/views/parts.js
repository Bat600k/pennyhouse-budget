// Small pieces of markup several pages share: category badges, transaction rows, stat cards and empty states.

import { html, raw } from '../ui.js';
import { icon } from '../icons.js';
import { categoryById } from '../store.js';
import { dateLabel, money } from '../format.js';

/** Coloured square with the category's icon. */
export function categoryIcon(category, size = 36) {
  const color = category?.color ?? '#7d9190';
  return html`<span class="cat-icon" style="width:${size}px;height:${size}px;background:${color}1f;color:${color}">${raw(icon(category?.icon ?? 'coins'))}</span>`;
}

export function categoryChip(category) {
  return html`<span class="chip"><i class="dot" style="background:${category?.color ?? '#999'}"></i>${category?.name ?? 'Uncategorised'}</span>`;
}

/** One transaction as a list row; clicking it opens the edit form (data-action="edit-tx"). */
export function transactionItem(tx) {
  const category = categoryById(tx.categoryId);
  return html`
    <li class="list-item">
      ${categoryIcon(category)}
      <div class="grow">
        <p class="title">${tx.payee}</p>
        <p class="meta">${category?.name ?? 'Uncategorised'} · ${dateLabel(tx.date)}</p>
      </div>
      <span class="amount ${tx.type === 'income' ? 'income' : ''}">${tx.type === 'income' ? '+' : '−'}${money(tx.amount)}</span>
    </li>`;
}

export function statCard({ label, value, note = '', hero = false, dot = '' }) {
  return html`
    <div class="card stat ${hero ? 'stat-hero' : ''}">
      <p class="stat-label">${dot ? html`<i class="dot" style="background:${dot}"></i>` : ''}${label}</p>
      <p class="stat-value">${value}</p>
      ${note ? html`<p class="stat-note">${note}</p>` : ''}
    </div>`;
}

export function emptyState(message, actionLabel = '', action = '') {
  return html`<div class="empty"><p>${message}</p>${actionLabel ? html`<p class="mt"><button class="btn btn-sm" data-action="${action}">${actionLabel}</button></p>` : ''}</div>`;
}

export function callout(text, kind = '') {
  return html`<div class="callout ${kind ? `callout-${kind}` : ''}">${raw(icon(kind === 'warn' ? 'alert' : 'info'))}<p>${text}</p></div>`;
}

export function monthSwitcher(label) {
  return html`
    <div class="month-switch" role="group" aria-label="Choose month">
      <button class="icon-btn" data-action="prev-month" aria-label="Previous month">${raw(icon('left'))}</button>
      <strong>${label}</strong>
      <button class="icon-btn" data-action="next-month" aria-label="Next month">${raw(icon('right'))}</button>
    </div>`;
}
