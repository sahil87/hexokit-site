/**
 * Unit test for `src/lib/scope-sidebar.ts` (change lrsq) — narrowing the route
 * sidebar to the current site section and re-deriving prev/next inside it. Run
 * with the site's pnpm-installed Node toolchain:
 *
 *   cd sites/astro-starlight-terminal1
 *   node --test scripts/scope-sidebar.test.mjs
 *
 * The module imports only the plain-ESM sidebar-map.mjs, so a static import works.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { scopeSidebar, flattenLinks, prevNext, scopeRouteData } from '../src/lib/scope-sidebar.ts';

const link = (label, href, isCurrent = false) => ({ type: 'link', label, href, isCurrent, attrs: { 'data-x': '1' }, badge: undefined });
const group = (label, entries, collapsed = false) => ({ type: 'group', label, entries, collapsed, badge: undefined });

const sidebar = [
  group('Docs', [
    group('Get started', [link('Overview', '/docs/'), link('Install & access', '/docs/install/')]),
    group('Guides', [link('Boards', '/docs/boards/', true), link('Notifications', '/docs/notifications/')]),
  ]),
  group('Toolkit', [
    group('Start here', [link('Overview', '/toolkit/')]),
    group('Tools', [link('HexoKit', '/docs/'), group('wt', [link('Overview', '/wt/')], true)]),
  ]),
];

test('scopeSidebar unwraps the named top-level group', () => {
  const docs = scopeSidebar(sidebar, 'Docs');
  assert.deepEqual(docs.map((e) => e.label), ['Get started', 'Guides']);
  const toolkit = scopeSidebar(sidebar, 'Toolkit');
  assert.deepEqual(toolkit.map((e) => e.label), ['Start here', 'Tools']);
});

test('scopeSidebar falls back to the full sidebar for an unknown section', () => {
  assert.equal(scopeSidebar(sidebar, 'Nope'), sidebar);
});

test('flattenLinks walks depth-first in sidebar order', () => {
  assert.deepEqual(
    flattenLinks(scopeSidebar(sidebar, 'Toolkit')).map((l) => l.href),
    ['/toolkit/', '/docs/', '/wt/'],
  );
});

test('prevNext stays inside the scoped section and strips sidebar attrs', () => {
  const { prev, next } = prevNext(scopeSidebar(sidebar, 'Docs'));
  assert.equal(prev.href, '/docs/install/');
  assert.equal(next.href, '/docs/notifications/');
  assert.deepEqual(prev.attrs, {});
  assert.deepEqual(next.attrs, {});
});

test('prevNext at the end of a section has no next (no cross-section link)', () => {
  const scoped = scopeSidebar(
    [group('Docs', [link('A', '/docs/a/'), link('B', '/docs/b/', true)]), group('Toolkit', [link('T', '/toolkit/')])],
    'Docs',
  );
  const { prev, next } = prevNext(scoped);
  assert.equal(prev.href, '/docs/a/');
  assert.equal(next, undefined);
});

test('prevNext with no current page returns neither link', () => {
  assert.deepEqual(prevNext([link('A', '/a/'), link('B', '/b/')]), { prev: undefined, next: undefined });
});

// ─── scopeRouteData (what the route middleware writes) ──────────────

const starlightPagination = { prev: link('Starlight prev', '/x/'), next: link('Starlight next', '/y/') };

test('scopeRouteData: prev/next never offers the cross-section HexoKit link', () => {
  const tk = [
    group('Docs', [link('Overview', '/docs/')]),
    group('Toolkit', [
      group('Workflows', [link('Start a new change', '/toolkit/new-change/', true)]),
      group('Tools', [link('HexoKit', '/docs/'), group('fab-kit', [link('Overview', '/fab-kit/')])]),
    ]),
  ];
  const { sidebar, pagination } = scopeRouteData({ sidebar: tk, pagination: starlightPagination }, '/toolkit/new-change/');
  assert.deepEqual(sidebar.map((e) => e.label), ['Workflows', 'Tools']);
  assert.equal(pagination.next.href, '/fab-kit/');
  assert.equal(pagination.prev, undefined);
});

test('scopeRouteData: a frontmatter-configured side keeps Starlight\'s value', () => {
  const both = scopeRouteData({ sidebar, pagination: starlightPagination, prevConfig: false, nextConfig: 'Go on' }, '/docs/boards/');
  assert.equal(both.pagination.prev.href, '/x/');
  assert.equal(both.pagination.next.href, '/y/');
  const onlyNext = scopeRouteData({ sidebar, pagination: starlightPagination, nextConfig: 'Go on' }, '/docs/boards/');
  assert.equal(onlyNext.pagination.prev.href, '/docs/install/');
  assert.equal(onlyNext.pagination.next.href, '/y/');
});

test('scopeRouteData: section comes from the pathname (/desktop/ is Docs)', () => {
  const { sidebar: scoped } = scopeRouteData({ sidebar, pagination: starlightPagination }, '/desktop/');
  assert.deepEqual(scoped.map((e) => e.label), ['Get started', 'Guides']);
});
