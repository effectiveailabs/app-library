import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router';
import { App } from './App';
import { ROUTER_BASENAME } from './lib/basePath';

// Root layout — `<Outlet />` renders the active child route. Add things
// that should be present on every page (header, nav, providers that
// need router context) here.
const rootRoute = createRootRoute({ component: () => <Outlet /> });

// `/` route. To add a new page: copy this block, change `path` and
// `component`, and append the new route to `addChildren([...])` below.
// See README → "Adding more routes".
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: App,
});

const routeTree = rootRoute.addChildren([indexRoute]);

export const router = createRouter({
  routeTree,
  basepath: ROUTER_BASENAME,
});

// Type augmentation — gives `<Link>`, `useNavigate()`, etc. typed paths
// based on the route tree above. Required by @tanstack/react-router.
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
