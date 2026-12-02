import { App as AppShell } from '@effectiveailabs/design-system';
import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router';
import { App } from './App';
import { ErrorScreen } from './ErrorBoundary';
import { APP_TITLE } from './lib/appTitle';
import { ROUTER_BASENAME } from './lib/basePath';
import { DesignSystemRouter } from './lib/designSystemRouter';
import { NotFound } from './NotFound';

// Root layout, around every page. `AppShell` is the design system's `App`:
// it owns the header row and the overlays, and `<Outlet />` renders the
// active page in its main region. For a sidebar, add the design system's
// `Navigation` beside the `<Outlet />`. `DesignSystemRouter` makes the
// design system's `Link` and `Row href` navigate through this router.
const rootRoute = createRootRoute({
  component: () => (
    <DesignSystemRouter>
      <AppShell label={APP_TITLE}>
        <Outlet />
      </AppShell>
    </DesignSystemRouter>
  ),
});

// `/` route. To add a page: write a component that returns a design system
// `Page`, copy this block, change `path` and `component`, and append the new
// route to `addChildren([...])` below. Link to it with the design system's
// `<Link href="/your-path">`.
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: App,
});

const routeTree = rootRoute.addChildren([indexRoute]);

export const router = createRouter({
  routeTree,
  basepath: ROUTER_BASENAME,
  // Load a page's code and data when a link to it is hovered or focused.
  defaultPreload: 'intent',
  // Shown inside the root layout for an address no route matches.
  defaultNotFoundComponent: NotFound,
  // Shown in place of a page that fails to load or render.
  defaultErrorComponent: ErrorScreen,
});

// Type augmentation — gives `<Link>`, `useNavigate()`, etc. typed paths
// based on the route tree above. Required by @tanstack/react-router.
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
