/**
 * Base path for client-side routing.
 *
 * `router.tsx` passes it to TanStack Router as `basepath`.
 *
 * `import.meta.env.BASE_URL` is replaced at build time by Vite and
 * matches the `base` config in `vite.config.ts` (e.g.
 * `/teamapps/app-underwriting-desk/`). We strip the trailing slash so routers
 * receive `/teamapps/app-underwriting-desk`, and fall back to `/` (the canonical
 * root basepath) when the app is served from root.
 *
 * **Never hardcode this value** — production builds use a CDN slug URL
 * that differs from the dev path.
 *
 * Lives in its own module (rather than `main.tsx`) so router config
 * files can import it without creating a cycle through the entry point.
 */
export const ROUTER_BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';
