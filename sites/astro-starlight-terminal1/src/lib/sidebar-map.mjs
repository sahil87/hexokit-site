/**
 * sidebar-map — the SITE-AUTHORED placement of every tool's pages in the
 * Starlight sidebar (change vd8i). Producer repos own each page's H1 (it stays
 * the page title); the site owns navigation: which group a page sits in, its
 * order, and its short sidebar label. Same split `tool-roster.mjs` states —
 * the producer repos do not dictate the site's route map.
 *
 * Per tool slug:
 *   sections  ordered; `label: null` renders its pages inline at the tool's top
 *             level, a labelled section renders as a nested group (optionally
 *             `collapsed`). Empty sections are dropped at build. A `detached`
 *             section is left out of the tool's items and returned separately,
 *             so the config can place it elsewhere (shll's standards live in
 *             Toolkit › For tool authors — change lrsq).
 *   pages     ordered; `{ path, section, label }` or `{ slug, section, label }`.
 *             `path` is a docs/site route path (`install`, `skill/mux`) or one
 *             of the site-owned pseudo paths below for the hand-authored pages;
 *             `slug` names any other docs-collection page (`desktop`).
 *
 * Drift is report-only (never fails a build — the daily pull must not be
 * blocked by a new producer page): a committed page missing from the map is
 * still listed, in a trailing "More" group under a short label derived from its
 * H1; a mapped path with no committed page is skipped. `buildToolSidebar`
 * returns both lists so the caller can print `::warning::` lines.
 *
 * Plain dependency-free ESM so astro.config.mjs can load it at config-eval time
 * (the tool-roster.mjs precedent).
 */

/** Site-owned pages every tool has (see tool-page-rubric): pseudo path → route
 *  suffix under the tool's mount (`''` is the overview at `/<mount>/`). */
export const SITE_PAGES = {
  '@overview': '',
  '@readme': 'readme',
  '@commands': 'commands',
};

/** Label of the trailing group that collects unmapped pages. */
export const MORE_LABEL = 'More';

/**
 * The site's top-level sidebar sections (change lrsq). Each is one top-level
 * group in astro.config.mjs's `sidebar:` (same label), one header-nav link, and
 * one switcher tab; a page shows only its own section's sidebar. A page belongs
 * to the first section whose `prefixes` match its pathname; the last section
 * (no prefixes) takes every other page.
 */
export const SITE_SECTIONS = [
  { label: 'Docs', href: '/docs/', prefixes: ['/docs/', '/desktop/'] },
  { label: 'Toolkit', href: '/toolkit/', prefixes: null },
];

/** The SITE_SECTIONS label a pathname belongs to. */
export function sectionForPath(pathname) {
  const p = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const hit = SITE_SECTIONS.find((s) => s.prefixes?.some((pre) => p.startsWith(pre)));
  return (hit ?? SITE_SECTIONS[SITE_SECTIONS.length - 1]).label;
}

const INLINE = [{ id: 'main', label: null }];

/** The fixed companion order: Overview · Install · Workflows · <extras> ·
 *  Agent skill · Commands · README. `extras` are tool-specific pages (all in the
 *  inline section unless they name another). `workflows: false` for a tool that
 *  publishes no workflows page, so its build carries no stale-entry warning. */
function companionPages(extras = [], { workflows = true } = {}) {
  return [
    { path: '@overview', section: 'main', label: 'Overview' },
    { path: 'install', section: 'main', label: 'Install' },
    ...(workflows ? [{ path: 'workflows', section: 'main', label: 'Workflows' }] : []),
    ...extras.map((p) => ({ section: 'main', ...p })),
    { path: 'skill', section: 'main', label: 'Agent skill' },
    { path: '@commands', section: 'main', label: 'Commands' },
    { path: '@readme', section: 'main', label: 'README' },
  ];
}

/** @typedef {{ id: string, label: string|null, collapsed?: boolean, detached?: boolean }} MapSection */
/** @typedef {{ path?: string, slug?: string, section: string, label: string }} MapPage */
/** @type {Record<string, { sections: MapSection[], pages: MapPage[] }>} */
export const SIDEBAR_MAP = {
  hexokit: {
    sections: [
      { id: 'start', label: 'Get started' },
      { id: 'guides', label: 'Guides' },
      { id: 'concepts', label: 'Concepts' },
      { id: 'agents', label: 'For agents', collapsed: true },
      { id: 'reference', label: 'Reference' },
    ],
    pages: [
      { path: '@overview', section: 'start', label: 'Overview' },
      { path: 'install', section: 'start', label: 'Install & access' },
      { path: 'workflows', section: 'start', label: 'Spawn workspaces' },
      { slug: 'desktop', section: 'start', label: 'Desktop app' },

      { path: 'boards', section: 'guides', label: 'Boards' },
      { path: 'notifications', section: 'guides', label: 'Notifications' },
      { path: 'gui', section: 'guides', label: 'Host desktop (GUI)' },
      { path: 'agent-hooks', section: 'guides', label: 'Agent hooks' },
      { path: 'customizing-tmux', section: 'guides', label: 'Customizing tmux' },

      { path: 'status-dot', section: 'concepts', label: 'Status dots' },
      { path: 'cron-schedule-kinds', section: 'concepts', label: 'Cron schedule kinds' },

      { path: 'skill', section: 'agents', label: 'Skill bundle' },
      { path: 'skill/tutorial', section: 'agents', label: 'Guided tour' },
      { path: 'skill/display', section: 'agents', label: 'Visual display' },
      { path: 'skill/messaging', section: 'agents', label: 'Agent messaging' },
      { path: 'skill/mux', section: 'agents', label: 'mux verbs' },
      { path: 'skill/cron', section: 'agents', label: 'Scheduling' },
      { path: 'skill/restore', section: 'agents', label: 'Restore sessions' },
      { path: 'skill/context', section: 'agents', label: 'Context handoff' },
      { path: 'skill/code', section: 'agents', label: 'Code editor' },
      { path: 'skill/gui', section: 'agents', label: 'Host GUI' },
      { path: 'skill/operator', section: 'agents', label: 'Operator' },
      { path: 'skill/conductor', section: 'agents', label: 'Conductor' },
      { path: 'skill/change', section: 'agents', label: 'Large changes' },

      { path: '@commands', section: 'reference', label: 'Commands' },
      { path: '@readme', section: 'reference', label: 'README' },
      { path: 'telemetry', section: 'reference', label: 'Telemetry & privacy' },
    ],
  },
  'fab-kit': {
    sections: INLINE,
    pages: companionPages([
      { path: 'merge-topologies', label: 'Merge topologies' },
      { path: 'fkf', label: 'FKF format' },
    ]),
  },
  wt: { sections: INLINE, pages: companionPages() },
  idea: { sections: INLINE, pages: companionPages() },
  tu: { sections: INLINE, pages: companionPages() },
  hop: { sections: INLINE, pages: companionPages() },
  gig: {
    sections: INLINE,
    pages: companionPages([{ path: 'clis', label: 'Supported agent CLIs' }], { workflows: false }),
  },
  shll: {
    // Standards apply to every tool, so they are detached from shll's group and
    // placed by the config under Toolkit › For tool authors.
    sections: [...INLINE, { id: 'standards', label: 'For tool authors', collapsed: true, detached: true }],
    pages: [
      ...companionPages(),
      { path: 'standards/principles', section: 'standards', label: 'CLI principles' },
      { path: 'standards/readme-extraction', section: 'standards', label: 'README & docs/site' },
      { path: 'standards/help-dump', section: 'standards', label: 'help-dump' },
      { path: 'standards/skill', section: 'standards', label: 'skill' },
      { path: 'standards/shell-init', section: 'standards', label: 'shell-init' },
      { path: 'standards/update', section: 'standards', label: 'update' },
      { path: 'standards/version', section: 'standards', label: 'version' },
      { path: 'standards/config-home', section: 'standards', label: 'config-home' },
      { path: 'standards/install-composition', section: 'standards', label: 'install-composition' },
      { path: 'standards/pr-evidence', section: 'standards', label: 'pr-evidence' },
    ],
  },
};

/** Short sidebar label for an unmapped page's H1: the text before an em-dash
 *  subtitle, with backticks removed (`` `rk riff` — spawn … `` → `rk riff`). */
export function shortLabel(title) {
  const head = title.split(/\s+—\s+/)[0];
  return head.replace(/`/g, '').trim() || title.trim();
}

/**
 * Build one tool's Starlight sidebar items from the map. Pure: `pages` is the
 * tool's committed docs/site page list (`{ path, title }`), read by the caller.
 *
 * Site-owned pages render as `{ label, slug }` (Starlight docs-collection
 * entries; the overview's slug is the bare mount), pulled pages as
 * `{ label, link: '/<mount>/<path>' }`. Returns `{ items, detached, unmapped,
 * stale }` — `detached` maps each detached section id to its items (left out
 * of `items`), `unmapped` lists committed paths missing from the map (rendered
 * under "More"), `stale` lists mapped paths with no committed page (skipped).
 *
 * @param {{ sections: MapSection[], pages: MapPage[] } | undefined} entry
 * @param {string} mount
 * @param {{ path: string, title: string }[]} pages
 */
export function buildToolSidebar(entry, mount, pages) {
  const committed = new Map(pages.map((p) => [p.path, p]));
  const mapped = new Set();
  const stale = [];
  /** @type {Map<string, any[]>} */
  const bySection = new Map((entry?.sections ?? []).map((s) => [s.id, []]));

  for (const page of entry?.pages ?? []) {
    // A page naming an undeclared section is treated as unmapped (listed under
    // More, warned) rather than silently dropped — pages never disappear.
    if (!bySection.has(page.section)) continue;
    let item;
    if (page.slug !== undefined) {
      bySection.get(page.section).push({ label: page.label, slug: page.slug });
      continue;
    }
    mapped.add(page.path);
    if (page.path in SITE_PAGES) {
      const suffix = SITE_PAGES[page.path];
      item = { label: page.label, slug: suffix ? `${mount}/${suffix}` : mount };
    } else if (committed.has(page.path)) {
      item = { label: page.label, link: `/${mount}/${page.path}` };
    } else {
      stale.push(page.path);
      continue;
    }
    bySection.get(page.section).push(item);
  }

  /** @type {any[]} */
  const items = [];
  /** @type {Record<string, any[]>} */
  const detached = {};
  for (const section of entry?.sections ?? []) {
    const sectionItems = bySection.get(section.id) ?? [];
    if (section.detached) {
      detached[section.id] = sectionItems;
      continue;
    }
    if (sectionItems.length === 0) continue;
    if (section.label === null) items.push(...sectionItems);
    else items.push({ label: section.label, ...(section.collapsed ? { collapsed: true } : {}), items: sectionItems });
  }

  const unmapped = pages.filter((p) => !mapped.has(p.path));
  if (unmapped.length > 0) {
    items.push({
      label: MORE_LABEL,
      items: unmapped.map((p) => ({ label: shortLabel(p.title), link: `/${mount}/${p.path}` })),
    });
  }
  return { items, detached, unmapped: unmapped.map((p) => p.path), stale };
}
