/**
 * Unit test for `src/lib/sidebar-map.mjs` (change vd8i) — the site-authored
 * placement (group, order, short label) of every tool's sidebar pages. Run with
 * the site's pnpm-installed Node toolchain:
 *
 *   cd sites/astro-starlight-terminal1
 *   node --test scripts/sidebar-map.test.mjs
 *
 * `buildToolSidebar` is pure (the caller reads the committed tree), so these
 * tests use fixture page lists and never touch disk. No test asserts that the
 * live tree is fully mapped: a new producer page must surface as a report-only
 * `::warning::` and a "More" entry, never as a red build.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

const { SIDEBAR_MAP, SITE_PAGES, SITE_SECTIONS, MORE_LABEL, buildToolSidebar, shortLabel, sectionForPath } = await import(
  '../src/lib/sidebar-map.mjs'
);
const { TOOL_ROSTER } = await import('../src/lib/tool-roster.mjs');

const page = (path, title = path) => ({ path, title });

// ─── map self-checks ─────────────────────────────────────────────────

test('every roster tool has a map entry, and the map names no unknown tool', () => {
  assert.deepEqual(Object.keys(SIDEBAR_MAP).sort(), TOOL_ROSTER.map((t) => t.slug).sort());
});

test('per tool: no duplicate paths, every page names a declared section, all site pages placed', () => {
  for (const [slug, entry] of Object.entries(SIDEBAR_MAP)) {
    const paths = entry.pages.map((p) => p.path ?? `slug:${p.slug}`);
    assert.equal(new Set(paths).size, paths.length, `${slug}: duplicate path`);
    const sections = new Set(entry.sections.map((s) => s.id));
    for (const p of entry.pages) {
      assert.ok((p.path === undefined) !== (p.slug === undefined), `${slug}: page needs exactly one of path/slug`);
      assert.ok(sections.has(p.section), `${slug}: ${p.path} names undeclared section ${p.section}`.replace('undefined', `slug:${p.slug}`));
      assert.ok(p.label && p.label.length <= 24, `${slug}: ${p.path} label missing or over 24 chars`);
    }
    for (const sitePage of Object.keys(SITE_PAGES)) {
      assert.ok(paths.includes(sitePage), `${slug}: ${sitePage} not placed`);
    }
  }
});

test('companions share the fixed order Overview · Install · [Workflows] · … · Agent skill · Commands · README', () => {
  for (const slug of TOOL_ROSTER.map((t) => t.slug).filter((s) => s !== 'hexokit')) {
    const labels = SIDEBAR_MAP[slug].pages.filter((p) => p.section === 'main').map((p) => p.label);
    assert.deepEqual(labels.slice(0, 2), ['Overview', 'Install'], slug);
    if (labels.includes('Workflows')) assert.equal(labels.indexOf('Workflows'), 2, slug);
    assert.deepEqual(labels.slice(-3), ['Agent skill', 'Commands', 'README'], slug);
  }
});

// ─── builder ─────────────────────────────────────────────────────────

test('hexokit: sections in intent order, For agents collapsed, site pages as slugs, pulled pages as links', () => {
  const pages = [page('install'), page('workflows'), page('boards'), page('skill'), page('skill/mux'), page('telemetry')];
  const { items, unmapped, stale } = buildToolSidebar(SIDEBAR_MAP.hexokit, 'docs', pages);
  assert.deepEqual(items.map((i) => i.label), ['Get started', 'Guides', 'For agents', 'Reference']);
  assert.deepEqual(items[0].items, [
    { label: 'Overview', slug: 'docs' },
    { label: 'Install & access', link: '/docs/install' },
    { label: 'Spawn workspaces', link: '/docs/workflows' },
    { label: 'Desktop app', slug: 'desktop' },
  ]);
  assert.equal(items[2].collapsed, true);
  assert.deepEqual(items[2].items.map((i) => i.label), ['Skill bundle', 'mux verbs']);
  assert.deepEqual(items[3].items, [
    { label: 'Commands', slug: 'docs/commands' },
    { label: 'README', slug: 'docs/readme' },
    { label: 'Telemetry & privacy', link: '/docs/telemetry' },
  ]);
  assert.deepEqual(unmapped, []);
  assert.ok(stale.includes('status-dot'));
});

test('empty sections are dropped (Concepts has no committed page)', () => {
  const { items } = buildToolSidebar(SIDEBAR_MAP.hexokit, 'docs', [page('boards')]);
  assert.ok(!items.some((i) => i.label === 'Concepts'));
});

test('a detached section is left out of items and returned separately (shll standards)', () => {
  const { items, detached, unmapped } = buildToolSidebar(SIDEBAR_MAP.shll, 'shll', [
    page('install'),
    page('standards/help-dump'),
  ]);
  assert.deepEqual(items.slice(0, 2), [
    { label: 'Overview', slug: 'shll' },
    { label: 'Install', link: '/shll/install' },
  ]);
  assert.ok(!items.some((i) => i.items), 'no nested group left in shll');
  assert.deepEqual(detached.standards, [{ label: 'help-dump', link: '/shll/standards/help-dump' }]);
  assert.deepEqual(unmapped, []);
});

test('a labelled, non-detached section nests as a group', () => {
  const entry = {
    sections: [{ id: 'main', label: null }, { id: 'extra', label: 'Extra', collapsed: true }],
    pages: [{ path: '@overview', section: 'main', label: 'Overview' }, { path: 'x', section: 'extra', label: 'X' }],
  };
  const { items } = buildToolSidebar(entry, 'wt', [page('x')]);
  assert.deepEqual(items, [
    { label: 'Overview', slug: 'wt' },
    { label: 'Extra', collapsed: true, items: [{ label: 'X', link: '/wt/x' }] },
  ]);
});

test('gig maps no workflows page, so its live tree reports nothing stale', () => {
  const { stale, unmapped } = buildToolSidebar(SIDEBAR_MAP.gig, 'gig', [page('install'), page('clis'), page('skill')]);
  assert.deepEqual(stale, []);
  assert.deepEqual(unmapped, []);
});

test('unmapped committed page is listed under a trailing More group with a short label', () => {
  const { items, unmapped } = buildToolSidebar(SIDEBAR_MAP.wt, 'wt', [
    page('install'),
    page('advanced/hooks', 'Hook recipes — wiring wt into your editor'),
  ]);
  assert.deepEqual(unmapped, ['advanced/hooks']);
  assert.deepEqual(items.at(-1), {
    label: MORE_LABEL,
    items: [{ label: 'Hook recipes', link: '/wt/advanced/hooks' }],
  });
});

test('mapped page with no committed file is skipped and reported stale', () => {
  const { items, stale } = buildToolSidebar(SIDEBAR_MAP.idea, 'idea', []);
  assert.deepEqual(items.map((i) => i.label), ['Overview', 'Commands', 'README']);
  assert.deepEqual(stale, ['install', 'workflows', 'skill']);
});

test('a tool with no map entry still lists every committed page under More', () => {
  const { items, unmapped } = buildToolSidebar(undefined, 'new-tool', [page('install', 'Install')]);
  assert.deepEqual(unmapped, ['install']);
  assert.deepEqual(items, [{ label: MORE_LABEL, items: [{ label: 'Install', link: '/new-tool/install' }] }]);
});

test('a page naming an undeclared section falls back to More instead of vanishing', () => {
  const entry = {
    sections: [{ id: 'main', label: null }],
    pages: [{ path: 'boards', section: 'guide', label: 'Boards' }],
  };
  const { items, unmapped } = buildToolSidebar(entry, 'docs', [page('boards', 'Boards — watch many panes')]);
  assert.deepEqual(unmapped, ['boards']);
  assert.deepEqual(items, [{ label: MORE_LABEL, items: [{ label: 'Boards', link: '/docs/boards' }] }]);
});

// ─── site sections ──────────────────────────────────────────────────

test('sectionForPath: /docs/* and /desktop/ are Docs, everything else Toolkit', () => {
  assert.deepEqual(SITE_SECTIONS.map((s) => s.label), ['Docs', 'Toolkit']);
  assert.equal(sectionForPath('/docs/'), 'Docs');
  assert.equal(sectionForPath('/docs/skill/mux/'), 'Docs');
  assert.equal(sectionForPath('/docs'), 'Docs');
  assert.equal(sectionForPath('/desktop/'), 'Docs');
  assert.equal(sectionForPath('/toolkit/install/'), 'Toolkit');
  assert.equal(sectionForPath('/shll/standards/help-dump/'), 'Toolkit');
  assert.equal(sectionForPath('/reference/command-index/'), 'Toolkit');
  assert.equal(sectionForPath('/docsearch/'), 'Toolkit');
  assert.equal(sectionForPath('/'), 'Toolkit');
});

// ─── shortLabel ──────────────────────────────────────────────────────

test('shortLabel keeps the text before an em-dash subtitle and drops backticks', () => {
  assert.equal(shortLabel('Cron Schedule Kinds — Four Ways a Clock Can Wake an Agent'), 'Cron Schedule Kinds');
  assert.equal(shortLabel('`rk riff` — spawn agent workspaces'), 'rk riff');
  assert.equal(shortLabel('Customizing tmux'), 'Customizing tmux');
});
