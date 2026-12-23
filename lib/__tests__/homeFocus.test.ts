import test from "node:test";
import assert from "node:assert/strict";
import { cycleHealthFacts, cycleSummary, homeFocus } from "../homeFocus";

test("home focus: under-18s and pregnancy mode get no fertile window on Home", () => {
  assert.equal(homeFocus({ goal: "achieve_pregnancy", minor: true }).showFertile, false);
  assert.equal(homeFocus({ goal: "track_period", minor: false, pregnancyMode: true }).showFertile, false);
});

test("home focus: the fertile window is worded for the goal", () => {
  assert.equal(homeFocus({ goal: "achieve_pregnancy", minor: false }).fertileLabel, "Best days to try");
  const avoid = homeFocus({ goal: "avoid_pregnancy", minor: false });
  assert.equal(avoid.fertileLabel, "Higher-chance days");
  assert.match(avoid.footnote ?? "", /not a form of contraception/);
  assert.equal(homeFocus({ goal: null, minor: false }).fertileLabel, "Fertile window");
});

test("home focus: every goal has a care line", () => {
  for (const goal of ["track_period", "manage_symptoms", "achieve_pregnancy", "avoid_pregnancy", "general_health"] as const) {
    assert.ok(homeFocus({ goal, minor: false }).careLine.length > 10);
  }
});

test("cycle summary: no history says when it will show, never a made-up number", () => {
  const s = cycleSummary({ lengths: [] });
  assert.equal(s.value, null);
  assert.equal(s.status, null);
  assert.equal(cycleSummary(null).value, null);
});

test("cycle summary: range, regularity and normal range come from the backend's flags", () => {
  assert.deepEqual(cycleSummary({ lengths: [28, 31, 29], isRegular: true }), {
    value: "28–31 days", status: "Regular", tone: "good", line: "From your last 3 cycles.",
  });
  assert.equal(cycleSummary({ lengths: [29] }).value, "About 29 days");
  assert.equal(cycleSummary({ lengths: [24, 40], isRegular: false }).status, "Varies a lot");
  const out = cycleSummary({ lengths: [45, 47], isRegular: true, outsideNormalRange: true, normalCycleRange: { min: 24, max: 38 } });
  assert.equal(out.status, "Outside the usual range");
  assert.equal(out.line, "Usual is 24–38 days. Worth asking a doctor.");
});

test("cycle health facts: period length, spread and confidence, never counts", () => {
  const { facts, alert } = cycleHealthFacts({ periodLength: 5, lengths: [28, 31, 29], confidence: "high" });
  assert.deepEqual(facts.map((f) => [f.label, f.value]), [["Period", "5 days"], ["Varies by", "3 days"], ["Prediction", "High"]]);
  assert.equal(alert, null);
  const empty = cycleHealthFacts({ lengths: [29] });
  assert.equal(empty.facts[1].value, "–");
  assert.equal(empty.facts[2].value, "–");
});

test("cycle health facts: FIGO flags become one doctor line", () => {
  const long = cycleHealthFacts({ periodLength: 5, lastPeriodDays: 10, longPeriod: true, lengths: [] });
  assert.equal(long.facts[0].label, "Last period");
  assert.equal(long.facts[0].value, "10 days");
  assert.equal(long.facts[0].tone, "watch");
  assert.match(long.alert ?? "", /over 8 days/);
  assert.match(cycleHealthFacts({ lengths: [], noPeriodTooLong: true }).alert ?? "", /90\+ days/);
});
