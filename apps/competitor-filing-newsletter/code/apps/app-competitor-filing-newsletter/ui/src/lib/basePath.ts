/**
 * Base path for client-side routing.
 *
 * Pass this to your router's `basename` (react-router) or `basepath`
 * (@tanstack/react-router) when you add routing — see README.md →
 * "Adding routing".
 *
 * `import.meta.env.BASE_URL` is replaced at build time by Vite and
 * matches the `base` config in `vite.config.ts` (e.g.
 * `/teamapps/app-competitive-rate-watch/`). We strip the trailing slash so routers
 * receive `/teamapps/app-competitive-rate-watch`, and fall back to `/` (the canonical
 * root basename for both routers) when the app is served from root.
 *
 * **Never hardcode this value** — production builds use a CDN slug URL
 * that differs from the dev path.
 *
 * Lives in its own module (rather than `main.tsx`) so router config
 * files can import it without creating a cycle through the entry point.
 */
export const ROUTER_BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';
