const TITLE_ROUTE = /^\/(anime|manga)\/(\d+)(?:\/[^/]+)?\/?$/;
const API_BASES = ["https://api.tenrai.org/v1", "https://api.jikan.moe/v4"];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function cleanDescription(value) {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 190);
}

async function getTitle(resource, id) {
  for (const base of API_BASES) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(`${base}/${resource}/${id}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) continue;
      const payload = await response.json();
      if (payload?.data) return payload.data;
    } catch {
      // Try the compatible secondary catalogue before using generic metadata.
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

function upsertTag(html, pattern, tag) {
  return pattern.test(html)
    ? html.replace(pattern, tag)
    : html.replace("</head>", `${tag}\n</head>`);
}

export default async function proxy(request) {
  const url = new URL(request.url);
  const match = url.pathname.match(TITLE_ROUTE);
  if (!match) return fetch(new URL("/index.html", url));

  const [, resource, id] = match;
  const shell = await fetch(new URL("/index.html", url), {
    headers: { Accept: "text/html" },
  });
  if (!shell.ok) return shell;

  let html = await shell.text();
  const item = await getTitle(resource, id);
  const title = String(item?.title_english || item?.title || `${resource} ${id}`);
  const pageTitle = `${title} | ANIMEVERSE`;
  const description = cleanDescription(item?.synopsis || item?.background ||
    `Discover ${title} on ANIMEVERSE. Track your progress and explore related anime and manga.`);
  const canonical = new URL(url.pathname, url.origin).href;
  const image = item?.images?.webp?.large_image_url || item?.images?.jpg?.large_image_url || "";
  const safeImage = /^https:\/\//i.test(image) ? image : "";

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(pageTitle)}</title>`);
  html = upsertTag(html, /<meta\s+name="description"[^>]*>/i,
    `<meta name="description" content="${escapeHtml(description)}">`);
  html = upsertTag(html, /<link\s+rel="canonical"[^>]*>/i,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`);
  html = upsertTag(html, /<meta\s+property="og:title"[^>]*>/i,
    `<meta property="og:title" content="${escapeHtml(pageTitle)}">`);
  html = upsertTag(html, /<meta\s+property="og:description"[^>]*>/i,
    `<meta property="og:description" content="${escapeHtml(description)}">`);
  html = upsertTag(html, /<meta\s+property="og:url"[^>]*>/i,
    `<meta property="og:url" content="${escapeHtml(canonical)}">`);
  html = upsertTag(html, /<meta\s+name="twitter:title"[^>]*>/i,
    `<meta name="twitter:title" content="${escapeHtml(pageTitle)}">`);
  html = upsertTag(html, /<meta\s+name="twitter:description"[^>]*>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`);
  if (safeImage) {
    html = upsertTag(html, /<meta\s+property="og:image"[^>]*>/i,
      `<meta property="og:image" content="${escapeHtml(safeImage)}">`);
    html = upsertTag(html, /<meta\s+name="twitter:image"[^>]*>/i,
      `<meta name="twitter:image" content="${escapeHtml(safeImage)}">`);
  }

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}

export const config = {
  matcher: ["/anime/:id/:slug", "/manga/:id/:slug"],
};
