/**
 * Each person's own Home (Profile → Customize Home). Pure logic, unit-tested
 * in lib/__tests__/homeLayout.test.ts; components/home-layout.tsx loads and
 * saves it (per account, via `authApi.getHomeLayout` / `saveHomeLayout`).
 *
 * Deliberately few choices, each one useful every day: a ready-made layout,
 * up to four shortcuts, the quick-log buttons, and which optional sections
 * show in what order. The cycle card, this week and quick log always open
 * Home. Renaming, recolouring and per-item looks were removed: they made the
 * screen long and never made Home better. Layouts saved with them still
 * load; those parts are ignored and drop off on the next save.
 *
 * It sits on top of the App CMS: the CMS decides which blocks and tiles
 * exist for this viewer (`shownSections` / `hubTilesFor`). Promo banner
 * slots are the CMS's alone and keep their place.
 */
import type { AppConfig, HomeSection, HomeSectionKey, HubPlacement, HubTile, Viewer } from "./appConfig";
import { hubTilesFor } from "./appConfig";
import { LOG_FOCUS, type LogFocus } from "./logFocus";

export const MAX_SHORTCUTS = 4;
export const QUICK_LOG_MIN = 2;
export const QUICK_LOG_MAX = 4;
export const DEFAULT_QUICK_LOG: LogFocus[] = ["flow", "symptoms", "mood"];

/** What a quick-log button can be: things worth logging daily. The rest is in the full log. */
const QUICK_LOG_KEYS: LogFocus[] = ["flow", "symptoms", "mood", "sleep", "water", "medications", "discharge"];
export const QUICK_LOG_OPTIONS = QUICK_LOG_KEYS.map((key) => LOG_FOCUS.find((f) => f.key === key)!);

export type OptionalSection = { key: HomeSectionKey; label: string; icon: string };

/** The Home sections a person may hide or move. Everything else is the CMS's order. */
export const OPTIONAL_SECTIONS: OptionalSection[] = [
  { key: "shortcuts", label: "Shortcuts", icon: "apps-outline" },
  { key: "careCta", label: "Talk to a gynaecologist", icon: "medkit-outline" },
  { key: "insights", label: "Cycle insights", icon: "analytics-outline" },
  { key: "moreForYou", label: "More for you", icon: "grid-outline" },
  { key: "statPills", label: "Streak and days tracked", icon: "flame-outline" },
];
const OPTIONAL = new Set<string>(OPTIONAL_SECTIONS.map((s) => s.key));
export const isOptional = (key: string): key is HomeSectionKey => OPTIONAL.has(key);

export type HomeLayout = {
  /** Optional sections in the person's order; ones missing keep CMS order after them. */
  order: HomeSectionKey[];
  hidden: HomeSectionKey[];
  /** Tile keys for Home's Shortcuts, in order. null = the CMS default ("home" placement). */
  shortcuts: string[] | null;
  quickLog: LogFocus[];
};

// Stats start hidden: they repeat the cycle card. "Default" = nothing the
// person chose, so the Standard layout brings this back too.
export const DEFAULT_HOME_LAYOUT: HomeLayout = { order: [], hidden: ["statPills"], shortcuts: null, quickLog: DEFAULT_QUICK_LOG };

/**
 * Ready-made Homes, one per kind of person. They differ only below quick
 * log: which optional sections show, in what order (`shows`; the rest are
 * hidden), the quick-log buttons and the shortcuts.
 */
export type HomePreset = { key: string; label: string; forWho: string; shows: HomeSectionKey[]; quickLog: LogFocus[]; shortcuts: string[] };
export const HOME_PRESETS: HomePreset[] = [
  {
    key: "busy",
    label: "On the go",
    forWho: "Log fast, see what's next",
    shows: ["shortcuts"],
    quickLog: ["flow", "symptoms", "mood", "medications"],
    shortcuts: ["predictions", "nuraAi", "checkinCall", "consultation"],
  },
  {
    key: "health",
    label: "Health focus",
    forWho: "PCOS, irregular cycles or planning a baby",
    shows: ["careCta", "insights", "shortcuts"],
    quickLog: ["flow", "symptoms", "medications", "sleep"],
    shortcuts: ["symptomChecker", "graphsReports", "documents", "nuraAi"],
  },
  {
    key: "social",
    label: "Fun and social",
    forWho: "Streaks, badges and besties",
    shows: ["statPills", "shortcuts", "moreForYou"],
    quickLog: ["flow", "mood", "symptoms"],
    shortcuts: ["circles", "badges", "wrapped", "cycleEra"],
  },
  {
    key: "learn",
    label: "Learning my body",
    forWho: "New to periods or tracking",
    shows: ["shortcuts", "moreForYou", "careCta"],
    quickLog: ["flow", "mood", "symptoms"],
    shortcuts: ["nuraAi", "blogs", "videos", "hygiene"],
  },
];

const stringList = (v: unknown, max: number): string[] => {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) if (typeof x === "string" && x && !out.includes(x)) out.push(x);
  return out.slice(0, max);
};

const isQuickLog = (v: string): v is LogFocus => (QUICK_LOG_KEYS as string[]).includes(v);

/** Server or cache value → a layout; anything malformed becomes the default. */
export function parseHomeLayout(raw: unknown): HomeLayout {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return DEFAULT_HOME_LAYOUT;
  const r = raw as Record<string, unknown>;
  // On the wire the buttons are the quickActions block's items (null = default).
  const blocks = r.blocks as { quickActions?: { items?: unknown } } | null | undefined;
  const picked = stringList(blocks?.quickActions?.items, 40).filter(isQuickLog).slice(0, QUICK_LOG_MAX);
  return {
    order: stringList(r.order, 40).filter(isOptional),
    hidden: stringList(r.hidden, 40).filter(isOptional),
    shortcuts: Array.isArray(r.shortcuts) ? stringList(r.shortcuts, MAX_SHORTCUTS) : null,
    quickLog: picked.length >= QUICK_LOG_MIN ? picked : DEFAULT_QUICK_LOG,
  };
}

/** The body the server stores; `parseHomeLayout` reads it back. */
export function serializeHomeLayout(l: HomeLayout) {
  const blocks: Record<string, { title: null; items: string[] }> = {};
  if (l.quickLog.join() !== DEFAULT_QUICK_LOG.join()) blocks.quickActions = { title: null, items: l.quickLog };
  return {
    order: l.order,
    hidden: l.hidden,
    shortcuts: l.shortcuts,
    shortcutStyles: {},
    blocks,
  };
}

const sorted = (keys: string[]) => [...keys].sort().join();

export const isDefaultLayout = (l: HomeLayout) =>
  l.order.length === 0 && sorted(l.hidden) === sorted(DEFAULT_HOME_LAYOUT.hidden) && l.shortcuts === null && l.quickLog.join() === DEFAULT_QUICK_LOG.join();

/** Pick or unpick a quick-log button, keeping between two and four. */
export function toggleQuickLog(layout: HomeLayout, key: LogFocus): HomeLayout {
  const { quickLog } = layout;
  if (quickLog.includes(key)) return quickLog.length <= QUICK_LOG_MIN ? layout : { ...layout, quickLog: quickLog.filter((k) => k !== key) };
  return quickLog.length >= QUICK_LOG_MAX ? layout : { ...layout, quickLog: [...quickLog, key] };
}

/** Add or remove a shortcut (`current` = the ones showing now), at most four. Adding one shows the section. */
export function toggleShortcut(layout: HomeLayout, current: string[], key: string): HomeLayout {
  if (current.includes(key)) return { ...layout, shortcuts: current.filter((k) => k !== key) };
  if (current.length >= MAX_SHORTCUTS) return layout;
  return { ...layout, shortcuts: [...current, key], hidden: layout.hidden.filter((k) => k !== "shortcuts") };
}

export function applyPreset(preset: HomePreset): HomeLayout {
  return {
    order: [...preset.shows],
    hidden: OPTIONAL_SECTIONS.map((s) => s.key).filter((k) => !preset.shows.includes(k)),
    shortcuts: [...preset.shortcuts],
    quickLog: [...preset.quickLog],
  };
}

/** The preset the layout currently matches, if any. */
export function activePreset(layout: HomeLayout): string | null {
  const shows = visibleSections(OPTIONAL_SECTIONS.map((s) => s.key), layout).join();
  return (
    HOME_PRESETS.find((p) => p.shows.join() === shows && p.quickLog.join() === layout.quickLog.join() && p.shortcuts.join() === (layout.shortcuts ?? []).join())
      ?.key ?? null
  );
}

/**
 * The person's order of `keys` (the optional sections the CMS shows): ones
 * they placed first, in their order, then the rest in CMS order.
 */
export function orderedSections(keys: HomeSectionKey[], layout: HomeLayout): HomeSectionKey[] {
  const placed = layout.order.filter((k) => keys.includes(k));
  return [...placed, ...keys.filter((k) => !placed.includes(k))];
}

export const visibleSections = (keys: HomeSectionKey[], layout: HomeLayout) => orderedSections(keys, layout).filter((k) => !layout.hidden.includes(k));

/** Move a visible section one step (-1 up, 1 down) past its visible neighbour; hidden ones wait at the end. */
export function moveSection(keys: HomeSectionKey[], layout: HomeLayout, key: HomeSectionKey, dir: -1 | 1): HomeLayout {
  const shown = visibleSections(keys, layout);
  const i = shown.indexOf(key);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= shown.length) return layout;
  [shown[i], shown[j]] = [shown[j], shown[i]];
  return { ...layout, order: [...shown, ...orderedSections(keys, layout).filter((k) => layout.hidden.includes(k))] };
}

/** Show or hide a section; one that comes back goes to the end of the shown ones. */
export function toggleSection(keys: HomeSectionKey[], layout: HomeLayout, key: HomeSectionKey, on: boolean): HomeLayout {
  const shown = visibleSections(keys, layout).filter((k) => k !== key);
  const hidden = on ? layout.hidden.filter((k) => k !== key) : [...layout.hidden.filter((k) => k !== key), key];
  const next = on ? [...shown, key] : shown;
  return { ...layout, hidden, order: [...next, ...keys.filter((k) => !next.includes(k))] };
}

/**
 * Home's sections for this person: hidden ones dropped, optional ones
 * reordered into the slots optional ones held, so the fixed top and the
 * promo slots stay exactly where the CMS put them.
 */
export function applyHomeLayout(sections: HomeSection[], layout: HomeLayout): HomeSection[] {
  const byKey = new Map(sections.map((s) => [s.key, s]));
  const queue = orderedSections(sections.map((s) => s.key).filter(isOptional), layout);
  return sections
    .map((s) => (isOptional(s.key) ? byKey.get(queue.shift()!)! : s))
    .filter((s) => !(isOptional(s.key) && layout.hidden.includes(s.key)));
}

/** Where a tile can come from, in the order the picker groups them. */
export const SHORTCUT_SOURCES: { placement: HubPlacement; label: string }[] = [
  { placement: "home", label: "Extras" },
  { placement: "care_hub", label: "Care & Insights" },
  { placement: "wellness_hub", label: "Wellness & Support" },
  { placement: "explore_hub", label: "Explore" },
  { placement: "profile", label: "Profile" },
];

/** Every tile this viewer could pin, grouped by where it lives; a tile is listed once. */
export function pickableTiles(config: AppConfig, viewer: Viewer): { placement: HubPlacement; label: string; tiles: HubTile[] }[] {
  const seen = new Set<string>();
  return SHORTCUT_SOURCES.map((s) => ({
    ...s,
    tiles: hubTilesFor(config, s.placement, viewer).filter((t) => !seen.has(t.key) && seen.add(t.key)),
  })).filter((g) => g.tiles.length > 0);
}

/**
 * Home's Shortcuts for this person: the CMS's "home" tiles until they pick
 * their own, then their picks in order. A pick the CMS has since hidden
 * from them is skipped (and comes back if it returns).
 */
export function shortcutTiles(config: AppConfig, viewer: Viewer, layout: HomeLayout): HubTile[] {
  if (layout.shortcuts === null) return hubTilesFor(config, "home", viewer);
  const all = new Map(pickableTiles(config, viewer).flatMap((g) => g.tiles.map((t) => [t.key, t] as const)));
  return layout.shortcuts.map((k) => all.get(k)).filter((t): t is HubTile => Boolean(t));
}
