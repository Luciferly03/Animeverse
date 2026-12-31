/**
 * Serve the SPA shell for known client-side routes while preserving the
 * branded static 404 for unknown paths.
 */
const APP_ROUTES = new Set([
  "/discover",
  "/recommendations",
  "/library",
  "/socials",
  "/friends",
  "/community",
  "/leaderboards",
  "/profile",
  "/settings",
  "/anime-manga",
  "/lists",
]);

const ENTITY_ROUTE = /^\/(?:lists|anime|manga|character)(?:\/[^/]+)*\/?$/;

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathname = url.pathname.replace(/\/$/, "") || "/";

  if (APP_ROUTES.has(pathname) || ENTITY_ROUTE.test(pathname)) {
    const shellUrl = new URL("/index.html", url);
    const shellRequest = new Request(shellUrl, context.request);
    return context.next({ request: shellRequest });
  }

  return context.next();
}
