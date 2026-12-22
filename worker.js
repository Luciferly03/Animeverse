const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Strict-Transport-Security": "max-age=31536000",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "X-DNS-Prefetch-Control": "off",
  "X-Permitted-Cross-Domain-Policies": "none",
};

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "connect-src 'self' https://api.tenrai.org https://nytgvprcjydzargtyxau.supabase.co wss://nytgvprcjydzargtyxau.supabase.co",
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
  "media-src 'self' https: blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

function secureResponse(response, { html = false, cacheControl } = {}) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  if (html) headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  if (cacheControl) headers.set("Cache-Control", cacheControl);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/manifest.json") {
      const manifest = {
        name: "ANIMEVERSE",
        short_name: "ANIMEVERSE",
        description: "Discover anime and manga, track episodes and build your anime library.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait-primary",
        background_color: "#0D0D12",
        theme_color: "#0D0D12",
        icons: [{ src: "/icons/animeverse.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }],
      };
      const response = new Response(JSON.stringify(manifest), {
        headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
      });
      return secureResponse(response, { cacheControl: "no-store" });
    }

    let response = await env.ASSETS.fetch(request);
    if (response.status === 404 && !url.pathname.split("/").pop()?.includes(".")) {
      response = await env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
    }
    const contentType = response.headers.get("content-type") || "";
    const pathname = url.pathname;
    const html = pathname === "/" || pathname.endsWith(".html") || contentType.includes("text/html");
    const versionedAsset = /\.(js|css)$/.test(pathname) && url.searchParams.has("v");

    if (html) {
      return secureResponse(response, {
        html: true,
        cacheControl: "no-store, no-cache, must-revalidate, max-age=0",
      });
    }

    if (versionedAsset) {
      return secureResponse(response, { cacheControl: "public, max-age=31536000, immutable" });
    }

    if (pathname === "/sw.js" || /\.(js|css)$/.test(pathname)) {
      return secureResponse(response, { cacheControl: "no-cache, must-revalidate" });
    }

    return secureResponse(response);
  },
};
