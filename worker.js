const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "private, max-age=1800" };
function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS }); }
function cleanText(value, max = 120) { return String(value || "").replace(/[<>]/g, "").trim().slice(0, max); }

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/watch-providers") {
      if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
      if (!env.TMDB_API_KEY) return json({ error: "Regional provider lookup is not configured yet. Add the free TMDB API key in Cloudflare Worker secrets." }, 503);
      const title = cleanText(url.searchParams.get("title"), 120);
      const type = url.searchParams.get("type") === "movie" ? "movie" : "tv";
      const year = cleanText(url.searchParams.get("year"), 4);
      const region = String(request.cf?.country || "IN").toUpperCase();
      const regionName = new Intl.DisplayNames(["en"], { type: "region" }).of(region) || region;
      if (!title) return json({ error: "A title is required." }, 400);
      const tmdb = async (path) => {
        const endpoint = new URL(`https://api.themoviedb.org/3${path}`);
        endpoint.searchParams.set("api_key", env.TMDB_API_KEY);
        const response = await fetch(endpoint, { headers: { accept: "application/json" } });
        if (!response.ok) throw new Error(`TMDB request failed (${response.status}).`);
        return response.json();
      };
      try {
        const searchPath = type === "movie" ? "/search/movie" : "/search/tv";
        const searchParams = new URLSearchParams({ query: title, include_adult: "false", language: "en-US", page: "1" });
        if (year) searchParams.set(type === "movie" ? "year" : "first_air_date_year", year);
        const search = await tmdb(`${searchPath}?${searchParams.toString()}`);
        const match = (search.results || []).find((entry) => entry.poster_path || entry.name || entry.title);
        if (!match) return json({ region, regionName, providers: [] });
        const watch = await tmdb(`/${type}/${match.id}/watch/providers`);
        const regional = watch.results?.[region];
        if (!regional) return json({ region, providers: [] });
        const grouped = new Map();
        for (const [category, label] of [["flatrate", "Subscription"], ["free", "Free"], ["ads", "Free with ads"], ["rent", "Rent"], ["buy", "Buy"]]) {
          for (const provider of regional[category] || []) {
            if (!grouped.has(provider.provider_id)) grouped.set(provider.provider_id, {
              id: provider.provider_id, name: provider.provider_name,
              logo: provider.logo_path ? `https://image.tmdb.org/t/p/w92${provider.logo_path}` : "",
              link: regional.link || "https://www.themoviedb.org/", types: [],
            });
            const entry = grouped.get(provider.provider_id);
            if (!entry.types.includes(label)) entry.types.push(label);
          }
        }
        return json({ region, regionName, providers: [...grouped.values()], attribution: "This product uses the TMDB API but is not endorsed or certified by TMDB." });
      } catch (error) {
        return json({ error: "Regional streaming availability is temporarily unavailable.", detail: error.message, region, regionName, providers: [] }, 502);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
