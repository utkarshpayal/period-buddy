import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_APP_CONFIG, DEFAULT_HOME_SECTIONS, FEATURE_REGISTRY, hubTilesFor } from "../appConfig";
import {
  DEFAULT_HOME_LAYOUT,
  DEFAULT_QUICK_LOG,
  HOME_PRESETS,
  MAX_SHORTCUTS,
  OPTIONAL_SECTIONS,
  QUICK_LOG_MAX,
  QUICK_LOG_MIN,
  QUICK_LOG_OPTIONS,
  activePreset,
  applyHomeLayout,
  applyPreset,
  isDefaultLayout,
  moveSection,
  orderedSections,
  parseHomeLayout,
  pickableTiles,
  serializeHomeLayout,
  shortcutTiles,
  toggleQuickLog,
  toggleSection,
  toggleShortcut,
  visibleSections,
} from "../homeLayout";

const keys = (sections: { key: string }[]) => sections.map((s) => s.key);
const viewer = { signedIn: true, premium: true, platform: "android" as const, appVersion: "9.0.0" };
const ALL = OPTIONAL_SECTIONS.map((s) => s.key);
const TOP = ["phaseHero", "weekStrip", "quickActions"];

test("the default layout leaves Home as the CMS set it, minus the stats", () => {
  assert.deepEqual(applyHomeLayout(DEFAULT_HOME_SECTIONS, DEFAULT_HOME_LAYOUT), DEFAULT_HOME_SECTIONS.filter((s) => s.key !== "statPills"));
  assert.ok(isDefaultLayout(DEFAULT_HOME_LAYOUT));
  assert.ok(!isDefaultLayout({ ...DEFAULT_HOME_LAYOUT, hidden: [] }), "turning stats on is a choice");
});

test("the top of Home and the promo slots can't be hidden or moved", () => {
  const out = keys(
    applyHomeLayout(DEFAULT_HOME_SECTIONS, parseHomeLayout({ hidden: ["insights", "promo_top", ...TOP], order: ["shortcuts", "quickActions", "phaseHero"] })),
  );
  const before = keys(DEFAULT_HOME_SECTIONS);
  assert.deepEqual(out.slice(0, 3), TOP);
  assert.ok(!out.includes("insights"));
  assert.equal(out.indexOf("promo_top"), before.indexOf("promo_top"));
  assert.ok(out.includes("promo_middle"));
});

test("a section the CMS hides stays hidden whatever the person's order says", () => {
  const cms = DEFAULT_HOME_SECTIONS.filter((s) => s.key !== "insights");
  assert.ok(!keys(applyHomeLayout(cms, parseHomeLayout({ order: ["insights", "statPills"] }))).includes("insights"));
});

test("parse drops junk; a layout saved by an older app keeps what still exists", () => {
  assert.deepEqual(parseHomeLayout(null), DEFAULT_HOME_LAYOUT);
  const old = parseHomeLayout({
    order: ["weekStrip", "nope", "insights", 3, "insights"],
    hidden: ["phaseHero", "careCta"],
    shortcuts: ["a", "b", "c", "d", "e", "f"],
    shortcutStyles: { a: { look: "card", color: "mint" } },
    blocks: { insights: { title: "Mine" }, quickActions: { items: ["stress", "mood", "flow"] } },
  });
  assert.deepEqual(old, { order: ["insights"], hidden: ["careCta"], shortcuts: ["a", "b", "c", "d"], quickLog: ["mood", "flow"] });
  assert.deepEqual(parseHomeLayout({ shortcuts: [] }).shortcuts, []);
  assert.deepEqual(parseHomeLayout({ blocks: { quickActions: { items: ["flow"] } } }).quickLog, DEFAULT_QUICK_LOG, "too few falls back");
});

test("what's saved reads back the same", () => {
  for (const l of [DEFAULT_HOME_LAYOUT, ...HOME_PRESETS.map(applyPreset)]) assert.deepEqual(parseHomeLayout(serializeHomeLayout(l)), l);
});

test("quick log keeps between two and four buttons", () => {
  let l = toggleQuickLog(DEFAULT_HOME_LAYOUT, "sleep");
  assert.deepEqual(l.quickLog, ["flow", "symptoms", "mood", "sleep"]);
  assert.equal(toggleQuickLog(l, "water"), l, "full");
  l = toggleQuickLog(toggleQuickLog(l, "mood"), "sleep");
  assert.equal(toggleQuickLog(l, "flow"), l, "at the minimum");
});

test("shortcuts: at most four; adding one shows the section", () => {
  const hidden = { ...DEFAULT_HOME_LAYOUT, hidden: [...DEFAULT_HOME_LAYOUT.hidden, "shortcuts" as const] };
  const one = toggleShortcut(hidden, [], "forest");
  assert.deepEqual(one.shortcuts, ["forest"]);
  assert.ok(!one.hidden.includes("shortcuts"));
  const full = ["a", "b", "c", "d"];
  assert.equal(full.length, MAX_SHORTCUTS);
  assert.equal(toggleShortcut(one, full, "e"), one);
  assert.deepEqual(toggleShortcut(one, full, "b").shortcuts, ["a", "c", "d"]);
});

test("shortcuts: CMS default until picked, then the picks in order", () => {
  assert.deepEqual(shortcutTiles(DEFAULT_APP_CONFIG, viewer, DEFAULT_HOME_LAYOUT), hubTilesFor(DEFAULT_APP_CONFIG, "home", viewer));
  assert.deepEqual(keys(shortcutTiles(DEFAULT_APP_CONFIG, viewer, { ...DEFAULT_HOME_LAYOUT, shortcuts: ["forest", "gone", "nuraAi"] })), ["forest", "nuraAi"]);
});

test("pickable tiles list every feature once", () => {
  const all = pickableTiles(DEFAULT_APP_CONFIG, viewer).flatMap((g) => g.tiles);
  assert.equal(new Set(keys(all)).size, all.length);
  assert.equal(all.length, DEFAULT_APP_CONFIG.features.length);
});

test("moving steps past hidden sections; showing one again puts it last", () => {
  const l = { ...DEFAULT_HOME_LAYOUT, order: [...ALL], hidden: ["careCta" as const] };
  const moved = moveSection(ALL, l, "insights", -1);
  assert.deepEqual(visibleSections(ALL, moved), ["insights", "shortcuts", "moreForYou", "statPills"]);
  assert.equal(moveSection(ALL, moved, "insights", -1), moved, "already first");
  const shown = toggleSection(ALL, moved, "careCta", true);
  assert.equal(visibleSections(ALL, shown).at(-1), "careCta");
  const off = toggleSection(ALL, shown, "insights", false);
  assert.ok(!visibleSections(ALL, off).includes("insights"));
  assert.equal(orderedSections(ALL, off).length, ALL.length);
});

test("every ready-made layout is valid, recognised and fully visible", () => {
  assert.equal(activePreset(DEFAULT_HOME_LAYOUT), null);
  for (const p of HOME_PRESETS) {
    const l = applyPreset(p);
    assert.equal(activePreset(l), p.key);
    assert.equal(activePreset(toggleShortcut(l, p.shortcuts, p.shortcuts[0])), null, "a change makes it their own");
    assert.ok(p.shows.includes("shortcuts"));
    assert.equal(p.shortcuts.length, MAX_SHORTCUTS);
    for (const k of p.shortcuts) assert.ok(FEATURE_REGISTRY.some((f) => f.key === k), `${p.key}: unknown shortcut ${k}`);
    assert.ok(p.quickLog.length >= QUICK_LOG_MIN && p.quickLog.length <= QUICK_LOG_MAX);
    for (const k of p.quickLog) assert.ok(QUICK_LOG_OPTIONS.some((o) => o.key === k), `${p.key}: ${k}`);
    assert.deepEqual(keys(shortcutTiles(DEFAULT_APP_CONFIG, viewer, l)), p.shortcuts);
    const home = keys(applyHomeLayout(DEFAULT_HOME_SECTIONS, l));
    assert.deepEqual(home.slice(0, 4), [...TOP, "promo_top"]);
  }
});
