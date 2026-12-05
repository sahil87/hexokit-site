/**
 * scope-sidebar — narrow Starlight's route sidebar to the current page's site
 * section (change lrsq). The config's `sidebar:` has one top-level group per
 * SITE_SECTIONS entry (Docs, Toolkit); a page shows only its own section's
 * group, unwrapped so its sub-groups (Get started, Guides, …) sit at the top.
 * Prev/next pagination is re-derived from the scoped sidebar, so it never
 * crosses into the other section.
 *
 * Pure functions over Starlight's `SidebarEntry` shape (structurally typed here
 * so the module needs no Starlight import and runs under `node --test`). Used
 * by the route middleware in `src/routeData.ts`.
 */
import { sectionForPath } from './sidebar-map.mjs';

export interface SidebarLink {
  type: 'link';
  label: string;
  href: string;
  isCurrent: boolean;
  [key: string]: unknown;
}

export interface SidebarGroup {
  type: 'group';
  label: string;
  entries: SidebarEntry[];
  collapsed: boolean;
  [key: string]: unknown;
}

export type SidebarEntry = SidebarLink | SidebarGroup;

/**
 * The entries of the top-level group labelled `section`. Returns `sidebar`
 * unchanged when no such group exists, so a config/label mismatch degrades to
 * the full sidebar instead of an empty one.
 */
export function scopeSidebar(sidebar: SidebarEntry[], section: string): SidebarEntry[] {
  const group = sidebar.find(
    (e): e is SidebarGroup => e.type === 'group' && e.label === section,
  );
  return group ? group.entries : sidebar;
}

/** Every link in sidebar order, depth-first (Starlight's own flattening). */
export function flattenLinks(sidebar: SidebarEntry[]): SidebarLink[] {
  return sidebar.flatMap((e) => (e.type === 'group' ? flattenLinks(e.entries) : [e]));
}

/**
 * Prev/next links around the current page in `sidebar` (Starlight's
 * `getPrevNextLinks` without frontmatter overrides). Links failing `keep` are
 * skipped, so a cross-section entry (Toolkit › Tools › HexoKit → `/docs/`) is
 * never offered as prev/next. Both are undefined when the current page is not
 * in the sidebar; prev/next links carry no sidebar `attrs`.
 */
export function prevNext(
  sidebar: SidebarEntry[],
  keep: (link: SidebarLink) => boolean = () => true,
): { prev?: SidebarLink; next?: SidebarLink } {
  const links = flattenLinks(sidebar).filter((l) => l.isCurrent || keep(l));
  const i = links.findIndex((l) => l.isCurrent);
  if (i === -1) return { prev: undefined, next: undefined };
  const strip = (l: SidebarLink | undefined) => (l ? { ...l, attrs: {} } : undefined);
  return { prev: strip(links[i - 1]), next: strip(links[i + 1]) };
}

interface RouteSlice {
  sidebar: SidebarEntry[];
  pagination: { prev?: SidebarLink; next?: SidebarLink };
  /** The page's frontmatter `prev` / `next` (undefined when not set). */
  prevConfig?: unknown;
  nextConfig?: unknown;
}

/**
 * The route data the middleware writes for `pathname`: the sidebar narrowed to
 * the page's section, and prev/next re-derived inside it from same-section links
 * only. A side the page configures in frontmatter (`prev:` / `next:`) keeps
 * Starlight's own value.
 */
export function scopeRouteData(route: RouteSlice, pathname: string): Pick<RouteSlice, 'sidebar' | 'pagination'> {
  const section = sectionForPath(pathname);
  const sidebar = scopeSidebar(route.sidebar, section);
  const scoped = prevNext(sidebar, (l) => sectionForPath(l.href) === section);
  return {
    sidebar,
    pagination: {
      prev: route.prevConfig === undefined ? scoped.prev : route.pagination.prev,
      next: route.nextConfig === undefined ? scoped.next : route.pagination.next,
    },
  };
}
