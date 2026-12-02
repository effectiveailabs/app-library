import { type LinkAdapterProps, RouterProvider } from '@effectiveailabs/design-system';
import { type AnyRouter, Link, useRouter } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { ROUTER_BASENAME } from './basePath';

/**
 * Routes the design system's links through TanStack Router: `Link`, a
 * `Row`'s `href` and menu items change page without reloading the app.
 *
 * Give them app paths, as you would `<Link to>`: `href="/claims/42?tab=notes"`.
 * Their anchors show the URL with the app's base path, so a new tab opens the
 * same page. Links to other sites leave the app as usual.
 *
 * Rendered by the root route in `router.tsx`, inside the router.
 */
export function DesignSystemRouter({ children }: { readonly children: ReactNode }) {
  const router = useRouter();
  return (
    <RouterProvider
      navigate={(href) => {
        const location = appLocation(router, href);
        if (location) void router.navigate(location);
        else window.location.assign(href);
      }}
      useHref={(href) => {
        const location = appLocation(router, href);
        return location ? router.buildLocation(location).publicHref : href;
      }}
      Link={RouterLink}
    >
      {children}
    </RouterProvider>
  );
}

/** A design-system link drawn by the router's `Link`, which preloads its route on intent. */
function RouterLink({ href, ...props }: LinkAdapterProps) {
  const location = appLocation(useRouter(), href);
  return location ? <Link {...props} {...location} /> : <a {...props} href={href} />;
}

/**
 * An href as the router reads it: a route path without the base path, search
 * params and hash. Null for another site.
 */
function appLocation(router: AnyRouter, href: string) {
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  return {
    // Hrefs are untyped strings; the router matches them at runtime.
    to: withoutBasePath(url.pathname) as '/',
    search: router.options.parseSearch(url.search) as never,
    hash: url.hash.slice(1),
  };
}

function withoutBasePath(pathname: string) {
  if (ROUTER_BASENAME === '/') return pathname;
  if (pathname === ROUTER_BASENAME) return '/';
  return pathname.startsWith(`${ROUTER_BASENAME}/`)
    ? pathname.slice(ROUTER_BASENAME.length)
    : pathname;
}
