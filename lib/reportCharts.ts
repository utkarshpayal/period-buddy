// Small HTML/SVG chart builders for the printable health report (lib/healthReport.ts).
// Charts render inside a static PDF, so every value is direct-labeled — there is no
// tooltip to fall back on.

import type { ReportCycleHistory } from "./api";
import { REPORT_THEME } from "./reportTheme";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * A single-series trend line (sleep, water, stress across the date range).
 * Endpoints are direct-labeled since there is no hover layer in print;
 * `labels: false` leaves them out where the caller prints the range itself.
 */
export function sparklineSvg(
  points: { dateKey: string; value: number }[],
  opts: { color: string; unit?: string; width?: number; height?: number; labels?: boolean },
): string {
  if (points.length < 2) return "";
  const width = opts.width ?? 560;
  const height = opts.height ?? 120;
  const paddingX = 8;
  const paddingY = 16;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;

  const coords = points.map((point, index) => {
    const x = paddingX + (index / (points.length - 1)) * (width - paddingX * 2);
    const y = height - paddingY - ((point.value - minVal) / range) * (height - paddingY * 2);
    return { x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height - paddingY} L${coords[0].x.toFixed(1)},${height - paddingY} Z`;

  const first = points[0];
  const last = points[points.length - 1];
  const firstCoord = coords[0];
  const lastCoord = coords[coords.length - 1];
  const unit = opts.unit ? ` ${opts.unit}` : "";

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <line x1="${paddingX}" y1="${height - paddingY}" x2="${width - paddingX}" y2="${height - paddingY}" stroke="#e1e0d9" stroke-width="1" />
      <path d="${areaPath}" fill="${opts.color}" opacity="0.1" stroke="none" />
      <path d="${linePath}" fill="none" stroke="${opts.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${firstCoord.x}" cy="${firstCoord.y}" r="4" fill="${opts.color}" stroke="#ffffff" stroke-width="2" />
      <circle cx="${lastCoord.x}" cy="${lastCoord.y}" r="4" fill="${opts.color}" stroke="#ffffff" stroke-width="2" />
      ${opts.labels === false ? "" : `<text x="${firstCoord.x}" y="${Math.max(firstCoord.y - 10, 10)}" font-size="11" fill="${REPORT_THEME.labelText}" text-anchor="start">${formatNumber(first.value)}${unit}</text>
      <text x="${lastCoord.x}" y="${Math.max(lastCoord.y - 10, 10)}" font-size="11" fill="${REPORT_THEME.labelText}" text-anchor="end">${formatNumber(last.value)}${unit}</text>`}
    </svg>`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Cycle lengths, oldest first, as labelled bars over the usual range (the
 * shaded band). A bar outside the band is drawn dark, so it reads in black
 * and white too.
 */
export function cycleBarsSvg(history: ReportCycleHistory, color: string): string {
  const cycles = history.periods.filter((p) => p.cycleLength !== null).slice(-12);
  if (cycles.length < 2) return "";
  const { min, max } = history.usualCycle;
  const width = 640;
  const height = 150;
  const top = 18;
  const base = height - 22;
  const left = 92;
  const peak = Math.max(max, ...cycles.map((c) => c.cycleLength as number)) * 1.05;
  const y = (v: number) => base - (v / peak) * (base - top);
  const step = (width - left) / cycles.length;
  const bar = Math.min(34, step * 0.56);
  const bars = cycles
    .map((c, i) => {
      const v = c.cycleLength as number;
      const x = left + step * i + (step - bar) / 2;
      const mid = x + bar / 2;
      const outside = v < min || v > max;
      const h = base - y(v);
      return `<path d="M${x.toFixed(1)},${base} v${(-(h - 4)).toFixed(1)} q0,-4 4,-4 h${(bar - 8).toFixed(1)} q4,0 4,4 v${(h - 4).toFixed(1)} Z" fill="${outside ? REPORT_THEME.text : color}" />
      <text x="${mid.toFixed(1)}" y="${(y(v) - 5).toFixed(1)}" font-size="12" font-weight="700" fill="${REPORT_THEME.text}" text-anchor="middle">${v}</text>
      <text x="${mid.toFixed(1)}" y="${height - 6}" font-size="11" fill="${REPORT_THEME.mutedText}" text-anchor="middle">${Number(c.startKey.slice(8, 10))} ${MONTHS[Number(c.startKey.slice(5, 7)) - 1]}</text>`;
    })
    .join("");
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" xmlns="http://www.w3.org/2000/svg">
    <rect x="${left}" y="${y(max).toFixed(1)}" width="${width - left}" height="${(y(min) - y(max)).toFixed(1)}" fill="${REPORT_THEME.brandLight}" />
    <text x="0" y="${(y(max) + 11).toFixed(1)}" font-size="11" fill="${REPORT_THEME.mutedText}">Usual range</text>
    <text x="0" y="${(y(max) + 25).toFixed(1)}" font-size="11" fill="${REPORT_THEME.mutedText}">${min}–${max} days</text>
    ${bars}
    <line x1="${left}" y1="${base}" x2="${width}" y2="${base}" stroke="${REPORT_THEME.border}" stroke-width="1" />
  </svg>`;
}

type CalendarDay = { dateKey: string; flow: string | null; symptoms: string[] };
const CALENDAR_MONTHS = 12;

/**
 * The bleeding calendar: a row per month, a cell per day. Darker = heavier,
 * a letter says which (so a photocopy still reads), a dot marks symptoms.
 */
export function bleedingCalendarHtml(days: CalendarDay[], startKey: string, endKey: string): string {
  if (!days.length) return "";
  const byKey = new Map(days.map((d) => [d.dateKey, d]));
  const months: string[] = [];
  let year = Number(startKey.slice(0, 4));
  let month = Number(startKey.slice(5, 7));
  while (`${year}-${String(month).padStart(2, "0")}` <= endKey.slice(0, 7)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  const head = Array.from({ length: 31 }, (_, i) => `<th>${i + 1}</th>`).join("");
  const rows = months
    .slice(-CALENDAR_MONTHS)
    .map((key) => {
      const y = Number(key.slice(0, 4));
      const m = Number(key.slice(5, 7));
      const length = new Date(y, m, 0).getDate();
      const cells = Array.from({ length: 31 }, (_, i) => {
        if (i >= length) return '<td class="none"></td>';
        const dayKey = `${key}-${String(i + 1).padStart(2, "0")}`;
        if (dayKey < startKey || dayKey > endKey) return '<td class="none"></td>';
        const day = byKey.get(dayKey);
        const flow = day?.flow ?? "";
        const cls = [flow, day ? "" : "blank"].filter(Boolean).join(" ");
        return `<td${cls ? ` class="${escapeHtml(cls)}"` : ""}>${flow ? escapeHtml(flow.charAt(0).toUpperCase()) : ""}${day?.symptoms.length ? "<i></i>" : ""}</td>`;
      }).join("");
      return `<tr><th class="month">${MONTHS[m - 1]} ${y}</th>${cells}</tr>`;
    })
    .join("");
  return `<table class="cal"><thead><tr><th class="month"></th>${head}</tr></thead><tbody>${rows}</tbody></table>
    <p class="key"><b class="heavy">H</b>Heavy<b class="medium">M</b>Medium<b class="light">L</b>Light<b class="spotting">S</b>Spotting<b class="dot"><i></i></b>Symptoms logged<b class="blank"></b>Nothing logged</p>`;
}
