/**
 * Starlight route middleware (change lrsq), registered as `routeMiddleware` in
 * astro.config.mjs. Each page shows only its own site section's sidebar (Docs or
 * Toolkit — `SITE_SECTIONS` in src/lib/sidebar-map.mjs), with prev/next
 * re-derived inside that section from same-section links. Starlight computes
 * pagination before route middleware runs, so both are replaced together; a
 * side set in frontmatter (`prev:` / `next:`) keeps Starlight's value. The logic
 * is the pure `scopeRouteData` in src/lib/scope-sidebar.ts.
 */
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { scopeRouteData, type SidebarEntry } from './lib/scope-sidebar.ts';

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const data = route.entry?.data as { prev?: unknown; next?: unknown } | undefined;
  const scoped = scopeRouteData(
    {
      sidebar: route.sidebar as SidebarEntry[],
      pagination: route.pagination as never,
      prevConfig: data?.prev,
      nextConfig: data?.next,
    },
    context.url.pathname,
  );
  route.sidebar = scoped.sidebar as typeof route.sidebar;
  route.pagination = scoped.pagination as typeof route.pagination;
});
