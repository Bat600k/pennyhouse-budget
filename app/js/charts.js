// Hand-drawn SVG charts: donut, grouped bars, area line, sparkline and progress ring. Each returns markup.

import { escapeHtml, raw } from './ui.js';
import { moneyShort } from './format.js';

const f1 = (n) => n.toFixed(1);

/** Nice round axis maximum and step for a value range. */
function niceScale(max, ticks = 4) {
  if (max <= 0) return { top: 100, step: 25 };
  const rough = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough);
  return { top: step * Math.ceil(max / step), step };
}

/** Donut of `slices` [{ value, color, label }] with a centre label. */
export function donutChart(slices, { size = 170, thickness = 26, center = '', sub = '' } = {}) {
  const total = slices.reduce((a, s) => a + s.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const arcs = slices.map((s) => {
    const len = (s.value / total) * circ;
    const gap = slices.length > 1 ? Math.min(2, len / 3) : 0;
    const arc = `<circle cx="${c}" cy="${c}" r="${f1(r)}" fill="none" stroke="${s.color}" stroke-width="${thickness}" stroke-dasharray="${f1(Math.max(0, len - gap))} ${f1(circ)}" stroke-dashoffset="${f1(-offset)}" transform="rotate(-90 ${c} ${c})"><title>${escapeHtml(s.label)}</title></circle>`;
    offset += len;
    return arc;
  }).join('');
  return raw(`<svg class="chart" viewBox="0 0 ${size} ${size}" role="img" aria-label="${escapeHtml(sub)} ${escapeHtml(center)}">
    <circle cx="${c}" cy="${c}" r="${f1(r)}" fill="none" stroke="var(--surface-2)" stroke-width="${thickness}"/>${arcs}
    <text x="${c}" y="${c - 2}" text-anchor="middle" class="donut-center">${escapeHtml(center)}</text>
    <text x="${c}" y="${c + 16}" text-anchor="middle" class="donut-sub">${escapeHtml(sub)}</text></svg>`);
}

/**
 * Grouped bar chart. `groups` [{ label, values: [n, n] }], `series` [{ name, color }].
 * An optional `line` (one value per group) is drawn over the bars.
 */
export function barChart(groups, series, { width = 640, height = 230, line = null, lineColor = 'var(--apricot-deep)', stacked = false } = {}) {
  const pad = { top: 12, right: 8, bottom: 26, left: 46 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;
  const max = Math.max(...groups.flatMap((g) => (stacked ? [g.values.reduce((a, v) => a + v, 0)] : g.values)), ...(line ?? []), 0);
  const { top, step } = niceScale(max);
  const y = (v) => pad.top + h - (v / top) * h;
  const slot = w / groups.length;
  const barW = Math.min(18, (slot * 0.7) / series.length);
  let out = '';
  for (let v = 0; v <= top + 0.001; v += step) {
    out += `<line class="grid-line" x1="${pad.left}" x2="${width - pad.right}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${pad.left - 8}" y="${f1(y(v) + 4)}" text-anchor="end">${moneyShort(v)}</text>`;
  }
  groups.forEach((g, i) => {
    const cx = pad.left + slot * i + slot / 2;
    if (stacked) {
      const sw = Math.min(26, slot * 0.6);
      let base = 0;
      g.values.forEach((v, si) => {
        if (v <= 0) return;
        out += `<rect x="${f1(cx - sw / 2)}" y="${f1(y(base + v))}" width="${f1(sw)}" height="${f1((v / top) * h)}" fill="${series[si].color}"><title>${escapeHtml(`${g.label} · ${series[si].name}: ${moneyShort(v)}`)}</title></rect>`;
        base += v;
      });
      out += `<text x="${f1(cx)}" y="${height - 8}" text-anchor="middle" class="axis-label">${escapeHtml(g.label)}</text>`;
      return;
    }
    const start = cx - (barW * series.length + 3 * (series.length - 1)) / 2;
    g.values.forEach((v, si) => {
      const x = start + si * (barW + 3);
      const bh = Math.max(0, (v / top) * h);
      out += `<rect x="${f1(x)}" y="${f1(y(v))}" width="${f1(barW)}" height="${f1(bh)}" rx="3" fill="${series[si].color}"><title>${escapeHtml(`${g.label} · ${series[si].name}: ${moneyShort(v)}`)}</title></rect>`;
    });
    out += `<text x="${f1(cx)}" y="${height - 8}" text-anchor="middle" class="axis-label">${escapeHtml(g.label)}</text>`;
  });
  if (line) {
    const pts = line.map((v, i) => `${f1(pad.left + slot * i + slot / 2)},${f1(y(Math.max(0, v)))}`);
    out += `<polyline points="${pts.join(' ')}" fill="none" stroke="${lineColor}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    out += pts.map((p) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="3.5" fill="var(--surface)" stroke="${lineColor}" stroke-width="2"/>`).join('');
  }
  return raw(`<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Bar chart">${out}</svg>`);
}

/** Area line chart of one series [{ label, value }]. */
export function areaChart(points, { width = 640, height = 200, color = 'var(--pine-2)' } = {}) {
  const pad = { top: 12, right: 10, bottom: 26, left: 50 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;
  const { top, step } = niceScale(Math.max(...points.map((p) => p.value), 0));
  const x = (i) => pad.left + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w);
  const y = (v) => pad.top + h - (Math.max(0, v) / top) * h;
  let out = '';
  for (let v = 0; v <= top + 0.001; v += step) out += `<line class="grid-line" x1="${pad.left}" x2="${width - pad.right}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text x="${pad.left - 8}" y="${f1(y(v) + 4)}" text-anchor="end">${moneyShort(v)}</text>`;
  const line = points.map((p, i) => `${f1(x(i))},${f1(y(p.value))}`).join(' ');
  out += `<polygon points="${f1(x(0))},${pad.top + h} ${line} ${f1(x(points.length - 1))},${pad.top + h}" fill="${color}" opacity=".12"/>`;
  out += `<polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
  const every = Math.ceil(points.length / 8);
  points.forEach((p, i) => { if (i % every === 0 || i === points.length - 1) out += `<text x="${f1(x(i))}" y="${height - 8}" text-anchor="middle">${escapeHtml(p.label)}</text>`; });
  return raw(`<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Line chart">${out}</svg>`);
}

/** Tiny trend line for table cells. */
export function sparkline(values, { width = 96, height = 26, color = 'var(--pine-2)' } = {}) {
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${f1((i / Math.max(1, values.length - 1)) * (width - 4) + 2)},${f1(height - 3 - (v / max) * (height - 6))}`);
  return raw(`<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
}

/** Progress ring with the percentage in the middle. */
export function progressRing(ratio, { size = 64, stroke = 7, color = 'var(--pine-2)' } = {}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, ratio));
  return raw(`<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${Math.round(ratio * 100)}% complete">
    <circle cx="${size / 2}" cy="${size / 2}" r="${f1(r)}" fill="none" stroke="var(--surface-2)" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${f1(r)}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${f1(p * circ)} ${f1(circ)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    <text x="50%" y="50%" dy="5" text-anchor="middle">${Math.round(ratio * 100)}%</text></svg>`);
}
