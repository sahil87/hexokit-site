/**
 * docs-site-sidebar — build-time generator of Starlight sidebar entries for the
 * committed `docs/site/` trees (`content/<slug>/site/**`), consumed by
 * `astro.config.mjs` (change x0br). The Starlight sidebar is HAND-AUTHORED per
 * tool (explicit `items:` arrays, NOT autogenerate), but the docs/site page set is
 * author-VARIABLE — a tool ships any number of nested pages, landed by the daily
 * pull. So static per-tool entries can't enumerate them. This helper walks the
 * committed tree at config-evaluation time (build start) and returns each tool's
 * complete sidebar items — the hand-authored Overview/Readme/Commands entries and
 * the pulled pages together — placed (group, order, short label) by the
 * site-authored map in `sidebar-map.mjs` (change vd8i). A pulled page the map
 * does not know still appears, under a trailing "More" group.
 *
 * Mount math matches the dynamic route exactly (content/<slug>/site/<path>.md →
 * link `/<mount>/<path>`; namespace moved to root by change 3ke3; the URL segment
 * is the roster's `mount`, NOT the slug, since change it5d — HexoKit's pages live
 * under /docs/ while its pulled data is keyed `hexokit`). It is a `.mjs` (not
 * `.ts`) so it loads cleanly during Astro config evaluation. Dependency-free
 * `node:fs` (Constitution VI); a tool with no committed tree yields [] (a missing
 * tree is an expected state).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOL_ROSTER } from './tool-roster.mjs';
import { SIDEBAR_MAP, buildToolSidebar } from './sidebar-map.mjs';

const MAX_ASCENT = 12;

/** Ascend from `startDir` until a directory containing `help/` is found — the repo
 *  root (the same marker repo-root.ts uses). Returns null if none found, so config
 *  evaluation degrades to no extra sidebar entries rather than throwing. */
function findRepoRoot(startDir) {
  let dir = startDir;
  for (let i = 0; i < MAX_ASCENT; i += 1) {
    const candidate = path.join(dir, 'help');
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

/** Recursively collect `*.md` paths under `dir`, `/`-joined relative to `dir`,
 *  in stable (sorted) order. Missing dir → []. */
function walkMarkdown(dir, prefix = '') {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    if (err && err.code === 'ENOENT') return [];
    throw err;
  }
  const out = [];
  for (const entry of [...entries].sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...walkMarkdown(path.join(dir, entry.name), rel));
    else if (entry.isFile() && /\.md$/i.test(entry.name)) out.push(rel);
  }
  return out;
}

/** The first markdown H1's text, or null. */
function firstH1(markdown) {
  for (const line of markdown.split('\n')) {
    const m = /^#\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) return m[1].trim();
  }
  return null;
}

/** Titleize a path tail (`advanced/hooks` → `Hooks`). */
function titleizeTail(relNoExt) {
  const tail = relNoExt.split('/').pop() ?? relNoExt;
  return tail.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const repoRoot = findRepoRoot(path.dirname(fileURLToPath(import.meta.url)));

/**
 * Return a tool's complete Starlight sidebar items, placed by the site-authored
 * map in `sidebar-map.mjs` (change vd8i): the hand-authored Overview/Readme/
 * Commands entries plus every committed `content/<slug>/site/**` page, grouped,
 * ordered and labelled by the map. Links are absolute site paths
 * `/<mount>/<path>` (the mount comes from the roster — `hexokit`'s tree links
 * under `/docs/`). A committed page the map does not know is still listed, in a
 * trailing "More" group; a mapped page that is not committed is skipped. Both
 * print a report-only `::warning::` line and never fail the build. A
 * `detached` map section is left out (see `toolSidebarSection`).
 */
export function toolSidebarItems(slug) {
  return buildFor(slug).items;
}

/**
 * The items of one `detached` map section of a tool (change lrsq) — e.g.
 * `toolSidebarSection('shll', 'standards')` for Toolkit › For tool authors.
 * Empty when the tool or section is unknown.
 */
export function toolSidebarSection(slug, sectionId) {
  return buildFor(slug).detached[sectionId] ?? [];
}

/** One build per tool per config evaluation: both accessors share it, and the
 *  drift warnings print once per tool. */
const built = new Map();

function buildFor(slug) {
  if (built.has(slug)) return built.get(slug);
  const record = TOOL_ROSTER.find((t) => t.slug === slug);
  const mount = record?.mount ?? slug;
  const siteDir = repoRoot ? path.join(repoRoot, 'content', slug, 'site') : null;
  const pages = (siteDir ? walkMarkdown(siteDir) : []).map((rel) => {
    const routePath = rel.replace(/\.md$/i, '');
    const title = firstH1(fs.readFileSync(path.join(siteDir, rel), 'utf8')) ?? titleizeTail(routePath);
    return { path: routePath, title };
  });
  const result = buildToolSidebar(SIDEBAR_MAP[slug], mount, pages);
  // No repo root → no tree was readable; stale warnings would all be noise.
  if (repoRoot) {
    for (const p of result.unmapped) {
      console.warn(`::warning::sidebar-map: content/${slug}/site/${p}.md is not in src/lib/sidebar-map.mjs — listed under "More" until it is placed.`);
    }
    for (const p of result.stale) {
      console.warn(`::warning::sidebar-map: ${slug} maps "${p}" but no content/${slug}/site/${p}.md is committed — entry skipped.`);
    }
  }
  built.set(slug, result);
  return result;
}

/**
 * Reverse-redirect map for every committed docs/site page, so a previously-shared
 * or -indexed old deep URL still lands after the change-3ke3 namespace move
 * (`/tools/<slug>/<path>` → `/<mount>/<path>/`). Also emits, for each tool's
 * `legacyMounts` roster entries, one entry per former mount segment
 * (`/<legacy>/<path>` → `/<mount>/<path>/` — change it5d: `/run-kit/install` →
 * `/docs/install/`). Returns an object shaped for Astro's `redirects:` config,
 * enumerated programmatically because Astro static builds cannot
 * wildcard-redirect. Walks the SAME committed trees `toolSidebarItems` lists
 * (same `content/<slug>/site/**` collector, same `walkMarkdown`), so the redirect
 * set and the live page set cannot drift. The destination carries a trailing slash
 * to match the dynamic route's trailing-slash directory serving; the source is the
 * bare old path. Empty when no tree is committed (or the repo root is not found).
 * Build-time / config-eval only.
 */
export function docsSiteRedirectEntries() {
  if (!repoRoot) return {};
  const contentDir = path.join(repoRoot, 'content');
  /** @type {Record<string, string>} */
  const map = {};
  for (const record of TOOL_ROSTER) {
    const siteDir = path.join(contentDir, record.slug, 'site');
    for (const rel of walkMarkdown(siteDir)) {
      const routePath = rel.replace(/\.md$/i, '');
      const dest = `/${record.mount}/${routePath}/`;
      // Keyed by every name the /tools/ namespace ever used for this tool —
      // the slug AND its legacy mounts (the product's old docs-site URLs were
      // /tools/run-kit/<path>, keyed by the pre-it5d slug).
      for (const name of [record.slug, ...(record.legacyMounts ?? [])]) {
        map[`/tools/${name}/${routePath}`] = dest;
      }
      for (const legacy of record.legacyMounts ?? []) {
        map[`/${legacy}/${routePath}`] = dest;
      }
    }
  }
  return map;
}
