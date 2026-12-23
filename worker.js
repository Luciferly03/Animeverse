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
  "connect-src 'self' https://api.tenrai.org https://api.jikan.moe https://nytgvprcjydzargtyxau.supabase.co wss://nytgvprcjydzargtyxau.supabase.co https://api.qrserver.com",
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
  "media-src 'self' https: blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

// Only these six pages receive crawler-friendly, route-specific metadata.
// This is not a security bypass: Cloudflare security products run before the Worker.
const PUBLIC_META = {
  "/": {
    title: "ANIMEVERSE — Discover. Track. Connect.",
    description: "Discover anime and manga, explore recommendations, track your watchlist, and build your anime community.",
  },
  "/discover": {
    title: "Discover Anime & Manga | ANIMEVERSE",
    description: "Explore anime and manga, discover trending titles, and find your next favorite with ANIMEVERSE.",
  },
  "/recommendations": {
    title: "Anime Recommendations | ANIMEVERSE",
    description: "Find anime and manga recommendations and discover your next series with ANIMEVERSE.",
  },
  "/socials": {
    title: "Anime Friends & Socials | ANIMEVERSE",
    description: "Connect with friends and share your anime interests on ANIMEVERSE.",
  },
  "/community": {
    title: "Anime Community | ANIMEVERSE",
    description: "Connect with anime fans, explore the ANIMEVERSE community, and share your anime interests.",
  },
  "/leaderboards": {
    title: "Anime & Manga Leaderboards | ANIMEVERSE",
    description: "Explore community anime and manga leaderboards on ANIMEVERSE.",
  },
  "/legal.html": {
    title: "Legal & Privacy | ANIMEVERSE",
    description: "Read ANIMEVERSE terms, privacy information, copyright, and contact details.",
  },
};

const SPA_ROUTES = new Set([
  ...Object.keys(PUBLIC_META),
  "/home",
  "/anime-manga",
  "/library",
  "/socials",
  "/friends",
  "/profile",
  "/settings",
]);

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

function withPublicMetadata(response, pathname, origin) {
  const metadata = PUBLIC_META[pathname];
  if (!metadata || response.status !== 200) return response;

  const canonicalUrl = new URL(pathname === "/" ? "/" : pathname, origin).toString();
  return new HTMLRewriter()
    .on("title", {
      element(element) {
        element.setInnerContent(metadata.title);
      },
    })
    .on('meta[name="description"]', {
      element(element) {
        element.setAttribute("content", metadata.description);
      },
    })
    .on('link[rel="canonical"]', {
      element(element) {
        element.setAttribute("href", canonicalUrl);
      },
    })
    .on('meta[property="og:title"]', {
      element(element) {
        element.setAttribute("content", metadata.title);
      },
    })
    .on('meta[property="og:description"]', {
      element(element) {
        element.setAttribute("content", metadata.description);
      },
    })
    .on('meta[property="og:url"]', {
      element(element) {
        element.setAttribute("content", canonicalUrl);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(element) {
        element.setAttribute("content", metadata.title);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(element) {
        element.setAttribute("content", metadata.description);
      },
    })
    .transform(response);
}

const TITLE_ROUTE = /^\/(anime|manga)\/(\d+)(?:\/[^/]+)?\/?$/;

async function withTitleMetadata(response, pathname, origin, match) {
  if (!match || response.status !== 200) return response;
  const [, resource, id] = match;
  try {
    let payload = null;
    for (const base of ["https://api.tenrai.org/v1", "https://api.jikan.moe/v4"]) {
      try {
        const upstream = await fetch(`${base}/${resource}/${id}`, {
          headers: { Accept: "application/json" },
          cf: { cacheTtl: 3600, cacheEverything: true },
        });
        if (upstream.ok) { payload = await upstream.json(); break; }
      } catch {
        // Try the compatible fallback provider before returning generic metadata.
      }
    }
    if (!payload) return response;
    const item = payload.data || {};
    const title = String(item.title_english || item.title || `${resource} ${id}`).slice(0, 180);
    const description = String(item.synopsis || item.background || `Discover ${title} on ANIMEVERSE. Track your progress and explore related anime and manga.`)
      .replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 190);
    const canonicalUrl = new URL(pathname, origin).toString();
    const pageTitle = `${title} | ANIMEVERSE`;
    return new HTMLRewriter()
      .on("title", { element(element) { element.setInnerContent(pageTitle); } })
      .on('meta[name="description"]', { element(element) { element.setAttribute("content", description); } })
      .on('link[rel="canonical"]', { element(element) { element.setAttribute("href", canonicalUrl); } })
      .on('meta[property="og:title"]', { element(element) { element.setAttribute("content", pageTitle); } })
      .on('meta[property="og:description"]', { element(element) { element.setAttribute("content", description); } })
      .on('meta[property="og:url"]', { element(element) { element.setAttribute("content", canonicalUrl); } })
      .on('meta[name="twitter:title"]', { element(element) { element.setAttribute("content", pageTitle); } })
      .on('meta[name="twitter:description"]', { element(element) { element.setAttribute("content", description); } })
      .on('meta[property="og:image"]', { element(element) { const image = item.images?.webp?.large_image_url || item.images?.jpg?.large_image_url; if (image && /^https:\/\//i.test(image)) element.setAttribute("content", image); } })
      .on('meta[name="twitter:image"]', { element(element) { const image = item.images?.webp?.large_image_url || item.images?.jpg?.large_image_url; if (image && /^https:\/\//i.test(image)) element.setAttribute("content", image); } })
      .transform(response);
  } catch {
    return response;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/manifest.json") {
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
    const CHARACTER_ROUTE = /^\/character\/\d+(?:\/[^/]+)?\/?$/;
    if (response.status === 404 && (SPA_ROUTES.has(pathname) || TITLE_ROUTE.test(pathname) || CHARACTER_ROUTE.test(pathname))) {
      response = await env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
    }

    const contentType = response.headers.get("content-type") || "";
    const isHtml = contentType.includes("text/html");
    const versionedAsset = /\.(js|css)$/.test(pathname) && url.searchParams.has("v");

    if (isHtml) {
      if (request.method === "GET" && PUBLIC_META[pathname]) {
        response = withPublicMetadata(response, pathname, url.origin);
      } else if (request.method === "GET") {
        const titleMatch = pathname.match(TITLE_ROUTE);
        if (titleMatch) response = await withTitleMetadata(response, pathname, url.origin, titleMatch);
      }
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
