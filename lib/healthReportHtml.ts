/**
 * The printable health report a person shares with their doctor, as one
 * A4 HTML document (lib/healthReport.ts turns it into a PDF). Laid out the
 * way a clinician reads: who and when, four headline numbers, an "at a
 * glance" summary in plain sentences, then cycle history (chart and table),
 * the bleeding calendar, symptoms and moods with how often, measurements,
 * medicines and documents, the AI-assisted summary clearly labelled, and a
 * disclaimer. A section with nothing in it is left out, except flow and
 * symptoms, where "none logged" is itself worth reading. Pure (no native modules), so it's unit-tested in
 * lib/__tests__/healthReportHtml.test.ts.
 */
import type { DocType, HealthReportCycleStats, ReportCountItem, ReportCycleHistory } from "./api";
import { NURA_MARK_DATA_URI } from "./brandLogo";
import { bleedingCalendarHtml, cycleBarsSvg, escapeHtml, sparklineSvg } from "./reportCharts";
import { REPORT_THEME } from "./reportTheme";

const { brand: BRAND, text: INK, bodyText: BODY, mutedText: MUTED, border: RULE } = REPORT_THEME;
const SOFT = "#FBF7F9";

const DOC_TYPE_LABELS: Record<DocType, string> = {
  bill: "Medical bill",
  lab_report: "Lab report",
  other: "Other",
  prescription: "Prescription",
  scan: "Scan / imaging",
};

export type ReportDocument = { docType: DocType; documentDate: string; id: string; title: string };

export type ReportInput = {
  patientName?: string;
  /** Whole years, when the profile has a birthday. */
  age?: number | null;
  startKey: string;
  endKey: string;
  cycle: HealthReportCycleStats;
  /** Already HTML (lib/reportMarkdown.ts). */
  analysisHtml: string | null;
  documentCount: number;
  documents: ReportDocument[];
  generatedAt?: Date;
};

const dateLabel = (key: string) =>
  new Date(`${key.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Days between two day keys, inclusive. */
export function daysInRange(startKey: string, endKey: string): number {
  const ms = new Date(`${endKey}T00:00:00`).getTime() - new Date(`${startKey}T00:00:00`).getTime();
  return Math.max(1, Math.round(ms / 86_400_000) + 1);
}

/** "NURA-HR-20261021-K3F9Q": a reference the person can quote back. */
export function reportId(at: Date): string {
  const day = `${at.getFullYear()}${String(at.getMonth() + 1).padStart(2, "0")}${String(at.getDate()).padStart(2, "0")}`;
  return `NURA-HR-${day}-${at.getTime().toString(36).slice(-5).toUpperCase()}`;
}

const listPhrase = (items: ReportCountItem[], max = 3) =>
  items
    .slice(0, max)
    .map((i) => `${i.label.toLowerCase()} (${i.value})`)
    .join(", ");

/** What stands out in the cycle history, against the usual ranges. States the count; draws no conclusion. */
export function historyLines(history: ReportCycleHistory): string[] {
  const lines: string[] = [];
  const cycles = history.periods.flatMap((p) => (p.cycleLength === null ? [] : [p.cycleLength]));
  const { min, max } = history.usualCycle;
  const outside = cycles.filter((c) => c < min || c > max);
  if (outside.length) {
    lines.push(`${outside.length} of ${plural(cycles.length, "cycle")} fell outside the usual ${min}–${max} days (${outside.map((c) => `${c} days`).join(", ")}).`);
  } else if (cycles.length) {
    lines.push(cycles.length === 1 ? `The one full cycle logged was within the usual ${min}–${max} days.` : `All ${cycles.length} cycles were within the usual ${min}–${max} days.`);
  }
  const long = history.periods.filter((p) => p.days > history.usualPeriodMaxDays).length;
  if (long) lines.push(`${plural(long, "period")} lasted longer than ${history.usualPeriodMaxDays} days.`);
  return lines;
}

/**
 * The "at a glance" lines: the few facts a doctor wants first, as plain
 * sentences. Only says what the data shows; nothing inferred.
 */
export function glanceLines(input: Pick<ReportInput, "startKey" | "endKey" | "cycle" | "documentCount">): string[] {
  const { cycle } = input;
  const span = daysInRange(input.startKey, input.endKey);
  const lines: string[] = [];
  lines.push(
    `${plural(cycle.daysLogged, "day")} logged out of ${span} in this period${cycle.periodDays ? `, including ${plural(cycle.periodDays, "day")} of period flow` : ", with no period flow logged"}.`,
  );
  if (cycle.flowCounts.length) lines.push(`Flow most often reported as ${cycle.flowCounts[0].label.toLowerCase()}.`);
  if (cycle.symptomCounts.length) lines.push(`Most frequent symptoms: ${listPhrase(cycle.symptomCounts)} (days reported).`);
  if (cycle.moodCounts.length) lines.push(`Most frequent moods: ${listPhrase(cycle.moodCounts)}.`);
  if (cycle.history) lines.push(...historyLines(cycle.history));
  const a = cycle.averages;
  const habits = [
    a.sleepHours != null ? `sleep ${a.sleepHours.toFixed(1)} h/night` : null,
    a.waterIntake != null ? `water ${(a.waterIntake / 1000).toFixed(1)} L/day` : null,
    a.stressLevel != null ? `stress ${a.stressLevel.toFixed(1)}/10` : null,
  ].filter(Boolean);
  if (habits.length) lines.push(`Average ${habits.join(", ")}.`);
  if (input.documentCount) lines.push(`${plural(input.documentCount, "medical document")} on file for this period (listed below).`);
  return lines;
}

/** A compact table of counts with how often (share of logged days) and a thin bar. */
function frequencyTable(items: ReportCountItem[], daysLogged: number, color: string, empty: string, ofLabel = "Share"): string {
  if (!items.length) return `<p class="empty">${escapeHtml(empty)}</p>`;
  const max = Math.max(...items.map((i) => i.value), 1);
  const rows = items
    .map((i) => {
      const pct = daysLogged ? Math.round((i.value / daysLogged) * 100) : 0;
      return `<tr>
        <td class="label">${escapeHtml(i.label)}</td>
        <td class="num">${i.value}</td>
        <td class="num">${daysLogged ? `${pct}%` : "—"}</td>
        <td class="bar"><span style="width:${Math.max(4, (i.value / max) * 100)}%;background:${color}"></span></td>
      </tr>`;
    })
    .join("");
  return `<table class="freq">
    <thead><tr><th>Reported</th><th class="num">Days</th><th class="num">${ofLabel}</th><th></th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

type TrendPoint = { dateKey: string; value: number };
/** Past this many daily points a line is mostly noise, so it's drawn as weekly averages. */
const MAX_DAILY_POINTS = 45;

/** Averages of each seven days, dated by the week's first logged day. */
export function weeklyAverages(points: TrendPoint[]): TrendPoint[] {
  const weeks = new Map<number, TrendPoint[]>();
  const first = points.length ? Date.parse(points[0].dateKey) : 0;
  for (const p of points) {
    const week = Math.floor((Date.parse(p.dateKey) - first) / (7 * 86_400_000));
    weeks.set(week, [...(weeks.get(week) ?? []), p]);
  }
  return [...weeks.values()].map((w) => ({ dateKey: w[0].dateKey, value: w.reduce((sum, p) => sum + p.value, 0) / w.length }));
}

/** Small trend charts, two a row, each headed by its average (or latest reading), with the lowest and highest under it. */
function measurementsHtml(cycle: HealthReportCycleStats): string {
  const a = cycle.averages;
  const t = cycle.trends;
  const trim = (n: number, digits = 1) => String(Number(n.toFixed(digits)));
  const latest = (points: TrendPoint[] | undefined, unit: string) =>
    points?.length ? `${points[points.length - 1].value} ${unit}` : null;
  const litres = (points: TrendPoint[]) => points.map((p) => ({ ...p, value: p.value / 1000 }));
  const items = [
    { title: "Sleep, average", value: a.sleepHours != null ? `${a.sleepHours.toFixed(1)} h a night` : null, points: t.sleepHours, color: "#6B4FBB", unit: "h" },
    { title: "Water, average", value: a.waterIntake != null ? `${(a.waterIntake / 1000).toFixed(1)} L a day` : null, points: litres(t.waterIntake), color: "#2B6CB0", unit: "L" },
    { title: "Stress, average (self-rated)", value: a.stressLevel != null ? `${a.stressLevel.toFixed(1)} out of 10` : null, points: t.stressLevel, color: "#B4531A", unit: "" },
    { title: "Weight, latest", value: latest(t.weight, "kg"), points: t.weight ?? [], color: "#2C7A6B", unit: "kg" },
    // Always daily: the rise after ovulation is the point of this one.
    { title: "Basal temperature, latest", value: latest(t.temperature, "°C"), points: t.temperature ?? [], color: BRAND, unit: "°C", daily: true },
  ].filter((i) => i.value !== null);
  return items
    .map((i) => {
      const weekly = !i.daily && i.points.length > MAX_DAILY_POINTS;
      const line = weekly ? weeklyAverages(i.points) : i.points;
      const values = i.points.map((p) => p.value);
      const digits = i.daily ? 2 : 1;
      const chart =
        line.length >= 2
          ? `${sparklineSvg(line, { color: i.color, width: 320, height: 76, labels: false })}<div class="axis"><span>${escapeHtml(
              dateLabel(i.points[0].dateKey),
            )}</span><span>${trim(Math.min(...values), digits)}–${trim(Math.max(...values), digits)} ${i.unit}${weekly ? ", weekly average line" : ""}</span><span>${escapeHtml(
              dateLabel(i.points[i.points.length - 1].dateKey),
            )}</span></div>`
          : "";
      return `<div class="measure"><div class="measure-head"><span>${i.title}</span><b>${escapeHtml(i.value as string)}</b></div>${chart}</div>`;
    })
    .join("");
}

function headlineTiles(input: ReportInput): string {
  const { cycle } = input;
  const h = cycle.history;
  const lastPeriod = h?.periods[h.periods.length - 1];
  const tiles = [
    ...(h
      ? [
          {
            label: "Average cycle",
            value: h.averageCycleLength != null ? plural(h.averageCycleLength, "day") : "—",
            note: h.shortestCycle != null ? `from ${h.shortestCycle} to ${h.longestCycle} days` : "needs two logged periods",
          },
          {
            label: "Average period",
            value: h.averagePeriodDays != null ? `${h.averagePeriodDays} days` : "—",
            note: `usually up to ${h.usualPeriodMaxDays} days`,
          },
          {
            label: "Last period began",
            value: lastPeriod ? dateLabel(lastPeriod.startKey).replace(/ \d{4}$/, "") : "—",
            note: lastPeriod ? lastPeriod.startKey.slice(0, 4) : "none logged",
          },
        ]
      : [{ label: "Period days", value: String(cycle.periodDays), note: "with flow logged" }]),
    { label: "Days logged", value: String(cycle.daysLogged), note: `of ${daysInRange(input.startKey, input.endKey)} in this period` },
  ];
  return `<div class="tiles">${tiles
    .map((t) => `<div><span>${t.label}</span><b>${escapeHtml(t.value)}</b><small>${escapeHtml(t.note)}</small></div>`)
    .join("")}</div>`;
}

function historyHtml(history: ReportCycleHistory): string {
  const { min, max } = history.usualCycle;
  const rows = history.periods
    .slice(-12)
    .reverse()
    .map((p) => {
      const c = p.cycleLength;
      const note = c === null ? "" : c < min ? "Shorter than usual range" : c > max ? "Longer than usual range" : "";
      return `<tr><td class="strong">${escapeHtml(dateLabel(p.startKey))}</td><td class="num">${plural(p.days, "day")}${p.partial ? "*" : ""}</td><td class="num">${p.heavyDays || "–"}</td><td class="num">${c === null ? "–" : plural(c, "day")}</td><td>${note}</td></tr>`;
    })
    .join("");
  return `${cycleBarsSvg(history, BRAND)}
    <table><thead><tr><th>Period began</th><th class="num">Lasted</th><th class="num">Heavy days</th><th class="num">Next period after</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table>
    ${history.periods.some((p) => p.partial) ? '<p class="fine">* At the edge of the dates above and may be longer, so it is not in the average.</p>' : ""}`;
}

function documentsHtml(documents: ReportDocument[]): string {
  const rows = documents
    .slice()
    .sort((a, b) => a.documentDate.localeCompare(b.documentDate))
    .map(
      (d) =>
        `<tr><td class="date">${escapeHtml(dateLabel(d.documentDate))}</td><td>${escapeHtml(DOC_TYPE_LABELS[d.docType] ?? d.docType)}</td><td>${escapeHtml(d.title)}</td></tr>`,
    )
    .join("");
  return `<table class="docs"><thead><tr><th>Date</th><th>Type</th><th>Title</th></tr></thead><tbody>${rows}</tbody></table>`;
}

const STYLES = `
  @page { size: A4; margin: 12mm 13mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { color: ${INK}; font-family: "Helvetica Neue", Helvetica, Roboto, Arial, sans-serif; font-size: 10pt; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  h1, h2, h3, p, ul { margin: 0; padding: 0; }
  p { color: ${BODY}; }
  .sheet { max-width: 184mm; margin: 0 auto; }

  .head { align-items: center; border-bottom: 2px solid ${BRAND}; display: flex; gap: 20px; justify-content: space-between; padding-bottom: 12px; }
  .brand { align-items: center; display: flex; gap: 11px; }
  .brand img { height: 44px; width: auto; }
  .brand b { display: block; font-size: 17pt; font-weight: 700; letter-spacing: -0.02em; line-height: 1.1; }
  .brand small, .title small { color: ${MUTED}; display: block; font-size: 8.5pt; }
  .title { text-align: right; }
  .title h1 { font-size: 17pt; font-weight: 700; letter-spacing: -0.02em; line-height: 1.1; }

  .patient { align-items: flex-end; display: flex; gap: 24px; justify-content: space-between; padding: 14px 0; }
  .patient h2 { font-size: 13pt; font-weight: 700; letter-spacing: -0.01em; }
  .patient p { font-size: 9pt; }
  .patient .right { text-align: right; }

  .tiles { border-bottom: 1px solid ${RULE}; border-top: 1px solid ${RULE}; display: flex; margin-bottom: 14px; }
  .tiles div { border-left: 1px solid ${RULE}; flex: 1; padding: 10px 12px; }
  .tiles div:first-child { border-left: 0; padding-left: 0; }
  .tiles span { color: ${BODY}; display: block; font-size: 8.5pt; }
  .tiles b { display: block; font-size: 16pt; font-weight: 700; letter-spacing: -0.02em; line-height: 1.3; }
  .tiles small { color: ${MUTED}; font-size: 8.5pt; }

  .glance { background: ${SOFT}; border-radius: 8px; margin-bottom: 18px; padding: 12px 16px; page-break-inside: avoid; }
  .glance h3 { color: ${BRAND}; font-size: 10pt; font-weight: 700; margin-bottom: 4px; }
  .glance ul { padding-left: 15px; }
  .glance li { margin-bottom: 2px; }
  .glance li::marker, .ai li::marker { color: ${BRAND}; }

  section { margin-bottom: 18px; page-break-inside: avoid; }
  section.long { page-break-inside: auto; }
  section h3 { align-items: baseline; display: flex; font-size: 12pt; font-weight: 700; justify-content: space-between; margin-bottom: 6px; page-break-after: avoid; }
  section h3 small { color: ${MUTED}; font-size: 8.5pt; font-weight: 400; }
  .empty { color: ${MUTED}; }
  .fine { color: ${MUTED}; font-size: 8pt; margin-top: 4px; }
  .two { display: grid; gap: 28px; grid-template-columns: 1fr 1fr; }

  table { border-collapse: collapse; width: 100%; }
  thead { display: table-header-group; }
  th { border-bottom: 1px solid ${INK}; color: ${BODY}; font-size: 8.5pt; font-weight: 700; padding: 4px 6px; text-align: left; }
  td { border-bottom: 1px solid ${RULE}; color: ${BODY}; font-size: 9.5pt; padding: 5px 6px; }
  th:first-child, td:first-child { padding-left: 0; }
  tr { page-break-inside: avoid; }
  .num { font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
  .strong { color: ${INK}; font-weight: 700; }
  .freq .label { color: ${INK}; }
  .freq .bar { width: 28%; }
  .freq .bar span { border-radius: 0 3px 3px 0; display: block; height: 7px; }
  .docs .date { white-space: nowrap; width: 1%; }

  .cal { border-collapse: separate; border-spacing: 1.5px; table-layout: fixed; }
  .cal th { border: 0; color: ${MUTED}; font-size: 6.5pt; font-weight: 400; padding: 0; text-align: center; }
  .cal th.month { color: ${INK}; font-size: 8.5pt; text-align: left; white-space: nowrap; width: 52px; }
  .cal td, .key b { background: #F3ECEF; border: 0; border-radius: 3px; color: #fff; font-size: 7pt; font-weight: 700; height: 17px; line-height: 17px; padding: 0; position: relative; text-align: center; }
  .cal .blank, .key .blank { background: #fff; box-shadow: inset 0 0 0 0.75px ${RULE}; }
  .cal .none { background: transparent; }
  .cal .heavy, .key .heavy { background: #7A1B3E; }
  .cal .medium, .key .medium { background: ${BRAND}; }
  .cal .light, .key .light { background: #EBA3BD; color: ${INK}; }
  .cal .spotting, .key .spotting { background: #FBDDE7; color: ${INK}; }
  .cal i, .key i { background: #2C7A6B; border: 0.75px solid #fff; border-radius: 50%; height: 5px; position: absolute; right: 1px; top: 1px; width: 5px; }
  .key { align-items: center; display: flex; flex-wrap: wrap; font-size: 8.5pt; gap: 6px; margin-top: 7px; }
  .key b { display: inline-block; margin-left: 8px; width: 17px; }
  .key b:first-child { margin-left: 0; }

  .measures { display: grid; gap: 14px 28px; grid-template-columns: 1fr 1fr; }
  .measure { page-break-inside: avoid; }
  .measure-head { align-items: baseline; display: flex; font-size: 9.5pt; justify-content: space-between; }
  .measure-head span { color: ${BODY}; }
  .axis { color: ${MUTED}; display: flex; font-size: 7.5pt; justify-content: space-between; }
  svg { display: block; height: auto; max-width: 100%; }

  .ai { border: 1px solid ${RULE}; border-radius: 8px; padding: 12px 16px; }
  .ai .tag { color: ${BRAND}; display: block; font-size: 8.5pt; font-weight: 700; margin-bottom: 4px; }
  .ai h4 { font-size: 10pt; margin: 8px 0 3px; }
  .ai p { margin-bottom: 5px; }
  .ai ul { margin-bottom: 6px; padding-left: 15px; }
  .ai li { color: ${BODY}; font-size: 9.5pt; margin-bottom: 2px; }
  .ai hr { border: 0; border-top: 1px solid ${RULE}; }

  .foot { border-top: 1px solid ${RULE}; color: ${MUTED}; display: flex; font-size: 7.5pt; gap: 24px; justify-content: space-between; line-height: 1.5; padding-top: 8px; page-break-inside: avoid; }
  .foot .right { text-align: right; white-space: nowrap; }

  @media screen {
    body { background: #F1E9ED; padding: 24px 12px; }
    .sheet { background: #fff; border-radius: 4px; box-shadow: 0 1px 3px rgba(43, 10, 28, 0.08), 0 16px 40px rgba(43, 10, 28, 0.1); max-width: 210mm; padding: 12mm 13mm; }
  }
  @media screen and (max-width: 600px) {
    body { padding: 0; }
    .sheet { border-radius: 0; box-shadow: none; padding: 18px 16px; }
    .head, .patient, .foot { align-items: flex-start; flex-direction: column; }
    .title, .patient .right, .foot .right { text-align: left; white-space: normal; }
    .tiles { flex-wrap: wrap; }
    .tiles div { border-left: 0; flex: 1 0 50%; padding-left: 0; }
    .two, .measures { grid-template-columns: 1fr; }
  }
`;

export function buildHealthReportHtml(input: ReportInput): string {
  const { cycle, startKey, endKey, documents, documentCount } = input;
  const generatedAt = input.generatedAt ?? new Date();
  const id = reportId(generatedAt);
  const range = `${dateLabel(startKey)} – ${dateLabel(endKey)}`;
  const generated = generatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const glance = glanceLines({ startKey, endKey, cycle, documentCount });
  const calendar = cycle.periodDays || cycle.symptomCounts.length ? bleedingCalendarHtml(cycle.calendar ?? [], startKey, endKey) : "";
  const measurements = measurementsHtml(cycle);
  const loggedDays = `out of ${plural(cycle.daysLogged, "logged day")}`;

  /** A titled section, or nothing when there's no content. `long` may break across pages. */
  const section = (title: string, note: string, content: string, long = false) =>
    content ? `<section${long ? ' class="long"' : ""}><h3>${title}<small>${escapeHtml(note)}</small></h3>${content}</section>` : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Health summary ${escapeHtml(id)}</title>
<style>${STYLES}</style>
</head>
<body>
<main class="sheet">
  <header class="head">
    <div class="brand">
      <img src="${NURA_MARK_DATA_URI}" alt="" />
      <div><b>Nura</b><small>The Nura Care · Women's health</small></div>
    </div>
    <div class="title">
      <h1>Patient health summary</h1>
      <small>For the treating doctor · self-reported data</small>
    </div>
  </header>

  <div class="patient">
    <div>
      <h2>${escapeHtml(input.patientName || "Patient")}</h2>
      <p>${input.age != null ? `${input.age} yrs` : "Age not given"}</p>
    </div>
    <div class="right">
      <p>${escapeHtml(range)}</p>
      <p>Report ${escapeHtml(id)}</p>
    </div>
  </div>

  ${headlineTiles(input)}

  <div class="glance">
    <h3>At a glance</h3>
    <ul>${glance.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>
  </div>

  ${cycle.history?.periods.length ? section("Cycle history", plural(cycle.history.periods.length, "period"), historyHtml(cycle.history)) : ""}
  ${section("Bleeding calendar", `${plural(cycle.periodDays, "day")} of bleeding`, calendar)}

  <div class="two">
    ${section("Symptoms", loggedDays, frequencyTable(cycle.symptomCounts, cycle.daysLogged, "#2C7A6B", "No symptoms logged in this period."))}
    ${section("Flow", `out of ${plural(cycle.periodDays, "period day")}`, frequencyTable(cycle.flowCounts, cycle.periodDays, BRAND, "No period flow logged in this period.", "Share"))}
  </div>
  <div class="two">
    ${cycle.moodCounts.length ? section("Mood", loggedDays, frequencyTable(cycle.moodCounts.slice(0, 8), cycle.daysLogged, "#6B4FBB", "")) : ""}
    ${cycle.medicationCounts?.length ? section("Medicines taken", loggedDays, frequencyTable(cycle.medicationCounts, cycle.daysLogged, "#2B6CB0", "")) : ""}
  </div>

  ${section("Measurements", "logged by the patient", measurements ? `<div class="measures">${measurements}</div>` : "", true)}
  ${documents.length ? section("Medical documents", plural(documentCount, "document"), documentsHtml(documents), true) : ""}
  ${section("Summary of logs &amp; documents", "", input.analysisHtml ? `<div class="ai"><span class="tag">AI-assisted. Please verify clinically.</span>${input.analysisHtml}</div>` : "", true)}

  <footer class="foot">
    <div>
      Entered by the patient in the Nura app; documents uploaded by the patient or issued through Nura consultations.
      For clinical reference only. It is not a diagnosis and does not replace a medical examination.
    </div>
    <div class="right">
      <div>${escapeHtml(id)}</div>
      <div>Generated ${escapeHtml(generated)} · thenura.care</div>
    </div>
  </footer>
</main>
</body>
</html>`;
}
