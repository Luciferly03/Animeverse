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

const ENTITY_ROUTE = /^\/(?:lists|anime|manga|character)(?:\/[^/]+)+\/?$/;

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return context.next();
  }

  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";

  if (APP_ROUTES.has(pathname) || ENTITY_ROUTE.test(pathname)) {
    const shellUrl = new URL("/", url);
    return env.ASSETS.fetch(new Request(shellUrl, request));
  }

  return context.next();
}
