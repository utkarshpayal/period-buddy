import test from "node:test";
import assert from "node:assert/strict";
import { buildHealthReportHtml, daysInRange, glanceLines, historyLines, reportId, weeklyAverages } from "../healthReportHtml";
import type { HealthReportCycleStats, ReportCycleHistory } from "../api";

const cycle: HealthReportCycleStats = {
  averages: { sleepHours: 6.84, waterIntake: 1820, stressLevel: 5.5 },
  daysLogged: 40,
  periodDays: 5,
  flowCounts: [{ label: "Medium", value: 3 }, { label: "Heavy", value: 2 }],
  moodCounts: [{ label: "Calm", value: 12 }],
  symptomCounts: [{ label: "Cramps", value: 9 }, { label: "Bloating", value: 6 }, { label: "Headache", value: 4 }, { label: "Acne", value: 1 }],
  trends: { sleepHours: [], waterIntake: [], stressLevel: [] },
};

test("daysInRange counts both ends", () => {
  assert.equal(daysInRange("2026-07-23", "2026-10-20"), 90);
  assert.equal(daysInRange("2026-10-20", "2026-10-20"), 1);
});

test("at a glance says what the data shows, in plain sentences", () => {
  const lines = glanceLines({ startKey: "2026-07-23", endKey: "2026-10-20", cycle, documentCount: 2 });
  assert.equal(lines[0], "40 days logged out of 90 in this period, including 5 days of period flow.");
  assert.equal(lines[1], "Flow most often reported as medium.");
  assert.equal(lines[2], "Most frequent symptoms: cramps (9), bloating (6), headache (4) (days reported).");
  assert.match(lines.join(" "), /sleep 6\.8 h\/night, water 1\.8 L\/day, stress 5\.5\/10/);
  assert.match(lines.join(" "), /2 medical documents on file/);
});

test("nothing logged reads honestly, with no invented lines", () => {
  const empty = { ...cycle, daysLogged: 0, periodDays: 0, flowCounts: [], moodCounts: [], symptomCounts: [], averages: { sleepHours: null, waterIntake: null, stressLevel: null } };
  assert.deepEqual(glanceLines({ startKey: "2026-10-01", endKey: "2026-10-10", cycle: empty, documentCount: 0 }), [
    "0 days logged out of 10 in this period, with no period flow logged.",
  ]);
});

test("the report has the letterhead, patient, sections and escapes text", () => {
  const html = buildHealthReportHtml({
    patientName: "Priya <Sharma>",
    age: 28,
    startKey: "2026-07-23",
    endKey: "2026-10-20",
    cycle,
    analysisHtml: null,
    documentCount: 1,
    documents: [{ id: "d1", docType: "prescription", documentDate: "2026-10-08T00:00:00Z", title: "Prescription from Dr. Asha Rao" }],
    generatedAt: new Date(2026, 9, 21),
  });
  assert.match(html, /data:image\/svg\+xml;base64,/);
  assert.match(html, /Patient health summary/);
  assert.match(html, /Priya &lt;Sharma&gt;/);
  assert.match(html, /28 yrs/);
  assert.match(html, /Prescription from Dr\. Asha Rao/);
  assert.doesNotMatch(html, /AI-assisted/); // no analysis, no section
  assert.match(reportId(new Date(2026, 9, 21)), /^NURA-HR-20261021-[0-9A-Z]{5}$/);
});

const period = (startKey: string, days: number, cycleLength: number | null) => ({ startKey, endKey: startKey, days, heavyDays: 1, cycleLength, partial: false });
const history: ReportCycleHistory = {
  periods: [period("2026-07-25", 5, 29), period("2026-08-23", 9, 41), period("2026-10-03", 5, null)],
  averageCycleLength: 35,
  shortestCycle: 29,
  longestCycle: 41,
  averagePeriodDays: 6.3,
  usualCycle: { min: 24, max: 38 },
  usualPeriodMaxDays: 8,
};

test("cycle history is counted against the usual range, with no conclusion drawn", () => {
  assert.deepEqual(historyLines(history), ["1 of 2 cycles fell outside the usual 24–38 days (41 days).", "1 period lasted longer than 8 days."]);
  const steady = { ...history, periods: [period("2026-07-25", 5, 29), period("2026-08-23", 5, 30), period("2026-09-22", 5, null)] };
  assert.deepEqual(historyLines(steady), ["All 2 cycles were within the usual 24–38 days."]);
});

test("cycle chart and bleeding calendar show when the backend sends them, and not otherwise", () => {
  const input = { startKey: "2026-07-23", endKey: "2026-10-20", analysisHtml: null, documentCount: 0, documents: [] };
  const old = buildHealthReportHtml({ ...input, cycle });
  assert.doesNotMatch(old, /Cycle history|Bleeding calendar/);
  const html = buildHealthReportHtml({
    ...input,
    cycle: { ...cycle, history, calendar: [{ dateKey: "2026-07-25", flow: "heavy", symptoms: ["Cramps"] }] },
  });
  assert.match(html, /Cycle history/);
  assert.match(html, /Longer than usual range/);
  assert.match(html, /<td class="heavy">H<i><\/i><\/td>/);
  assert.equal(html.match(/class="month">[A-Z]/g)?.length, 4); // Jul, Aug, Sep, Oct
});

test("long daily series become weekly averages", () => {
  const days = Array.from({ length: 14 }, (_, i) => ({ dateKey: `2026-07-${String(i + 1).padStart(2, "0")}`, value: i < 7 ? 6 : 8 }));
  assert.deepEqual(weeklyAverages(days), [{ dateKey: "2026-07-01", value: 6 }, { dateKey: "2026-07-08", value: 8 }]);
});
