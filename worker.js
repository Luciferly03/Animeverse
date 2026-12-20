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
        icons: [{ src: "/icons/animeverse.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }]
      };
      return new Response(JSON.stringify(manifest), {
        headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
    const response = await env.ASSETS.fetch(request);
    const contentType = response.headers.get("content-type") || "";
    const pathname = url.pathname;
    const appAsset = pathname === "/" || pathname.endsWith(".html") || /\\.(js|css)$/.test(pathname);
    if (appAsset || contentType.includes("text/html")) {
      const headers = new Headers(response.headers);
      headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
      headers.set("Pragma", "no-cache");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    }
    return response;
  },
};
