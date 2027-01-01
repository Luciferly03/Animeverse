const API = "https://api.tenrai.org/v1";
const API_FALLBACKS = ["https://api.jikan.moe/v4"];
const CACHE_TTL = 30 * 60 * 1000;
const REQUEST_GAP = 420;
const GENRE_IDS = { Action: 1, Adventure: 2, Comedy: 4, Drama: 8, Fantasy: 10, Mystery: 7, Romance: 22, "Sci-Fi": 24, "Slice of Life": 36, Sports: 30, Supernatural: 37, Thriller: 41 };
const PAGE_NAMES = {
  home: "HOME",
  discover: "DISCOVER",
  "anime-manga": "ANIME & MANGA",
  recommendations: "RECOMMENDATIONS",
  library: "MY LIBRARY",
  "custom-lists": "CUSTOM LISTS",
  community: "COMMUNITY",
  friends: "SOCIALS",
  leaderboards: "LEADERBOARDS",
  profile: "PROFILE",
  settings: "SETTINGS",
};
const GENRES = ["Action", "Adventure", "Comedy", "Drama", "Fantasy", "Mystery", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller"];

function isMatureTitle(item) {
  const rating = String(item?.rating || item?.age_rating || "").toLowerCase();
  const titleText = [item?.title,item?.title_english,item?.title_japanese,...(Array.isArray(item?.title_synonyms)?item.title_synonyms:[])].filter(Boolean).join(" ").toLowerCase();
  const tags = ["genres","explicit_genres"].flatMap(key => (Array.isArray(item?.[key])?item[key]:[]).map(entry=>String(entry?.name||entry).toLowerCase()));
  const explicitAdultTag = tags.some(value => /hentai|erotica|adult/.test(value));
  return /\brx\b|nc-?17|hentai|erotica/.test(rating)
    || /\bhentai\b|\berotica\b/.test(titleText)
    || explicitAdultTag;
}

function isEcchiTitle(item) {
  return ["genres","explicit_genres","themes"].some(key =>
    (Array.isArray(item?.[key]) ? item[key] : []).some(entry => /\becchi\b/i.test(String(entry?.name || entry)))
  );
}

function safeCatalog(items) {
  const hideEcchi = readStorage("animeverse-hide-ecchi", false) === true;
  return (Array.isArray(items) ? items : []).filter(item => !isMatureTitle(item) && !(hideEcchi && isEcchiTitle(item)));
}
const fallbackCatalog = [
  { mal_id: 52991, title: "Frieren: Beyond Journey’s End", genres: [{ name: "Adventure" }, { name: "Drama" }, { name: "Fantasy" }] },
  { mal_id: 16498, title: "Attack on Titan", genres: [{ name: "Action" }, { name: "Drama" }, { name: "Fantasy" }, { name: "Mystery" }] },
  { mal_id: 40748, title: "Jujutsu Kaisen", genres: [{ name: "Action" }, { name: "Supernatural" }] },
  { mal_id: 5114, title: "Fullmetal Alchemist: Brotherhood", genres: [{ name: "Action" }, { name: "Adventure" }, { name: "Drama" }, { name: "Fantasy" }] },
  { mal_id: 1, title: "Cowboy Bebop", genres: [{ name: "Action" }, { name: "Sci-Fi" }] },
  { mal_id: 11061, title: "Hunter x Hunter", genres: [{ name: "Action" }, { name: "Adventure" }, { name: "Fantasy" }] },
  { mal_id: 21, title: "One Piece", genres: [{ name: "Action" }, { name: "Adventure" }, { name: "Fantasy" }] },
  { mal_id: 44511, title: "Chainsaw Man", genres: [{ name: "Action" }, { name: "Supernatural" }] },
  { mal_id: 9253, title: "Steins;Gate", genres: [{ name: "Drama" }, { name: "Sci-Fi" }, { name: "Thriller" }] },
  { mal_id: 32182, title: "Mob Psycho 100", genres: [{ name: "Action" }, { name: "Comedy" }, { name: "Supernatural" }] },
  { mal_id: 33352, title: "Violet Evergarden", genres: [{ name: "Drama" }, { name: "Slice of Life" }] },
];
const fallbackManga = [
  { mal_id: 2, title: "Berserk", type: "Manga", genres: [{ name: "Action" }, { name: "Adventure" }, { name: "Drama" }, { name: "Fantasy" }] },
  { mal_id: 13, title: "One Piece", type: "Manga", genres: [{ name: "Action" }, { name: "Adventure" }, { name: "Fantasy" }] },
  { mal_id: 25, title: "Fullmetal Alchemist", type: "Manga", genres: [{ name: "Action" }, { name: "Adventure" }, { name: "Drama" }, { name: "Fantasy" }] },
  { mal_id: 1, title: "Monster", type: "Manga", genres: [{ name: "Drama" }, { name: "Mystery" }, { name: "Thriller" }] },
  { mal_id: 12, title: "Crows", type: "Manga", genres: [{ name: "Action" }] },
];

const state = {
  route: "home",
  anime: [],
  topRated: [],
  topMangaRated: [],
  airing: [],
  airingExtra: [],
  trending: [],
  seasonNow: [],
  completed: [],
  upcoming: [],
  upcomingNextYear: [],
  manga: [],
  catalogReady: false,
  catalogFailed: false,
  searchResults: null,
  searchPages: { anime: 1, manga: 1 },
  searchHasMore: { anime: true, manga: true },
  searchLoading: false,
  filteredResults: null,
  searchQuery: "",
  selectedGenres: new Set(),
  library: readStorage("animeverse-library", []),
  recentlyViewed: readStorage("animeverse-recently-viewed", []),
  libraryFilter: "all",
  libraryMediaType: "anime",
  toastUndoAction: null,
  catalogType: "anime",
  catalogPages: { anime: 1, manga: 1 },
  catalogLoadingMore: false,
  catalogFilter: "popular",
  featuredIndex: Math.floor(Math.random() * fallbackCatalog.length),
  homePicks: [],
  leaderboardType: "anime",
  leaderboardPages: { anime: 1, manga: 1 },
  leaderboardLoadingMore: false,
  activeFilterToken: 0,
  searchType: "anime",
  searchHistory: readStorage("animeverse-search-history", []),
  searchTimer: null,
  activeSearchToken: 0,
  detail: null,
  detailLoading: false,
  detailSectionsLoading: false,
  detailSourceRoute: "",
  detailError: "",
  detailRelated: [],
  detailRecommendationPool: [],
  detailCharacters: [],
  detailReviews: [],
  detailReviewLimit: 5,
  expandedReviewIds: new Set(),
  hiddenGems: [],
  hiddenGemsExtra: [],
  detailProvidersExpanded: false,
  detailProviders: null,
  detailProvidersError: "",
  recommendationItems: [],
  recommendationsLoading: false,
  recommendationsError: "",
  recommendationDial: (() => {
    const value = readStorage("animeverse-rec-dial", {});
    return { tone: Number.isFinite(Number(value.tone)) ? Number(value.tone) : 50, pacing: Number.isFinite(Number(value.pacing)) ? Number(value.pacing) : 50, stakes: Number.isFinite(Number(value.stakes)) ? Number(value.stakes) : 50 };
  })(),
  recommendationFilters: (() => {
    const value = readStorage("animeverse-rec-filters", {});
    return { completedOnly: value.completedOnly === true, weekendBinge: value.weekendBinge === true, noFiller: value.noFiller === true };
  })(),
  character: null,
  characterError: "",
  filters: { genres: [], year: "", season: "", studio: "", format: "", status: "", score: "", episodes: "", author: "" },
  sortBy: "popularity",
  apiLastRequest: 0,
  apiQueue: Promise.resolve(),
  toastTimer: null,
  installAvailable: false,
};

// Public catalog snapshot: fast first paint for Home and Leaderboards.
// Deliberately excludes user library, profile, auth, and other private state.
const PUBLIC_CATALOG_SNAPSHOT_KEY = "animeverse-public-catalog:v1";
const PUBLIC_CATALOG_SNAPSHOT_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
function readPublicCatalogSnapshot() {
  try {
    const snapshot = JSON.parse(localStorage.getItem(PUBLIC_CATALOG_SNAPSHOT_KEY) || "null");
    if (!snapshot || snapshot.version !== 1 || !Number.isFinite(snapshot.savedAt)
      || Date.now() - snapshot.savedAt > PUBLIC_CATALOG_SNAPSHOT_MAX_AGE
      || !snapshot.data || typeof snapshot.data !== "object") return null;
    return snapshot.data;
  } catch { return null; }
}
function hydratePublicCatalogSnapshot() {
  const snapshot = readPublicCatalogSnapshot();
  if (!snapshot) return false;
  const keys = ["anime","topRated","topMangaRated","airing","airingExtra","trending","seasonNow","completed","upcoming","upcomingNextYear","manga","hiddenGems","hiddenGemsExtra"];
  let hydrated = false;
  for (const key of keys) {
    if (Array.isArray(snapshot[key]) && snapshot[key].length) {
      state[key] = snapshot[key].slice(0, 40);
      hydrated = true;
    }
  }
  if (!hydrated) return false;
  state.catalogReady = true;
  state.catalogFailed = false;
  state.homePicks = shuffleItems(newGenAnime(state.anime.length ? state.anime : fallbackCatalog)).slice(0, 8);
  const pool = featuredPool();
  state.featuredIndex = pool.length ? Math.floor(Math.random() * pool.length) : 0;
  return true;
}
function persistPublicCatalogSnapshot() {
  const keys = ["anime","topRated","topMangaRated","airing","airingExtra","trending","seasonNow","completed","upcoming","upcomingNextYear","manga","hiddenGems","hiddenGemsExtra"];
  const data = {};
  for (const key of keys) data[key] = (Array.isArray(state[key]) ? state[key] : []).slice(0, 40);
  try {
    const serialized = JSON.stringify({ version:1, savedAt:Date.now(), data });
    if (serialized.length <= 1_500_000) localStorage.setItem(PUBLIC_CATALOG_SNAPSHOT_KEY, serialized);
  } catch (error) { console.warn("Public catalog snapshot could not be saved:", error.message); }
}
const catalogInflight = new Map();
const catalogRefreshCallbacks = new Map();
let deferredInstallPrompt = null;
let renderPending = false;
let libraryEditorRequestId = 0;

function readStorage(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch {
    return fallback;
  }
}

function applyUserPreferences() {
  const theme = readStorage("animeverse-theme", "dark") === "light" ? "light" : "dark";
  const accents = {
    crimson: "#FF4757",
    violet: "#A78BFA",
    ocean: "#38BDF8",
    emerald: "#34D399",
    amber: "#FBBF24",
  };
  const accent = accents[readStorage("animeverse-accent", "crimson")] || accents.crimson;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#F6F5F8" : "#0D0D12");
  document.documentElement.dataset.density = readStorage("animeverse-compact", false) ? "compact" : "comfortable";
  document.documentElement.dataset.motion = readStorage("animeverse-reduced-motion", false) ? "reduce" : "full";
  document.documentElement.style.setProperty("--accent", accent);
  document.documentElement.style.setProperty("--accent-strong", accent);
  document.documentElement.style.setProperty("--accent-wash", `color-mix(in srgb, ${accent} 14%, transparent)`);
}
applyUserPreferences();

// Hydrate immediately before the first page render; the network refresh still runs.
hydratePublicCatalogSnapshot();

function openTitleId(key, resource = "anime", pushHistory = true) {
  const item = { mal_id: key, title: "Loading title…", type: resource === "manga" ? "Manga" : "TV" };
  if (state.route && state.route !== "anime-detail" && state.route !== "character-detail") state.detailSourceRoute = state.route;
  state.detail = item;
  state.detailLoading = true;
  state.detailSectionsLoading = true;
  state.detailError = "";
  state.detailRelated = [];
  state.detailRecommendationPool = [];
  state.detailCharacters = [];
  state.detailReviews = [];
  state.detailReviewLimit = 5;
  state.expandedReviewIds = new Set();
  state.detailProvidersExpanded = false;
  state.detailProviders = null;
  state.detailProvidersError = "";
  state.route = "anime-detail";
  if (pushHistory) history.pushState({ route: "anime-detail", id: key, resource }, "", titlePath(resource, key, "title"));
  window.scrollTo({ top: 0, behavior: "instant" });
  render();
  loadTitleDetails(item);
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    toast("Could not save this on your device.");
  }
}

function icon(name, extra = "") {
  return `<svg ${extra}><use href="#i-${name}"></use></svg>`;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function titleSlug(value) {
  return String(value || "title").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 72) || "title";
}

function titlePath(resource, id, title) {
  return `/${resource}/${encodeURIComponent(id)}/${titleSlug(title)}`;
}

function appRoutePath(route) {
  if (route === "home") return "/";
  if (route === "friends") return "/socials";
  if (route === "anime-manga") return "/anime-manga";
  if (route === "custom-lists") return "/lists";
  return `/${route}`;
}

function updateRouteMetadata(route) {
  const pages = {
    home: ["ANIMEVERSE — Discover. Track. Connect.", "Discover anime and manga, explore recommendations, track your watchlist, and build your anime community."],
    discover: ["Discover Anime & Manga | ANIMEVERSE", "Search and discover anime, manga, characters, and studios."],
    "anime-manga": ["Anime & Manga Catalog | ANIMEVERSE", "Browse the full anime and manga catalog with filters and rankings."],
    recommendations: ["Anime Recommendations | ANIMEVERSE", "Find anime and manga recommendations with ANIMEVERSE."],
    community: ["Anime Community | ANIMEVERSE", "Connect with anime fans and explore the ANIMEVERSE community."],
    leaderboards: ["Anime & Manga Leaderboards | ANIMEVERSE", "Explore source-catalog anime and manga rankings on ANIMEVERSE."],
    library: ["My Anime Library | ANIMEVERSE", "Track your anime and manga progress with your personal ANIMEVERSE library."],
    "custom-lists": ["Custom Anime & Manga Lists | ANIMEVERSE", "Create and share curated anime and manga lists on ANIMEVERSE."],
    friends: ["Socials | ANIMEVERSE", "Connect with friends and share your anime interests on ANIMEVERSE."],
    profile: ["Your Profile | ANIMEVERSE", "Your anime profile and collection on ANIMEVERSE."],
    settings: ["Settings | ANIMEVERSE", "Customize your ANIMEVERSE experience."],
  };
  const [title, description] = pages[route] || pages.home;
  document.title = title;
  const setMeta = (selector, attribute, value) => {
    const element = document.querySelector(selector);
    if (element) element.setAttribute(attribute, value);
  };
  setMeta('meta[name="description"]', "content", description);
  setMeta('meta[property="og:title"]', "content", title);
  setMeta('meta[property="og:description"]', "content", description);
  setMeta('meta[name="twitter:title"]', "content", title);
  setMeta('meta[name="twitter:description"]', "content", description);
  const canonical = new URL(appRoutePath(route), location.origin).href;
  setMeta('link[rel="canonical"]', "href", canonical);
  setMeta('meta[property="og:url"]', "content", canonical);
}

function updatePageMetadata(item, resource, id) {
  const title = `${titleOf(item)} | ANIMEVERSE`;
  const description = cleanDisplayText(item.synopsis || item.background || `Discover ${titleOf(item)} on ANIMEVERSE. Track your progress and explore related anime and manga.`, titleOf(item))
    .replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 190);
  const canonical = new URL(titlePath(resource, id, titleOf(item)), location.origin).href;
  document.title = title;
  const setMeta = (selector, attribute, value) => {
    const element = document.querySelector(selector);
    if (element) element.setAttribute(attribute, value);
  };
  setMeta('meta[name="description"]', "content", description);
  setMeta('link[rel="canonical"]', "href", canonical);
  setMeta('meta[property="og:title"]', "content", title);
  setMeta('meta[property="og:description"]', "content", description);
  setMeta('meta[property="og:url"]', "content", canonical);
  setMeta('meta[name="twitter:title"]', "content", title);
  setMeta('meta[name="twitter:description"]', "content", description);
  const image = animeImage(item);
  if (image) {
    setMeta('meta[property="og:image"]', "content", image);
    setMeta('meta[name="twitter:image"]', "content", image);
  }
}

function cleanDisplayText(value, title = "") {
  let text = String(value || "").replace(/\s*\[Written by MAL Rewrite\]\s*/gi, "").replace(/\s+/g, " ").trim();
  if (title && text.toLowerCase().startsWith(title.toLowerCase())) {
    const remainder = text.slice(title.length);
    if (/^\s*[·|–—-]\s*/.test(remainder)) {
      text = remainder.replace(/^\s*[·|–—-]\s*/, "").trim();
    }
  }
  return text;
}

const DISPLAY_TITLE_OVERRIDES = Object.freeze({
  "38000": "Demon Slayer: Kimetsu no Yaiba",
  "9919": "Blue Exorcist",
  "31964": "My Hero Academia",
  "22535": "Parasyte: The Maxim",
  "14719": "JoJo’s Bizarre Adventure",
  "18153": "Beyond the Boundary",
  "392": "Yu Yu Hakusho",
  "31043": "Erased"
});

function titleOf(item) {
  const id = String(item?.mal_id ?? item?.id ?? "");
  return DISPLAY_TITLE_OVERRIDES[id] || cleanDisplayText(item?.title_english || item?.title || "Untitled");
}

function displaySeason(item) {
  const season = cleanDisplayText(item?.season || "");
  return season ? season.charAt(0).toUpperCase() + season.slice(1).toLowerCase() + (item?.year ? " " + item.year : "") : "";
}

function animeImage(item, size = "large") {
  const format = item.images?.webp || item.images?.jpg || {};
  const image = size === "small"
    ? format.small_image_url || format.image_url || format.large_image_url
    : size === "medium"
      ? format.image_url || format.large_image_url || format.small_image_url
      : size === "card"
      ? format.image_url || format.large_image_url || format.small_image_url
      : format.large_image_url || format.image_url || format.small_image_url;
  return safeExternalUrl(image || "");
}

function animeGenres(item) {
  const names = (item.genres || []).map(genre => {
    const raw = String(genre.name || genre || "").replace(/\b(TV|Manga)(?:\s+\1)+\b/gi, "$1").replace(/\s+/g, " ").trim();
    return raw === "Suspense" ? "Thriller" : raw;
  }).filter(Boolean);
  return [...new Set(names)];
}

function ratingOf(item) {
  return typeof item.score === "number" ? item.score.toFixed(2) : "";
}

function animeKey(item) {
  const resource = isManga(item) ? "manga" : "anime";
  return `${resource}:${String(item.mal_id ?? item.id ?? titleOf(item))}`;
}

function sourceId(item) {
  return String(item.mal_id ?? item.id ?? titleOf(item));
}

function isSaved(item) {
  return !!window.AVSync?.state?.user && state.library.some((entry) => animeKey(entry) === animeKey(item));
}

function uniqueItems(items) {
  const found = new Set();
  return items.filter((item) => {
    const key = animeKey(item);
    if (found.has(key)) return false;
    found.add(key);
    return true;
  });
}
const RECOMMENDATION_MIN_SCORE = 7;
const FRANCHISE_ROOT_ALIASES = [
  { key: "attack on titan", pattern: /\b(?:attack on titan|shingeki no kyojin)\b/i },
  { key: "naruto", pattern: /\bnaruto\b/i },
  { key: "gintama", pattern: /\bgintama\b/i },
  { key: "bleach", pattern: /\bbleach\b/i },
  { key: "black clover", pattern: /\bblack clover\b/i },
  { key: "kingdom", pattern: /(?:^|[|]) *kingdom(?: |:|$)/i },
  { key: "jojo's bizarre adventure", pattern: /\b(?:jo ?jo'?s? bizarre adventure|steel ball run)\b/i },
  { key: "boogiepop", pattern: /\bboogiepop\b/i },
  { key: "bungo stray dogs", pattern: /\bbungo stray dogs\b/i },
  { key: "higurashi", pattern: /\b(?:higurashi|when they cry)\b/i },
  { key: "kuma kuma kuma bear", pattern: /\bkuma kuma kuma bear\b/i }
];

function recommendationTitleVariants(item) {
  return [...new Set([
    item?.title_english, item?.title, item?.title_japanese,
    ...(Array.isArray(item?.title_synonyms) ? item.title_synonyms : [])
  ].map(value => cleanDisplayText(value || "").trim()).filter(Boolean))];
}

function recommendationFranchiseRoot(item) {
  const titles = recommendationTitleVariants(item);
  const combined = titles.join(" | ");
  const alias = FRANCHISE_ROOT_ALIASES.find(entry => entry.pattern.test(combined));
  if (alias) return alias.key;
  const normalize = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const stripInstallments = value => normalize(value)
    .replace(/\b(?:season|series|part|cour|volume|vol)\s*(?:[2-9]|[1-9]\d+|ii|iii|iv|v|vi|vii|viii|ix|x)\b.*$/i, "")
    .replace(/\s+\d{1,2}\s*$/, "")
    .replace(/\b(?:kai|punch|shippuuden|shippuden|the very final|final chapters?|finale|thousand year blood war|silver soul arc|enchousen|second half war)\s*$/i, "")
    .replace(/\b(?:second|third|fourth|fifth|final)\s+(?:season|part|cour|arc|chapter).*$/i, "")
    .trim();
  const primaryTitle = item?.title_english || item?.title || titles[0] || titleOf(item);
  const head = String(primaryTitle).split(/[:—–-]/)[0];
  return stripInstallments(head || primaryTitle) || sourceId(item);
}
function recommendationFranchiseKey(item) {
  // Media-agnostic identity prevents an anime and its manga from occupying separate recommendation slots.
  return recommendationFranchiseRoot(item);
}

function isRecommendationStandalone(item) {
  if (!item || isManga(item) || isMatureTitle(item) || (readStorage("animeverse-hide-ecchi", false) === true && isEcchiTitle(item))) return false;
  const mediaType = String(item.media_type || item.mediaType || "").toLowerCase();
  const type = String(item.type || "").toUpperCase();
  if (mediaType && mediaType !== "anime") return false;
  if (type && type !== "TV") return false;
  const score = Number(item.score);
  if (!Number.isFinite(score) || score < RECOMMENDATION_MIN_SCORE) return false;
  const variants = recommendationTitleVariants(item);
  const titleText = variants.join(" ").toLowerCase();
  const numericInstallment = variants.some(value => /\s+\d{1,2}\s*$/i.test(value) && !/^86$/i.test(value.trim()));
  const knownSubtitleSequel = variants.some(value =>
    /\bhigurashi\b.*\bkai\s*$/i.test(value)
    || /\bwhen they cry\b.*\bkai\s*$/i.test(value)
    || /\bkuma kuma kuma bear\b.*\bpunch!?\s*$/i.test(value)
  );
  const sequelTitle = numericInstallment || knownSubtitleSequel
    || variants.some(value => /\b(?:ii|iii|iv|v|vi|vii|viii|ix|x)\s*$/i.test(value))
    || /\b(?:season|series|part|cour)\s*(?:[2-9]|[1-9]\d+|ii|iii|iv|v|vi|vii|viii|ix|x)\b|\b(?:second|third|fourth|fifth|final)\s+(?:season|part|cour|arc|chapter)\b|\b(?:the very final|final chapters?|finale|thousand[- ]year blood war|silver soul arc|enchousen|second half war|steel ball run|shippu?den|boruto|short films?|movie|film|special|ova|ona|compilation|recap|arc)\b/i.test(titleText);
  const knownSpinOff = /a certain dark item/i.test(titleText);
  const sequelRelation = (item.relations || []).some(group => /sequel|spin.?off|side story|parent story/i.test(String(group.relation || "")));
  const unreleased = /upcoming|not yet aired|to be announced|tba/i.test(String(item.status || ""));
  const releaseDate = item.aired?.from || item.release_date || item.releaseDate || "";
  const futureRelease = releaseDate && Number.isFinite(Date.parse(releaseDate)) && Date.parse(releaseDate) > Date.now();
  return !sequelTitle && !knownSpinOff && !sequelRelation && !unreleased && !futureRelease;
}
function filterRecommendationCandidates(items, options = {}) {
  const excludedRoot = options.excludeFranchise ? recommendationFranchiseKey(options.excludeFranchise) : "";
  const groups = new Map();
  for (const item of uniqueItems(Array.isArray(items) ? items : [])) {
    if (!isRecommendationStandalone(item)) continue;
    const root = recommendationFranchiseKey(item);
    if (root === excludedRoot) continue;
    const current = groups.get(root);
    const primaryTitle = item?.title_english || item?.title || titleOf(item);
    const normalizedPrimary = String(primaryTitle).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
    const titleIsRoot = normalizedPrimary === recommendationFranchiseRoot(item);
    const candidateRank = [titleIsRoot ? 1 : 0, Number(item.score) || 0, Number(item.members) || 0];
    const currentRank = current?.rank || [-1, -1, -1];
    if (!current || candidateRank.some((value, index) => value !== currentRank[index] && candidateRank.slice(0,index).every((prior,j)=>prior===currentRank[j]) && value > currentRank[index])) {
      groups.set(root, { item, rank: candidateRank });
    }
  }
  return [...groups.values()].map(entry => entry.item);
}


function buildRecommendationTasteDNA(library, ratings = {}) {
  const genreWeights = Object.create(null);
  const toneWeights = Object.create(null);
  let meaningfulEntries = 0;
  for (const item of Array.isArray(library) ? library : []) {
    if (!item || isManga(item) || String(item.libraryStatus || "").toLowerCase() === "dropped") continue;
    const rating = Math.max(0, Math.min(10, Number(ratings[animeKey(item)] || item.userRating || 0)));
    const status = String(item.libraryStatus || "").toLowerCase();
    let weight = status === "completed" ? 2.2 : status === "watching" ? 1.25 : status === "on hold" || status === "on-hold" ? 0.7 : 0.45;
    if (rating >= 8) weight += Math.min(1.5, (rating - 7) * 0.45);
    else if (rating > 0 && rating <= 4) weight *= 0.7;
    weight = Math.max(0.2, weight);
    meaningfulEntries += 1;
    for (const genre of animeGenres(item)) genreWeights[genre] = (genreWeights[genre] || 0) + weight;
    const text = [item.synopsis, item.title, ...(item.themes || []).map(value => value?.name || value)].join(" ").toLowerCase();
    const signals = {
      lighthearted: /comedy|wholesome|feel.good|lighthearted|daily life|healing/.test(text),
      dark: /psychological|thriller|horror|dark fantasy|tragedy|mystery|mind game/.test(text),
      slowBurn: /slow burn|character driven|slice of life|drama|coming.of.age/.test(text),
      instantHook: /action|adventure|survival|battle|high stakes|suspense/.test(text),
      lowStakes: /slice of life|iyashikei|comedy|school life|daily life/.test(text),
      betrayal: /betrayal|revenge|war|conspiracy|deception|political/.test(text)
    };
    for (const [key, matches] of Object.entries(signals)) if (matches) toneWeights[key] = (toneWeights[key] || 0) + weight;
  }
  const maxGenre = Math.max(1, ...Object.values(genreWeights));
  const topGenres = Object.entries(genreWeights).sort((a,b) => b[1]-a[1]).slice(0,5)
    .map(([name, value]) => ({ name, weight: Math.round(value / maxGenre * 100) }));
  return { genreWeights, toneWeights, topGenres, meaningfulEntries };
}
function recommendationToneFit(item, dial = {}) {
  const text = [item.synopsis, item.title, ...(item.themes || []).map(value => value?.name || value),
    ...(item.genres || []).map(value => value?.name || value)].join(" ").toLowerCase();
  const signal = pattern => pattern.test(text) ? 1 : 0;
  const tone = Number(dial.tone ?? 50), pacing = Number(dial.pacing ?? 50), stakes = Number(dial.stakes ?? 50);
  const light = signal(/comedy|wholesome|feel.good|lighthearted|healing|slice of life/);
  const dark = signal(/psychological|thriller|horror|dark fantasy|tragedy|mind game|mystery/);
  const slow = signal(/slow burn|character driven|slice of life|drama|coming.of.age/);
  const fast = signal(/action|adventure|survival|battle|suspense|high stakes/);
  const low = signal(/slice of life|iyashikei|comedy|school life|daily life/);
  const high = signal(/betrayal|revenge|war|conspiracy|deception|political|psychological/);
  const fit = (value, positive, negative) => {
    const preference = value / 100;
    const evidence = positive + negative;
    return evidence ? (preference * positive + (1 - preference) * negative) / evidence : 0.5;
  };
  return (fit(tone, light, dark) + fit(pacing, slow, fast) + fit(stakes, low, high)) / 3;
}
function scoreRecommendationCandidates(candidates, library, ratings, dial, filters) {
  const dna = buildRecommendationTasteDNA(library, ratings);
  const savedKeys = new Set((Array.isArray(library) ? library : []).map(animeKey));
  const savedFranchises = new Set((Array.isArray(library) ? library : []).filter(item => !isManga(item)).map(recommendationFranchiseKey));
  // Hard exclusions run before any preference weighting or score calculation.
  const hardEligible = filterRecommendationCandidates((Array.isArray(candidates) ? candidates : []).filter(item => {
    if (!item || isManga(item)) return false;
    const mediaType = String(item.media_type || item.mediaType || "").toLowerCase();
    if (mediaType !== "anime" || savedKeys.has(animeKey(item)) || savedFranchises.has(recommendationFranchiseKey(item))) return false;
    return true;
  }));
  const activeFilters = filters || {};
  const filtered = hardEligible.filter(item => {
    if (activeFilters.completedOnly && !/finished airing|completed/i.test(String(item.status || ""))) return false;
    const episodes = Number(item.episodes || 0);
    if (activeFilters.weekendBinge && (!episodes || episodes > 12)) return false;
    const filler = item.filler === true || [...(item.themes || []), ...(item.genres || [])]
      .some(value => /\bfiller\b/i.test(String(value?.name || value)));
    if (activeFilters.noFiller && filler) return false;
    return true;
  });
  return filtered.map(item => {
    const genres = animeGenres(item);
    const genreTotal = genres.reduce((sum, genre) => sum + (dna.genreWeights[genre] || 0), 0);
    const genreFit = genres.length ? genreTotal / genres.length : 0;
    const genreStrength = Math.min(1, genreFit / 3);
    const toneFit = recommendationToneFit(item, dial);
    const catalogScore = Math.max(0, Math.min(10, Number(item.score) || 7));
    const quality = Math.max(0, Math.min(1, (catalogScore - 7) / 3));
    const popularity = Math.min(1, Math.log10(Math.max(1, Number(item.members) || 1)) / 6);
    const matchScore = Math.round(genreStrength * 42 + toneFit * 28 + quality * 22 + popularity * 8);
    return { ...item, recommendationMatchScore: matchScore };
  }).sort((a,b) => b.recommendationMatchScore - a.recommendationMatchScore || Number(b.score || 0) - Number(a.score || 0));
}

function fallbackImage(item) {
  const first = titleOf(item).trim().charAt(0).toUpperCase() || "A";
  return `<div class="poster-fallback" aria-label="${escapeHtml(titleOf(item))} poster unavailable"><span>${escapeHtml(first)}</span></div>`;
}

function libraryProgressMarkup(item, key) {
  const manga = isManga(item);
  const total = Number(manga ? item.chapters : item.episodes) || 0;
  const watched = Number(manga ? item.chaptersRead : item.episodesWatched) || 0;
  const unit = manga ? "ch" : "eps";
  const accessibleUnit = manga ? "chapters" : "episodes";
  const percent = total > 0 ? Math.min(100, Math.round((watched / total) * 100)) : 0;
  return `<div class="library-progress"><div class="library-progress-track" data-progress-level="${progressLevel(percent)}" role="progressbar" aria-label="${escapeHtml(titleOf(item))} ${accessibleUnit} progress" aria-valuemin="0" aria-valuemax="${total || 100}" aria-valuenow="${total ? Math.min(watched,total) : percent}"><i style="width:${percent}%"></i></div><span class="library-progress-label" aria-label="${watched}${total ? " of " + total : ""} ${accessibleUnit}">${watched}${total ? "/" + total : ""} ${unit}</span>${item.libraryStatus === (manga ? "reading" : "watching") ? `<button type="button" class="av-progress-increment" data-progress-quick="${escapeHtml(key)}" aria-label="Add one ${manga ? "chapter" : "episode"}" title="Sync one more ${manga ? "chapter" : "episode"}">+1 ${manga ? "CH" : "EP"}</button>` : ""}<button type="button" class="av-progress-edit" data-edit-library="${escapeHtml(key)}">Edit progress</button></div>`;
}

function card(item, { library = false, recommendation = false } = {}) {
  const key = escapeHtml(animeKey(item));
  const image = animeImage(item, "card");
  const rating = ratingOf(item);
  const cleanFormat = value => String(value || "Anime").replace(/\b(TV|Manga)(?:\s+\1)+\b/gi, "$1").replace(/\s+/g, " ").trim();
  const format = cleanFormat(item.type);
  const releaseYear = item.year || item.aired?.prop?.from?.year || item.published?.prop?.from?.year || "";
  const episodeCount = Number(item.episodes) || 0;
  const releaseDate = item.aired?.from || item.release_date || item.releaseDate || "";
  const unreleased = /not yet aired|upcoming|to be announced/i.test(String(item.status || "")) || (releaseDate && Number.isFinite(Date.parse(releaseDate)) && Date.parse(releaseDate) > Date.now());
  const episodes = unreleased ? "Upcoming" : episodeCount > 0 ? episodeCount + (episodeCount === 1 ? " ep" : " eps") : "";
  const compactMeta = [
    !rating && recommendation ? `<span>Unrated</span>` : "",
    releaseYear ? `<span class="meta-year">${escapeHtml(releaseYear)}</span>` : recommendation ? `<span>Year unknown</span>` : "",
    episodes ? `<span class="meta-count">${escapeHtml(episodes)}</span>` : recommendation ? `<span>Episodes unknown</span>` : ""
  ].filter(Boolean).join("") || `<span>${escapeHtml(format)}</span>`;
  const saved = isSaved(item);
  const signedIn = !!window.AVSync?.state?.user;
  const saveLabel = signedIn ? (saved ? "Edit library entry" : "Add to library") : "Sign in to save to your library";
  const detailHref = titlePath(isManga(item) ? "manga" : "anime", sourceId(item), titleOf(item));
  const imageMarkup = image
    ? `<img loading="lazy" decoding="async" src="${escapeHtml(image)}" alt="${escapeHtml(titleOf(item))} cover art" onerror="this.onerror=null;this.parentElement.dataset.imageFailed=true;this.remove()">`
    : fallbackImage(item);
  const linkedImageMarkup = `<a class="anime-card-poster-link" href="${escapeHtml(detailHref)}" aria-label="Open ${escapeHtml(titleOf(item))} details">${imageMarkup}</a>`;
  return `<article class="anime-card ${library ? "library-card" : ""}" data-anime-key="${key}" tabindex="0" role="button" aria-label="View ${escapeHtml(titleOf(item))}">
    <div class="poster-wrap">
      ${linkedImageMarkup}
      ${rating ? `<span class="poster-score" aria-label="Catalog score ${escapeHtml(rating)} out of 10">★ ${escapeHtml(rating)}</span>` : ""}
      <button type="button" class="card-save ${saved ? "is-saved" : ""}" data-save="${key}" aria-label="${escapeHtml(saveLabel)}" title="${escapeHtml(saveLabel)}">${icon(saved ? "check" : "plus")}</button>
      ${library ? `<span class="library-status">${escapeHtml(item.libraryStatus || "plan to watch")}</span>` : ""}
    </div>
    <h3 class="card-title"><a class="anime-card-copy-link" href="${escapeHtml(detailHref)}">${escapeHtml(titleOf(item))}</a></h3>
    <div class="card-meta" aria-label="Title metadata">${compactMeta}</div>
    ${window.AVSync?.state?.user && item.recommendationSource ? `<p class="recommendation-reason">Because you liked ${escapeHtml(item.recommendationSource)}</p>` : ""}
    ${library ? libraryProgressMarkup(item, key) : ""}
  </article>`;
}

function cards(items, options) {
  return uniqueItems(items || []).map((item) => card(item, options)).join("");
}

function skeletonCards(count = 6) {
  return Array.from({ length: count }, () => `<div class="anime-card card-row-skeleton" aria-hidden="true"><div class="poster-wrap skeleton"></div><div class="skeleton" style="height:10px;width:75%;margin:10px 0 6px;border-radius:4px"></div><div class="skeleton" style="height:8px;width:50%;border-radius:4px"></div></div>`).join("");
}

function leaderboardSkeletonRows(count = 8) {
  return Array.from({ length: count }, () => `<div class="rank-row rank-row-skeleton" aria-hidden="true"><i class="rank-skeleton-number skeleton"></i><i class="rank-skeleton-poster skeleton"></i><span class="rank-skeleton-copy"><i class="skeleton"></i><i class="skeleton"></i></span><i class="rank-skeleton-score skeleton"></i></div>`).join("");
}

function section(title, subtitle, items, route = "discover", emptyMessage = "Catalog data isn’t available right now.") {
  items = safeCatalog(items);
  const contents = !state.catalogReady
    ? `<div class="card-row">${skeletonCards(6)}</div>`
    : items?.length
      ? `<div class="card-row">${cards(items)}</div>`
      : `<div class="inline-state"><strong>${escapeHtml(emptyMessage)}</strong><br>${emptyMessage.includes("confirmed") ? "New announcements will appear here as studios confirm release dates." : "Check your connection and revisit this section later."}</div>`;
  return `<section class="section-block">
    <div class="section-heading"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ""}</div><button class="section-link" type="button" data-route="${route}">Explore all</button></div>
    ${contents}
  </section>`;
}

function setHero(item) {
  const hero = document.querySelector(".hero");
  if (!hero || !item) return;
  const image = animeImage(item);
  const background = image ? `url("${image.replace(/["\\]/g, "")}")` : "radial-gradient(ellipse at 75% 30%,rgba(255,71,87,.28),transparent 35%),linear-gradient(115deg,#171116,#29171e 60%,#111015)";
  const heroArt = hero.querySelector(".hero-image");
  const posterSlot = hero.querySelector(".hero-poster-slot");
  heroArt.style.setProperty("--hero-art", background);
  heroArt.setAttribute("aria-label", `${titleOf(item)} artwork`);
  heroArt.classList.add("is-loading");
  heroArt.replaceChildren();
  posterSlot?.replaceChildren();
  if (image) {
    const skeleton = document.createElement("span");
    skeleton.className = "hero-poster-skeleton";
    skeleton.setAttribute("aria-hidden", "true");
    heroArt.append(skeleton);
    const poster = document.createElement("img");
    poster.className = "hero-poster";
    poster.alt = `${titleOf(item)} poster`;
    poster.decoding = "async";
    poster.loading = "eager";
    const finishPosterLoad = () => {
      heroArt.classList.remove("is-loading");
      skeleton.remove();
    };
    poster.addEventListener("load", finishPosterLoad, { once: true });
    poster.addEventListener("error", () => { finishPosterLoad(); poster.remove(); }, { once: true });
    poster.src = image;
    (posterSlot || heroArt).append(poster);
    if (poster.complete && poster.naturalWidth) finishPosterLoad();
  } else {
    heroArt.classList.remove("is-loading");
  }
  hero.dataset.featured = animeKey(item);
  hero.querySelector(".hero h1").textContent = titleOf(item);
  const heroSubtitle = hero.querySelector(".hero-subtitle");
  if (heroSubtitle) {
    const synopsis = cleanDisplayText(item.synopsis);
    heroSubtitle.textContent = synopsis;
    heroSubtitle.hidden = !synopsis;
  }
  const metadata = [];
  if (item.score) metadata.push(`<span class="rating">★ ${Number(item.score).toFixed(2)}</span>`);
  const releaseYear = item.year || item.aired?.prop?.from?.year;
  if (releaseYear) metadata.push(`<span>${escapeHtml(releaseYear)}</span>`);
  if (item.type) metadata.push(`<span>${escapeHtml(item.type)}</span>`);
  hero.querySelector(".hero-meta").innerHTML = metadata.join('<span class="meta-dot">·</span>') || `<span>${state.catalogFailed ? "DETAILS UNAVAILABLE OFFLINE" : "TITLE DETAILS"}</span>`;
  hero.querySelector('[data-hero="details"]').dataset.key = animeKey(item);
  hero.querySelector('[data-hero="save"]').dataset.key = animeKey(item);
  updateSaveButton(hero.querySelector('[data-hero="save"]'), item);
  const heroSave = hero.querySelector('[data-hero="save"]');
  if (heroSave && !window.AVSync?.state?.user) { heroSave.title = "Sign in to save to your library"; heroSave.setAttribute("aria-label", "Sign in to save to your library"); }
  const indicators = hero.querySelector(".hero-indicator");
  if (indicators) indicators.innerHTML = featuredPool().map((entry, index) => `<button type="button" data-hero-step="${index}" aria-label="Show featured title ${index + 1}" aria-pressed="${animeKey(entry) === animeKey(item)}"></button>`).join("");
}

function isRecentAnime(item, years = 5) {
  const rawDate = item.aired?.from || item.from || item.start_date || "";
  const year = Number(item.year || item.aired?.prop?.from?.year || String(rawDate).slice(0,4));
  return Number.isFinite(year) && year >= new Date().getFullYear() - years;
}

function newGenAnime(items = state.anime) {
  const recent = uniqueItems(items || []).filter(isRecentAnime);
  return recent;
}

function shuffleItems(items) {
  const shuffled = [...(items || [])];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
  }
  return shuffled;
}

function featuredPool() {
  const catalog = safeCatalog(state.anime.length ? state.anime : fallbackCatalog);
  const recent = newGenAnime(catalog);
  return uniqueItems(recent.length ? recent : catalog).slice(0, 18);
}

function weeklyRecapData() {
  const cutoff = new Date();
  cutoff.setHours(0,0,0,0);
  cutoff.setDate(cutoff.getDate() - 6);
  const activity = state.library.flatMap(item => (Array.isArray(item.progressLog) ? item.progressLog : [])
    .filter(entry => Number(entry.delta) > 0 && new Date(entry.date) >= cutoff)
    .map(entry => ({ ...entry, key:animeKey(item), title:titleOf(item), item })));
  const titleCounts = new Map();
  activity.forEach(entry => titleCounts.set(entry.key, { title:entry.title, count:(titleCounts.get(entry.key)?.count || 0) + Number(entry.delta || 0) }));
  const topTitle = [...titleCounts.values()].sort((a,b) => b.count-a.count)[0]?.title || "Your next favorite";
  const activeDays = new Set(activity.map(entry => new Date(entry.date).toISOString().slice(0,10))).size;
  return { episodes:activity.reduce((sum,entry) => sum + Number(entry.delta || 0),0), activeDays, topTitle };
}

function weeklyRecapBlock() {
  if (!state.library.length) return "";
  const recap = weeklyRecapData();
  return '<section class="section-block av-weekly-recap"><div class="section-heading"><div><h2>Your week in anime</h2><p>' + (recap.episodes ? 'You logged ' + recap.episodes + ' episode' + (recap.episodes === 1 ? '' : 's') + ' across ' + recap.activeDays + ' active day' + (recap.activeDays === 1 ? '' : 's') + '.' : 'Use the +1 episode controls to start building your weekly recap.') + '</p></div><button class="button button-secondary" type="button" data-action="share-weekly-recap">Share as image</button></div><div class="av-weekly-recap-stats"><div><strong>' + recap.episodes + '</strong><span>EPISODES</span></div><div><strong>' + recap.activeDays + '</strong><span>ACTIVE DAYS</span></div><div><strong>' + escapeHtml(recap.topTitle) + '</strong><span>TOP STORY</span></div></div></section>';
}

async function shareWeeklyRecap() {
  const recap = weeklyRecapData();
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image export is unavailable in this browser.");
  const gradient = context.createLinearGradient(0,0,1080,1350);
  gradient.addColorStop(0,"#0D0D12");
  gradient.addColorStop(.55,"#27121d");
  gradient.addColorStop(1,"#101018");
  context.fillStyle = gradient;
  context.fillRect(0,0,1080,1350);
  context.fillStyle = "#FF4757";
  context.fillRect(84,100,10,1050);
  context.fillStyle = "#ffffff";
  context.font = "700 40px system-ui";
  context.fillText("ANIMEVERSE", 130, 160);
  context.fillStyle = "#ff7b86";
  context.font = "700 28px system-ui";
  context.fillText("YOUR WEEK IN ANIME", 130, 250);
  context.fillStyle = "#ffffff";
  context.font = "800 118px system-ui";
  context.fillText(String(recap.episodes), 130, 500);
  context.font = "600 42px system-ui";
  context.fillText("EPISODES LOGGED", 130, 570);
  context.fillStyle = "#c9c4ce";
  context.font = "36px system-ui";
  context.fillText(recap.activeDays + " active days this week", 130, 690);
  context.fillStyle = "#ffffff";
  context.font = "600 30px system-ui";
  context.fillText("TOP STORY", 130, 850);
  context.font = "700 48px system-ui";
  const title = recap.topTitle.length > 28 ? recap.topTitle.slice(0,25) + "..." : recap.topTitle;
  context.fillText(title, 130, 930);
  context.fillStyle = "#9b95a4";
  context.font = "28px system-ui";
  context.fillText("Keep watching. Keep discovering.", 130, 1120);
  context.fillStyle = "#ff4757";
  context.font = "700 26px system-ui";
  context.fillText("animeverse.aclclouds.online", 130, 1210);
  const blob = await new Promise(resolve => canvas.toBlob(resolve,"image/png"));
  if (!blob) throw new Error("Could not create the recap image.");
  const file = new File([blob],"animeverse-weekly-recap.png",{type:"image/png"});
  if (navigator.share && navigator.canShare?.({files:[file]})) {
    await navigator.share({files:[file],title:"Your week in anime"});
  } else {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "animeverse-weekly-recap.png";
    link.click();
    URL.revokeObjectURL(url);
    toast("Your weekly recap image is ready.");
  }
}

document.addEventListener("click", event => {
  if (!event.target.closest("[data-action='share-weekly-recap']")) return;
  shareWeeklyRecap().catch(error => toast(error.message || "Could not share your weekly recap."));
});

function homeView() {
  const featuredItems = featuredPool();
  const featured = state.catalogReady ? (featuredItems[state.featuredIndex % featuredItems.length] || featuredItems[0] || fallbackCatalog[0]) : { title:"Finding your next story", type:"Anime", synopsis:"Your featured story is loading." };
  const fillRow = (primary, backups, limit = 8) => uniqueItems([...safeCatalog(primary), ...backups.flatMap(list => safeCatalog(list || []))]).slice(0, limit);
  const isFinished = item => item.libraryStatus === "completed" || item.libraryEntry?.status === "completed" || (Number(item.episodes) > 0 && Number(item.episodesWatched || 0) >= Number(item.episodes));
  const signedIn = !!window.AVSync?.state?.user;
  const safeLibrary = signedIn ? safeCatalog(state.library) : [];
  const visibleLibraryCount = signedIn ? safeLibrary.length : 0;
  const currentlyWatching = safeLibrary.filter((item) => item.libraryStatus === "watching" && !isFinished(item));
  const continueItems = currentlyWatching.length ? currentlyWatching : safeLibrary.filter(item => Number(item.episodesWatched || 0) > 0 && !isFinished(item) && item.libraryStatus !== "dropped");
  const trackBlock = continueItems.length
    ? `<section class="section-block"><div class="section-heading"><div><h2>Continue watching</h2><p>Your current stories are waiting for you. Update progress one episode at a time.</p></div><button class="section-link" type="button" data-route="library">Open library ${icon("arrow")}</button></div><div class="card-row">${cards(continueItems.slice(0, 6), { library: true })}</div></section>`
    : safeLibrary.length
      ? `<section class="section-block"><div class="section-heading"><div><h2>Your library, at a glance</h2><p>Start an episode and your Continue watching row will appear here.</p></div><button class="section-link" type="button" data-route="library">Open library ${icon("arrow")}</button></div><div class="card-row">${cards(safeLibrary.slice(0, 6), { library: true })}</div></section>`
      : `<section class="section-block"><div class="section-heading"><div><h2>Start your watchlist</h2><p>Save a title and build a watchlist that feels like you.</p></div></div><div class="tracking-empty"><div><strong>Your library is waiting</strong>Find a story you love and keep it close.</div><button class="button button-secondary button-small" data-route="discover">Explore anime ${icon("arrow")}</button></div></section>`;
  const currentYear = new Date().getFullYear();
  const recentTrending = safeCatalog(state.trending).filter(item => {
    const year = Number(item.year || item.aired?.prop?.from?.year || String(item.aired?.from || "").slice(0, 4) || 0);
    const status = String(item.status || "").toLowerCase();
    return (!year || year >= currentYear - 2) && !/upcoming|not yet aired|to be announced/.test(status);
  });
  const franchiseUnique = (items, used = new Set(), limit = 10) => {
    const picked = [];
    for (const candidate of safeCatalog(items)) {
      const franchise = recommendationFranchiseKey(candidate);
      if (used.has(franchise)) continue;
      used.add(franchise);
      picked.push(candidate);
      if (picked.length >= limit) break;
    }
    return picked;
  };
  const usedHomeFranchises = new Set();
  const airingSource = uniqueItems([...safeCatalog(state.airing), ...safeCatalog(state.airingExtra), ...safeCatalog(state.seasonNow).filter(item => !/finished|complete|upcoming|not yet aired|to be announced/i.test(String(item.status || "")))]);
  // Each shelf has its own franchise budget: Trending cannot consume the airing row.
  const trendingItems = franchiseUnique([...recentTrending, ...safeCatalog(state.anime)], new Set(), 10);
  const trendingFranchises = new Set(trendingItems.map(recommendationFranchiseKey));
  const currentlyAiringItems = franchiseUnique(airingSource, trendingFranchises, 8);
  const popularSeasonItems = franchiseUnique(state.seasonNow, trendingFranchises, 8);
  const nextYear = new Date().getFullYear() + 1;
  const comingSoonFranchises = new Set(safeCatalog(state.upcoming).map(recommendationFranchiseKey));
  const nextYearItems = franchiseUnique(state.upcomingNextYear, comingSoonFranchises, 8);
  const nextYearReleaseCandidates = safeCatalog(state.upcomingNextYear).filter(item => Number(item.year || item.aired?.prop?.from?.year || String(item.aired?.from || "").slice(0, 4)) === nextYear);
  const comingSoonPool = nextYearItems.length < 4 ? [...nextYearReleaseCandidates, ...safeCatalog(state.upcoming), ...safeCatalog(state.upcomingNextYear)] : safeCatalog(state.upcoming);
  const comingSoonItems = franchiseUnique(comingSoonPool, new Set(), 8);
  const nextYearFilter = `<button class="home-year-filter" type="button" data-home-year-filter="${nextYear}">${nextYear}</button>`;
  const comingSoonSubtitle = nextYearFilter ? `The next releases to keep on your radar. ${nextYearFilter}` : "The next releases to keep on your radar.";
  const showSeparateNextYear = nextYearItems.length >= 4;
  const freshAnime = franchiseUnique([...safeCatalog(state.homePicks.length ? state.homePicks : newGenAnime(state.anime)), ...newGenAnime(state.trending), ...newGenAnime(state.airing), ...newGenAnime(state.anime)], new Set(), 8);
  const excludedGemFranchises = new Set([...trendingItems, ...airingSource, ...safeCatalog(state.seasonNow)].map(recommendationFranchiseKey));
  const gemBaseFilter = item => isRecommendationStandalone(item)
    && Number(item.score) >= 7.0
    && !excludedGemFranchises.has(recommendationFranchiseKey(item))
    && !/(attack on titan|shingeki no kyojin|your name|kimi no na wa|my hero academia|boku no hero|fullmetal alchemist|hunter x hunter|death note|sword art online)/i.test(titleOf(item));
  const gemPool = [
    ...safeCatalog(state.hiddenGems), ...safeCatalog(state.hiddenGemsExtra),
    ...safeCatalog(state.completed), ...safeCatalog(state.topRated), ...safeCatalog(state.anime)
  ];
  const nicheGems = filterRecommendationCandidates(gemPool.filter(item => gemBaseFilter(item) && Number(item.popularity) > 2500));
  const broaderGems = filterRecommendationCandidates(gemPool.filter(item => gemBaseFilter(item) && Number(item.popularity) > 1200));
  const expandedGems = filterRecommendationCandidates(gemPool.filter(item => gemBaseFilter(item) && Number(item.popularity) > 500));
  const hiddenGems = (nicheGems.length >= 4 ? nicheGems : broaderGems.length >= 4 ? broaderGems : expandedGems).slice(0, 6);
  const discoveryPreview = `<section class="section-block home-discovery-preview"><div class="section-heading"><div><h2>Trending now</h2><p>Titles getting attention across the catalog.</p></div><button class="section-link" data-route="discover">Explore all</button></div><div class="card-row">${!state.catalogReady ? skeletonCards(6) : trendingItems.length ? cards(trendingItems) : `<div class="inline-state">No current or recent titles are available yet. Check back when the catalog updates.</div>`}</div></section><section class="section-block home-popular-preview"><div class="section-heading"><div><h2>Popular this season</h2><p>${popularSeasonItems.length && popularSeasonItems.every(item => /upcoming|not yet aired|to be announced/i.test(String(item.status || "")) || (item.aired?.from && Date.parse(item.aired.from) > Date.now())) ? "Upcoming releases getting early buzz." : "Current-season stories, not all-time classics."}</p></div><button class="section-link" data-route="anime-manga">Browse catalog</button></div><div class="catalog-grid">${!state.catalogReady ? skeletonCards(8) : popularSeasonItems.length ? cards(popularSeasonItems) : `<div class="inline-state catalog-empty-state"><strong>No current-season titles loaded yet.</strong><br>We’ll show this section as soon as the seasonal catalog responds.</div>`}</div></section>`;
  const weeklyRecap = window.AVSync?.state?.user ? weeklyRecapBlock() : "";
  const collectionSections = state.catalogFailed
    ? `<section class="section-block"><div class="section-heading"><div><h2>Offline title index</h2><p>Browse the titles available in the offline index.</p></div><button class="section-link" data-route="discover">Browse titles ${icon("arrow")}</button></div><div class="card-row">${cards(fallbackCatalog)}</div></section><div class="inline-state"><strong>Live catalog data could not be reached.</strong><br>Rankings, artwork, episode details and recommendations will return when the catalog is available.</div>${section("Currently airing", "Fresh episodes and stories unfolding right now.", currentlyAiringItems)}${section("Coming soon", comingSoonSubtitle, comingSoonItems)}`
    : `${section("New-generation anime", "Fresh stories from the latest generations — no endless reruns of old classics.", freshAnime)}
      ${section("Hidden gems", "Brilliant stories that deserve a place on your list.", hiddenGems)}
      ${section("Currently airing", "Fresh episodes and stories unfolding right now.", currentlyAiringItems)}
      ${section("Coming soon", comingSoonSubtitle, comingSoonItems)}
      ${showSeparateNextYear ? section("Next year: " + nextYear, "A first look at anime scheduled for next year.", nextYearItems, "discover", "No confirmed anime releases are available for next year yet.") : ""}
      ${section("Top-rated anime", "Highly rated stories across the catalog, from modern releases to enduring fan favorites.", fillRow(safeCatalog(state.topRated), [state.anime, state.completed]).filter(item => Number(item.score) >= 7.5))}
      ${state.recentlyViewed.length ? section("Recently explored", "Jump back into a title you were checking out.", state.recentlyViewed.slice(0, 8)) : ""}
      ${section("Manga worth turning the page for", "Manga to add to your reading list.", state.manga, "anime-manga")}`;
  return `<div class="hero home-hero">
      <div class="hero-image is-loading" role="img" aria-label="Featured anime artwork"></div><div class="hero-content">
        <div class="home-hero-topline"><div class="home-hero-copy"><h1>${escapeHtml(titleOf(featured))}</h1>
        <div class="hero-meta">${featured.score ? `<span class="rating">★ ${Number(featured.score).toFixed(2)}</span><span class="meta-dot">·</span>` : ""}${featured.year ? `${featured.year}<span class="meta-dot">·</span>` : ""}${escapeHtml(featured.type || "Anime")}</div></div><div class="hero-poster-slot" aria-hidden="true"></div></div>
        <p class="hero-subtitle"${cleanDisplayText(featured.synopsis) ? "" : " hidden"}>${escapeHtml(cleanDisplayText(featured.synopsis))}</p>
        ${state.catalogReady ? `<div class="hero-actions"><button class="button button-primary" data-hero="details" data-key="${escapeHtml(animeKey(featured))}">${icon("play")} View title</button><button class="button button-secondary" data-hero="save" data-key="${escapeHtml(animeKey(featured))}" title="${window.AVSync?.state?.user ? "Add to library" : "Sign in to save to your library"}" aria-label="${window.AVSync?.state?.user ? "Add to library" : "Sign in to save to your library"}">${icon("plus")} Add to library</button></div>` : ""}
      </div><div class="hero-controls" aria-label="Featured titles"><button type="button" data-hero-step="-1" aria-label="Previous featured title" ${state.catalogReady ? "" : "disabled"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button><div class="hero-indicator" aria-label="Choose featured title"></div><button type="button" data-hero-step="next" aria-label="Next featured title" ${state.catalogReady ? "" : "disabled"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button><button type="button" class="hero-shuffle" data-home-shuffle aria-label="Surprise me with fresh anime" ${state.catalogReady ? "" : "disabled"} title="Surprise me"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h4l8 10h4m-4-4 4 4-4 4M4 17h4L16 7h4m-4-4 4 4-4 4"/></svg></button></div>
    </div>
    ${discoveryPreview}
    ${trackBlock}
    ${weeklyRecap}
    ${collectionSections}
    <section class="section-block home-community">
      <div class="section-heading"><div><h2>The conversation keeps going after the episode.</h2><p>Trade theories, defend your favorites, and find fans who get it.</p></div><button class="section-link" type="button" data-route="friends">Meet other fans ${icon("arrow")}</button></div>
      <div class="community-grid"><article class="community-card"><span class="topic-label">THE BIG QUESTION</span><h3>What anime would you watch again for the first time?</h3><p>Every fan has that one unforgettable story.</p></article><article class="community-card"><span class="topic-label">HOT TAKES</span><h3>Which character deserved a better ending?</h3><p>Make your case and hear what other fans think.</p></article><article class="community-card"><span class="topic-label">YOUR WATCHLIST</span><h3>Build your perfect weekend lineup.</h3><p>One comfort pick, one epic adventure, one wildcard.</p></article></div>
    </section>
<footer class="site-footer home-site-footer"><span>ANIMEVERSE</span><span class="site-footer-legal"><a href="/legal.html#terms">Terms</a><a href="/legal.html#privacy">Privacy</a><a href="/legal.html#copyright">Copyright</a><a href="/legal.html#about">About &amp; Contact</a></span><span>Catalog information is provided for discovery · Artwork © respective creators</span><span class="site-creator-credit">Created by <strong>Lucifer.ly</strong></span></footer>`;
}
function emptyState(title, message, action = "discover", label = "Explore anime") {
  return `<div class="empty-state"><span class="empty-symbol">${icon("star")}</span><h2>${title}</h2><p>${message}</p><button class="button button-primary button-small" data-route="${action}">${label} ${icon("arrow")}</button></div>`;
}

function listingView(title, desc, items, options = {}) {
  if (!state.catalogReady && !items?.length) {
    return `<div class="page-intro"><div><h1>${title}</h1><p>${desc}</p></div></div><div class="catalog-grid">${skeletonCards(12)}</div>`;
  }
  const current = items || [];
  return `<div class="page-intro"><div><h1>${title}</h1><p>${desc}</p></div></div>
    ${options.filters || ""}
    <div class="catalog-toolbar"><span>${current.length} titles to explore</span>${options.sort ? `<label>Sort by <select class="select-field" id="sort-catalog" aria-label="Sort titles">${sortOptions()}</select></label>` : ""}</div>
    <div class="catalog-grid" id="catalog-grid">${cards(current)}</div>
    ${current.length ? "" : emptyState("Nothing found this time", "Try changing the filters or searching for another title.")}`;
}

function sortOptions() {
  const options = [["popularity", "Most popular"], ["score", "Highest rated"], ["recent", "Recently released"], ["title", "Alphabetical"], ["episodes", "Most episodes"], ["newest", "Newest additions (source ID)"]];
  return options.map(([key, label]) => `<option value="${key}" ${state.sortBy === key ? "selected" : ""}>${label}</option>`).join("");
}

function filterGenres() {
  return GENRES.map((genre) => `<button class="pill ${state.filters.genres.includes(genre) ? "selected" : ""}" type="button" data-filter-genre="${escapeHtml(genre)}" aria-pressed="${state.filters.genres.includes(genre)}">${genre}</button>`).join("");
}

function filterPanel(type = "anime") {
  const manga = type === "manga";
  const years = Array.from({ length: new Date().getFullYear() - 1940 + 1 }, (_, index) => new Date().getFullYear() - index);
  return `<div class="discover-filter-controls"><div class="discover-genre-strip" aria-label="Filter by genre"><span>Genres</span><div class="pill-row">${filterGenres()}</div></div><details class="filter-panel discover-filter-details"><summary><span>Filters</span><span>Year, format, status and more</span></summary>
    <div class="filter-fields">
      <label>${manga ? "Publication year" : "Release year"}<select class="select-field" data-filter="year"><option value="">Any year</option>${years.map((year) => `<option value="${year}" ${state.filters.year === String(year) ? "selected" : ""}>${year}</option>`).join("")}</select></label>
      ${!manga ? `<label>Season<select class="select-field" data-filter="season"><option value="">Any season</option>${["winter", "spring", "summer", "fall"].map((season) => `<option value="${season}" ${state.filters.season === season ? "selected" : ""}>${season[0].toUpperCase()}${season.slice(1)}</option>`).join("")}</select></label>
      <label class="filter-studio">Studio<input class="filter-input" data-filter="studio" placeholder="Studio name" value="${escapeHtml(state.filters.studio)}"></label>` : `<label>Author<input class="filter-input" data-filter="author" placeholder="Author name" value="${escapeHtml(state.filters.author)}"></label>`}
      <label>Format<select class="select-field" data-filter="format"><option value="">Any format</option>${(manga ? ["Manga", "Manhwa", "Manhua", "One-shot", "Light Novel"] : ["TV", "Movie", "OVA", "ONA", "Special", "Music"]).map((format) => `<option value="${escapeHtml(format)}" ${state.filters.format === format ? "selected" : ""}>${escapeHtml(format)}</option>`).join("")}</select></label>
      <label>Status<select class="select-field" data-filter="status"><option value="">Any status</option>${(manga ? ["Publishing", "Finished", "On Hiatus", "Discontinued", "Not yet published"] : ["Currently Airing", "Finished Airing", "Not yet aired"]).map((status) => `<option value="${escapeHtml(status)}" ${state.filters.status === status ? "selected" : ""}>${escapeHtml(status)}</option>`).join("")}</select></label>
      <label>Minimum rating<select class="select-field" data-filter="score"><option value="">Any rating</option>${[9, 8, 7, 6, 5].map((score) => `<option value="${score}" ${state.filters.score === String(score) ? "selected" : ""}>${score}+ / 10</option>`).join("")}</select></label>
      ${manga ? "" : `<label>Minimum episodes<select class="select-field" data-filter="episodes"><option value="">Any length</option>${[[1,"1+ episodes"],[13,"13+ episodes"],[26,"26+ episodes"],[50,"50+ episodes"]].map(([value,label]) => `<option value="${value}" ${state.filters.episodes === String(value) ? "selected" : ""}>${label}</option>`).join("")}</select></label>`}
    </div><div class="filter-actions"><button class="button button-primary button-small" type="button" data-action="apply-filters">Apply filters</button><button class="button button-secondary button-small" type="button" data-action="clear-filters">Clear all</button></div>
  </details></div>`;
}

function normalizeSearchText(value) {
  return String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const SEARCH_TITLE_ALIASES = {
  "demon slayer": ["kimetsu no yaiba"],
  "attack on titan": ["shingeki no kyojin"],
};

function rankAnimeSearch(items, query) {
  const normalizedQuery = normalizeSearchText(query);
  const queryVariants = [normalizedQuery, ...(SEARCH_TITLE_ALIASES[normalizedQuery] || [])].filter(Boolean);
  const queryTokens = queryVariants.map(value => value.split(/\s+/).filter(token => token.length > 1));
  const formatPriority = { TV: 0, MOVIE: 1, OVA: 2, SPECIAL: 3, "TV SPECIAL": 3 };
  return (Array.isArray(items) ? items : []).filter(item => String(item?.type || "").toUpperCase() !== "CM").map((item, index) => {
    const primaryTitles = [item.title, item.title_english, item.title_japanese].map(normalizeSearchText).filter(Boolean);
    const synonymTitles = (Array.isArray(item.title_synonyms) ? item.title_synonyms : []).map(normalizeSearchText).filter(Boolean);
    const titles = [...primaryTitles, ...synonymTitles];
    const titleTokens = [...new Set(titles.flatMap(title => title.split(/\s+/)))];
    // Exact and phrase matches must come from the actual title fields. Synonyms
    // help recall, but must not let a collaboration or side story masquerade as
    // the main title (e.g. Attack on Skytree vs. Attack on Titan Season 2).
    const exact = queryVariants.some(variant => primaryTitles.includes(variant)) ? 1 : 0;
    const phrase = queryVariants.some(variant => primaryTitles.some(title => title.includes(variant))) ? 1 : 0;
    const coverage = Math.max(0, ...queryTokens.map(tokens => tokens.length ? tokens.filter(token => titleTokens.some(part => part === token || (token.length >= 5 && part.startsWith(token)))).length / tokens.length : 0));
    const relevant = exact || phrase || (coverage >= 0.75 && queryTokens.some(tokens => tokens.length > 1)) ? 1 : 0;
    const type = String(item.type || "").toUpperCase();
    const episodes = Number(item.episodes || 0);
    const score = Number(item.score) > 0 ? Number(item.score) : 0;
    const members = Number(item.members) > 0 ? Number(item.members) : 0;
    const promoPenalty = ((type === "SPECIAL" || type === "TV SPECIAL" || type === "OVA") && episodes > 0 && episodes <= 2 ? 1 : 0)
      + (score > 0 && score < 6 ? 1 : 0);
    return {
      item, index, exact, phrase, relevant, coverage,
      promoPenalty,
      format: formatPriority[type] ?? 4,
      score,
      members,
      popularity: Number(item.popularity) > 0 ? Number(item.popularity) : Infinity
    };
  }).sort((a, b) =>
    b.exact - a.exact ||
    b.phrase - a.phrase ||
    b.relevant - a.relevant ||
    a.format - b.format ||
    a.promoPenalty - b.promoPenalty ||
    b.coverage - a.coverage ||
    b.members - a.members ||
    b.score - a.score ||
    a.popularity - b.popularity ||
    a.index - b.index
  ).map(entry => entry.item);
}
function filteredCatalog(items, type) {
  items = safeCatalog(items);
  const filters = state.filters;
  const manga = type === "manga";
  let results = [...(items || [])];
  if (filters.genres.length) results = results.filter((item) => filters.genres.every((selected) => animeGenres(item).some((genre) => genre.toLowerCase() === selected.toLowerCase())));
  if (filters.year) results = results.filter((item) => String(item.year || item.published?.prop?.from?.year || item.aired?.prop?.from?.year || "").includes(filters.year));
  if (filters.format) results = results.filter((item) => (item.type || "").toLowerCase() === filters.format.toLowerCase());
  if (filters.status) results = results.filter((item) => (item.status || "").toLowerCase() === filters.status.toLowerCase());
  if (filters.score) results = results.filter((item) => Number(item.score || 0) >= Number(filters.score));
  if (filters.episodes && !manga) results = results.filter((item) => Number(item.episodes || 0) >= Number(filters.episodes));
  const producerText = (item) => [...(item.studios || []), ...(item.producers || [])].map((entry) => entry.name || "").join(" ").toLowerCase();
  if (filters.studio) results = results.filter((item) => producerText(item).includes(filters.studio.toLowerCase()));
  if (filters.author) results = results.filter((item) => [...(item.authors || [])].some((entry) => (entry.name || "").toLowerCase().includes(filters.author.toLowerCase())));
  const sorters = {
    popularity: (a, b) => (a.popularity || Infinity) - (b.popularity || Infinity),
    score: (a, b) => (b.score || 0) - (a.score || 0),
    recent: (a, b) => (b.year || b.aired?.prop?.from?.year || b.published?.prop?.from?.year || 0) - (a.year || a.aired?.prop?.from?.year || a.published?.prop?.from?.year || 0),
    title: (a, b) => titleOf(a).localeCompare(titleOf(b)),
    episodes: (a, b) => (b.episodes || b.chapters || 0) - (a.episodes || a.chapters || 0),
    newest: (a, b) => (b.mal_id || 0) - (a.mal_id || 0),
  };
  results.sort(sorters[state.sortBy] || sorters.popularity);
  if (!manga && state.route === "discover" && state.searchQuery) results = rankAnimeSearch(results, state.searchQuery);
  return results;
}

function discoverView() {
  const type = state.searchType === "manga" ? "manga" : "anime";
  const source = state.filteredResults || state.searchResults?.[type] || (state.searchResults ? [] : type === "manga" ? state.manga : state.anime);
  const filtered = filteredCatalog(source, type);
  const desc = state.searchQuery
    ? `Search results for “${escapeHtml(state.searchQuery)}”.`
    : state.catalogFailed
      ? "Only a small title index is available offline. Connect to load the full catalog and apply metadata filters."
      : "Search or refine the catalog using the filters below.";
  const tabs = `<div class="search-type-tabs" data-glide-group>${["anime", "manga", "characters", "studios", "all"].map((value) => `<button type="button" class="${state.searchType === value ? "active" : ""}" data-glide-pill data-search-type="${value}">${value === "all" ? "All results" : value[0].toUpperCase() + value.slice(1)}</button>`).join("")}</div>`;
  const results = state.searchType === "characters"
    ? (state.searchResults?.characters || []).map(characterCard).join("")
    : state.searchType === "studios"
      ? (state.searchResults?.studios || []).map(studioCard).join("")
      : state.searchType === "all"
        ? `<h2 class="search-group-title">Anime <span>${safeCatalog(state.searchResults?.anime || []).length}</span></h2><div class="catalog-grid">${cards(safeCatalog(state.searchResults?.anime || []))}</div><h2 class="search-group-title">Manga <span>${safeCatalog(state.searchResults?.manga || []).length}</span></h2><div class="catalog-grid">${cards(safeCatalog(state.searchResults?.manga || []))}</div><h2 class="search-group-title">Characters <span>${(state.searchResults?.characters || []).length}</span></h2><div class="catalog-grid">${(state.searchResults?.characters || []).map(characterCard).join("")}</div><h2 class="search-group-title">Studios <span>${(state.searchResults?.studios || []).length}</span></h2><div class="catalog-grid">${(state.searchResults?.studios || []).map(studioCard).join("")}</div>`
        : `<div class="catalog-grid" id="catalog-grid">${cards(filtered)}</div>`;
  const activeCount = state.searchType === "all"
    ? safeCatalog(state.searchResults?.anime || []).length
      + safeCatalog(state.searchResults?.manga || []).length
      + (state.searchResults?.characters?.length || 0)
      + (state.searchResults?.studios?.length || 0)
    : ["anime", "manga"].includes(state.searchType)
      ? filtered.length
      : state.searchResults?.[state.searchType]?.length || 0;
  const noResults = state.searchResults && activeCount === 0
    ? emptyState("No matches in this search", "Try another title, character, studio, or spelling.")
    : "";
  const filter = ["anime", "manga"].includes(state.searchType) ? filterPanel(type) : "";
  const toolbar = `<div class="catalog-toolbar"><span>${state.searchLoading ? "Searching catalog…" : state.searchResults ? `${state.searchType === "all" ? `${activeCount} search ${activeCount === 1 ? "result" : "results"}` : `${activeCount} ${activeCount === 1 ? "result" : "results"}`}` : `${filtered.length} titles in this catalog`}</span><label>Sort by <select class="select-field" id="sort-catalog">${sortOptions()}</select></label></div>`;
  const catalogContent = !state.catalogReady && !state.searchResults ? `<div class="catalog-grid">${skeletonCards(8)}</div>` : results;
  const canLoadMore = ["anime", "manga"].includes(state.searchType) && (!state.searchResults || state.searchHasMore[state.searchType]);
  const loadMore = canLoadMore ? `<div class="catalog-load-more"><button class="button button-secondary" type="button" data-action="load-more-catalog" ${state.catalogLoadingMore ? "disabled" : ""}>${state.catalogLoadingMore ? "Loading more…" : "Load more titles"}</button></div>` : "";
  return `<div class="page-intro"><div><h1>Find a story to love.</h1><p>${desc}</p></div></div>${tabs}${filter}${toolbar}${state.searchLoading ? `<div class="catalog-grid">${skeletonCards(8)}</div>` : catalogContent}${loadMore}${noResults}`;
}

function catalogView() {
  const manga = state.catalogType === "manga";
  const items = state.filteredResults || (manga ? state.manga : state.anime);
  const tabs = `<div class="search-type-tabs" data-glide-group><button type="button" class="${!manga ? "active" : ""}" data-glide-pill data-catalog-type="anime">Anime</button><button type="button" class="${manga ? "active" : ""}" data-glide-pill data-catalog-type="manga">Manga</button></div>`;
  const desc = state.catalogFailed
    ? "Offline title index only — metadata and current discovery data need a connection."
    : manga ? "Find a new world between the covers." : "A handpicked starting point for your next watch.";
  return `<div class="page-intro"><div><h1>${manga ? "Find your next manga." : "Find your next anime."}</h1><p>${desc}</p></div><button class="button button-secondary button-small" type="button" data-route="discover">Search characters &amp; studios</button></div>${tabs}${filterPanel(manga ? "manga" : "anime")}<div class="catalog-toolbar"><span>${filteredCatalog(items, manga ? "manga" : "anime").length} titles loaded</span><label>Sort by <select class="select-field" id="sort-catalog">${sortOptions()}</select></label></div><div class="catalog-grid" id="catalog-grid">${cards(filteredCatalog(items, manga ? "manga" : "anime"))}</div><div class="catalog-load-more"><button class="button button-secondary" type="button" data-action="load-more-catalog" ${state.catalogLoadingMore ? "disabled" : ""}>${state.catalogLoadingMore ? "Loading more…" : "Load more titles"}</button></div>`;
}

function recommendationResultsMarkup() {
  const catalog = uniqueItems([
    ...state.anime.map(item => ({ ...item, media_type: item.media_type || item.mediaType || "anime" })),
    ...state.topRated.map(item => ({ ...item, media_type: item.media_type || item.mediaType || "anime" })),
    ...state.trending.map(item => ({ ...item, media_type: item.media_type || item.mediaType || "anime" })),
    ...state.airing.map(item => ({ ...item, media_type: item.media_type || item.mediaType || "anime" })),
    ...state.completed.map(item => ({ ...item, media_type: item.media_type || item.mediaType || "anime" })),
    ...state.seasonNow.map(item => ({ ...item, media_type: item.media_type || item.mediaType || "anime" })),
    ...fallbackCatalog.map(item => ({ ...item, media_type: "anime" }))
  ]);
  const genreMatches = catalog.filter(item => !state.selectedGenres.size || animeGenres(item).some(genre => state.selectedGenres.has(genre)));
  const scored = scoreRecommendationCandidates(genreMatches, state.library, readStorage("animeverse-ratings", {}),
    state.recommendationDial, state.recommendationFilters);
  state.recommendationItems = scored.slice(0, 24);
  const dna = buildRecommendationTasteDNA(state.library, readStorage("animeverse-ratings", {}));
  const status = !state.catalogReady && !state.recommendationItems.length
    ? "Your picks are loading. Your preferences are saved on this device."
    : state.recommendationItems.length
      ? (dna.meaningfulEntries > 0 ? `${state.recommendationItems.length} titles matched your taste and watch mood.` : `${state.recommendationItems.length} catalog picks matched your current dial and mood.`)
      : "No titles match every active filter yet. Try easing one filter.";
  return `<div class="recommendation-results-head"><div><h2>Your matches</h2><p class="recommend-status">${status}</p></div><span class="recommendation-count">${state.recommendationItems.length} PICKS</span></div>
    ${state.recommendationItems.length ? `<div class="catalog-grid recommendation-grid">${cards(state.recommendationItems, { recommendation: true })}</div>` : `<div class="inline-state">${escapeHtml(status)}</div>`}`;
}
function refreshRecommendationResults() {
  const root = document.querySelector("#recommendation-results");
  if (root) root.innerHTML = recommendationResultsMarkup();
}
function recommendationsView() {
  const selected = state.selectedGenres;
  const moods = [["Need comfort", ["Slice of Life", "Comedy"]], ["Want a rush", ["Action", "Adventure"]], ["Can’t sleep", ["Mystery", "Thriller"]], ["Want to cry", ["Drama", "Romance"]], ["Epic escape", ["Adventure", "Fantasy"]], ["Quick watch", ["Supernatural", "Thriller"]]];
  const moodControls = moods.map(([mood, genres]) => `<button type="button" class="pill mood-chip" data-glide-pill data-mood="${escapeHtml(mood)}" aria-pressed="${genres.every((genre) => selected.has(genre))}">${escapeHtml(mood)}</button>`).join("");
  const controls = GENRES.map((genre) => `<button class="pill ${selected.has(genre) ? "selected" : ""}" data-glide-pill data-recommend-genre="${escapeHtml(genre)}" aria-pressed="${selected.has(genre)}">${genre}</button>`).join("");
  const dna = buildRecommendationTasteDNA(state.library, readStorage("animeverse-ratings", {}));
  const dnaMarkup = dna.topGenres.length
    ? dna.topGenres.map(genre => `<span class="taste-dna-chip">${escapeHtml(genre.name)} <b>${genre.weight}%</b></span>`).join("")
    : `<span class="taste-dna-empty">Finish a few shows or rate favorites to build your Taste DNA.</span>`;
  const dial = state.recommendationDial;
  const filters = state.recommendationFilters;
  const slider = (key, label, left, right, value) => `<label class="dial-control"><span class="dial-control-title">${label}<output data-dial-value="${key}">${value}</output></span><span class="dial-endpoints"><span>${left}</span><span>${right}</span></span><input type="range" min="0" max="100" step="1" value="${value}" data-rec-dial="${key}" aria-label="${label}" /></label>`;
  const filterButton = (key, label, detail) => `<button type="button" class="recommend-filter ${filters[key] ? "is-active" : ""}" data-rec-filter="${key}" aria-pressed="${filters[key]}"><span>${label}</span><small>${detail}</small></button>`;
  return `<div class="page-intro"><div><h1>Your next favorite, found.</h1><p>Picks shaped by the shows you finish, rate, and feel like watching.</p></div></div>
    <section class="recommend-panel"><div class="recommend-panel-head"><span class="feature-icon">${icon("sliders")}</span><div><h2>The Dial</h2><p>Set the kind of story you want. Your matches update as you adjust the dial.</p></div></div>
      <div class="recommend-dial-grid">${slider("tone","Story tone","Lighthearted","Psychological / Dark",dial.tone)}${slider("pacing","Pacing","Slow burn","Instant hook",dial.pacing)}${slider("stakes","Stakes","Low stakes","Betrayal",dial.stakes)}</div>
      <div class="recommend-subhead"><h3>Quick moods</h3></div><div class="mood-options" data-glide-group aria-label="Choose a mood">${moodControls}</div><div class="recommend-subhead"><h3>Genres</h3></div><div class="genre-options" data-glide-group>${controls}</div>
      <div class="recommend-subhead"><h3>Filters</h3><p>Your filters shape the picks below.</p></div><div class="recommend-filter-grid">${filterButton("completedOnly","Completed only","Finished stories")}${filterButton("weekendBinge","Weekend binge","12 episodes or fewer")}${filterButton("noFiller","No filler","Exclude filler-tagged titles")}</div>
      <div class="recommend-actions"><button class="button button-secondary" data-action="surprise-me">Surprise me</button><button class="button button-primary" data-action="recommend">${icon("refresh-cw")} Refresh my matches</button><span class="local-note">Your preferences stay on this device</span></div>
    </section>
    <section class="taste-dna-panel"><div class="recommend-subhead"><div><h2>Taste DNA</h2><p>Completions and high personal ratings carry more weight. Dropped shows never become negative genre votes.</p></div><span class="taste-dna-count">${dna.meaningfulEntries} ${dna.meaningfulEntries === 1 ? "SIGNAL" : "SIGNALS"}</span></div><div class="taste-dna-chips">${dnaMarkup}</div></section>
    <section class="result-section" id="recommendation-results" aria-live="polite">${recommendationResultsMarkup()}</section>`;
}
function loadPersonalizedRecommendations() {
  state.recommendationsError = "";
  refreshRecommendationResults();
}


function exportLibraryBackup() {
  const backup = {
    app: "ANIMEVERSE",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    items: state.library,
    ratings: readStorage("animeverse-ratings", {}),
    firstImpressions: readStorage("animeverse-first-impressions", {}),
    reviews: readStorage("animeverse-reviews", {}),
    favorites: readStorage("animeverse-favorites", []),
    characterfavorites: readStorage("animeverse-character-favorites", []),
    preferredGenres: readStorage("animeverse-genres", []),
    preferences: {
      displayName: readStorage("animeverse-name", "Anime fan"),
      theme: readStorage("animeverse-theme", "dark"),
      accent: readStorage("animeverse-accent", "crimson"),
      intro: readStorage("animeverse-intro", true),
      hideEcchi: readStorage("animeverse-hide-ecchi", false),
      compact: readStorage("animeverse-compact", false),
      reducedMotion: readStorage("animeverse-reduced-motion", false),
    },
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `animeverse-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Your library backup is ready.");
}

function parseMalExport(xmlText) {
  const source = String(xmlText || "");
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("XML document type and entity declarations are not supported.");
  const doc = new DOMParser().parseFromString(source, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("That XML file could not be read. Choose the original MyAnimeList export.");
  const root = doc.documentElement;
  if (!root || !["myanimelist","myanimelist_export"].includes(root.tagName.toLowerCase())) throw new Error("This does not look like a MyAnimeList XML export.");
  const parseEntries = (tag, kind) => [...doc.getElementsByTagName(tag)].map(node => {
    const read = name => node.getElementsByTagName(name)[0]?.textContent?.trim() || "";
    const id = read(kind === "anime" ? "series_animedb_id" : "series_mangadb_id");
    const title = read("series_title");
    if (!/^\d+$/.test(id) || !title) return null;
    const rawStatus = read("my_status").toLowerCase().replaceAll("_","-");
    const statusMap = kind === "anime"
      ? { watching:"watching", completed:"completed", "on-hold":"on hold", dropped:"dropped", "plan-to-watch":"plan to watch" }
      : { reading:"reading", completed:"completed", "on-hold":"on hold", dropped:"dropped", "plan-to-read":"plan to read" };
    const status = statusMap[rawStatus] || (kind === "anime" ? "plan to watch" : "plan to read");
    const score = Math.max(0,Math.min(10,Number(read("my_score"))||0));
    const progress = Math.max(0,Number(read(kind === "anime" ? "my_watched_episodes" : "my_read_chapters"))||0);
    const volumes = kind === "manga" ? Math.max(0,Number(read("my_read_volumes"))||0) : 0;
    const total = Math.max(0,Number(read(kind === "anime" ? "series_episodes" : "series_chapters"))||0);
    const totalVolumes = kind === "manga" ? Math.max(0,Number(read("series_volumes"))||0) : 0;
    const start = read("my_start_date"), finish = read("my_finish_date");
    return {
      mal_id:Number(id), title, title_english:title, type:kind === "anime" ? "TV" : "Manga",
      episodes:kind === "anime" ? total || null : undefined,
      chapters:kind === "manga" ? total || null : undefined,
      volumes:kind === "manga" ? totalVolumes || null : undefined,
      libraryStatus:status,
      episodesWatched:kind === "anime" ? progress : 0,
      chaptersRead:kind === "manga" ? progress : 0,
      volumesRead:volumes,
      startDate:start && start !== "0000-00-00" ? start : "",
      finishDate:finish && finish !== "0000-00-00" ? finish : "",
      libraryEntry:{
        status:status.replaceAll(" ","_"), score:score || null,
        episodes_watched:kind === "anime" ? progress : null,
        total_episodes:kind === "anime" ? total || null : null,
        chapters_read:kind === "manga" ? progress : null,
        total_chapters:kind === "manga" ? total || null : null,
        volumes_read:kind === "manga" ? volumes : null,
        total_volumes:kind === "manga" ? totalVolumes || null : null,
        start_date:start && start !== "0000-00-00" ? start : null,
        end_date:finish && finish !== "0000-00-00" ? finish : null
      },
      _importScore:score
    };
  }).filter(Boolean);
  const items = [...parseEntries("anime","anime"),...parseEntries("manga","manga")];
  if (!items.length) throw new Error("No valid anime or manga entries were found in this export.");
  if (items.length > 5000) throw new Error("This export contains more than 5,000 entries. Split it into smaller files.");
  const unique = new Map(items.map(item => [animeKey(item),item]));
  return [...unique.values()];
}

let pendingMalImport = [];
function openMalImportDialog() {
  const root = document.querySelector("#modal-root");
  pendingMalImport = [];
  root.innerHTML = '<div class="av-library-backdrop" data-mal-import-backdrop><section class="av-library-editor av-mal-import" role="dialog" aria-modal="true" aria-labelledby="mal-import-title"><button class="modal-close" type="button" data-action="close-modal" aria-label="Close">' + icon("close") + '</button><span class="av-kicker">SWITCH WITHOUT STARTING OVER</span><h2 id="mal-import-title">Import your MAL list.</h2><p>Bring your anime and manga progress into ANIMEVERSE. Your existing entries will be merged, not wiped.</p><ol class="mal-export-guide"><li>On MyAnimeList, open <strong>Anime List</strong> or <strong>Manga List</strong>, then choose <strong>Export</strong>.</li><li>Download the XML export and select it below. You can import both exports one at a time.</li></ol><label class="button button-secondary mal-file-label">Choose MAL XML<input id="mal-import-file" type="file" accept=".xml,text/xml,application/xml"></label><p class="mal-import-status" id="mal-import-status" aria-live="polite">Choose your exported XML file to preview it.</p><div id="mal-import-preview" hidden></div><div class="av-mal-actions"><span></span><div><button type="button" class="button button-secondary" data-action="close-modal">Cancel</button><button type="button" class="button button-primary" data-action="commit-mal-import" disabled>Import titles</button></div></div></section></div>';
  root.addEventListener("click", closeOnBackdrop);
  root.querySelector("#mal-import-file").addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    const status = root.querySelector("#mal-import-status");
    const button = root.querySelector('[data-action="commit-mal-import"]');
    try {
      if (file.size > 15 * 1024 * 1024) throw new Error("XML files must be smaller than 15 MB.");
      pendingMalImport = parseMalExport(await file.text());
      const animeCount = pendingMalImport.filter(item => !isManga(item)).length;
      const mangaCount = pendingMalImport.length - animeCount;
      const existing = new Set(state.library.map(animeKey));
      const newCount = pendingMalImport.filter(item => !existing.has(animeKey(item))).length;
      root.querySelector("#mal-import-preview").hidden = false;
      root.querySelector("#mal-import-preview").innerHTML = '<div class="mal-import-counts"><strong>' + pendingMalImport.length + ' titles found</strong><span>' + animeCount + ' anime · ' + mangaCount + ' manga</span><span>' + newCount + ' new · ' + (pendingMalImport.length-newCount) + ' existing to update</span></div><ul class="mal-import-sample">' + pendingMalImport.slice(0,5).map(item => '<li>' + escapeHtml(item.title) + '<span>' + escapeHtml(item.libraryStatus) + (item._importScore ? ' · ★ ' + item._importScore : '') + '</span></li>').join("") + '</ul>';
      status.textContent = "Preview ready. Nothing has been imported yet.";
      button.disabled = false;
    } catch(error) {
      pendingMalImport = [];
      root.querySelector("#mal-import-preview").hidden = true;
      status.textContent = error.message || "Could not read this XML file.";
      button.disabled = true;
    }
  });
}

async function commitMalImport(button) {
  if (!pendingMalImport.length) return;
  button.disabled = true;
  window.AVMotion?.start(button);
  const ratings = readStorage("animeverse-ratings", {});
  const merged = new Map(state.library.map(item => [animeKey(item),item]));
  let newCount = 0;
  for (const imported of pendingMalImport) {
    const item = { ...imported };
    const score = Number(item._importScore) || 0;
    delete item._importScore;
    const key = animeKey(item);
    if (!merged.has(key)) newCount++;
    const prior = merged.get(key);
    merged.set(key, { ...(prior || {}), ...item });
    if (score > 0) ratings[key] = score;
  }
  state.library = [...merged.values()];
  saveStorage("animeverse-library",state.library);
  saveStorage("animeverse-ratings",ratings);
  window.dispatchEvent(new Event("animeverse:local-change"));
  pendingMalImport = [];
  window.AVMotion?.finish(button, true);
  button.disabled = false;
  render();
  toast("Imported " + newCount + " new titles and updated your MAL progress.");
  await new Promise(resolve => window.setTimeout(resolve, 380));
  closeModal();
}

function libraryStreak() {
  const dates = new Set();
  state.library.forEach(item => {
    (Array.isArray(item.progressDates) ? item.progressDates : []).forEach(value => { if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(value))) dates.add(String(value)); });
    (Array.isArray(item.progressLog) ? item.progressLog : []).forEach(entry => { const value = String(entry?.date || "").slice(0,10); if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) dates.add(value); });
    [item.updated_at,item.libraryEntry?.updated_at].forEach(value => { const day = String(value || "").slice(0,10); if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day)) dates.add(day); });
  });
  const now = new Date(); const cursor = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
  const key = date => date.toISOString().slice(0,10);
  if (!dates.has(key(cursor))) cursor.setUTCDate(cursor.getUTCDate()-1);
  let streak = 0; while (dates.has(key(cursor))) { streak++; cursor.setUTCDate(cursor.getUTCDate()-1); }
  return streak;
}
function progressLevel(percent) { return percent >= 100 ? "complete" : percent >= 75 ? "gold" : percent >= 50 ? "coral" : percent >= 25 ? "amber" : "slate"; }
function libraryView() {
  if (!window.AVSync?.state?.user) {
    return '<section class="av-profile-panel av-profile-guest"><div class="av-library-guest-intro"><h1>Your collection starts with you.</h1><p>Keep anime and manga progress together, from the first episode to the final chapter.</p><button class="button button-primary" type="button" data-auth-open>Open your library</button><small>Browse freely. Your personal collection stays private until you sign in.</small></div><div class="av-guest-library-preview" aria-label="A preview of your library"><article class="av-library-preview-main"><h2>Every story has its place.</h2><p>Pick up where you left off, keep finished favorites close, and save what you want to read next.</p><div class="av-library-preview-rows"><div><strong>Watching</strong><small>Continue episode progress</small></div><div><strong>Completed</strong><small>Keep your finished stories</small></div><div><strong>Plan to watch</strong><small>Save what comes next</small></div></div></article><aside class="av-library-preview-aside"><div><strong>Anime + manga</strong><p>One collection for everything you follow.</p></div><div><strong>Progress that stays in sync</strong><p>Episodes, chapters and volumes in one place.</p></div><div><strong>Your own ratings</strong><p>See how your taste changes over time.</p></div></aside></div></section>';
  }
  const animeItems = state.library.filter((item) => !isManga(item));
  const mangaItems = state.library.filter(isManga);
  const activeMedia = state.libraryMediaType === "manga" ? mangaItems : animeItems;
  const filters = state.libraryMediaType === "manga" ? ["all", "plan to read", "reading", "on hold", "completed", "dropped"] : ["all", "plan to watch", "watching", "on hold", "completed", "dropped"];
  const filtered = state.libraryFilter === "all" ? activeMedia : activeMedia.filter(entry => entry.libraryStatus === state.libraryFilter);
  const count = status => activeMedia.filter(entry => entry.libraryStatus === status).length;
  const countAll = status => state.library.filter(entry => entry.libraryStatus === status).length;
  const streak = libraryStreak();
  const progressFor = (items, manga) => {
    const current = items.reduce((sum, item) => sum + Math.max(0, Number(manga ? item.chaptersRead : item.episodesWatched) || 0), 0);
    const total = items.reduce((sum, item) => sum + Math.max(0, Number(manga ? item.chapters : item.episodes) || 0), 0);
    return { current, total, percent: total ? Math.min(100, Math.round(current / total * 100)) : 0 };
  };
  const animeProgress = progressFor(animeItems, false);
  const mangaProgress = progressFor(mangaItems, true);
  const rated = state.library.map((item) => Number(item.libraryEntry?.score ?? item.score)).filter((score) => Number.isFinite(score) && score > 0);
  const average = rated.length ? (rated.reduce((sum, score) => sum + score, 0) / rated.length).toFixed(1) : "—";
  const statusStats = [
    ["In progress", countAll("watching") + countAll("reading"), "Watching and reading"],
    ["Completed", countAll("completed"), "Finished stories"],
    ["Planning", countAll("plan to watch") + countAll("plan to read"), "Up next"],
    ["On hold", countAll("on hold"), "Paused"],
  ];
  const tabs = `<div class="library-tabs" data-glide-group role="group" aria-label="Filter library by status">${filters.map((filter) => `<button type="button" class="${state.libraryFilter === filter ? "active" : ""}" data-glide-pill aria-pressed="${state.libraryFilter === filter}" data-library-filter="${escapeHtml(filter)}">${filter.replace(/\b\w/g, (c) => c.toUpperCase())} <span>(${filter === "all" ? activeMedia.length : count(filter)})</span></button>`).join("")}</div>`;
  const mediaSwitcher = `<div class="av-library-toolbar"><div class="av-library-media-switch" role="group" aria-label="Choose library media"><button type="button" data-library-type="anime" aria-pressed="${state.libraryMediaType === "anime"}" class="${state.libraryMediaType === "anime" ? "is-active" : ""}">Anime <span>${animeItems.length}</span></button><button type="button" data-library-type="manga" aria-pressed="${state.libraryMediaType === "manga"}" class="${state.libraryMediaType === "manga" ? "is-active" : ""}">Manga <span>${mangaItems.length}</span></button></div><span class="av-library-entry-count" aria-live="polite">${filtered.length} ${filtered.length === 1 ? "entry" : "entries"}</span>${streak ? `<span class="av-watch-streak" title="Consecutive days with library progress">🔥 ${streak}-day streak</span>` : ""}</div>`;
  const progressCard = (label, progress, unit) => `<div class="library-progress-card"><div class="library-progress-card-top"><span>${label}</span><strong>${progress.percent}%</strong></div><div class="library-overview-track" data-progress-level="${progressLevel(progress.percent)}" role="progressbar" aria-label="${label} tracked progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress.percent}"><i style="width:${progress.percent}%"></i></div><small>${progress.current.toLocaleString()} ${unit} tracked${progress.total ? ` of ${progress.total.toLocaleString()}` : ""}</small></div>`;
  const overview = `<section class="library-overview" aria-label="Library overview">
    <div class="library-overview-heading"><div><h2>Your journey so far</h2><p>A live snapshot of the stories you’re following.</p></div><div class="library-overview-actions"><span class="library-average"><strong>${average}</strong><small>AVG. SCORE</small></span><button type="button" class="button button-secondary button-small" data-action="export-library"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></svg> Backup library</button><button type="button" class="button button-secondary button-small" data-action="import-mal-xml">Import MAL XML</button></div></div>
    <div class="library-stat-grid">${statusStats.map(([label, value, hint]) => `<div class="library-stat"><span>${label}</span><strong>${value}</strong><small>${hint}</small></div>`).join("")}<div class="library-stat"><span>Total titles</span><strong>${state.library.length}</strong><small>${animeItems.length} anime · ${mangaItems.length} manga</small></div></div>
    <div class="library-progress-overview">${progressCard("Anime progress", animeProgress, "episodes")}${progressCard("Manga progress", mangaProgress, "chapters")}</div>
  </section>`;
  return `<div class="page-intro"><div><h1>Your library.</h1><p>A home for everything you want to watch, are watching, or can’t stop thinking about.</p></div><button class="button button-secondary button-small" data-route="discover">${icon("plus")} Find something new</button></div>
    ${overview}
    ${mediaSwitcher}
    ${tabs}
    ${filtered.length ? `<div class="catalog-grid">${cards(filtered, { library: true })}</div>` : emptyState(state.library.length ? "Nothing in this shelf yet" : "Your story starts with a save", state.library.length ? "Move a title here from its details, or explore something new." : "Save the anime and manga that catch your eye and they’ll find a place here.", "discover", "Explore the catalog")}`;
}
function communityView() {
  return `<div class="page-intro"><div><h1>Stories are better shared.</h1><p>Meet fans, discover collections and keep the conversation going.</p></div></div>
    <section class="community-preview-layout" aria-label="Social features">
      <article class="community-preview-primary"><span class="community-preview-label">YOUR CIRCLE</span><h2>Find people who love the same stories.</h2><p>Search by username, send a friend request and build a circle around the anime and manga you enjoy.</p><button class="button button-primary" type="button" data-route="friends">Find your people</button></article>
      <aside class="community-preview-details"><div><strong>Shared collections</strong><p>Browse friends’ anime and manga shelves for your next watch.</p></div><div><strong>Private conversations</strong><p>Chat with people after they accept your friend request.</p></div><div><strong>Community rooms</strong><p>Public discussions are still being prepared.</p></div></aside>
    </section>`;
}

async function loadMoreLeaderboard() {
  const type = state.leaderboardType === "manga" ? "manga" : "anime";
  if (state.leaderboardLoadingMore) return;
  state.leaderboardLoadingMore = true;
  render();
  const nextPage = (state.leaderboardPages[type] || 1) + 1;
  try {
    const incoming = await fetchJSON(`/top/${type}?limit=20&page=${nextPage}`);
    if (!Array.isArray(incoming) || !incoming.length) {
      toast("No more ranked titles were returned by the catalog.");
    } else {
      const key = type === "manga" ? "topMangaRated" : "topRated";
      state[key] = uniqueItems([...(state[key] || []), ...incoming]);
      state.leaderboardPages[type] = nextPage;
      toast(`Loaded ${incoming.length} more ranked ${type} titles.`);
    }
  } catch (error) {
    toast(error.message || "Could not load more rankings.");
  } finally {
    state.leaderboardLoadingMore = false;
    render();
  }
}

function leaderboardView() {
  const manga = state.leaderboardType === "manga";
  const source = safeCatalog(manga ? (state.topMangaRated.length ? state.topMangaRated : state.manga) : state.topRated);
  const ranked = [...source].filter(item => Number(item.score) > 0 && Number.isInteger(Number(sourceId(item))) && Number(sourceId(item)) > 0 && titleOf(item).trim()).sort((a,b) => Number(b.score) - Number(a.score)).slice(0,20);
  const rows = ranked.slice(3).map((item,index) => {
    const rank = index + 4;
    const resource = manga ? "manga" : "anime";
    const href = titlePath(resource, sourceId(item), titleOf(item));
    const title = titleOf(item);
    return `<a class="rank-row rank-row-premium" href="${escapeHtml(href)}" aria-label="Open ${escapeHtml(title)} details">
      <div class="rank-number rank-position rank-position-${rank}">${String(rank).padStart(2,"0")}</div>
      <div class="rank-poster">${animeImage(item, "medium") ? `<img ${index < 7 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} src="${escapeHtml(animeImage(item, "medium"))}" alt="${escapeHtml(title)} poster" decoding="async">` : ""}</div>
      <div class="rank-copy"><div class="rank-title">${escapeHtml(title)}</div><div class="rank-meta"><span class="rank-kind">${escapeHtml(item.type || (manga ? "Manga" : "Anime"))}</span>${(item.year || item.published?.prop?.from?.year) ? `<span class="rank-year">${escapeHtml(item.year || item.published?.prop?.from?.year)}</span>` : ""}</div></div>
      <div class="rank-score"><strong>${Number(item.score).toFixed(2)}</strong><small>/ 10</small></div>
      
    </a>`;
  }).join("");
  const podium = ranked.slice(0,3).map((item,index) => `<a class="leaderboard-podium-card podium-${index+1}" href="${escapeHtml(titlePath(manga ? "manga" : "anime",sourceId(item),titleOf(item)))}" aria-label="Rank ${index+1}: ${escapeHtml(titleOf(item))}"><span class="podium-rank">#${index+1}</span><span class="podium-poster">${animeImage(item,"large") ? `<img loading="eager" src="${escapeHtml(animeImage(item,"large"))}" alt="${escapeHtml(titleOf(item))} poster">` : ""}</span><strong>${escapeHtml(titleOf(item))}</strong><span class="podium-score">★ ${Number(item.score).toFixed(2)}</span></a>`).join("");
  const empty = state.catalogFailed ? emptyState("Rankings need a live catalog","Source scores aren’t included in the offline title index.") : emptyState("Rankings are unavailable","The catalog hasn’t supplied scores for these titles yet.");
  return `<div class="page-intro leaderboard-intro"><div><h1>The highest-rated stories.</h1><p>See what fans rate highest, then find your next favorite.</p></div></div>
    <div class="leaderboard-switch ${manga ? "is-manga" : ""}" data-glide-group role="group" aria-label="Leaderboard category"><button type="button" data-glide-pill data-leaderboard-type="anime" class="${!manga?"active":""}" aria-pressed="${!manga}">Anime <span>${state.catalogReady ? state.topRated.length : "—"}</span></button><button type="button" data-glide-pill data-leaderboard-type="manga" class="${manga?"active":""}" aria-pressed="${manga}">Manga <span>${state.catalogReady ? ranked.length : "—"}</span></button></div>
    
    ${state.catalogReady && ranked.length ? `<div class="leaderboard-podium" aria-label="Top three titles">${podium}</div>` : ""}<div class="rank-list">${state.catalogReady ? rows || (ranked.length ? "" : empty) : leaderboardSkeletonRows(8)}</div>${state.catalogReady && source.length >= (state.leaderboardPages[manga ? "manga" : "anime"] || 1) * 18 ? `<button type="button" class="button button-secondary button-small" data-action="load-more-leaderboard" ${state.leaderboardLoadingMore ? "disabled" : ""}>${state.leaderboardLoadingMore ? "Loading…" : "Load more rankings"}</button>` : ""}`;
}

function profileView() {
  if (!window.AVSync?.state?.user) {
    return '<section class="av-profile-panel av-profile-guest"><span class="av-panel-kicker">YOUR ANIMEVERSE</span><h1>Your story deserves a profile.</h1><p>Sign in to build a collection that feels like you, rate your favorites, and compare your taste with friends.</p><div class="av-guest-feature-preview"><span>Personal anime &amp; manga library</span><span>Ratings, moods &amp; Taste DNA</span><span>Shareable profile and friend discovery</span></div><button class="button button-primary" type="button" data-auth-open>Sign in to get started</button><small>Your collection stays yours. You choose what to share.</small></section>';
  }
  const name = readStorage("animeverse-name", "Anime fan");
  const watching = state.library.filter((item) => item.libraryStatus === "watching").length;
  return `<div class="page-intro"><div><div class="eyebrow"><span class="eyebrow-dot"></span> YOUR SPACE IN THE VERSE</div><h1>A little more you.</h1><p>Keep your profile feeling like home.</p></div><button class="button button-secondary button-small" data-route="settings">${icon("settings")} Edit profile</button></div>
    <div class="profile-cover"></div><div class="profile-summary"><div class="profile-avatar">${escapeHtml(name.charAt(0).toUpperCase() || "A")}</div><div><h2>${escapeHtml(name)}</h2><p>Finding good stories, one episode at a time.</p></div></div>
    <div class="profile-stats"><div class="profile-stat"><strong>${state.library.length}</strong><span>In your library</span></div><div class="profile-stat"><strong>${watching}</strong><span>Currently watching</span></div><div class="profile-stat"><strong>${state.selectedGenres.size}</strong><span>Favorite genres</span></div></div>
    <section class="section-block"><div class="section-heading"><div><h2>Your collection, at a glance</h2><p>Everything you’ve saved in one place.</p></div><button class="section-link" data-route="library">Open library ${icon("arrow")}</button></div>${state.library.length ? `<div class="card-row">${cards(state.library.slice(0, 6))}</div>` : emptyState("A collection in the making", "Save titles you want to remember.", "discover", "Explore anime")}</section>`;
}

function settingsView() {
  const name = readStorage("animeverse-name", "Anime fan");
  const signedInUser = !!window.AVSync?.state?.user;
  const introEnabled = readStorage("animeverse-intro", true);
  const hideEcchi = readStorage("animeverse-hide-ecchi", false);
  const reducedMotion = readStorage("animeverse-reduced-motion", false);
  const compact = readStorage("animeverse-compact", false);
  const theme = readStorage("animeverse-theme", "dark") === "light" ? "light" : "dark";
  const accent = readStorage("animeverse-accent", "crimson");
  const accents = [["crimson","#FF4757","Crimson"],["violet","#A78BFA","Violet"],["ocean","#38BDF8","Ocean"],["emerald","#34D399","Emerald"],["amber","#FBBF24","Amber"]];
  const visibleLibrary = signedInUser ? state.library : [];
  const totalAnime = visibleLibrary.filter(item => !isManga(item)).length;
  const totalManga = visibleLibrary.filter(isManga).length;
  return `
    <div class="settings-hero">
      
      <div class="settings-hero-copy"><h1>Make it feel like yours.</h1><p>Choose how ANIMEVERSE looks, moves and keeps your data.</p></div>
      
      <div class="settings-hero-foot"><span>PERSONAL SETTINGS</span></div>
    </div>
    <div class="settings-dashboard">
      <aside class="settings-rail" aria-label="Settings sections">
        <button type="button" data-settings-scroll="settings-profile">Profile</button>
        <button type="button" data-settings-scroll="settings-appearance">Appearance</button>
        <button type="button" data-settings-scroll="settings-experience">Experience</button>
        <button type="button" data-settings-scroll="settings-data">Data &amp; privacy</button>
        <button type="button" data-settings-scroll="settings-account">Account</button>
      </aside>
      <div class="settings-main">
        <section class="settings-panel" id="settings-profile">
          <div class="settings-panel-heading"><div><h2>Your profile</h2><p>Choose what people see on your profile.</p></div><span class="settings-panel-icon">${icon("user")}</span></div>
          <div class="settings-profile-card"><div class="settings-profile-avatar" id="settings-avatar">${escapeHtml((name || "A").charAt(0).toUpperCase())}</div><div class="settings-profile-copy"><strong>${escapeHtml(name)}</strong><span>ANIMEVERSE MEMBER</span></div><span class="settings-local-pill">LOCAL PROFILE</span></div>
          <label class="settings-field"><span><strong>Display name</strong><small>Personalize the name shown in your app header on this device.</small></span><input class="text-input" id="display-name" maxlength="24" value="${escapeHtml(name)}" aria-label="Display name" placeholder="Your display name"></label>
        </section>
        <section class="settings-panel" id="settings-appearance">
          <div class="settings-panel-heading"><div><h2>Appearance</h2><p>Give your interface the right atmosphere.</p></div><span class="settings-panel-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.8 1.8 0 0 1 1.3-3.1H18a3 3 0 0 0 3-3c0-4.7-4-8.5-9-8.5Z"/><path d="M7.5 11h.01M10 7.5h.01M15 7.5h.01M17 11h.01"/></svg></span></div>
          <div class="settings-setting-block"><div class="settings-setting-title"><strong>Color theme</strong><small>Choose the mood for your next session.</small></div><div class="settings-theme-options" role="group" aria-label="Color theme">
            <button type="button" class="settings-theme-option ${theme === "dark" ? "active" : ""}" data-setting-theme="dark" aria-pressed="${theme === "dark"}"><span class="settings-theme-preview theme-preview-dark"><i></i><i></i><i></i></span><strong>Midnight</strong><small>Dark mode</small></button>
            <button type="button" class="settings-theme-option ${theme === "light" ? "active" : ""}" data-setting-theme="light" aria-pressed="${theme === "light"}"><span class="settings-theme-preview theme-preview-light"><i></i><i></i><i></i></span><strong>Daylight</strong><small>Light mode</small></button>
          </div></div>
          <div class="settings-setting-block"><div class="settings-setting-title"><strong>Accent color</strong><small>Pick the highlight color used across controls.</small></div><div class="settings-accent-options" role="group" aria-label="Accent color">
            ${accents.map(([key,color,label]) => `<button type="button" class="settings-accent-swatch ${accent === key ? "active" : ""}" data-setting-accent="${key}" style="--swatch:${color}" aria-label="${label}" aria-pressed="${accent === key}" title="${label}"><span></span><small>${label}</small></button>`).join("")}
          </div></div>
        </section>
        <section class="settings-panel" id="settings-experience">
          <div class="settings-panel-heading"><div><h2>Experience</h2><p>Small details that make the app feel right.</p></div><span class="settings-panel-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/></svg></span></div>
          <div class="settings-preference-list">
            <div class="settings-preference"><div class="settings-preference-icon">${icon("play")}</div><div class="settings-preference-copy"><strong>Cinematic intro</strong><small>Show the ANIMEVERSE reveal on the home page once per session.</small></div><button class="toggle" type="button" role="switch" aria-checked="${introEnabled}" data-setting="intro" aria-label="Cinematic intro"></button></div>
            <div class="settings-preference"><div class="settings-preference-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5 0 8.5 4.5 9 7-.2 1-1 2.2-2.2 3.4M6.2 6.2C3.9 7.7 2.3 10 2 12c.5 2.5 4 7 10 7 1 0 1.9-.2 2.8-.5"/></svg></div><div class="settings-preference-copy"><strong>Hide ecchi titles</strong><small>Optional filter. Mainstream anime stays visible by default.</small></div><button class="toggle" type="button" role="switch" aria-checked="${hideEcchi}" data-setting="hide-ecchi" aria-label="Hide ecchi titles"></button></div>
            <div class="settings-preference"><div class="settings-preference-icon">${icon("grid")}</div><div class="settings-preference-copy"><strong>Compact layout</strong><small>Fit more titles and information on screen.</small></div><button class="toggle" type="button" role="switch" aria-checked="${compact}" data-setting="compact" aria-label="Compact layout"></button></div>
            <div class="settings-preference"><div class="settings-preference-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.5" r="2"/><path d="M5 9h14M12 7v7m0 0-5 7m5-7 5 7"/></svg></div><div class="settings-preference-copy"><strong>Reduce motion</strong><small>Limit animated transitions and movement.</small></div><button class="toggle" type="button" role="switch" aria-checked="${reducedMotion}" data-setting="reduced-motion" aria-label="Reduce motion"></button></div>
          </div>
          <div class="settings-install-card"><div class="settings-install-art"><span>AV</span><i></i><i></i><i></i></div><div class="settings-install-copy"><strong>ANIMEVERSE on your home screen</strong><small>Install ANIMEVERSE on your home screen for a clean, app-like experience.</small></div><button class="button button-secondary button-small" type="button" data-action="install-app">${state.installAvailable ? "Install app" : "How to install"}</button></div>
        </section>
        <section class="settings-panel" id="settings-data">
          <div class="settings-panel-heading"><div><h2>Data & privacy</h2><p>Your saved titles stay yours. Keep a backup or move your data.</p></div><span class="settings-panel-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/></svg></span></div>
          <div class="settings-data-summary"><div><strong>${visibleLibrary.length}</strong><span>${visibleLibrary.length === 1 ? "Saved title" : "Saved titles"}</span></div><div><strong>${totalAnime}</strong><span>Anime</span></div><div><strong>${totalManga}</strong><span>Manga</span></div></div>
          <div class="settings-data-actions"><button class="settings-data-action" type="button" data-action="export-library"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/></svg></span><strong>Export backup</strong><small>Download your library and ratings as JSON.</small></button><label class="settings-data-action" for="settings-import-file"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V9m-5 5 5-5 5 5M4 7V4h16v3"/></svg></span><strong>Import backup</strong><small>Restore an ANIMEVERSE JSON backup.</small><input id="settings-import-file" type="file" accept="application/json,.json" hidden></label></div>
          <div class="settings-inline-note"><span>${icon("check")}</span><p>Backups are created in your browser. Never share a backup file publicly; it may contain personal library data.</p></div>
          <div class="settings-danger-action"><div><strong>Clear this device's library</strong><small>Remove saved anime and manga from this browser.</small></div><button class="button button-danger button-small" type="button" data-action="clear-library" data-hold-delete title="Hold to clear this device library">Clear library</button></div>
        </section>
        <section class="settings-panel" id="settings-account">
          <div class="settings-panel-heading"><div><h2>Account</h2><p>Manage your sign-in and connected account.</p></div><span class="settings-panel-icon">${icon("lock")}</span></div>
          ${signedInUser ? `<div class="settings-preference"><div class="settings-preference-icon">${icon("arrow")}</div><div class="settings-preference-copy"><strong>Sign out</strong><small>Sign out of this device. Your account stays intact.</small></div><button class="button button-secondary button-small" type="button" data-auth-signout>Sign out</button></div><div class="settings-danger-action settings-account-delete"><div><strong>Delete account</strong><small>Permanently remove your account and cloud profile. This cannot be undone.</small></div><button class="button button-danger button-small" type="button" data-action="delete-account">Delete account</button></div>` : `<div class="settings-inline-note"><span>${icon("user")}</span><p>You’re exploring as a guest. <button type="button" class="settings-signin-link" data-auth-open>Sign in or create an account</button> to manage account security and cloud data.</p></div>`}
        </section>
        <div class="settings-footer"><span>ANIMEVERSE · CTRL/⌘ K SEARCH · / QUICK SEARCH · ESC CLOSE</span><button type="button" data-action="reset-preferences">Reset preferences</button></div>
      </div>
    </div>`;
}

function render(force = false) {
  const content = document.querySelector("#page-content");
  if (!content) return;
  const active = document.activeElement;
  if (!force && active && content.contains(active) && active.matches("input, textarea, select")) { renderPending = true; return; }
  renderPending = false;
  const views = {
    home: homeView,
    discover: discoverView,
    "anime-manga": catalogView,
    recommendations: recommendationsView,
    library: libraryView,
    "custom-lists": () => window.AVLists?.view() || `<section class="av-lists-page">Loading your lists…</section>`,
    community: communityView,
    friends: () => window.AVFriends?.view() || (!window.AVSync?.state?.user ? `<section class="av-friends-page av-friends-guest"><div class="av-friends-section-head"><div><span class="av-friends-kicker">THE ANIMEVERSE COMMUNITY</span><h2>Find your corner of the fandom.</h2><p>Sign in to find friends, share collections and chat about anime.</p><button class="button button-primary" type="button" data-auth-open>Sign in to connect</button></div></div></section>` : `<section class="av-friends-page av-friends-loading" aria-label="Loading friends"><div class="av-friends-section-head"><div><span class="av-friends-kicker">YOUR PEOPLE</span><h2>Gathering your circle…</h2><p>Getting your friends and invitations ready.</p></div></div><div class="av-friends-skeleton-grid">${Array.from({length:4},()=>`<article class="av-friend-card av-friend-skeleton"><span></span><i></i><i></i><b></b></article>`).join("")}</div></section>`),
    leaderboards: leaderboardView,
    profile: () => window.profileView?.() || profileView(),
    settings: settingsView,
    "anime-detail": detailPageView,
    "character-detail": characterPageView,
  };
  content.innerHTML = (views[state.route] || homeView)();
  const globalFooter = document.querySelector("#global-site-footer");
  if (globalFooter) globalFooter.hidden = state.route === "home";
  if (state._lastRenderedRoute !== state.route) {
    state._lastRenderedRoute = state.route;
    content.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
  }
  const breadcrumb = document.querySelector(".breadcrumb");
  const currentSection = document.querySelector("#current-section");
  const socialProfile = state.route === "friends" ? window.AVFriends?.getProfile?.() : null;
  const socialUsername = socialProfile?.profile?.username || socialProfile?.username || "";
  const nestedTitle = state.route === "anime-detail" ? titleOf(state.detail || {}) : state.route === "character-detail" ? (state.character?.name || "Character") : socialUsername ? "@" + socialUsername : "";
  const routeLabel = PAGE_NAMES[state.route] || (state.route === "character-detail" ? "Character" : "Title details");
  if (currentSection) currentSection.textContent = nestedTitle || routeLabel;
  breadcrumb?.classList.toggle("is-home", state.route === "home");
  breadcrumb?.classList.toggle("has-parent", !!nestedTitle);
  if (breadcrumb) { let parent = breadcrumb.querySelector("[data-breadcrumb-parent]"); if (nestedTitle && !parent) { parent = document.createElement("span"); parent.dataset.breadcrumbParent = ""; parent.className = "breadcrumb-parent"; breadcrumb.prepend(parent); } if (parent) { parent.hidden = !nestedTitle; parent.textContent = nestedTitle ? (socialUsername ? "Socials" : state.route === "character-detail" ? "Discover / Characters" : PAGE_NAMES[state.detailSourceRoute] || "Discover") : ""; } }
  document.querySelectorAll("[data-route]").forEach((element) => {
    const active = element.dataset.route === state.route;
    element.classList.toggle("active", active);
    if (element.matches("a")) {
      if (active) element.setAttribute("aria-current", "page");
      else element.removeAttribute("aria-current");
    }
  });
  const visibleLibraryCount = window.AVSync?.state?.user ? state.library.length : 0;
  document.querySelector("#library-count").textContent = String(visibleLibraryCount);
  document.querySelector("#mobile-library-dot").textContent = state.library.length ? "" : "";
  document.querySelector(".mobile-more-toggle")?.classList.toggle("active", ["community", "leaderboards", "settings"].includes(state.route));
  const authResolved = window.AVSync?.state?.authResolved === true;
  const signedInUser = window.AVSync?.state?.user || null;
  const name = window.AVSync?.profile?.display_name || readStorage("animeverse-name", "Anime fan");
  const signInButton = document.querySelector("#top-signin");
  const profileButton = document.querySelector("#top-profile-button");
  const authSkeleton = document.querySelector("#top-auth-skeleton");
  if (signInButton) signInButton.hidden = !authResolved || !!signedInUser;
  if (profileButton) profileButton.hidden = !authResolved || !signedInUser;
  if (authSkeleton) authSkeleton.hidden = authResolved;
  const activeTheme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    const nextLabel = activeTheme === "dark" ? "Light mode" : "Dark mode";
    button.setAttribute("aria-label", "Switch to " + nextLabel.toLowerCase());
    const label = button.querySelector("[data-theme-label]");
    if (label) label.textContent = nextLabel;
    const glyph = button.querySelector(".theme-glyph");
    if (glyph) glyph.innerHTML = activeTheme === "dark"
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>'
      : '<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z"/>';
  });
  const topName = document.querySelector("#top-name");
  const topAvatar = document.querySelector("#top-avatar");
  if (topName) topName.textContent = name;
  if (topAvatar) topAvatar.textContent = name.charAt(0).toUpperCase() || "A";
  if (state.route === "home" && state.catalogReady) {
    const featuredItems = featuredPool();
    setHero(featuredItems[state.featuredIndex % featuredItems.length] || featuredItems[0] || fallbackCatalog[0]);
  }
}

async function fetchJSON(path, options = {}) {
  const cacheKey = `animeverse-api:v4:${path}`;
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(cacheKey) || "null"); }
  catch { try { cached = JSON.parse(sessionStorage.getItem(`animeverse-api:v3:${path}`) || "null"); } catch {} }
  const onUpdate = typeof options.onUpdate === "function" ? options.onUpdate : null;
  if (onUpdate) {
    const callbacks = catalogRefreshCallbacks.get(cacheKey) || new Set();
    callbacks.add(onUpdate);
    catalogRefreshCallbacks.set(cacheKey, callbacks);
  }
  const store = data => {
    const entry = { savedAt:Date.now(), data };
    try { localStorage.setItem(cacheKey, JSON.stringify(entry)); } catch {}
    try { sessionStorage.setItem(cacheKey, JSON.stringify(entry)); } catch {}
  };
  const requestFrom = async (base, attempt = 0) => {
    const waitForSlot = Math.max(0, REQUEST_GAP - (Date.now() - state.apiLastRequest));
    if (waitForSlot) await wait(waitForSlot);
    state.apiLastRequest = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    let response;
    try {
      response = await fetch(`${base}${path}`, { headers:{ Accept:"application/json" }, signal:controller.signal });
    } catch (error) {
      if (error.name === "AbortError") throw new Error("The catalog request timed out.");
      throw error;
    } finally { clearTimeout(timeoutId); }
    if (response.status === 429 && attempt < 2) {
      const retryHeader = Number(response.headers.get("Retry-After"));
      if (retryHeader > 10) throw Object.assign(new Error("Catalog rate limit exceeded."), { status:429 });
      await wait((retryHeader || (2 ** (attempt + 1))) * 1000);
      return requestFrom(base, attempt + 1);
    }
    if (!response.ok) throw Object.assign(new Error(`Catalog request failed (${response.status})`), { status:response.status });
    const payload = await response.json();
    return payload.data ?? [];
  };
  const startRequest = () => {
    if (catalogInflight.has(cacheKey)) return catalogInflight.get(cacheKey);
    const queued = state.apiQueue.then(async () => {
      let data;
      try { data = await requestFrom(API); }
      catch (primaryError) {
        const retryable = !primaryError.status || [404, 429].includes(primaryError.status) || primaryError.status >= 500;
        if (!retryable || !API_FALLBACKS.length) throw primaryError;
        let fallbackError = primaryError;
        for (const fallback of API_FALLBACKS) {
          try { data = await requestFrom(fallback); break; }
          catch (error) { fallbackError = error; }
        }
        if (data === undefined) throw fallbackError;
      }
      return data;
    });
    state.apiQueue = queued.catch(() => {});
    const tracked = queued.then(data => {
      store(data);
      const callbacks = catalogRefreshCallbacks.get(cacheKey);
      if (callbacks) callbacks.forEach(callback => { try { callback(data); } catch (error) { console.warn("Catalog refresh callback failed:", error); } });
      return data;
    }).finally(() => {
      catalogInflight.delete(cacheKey);
      catalogRefreshCallbacks.delete(cacheKey);
    });
    catalogInflight.set(cacheKey, tracked);
    return tracked;
  };
  if (cached && Array.isArray(cached.data)) {
    const age = Math.max(0, Date.now() - Number(cached.savedAt || 0));
    if (age < CACHE_TTL) return cached.data;
    if (age < CACHE_TTL * 12) {
      void startRequest().catch(error => console.warn("Background catalog refresh failed:", error.message));
      return cached.data;
    }
  }
  return startRequest();
}
window.AVFetchCatalog = fetchJSON;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadMoreCatalog() {
  const type = state.route === "anime-manga" ? state.catalogType : state.searchType;
  if (!["anime", "manga"].includes(type) || state.catalogLoadingMore) return;
  state.catalogLoadingMore = true;
  render();
  if (state.route === "discover" && state.searchQuery && state.searchResults) {
    const nextSearchPage = (state.searchPages[type] || 1) + 1;
    try {
      const incoming = await fetchJSON(`/${type}?q=${encodeURIComponent(state.searchQuery)}&order_by=members&sort=desc&limit=24&page=${nextSearchPage}&sfw=true`);
      if (!Array.isArray(incoming) || !incoming.length) {
        state.searchHasMore[type] = false;
        toast("No more search results were returned.");
      } else {
        state.searchResults[type] = type === "anime" ? rankAnimeSearch(uniqueItems([...(state.searchResults[type] || []), ...incoming]), state.searchQuery) : uniqueItems([...(state.searchResults[type] || []), ...incoming]);
        state.searchPages[type] = nextSearchPage;
        state.searchHasMore[type] = incoming.length >= 24;
        toast(`Loaded ${incoming.length} more ${type} results.`);
      }
    } catch (error) {
      state.searchHasMore[type] = false;
      toast(error.message || "Could not load more search results.");
    } finally {
      state.catalogLoadingMore = false;
      render();
    }
    return;
  }
  const nextPage = (state.catalogPages[type] || 1) + 1;
  const limit = type === "manga" ? 10 : 18;
  const path = `/top/${type}?filter=bypopularity&limit=${limit}&page=${nextPage}`;
  try {
    const incoming = await fetchJSON(path);
    if (!Array.isArray(incoming) || !incoming.length) {
      toast("No more titles were returned by the catalog.");
    } else {
      state[type] = uniqueItems([...(state[type] || []), ...incoming]);
      state.catalogPages[type] = nextPage;
      state.filteredResults = null;
      toast(`Loaded ${incoming.length} more ${type} titles.`);
    }
  } catch (error) {
    toast(error.message || "Could not load more titles.");
  } finally {
    state.catalogLoadingMore = false;
    render();
  }
}

async function loadCatalog() {
  const requests = [
    ["/top/anime?filter=bypopularity&limit=18", "anime"],
    ["/top/anime?limit=20", "topRated"],
    ["/top/anime?filter=airing&limit=10", "airing"],
    ["/anime?status=airing&order_by=members&sort=desc&limit=24&page=2", "airingExtra"],
    ["/anime?order_by=start_date&sort=desc&limit=24", "trending"],
    ["/seasons/now?limit=24", "seasonNow"],
    ["/top/anime?filter=bypopularity&limit=25&page=101", "hiddenGems"],
    ["/top/anime?filter=bypopularity&limit=25&page=102", "hiddenGemsExtra"],
    ["/anime?status=complete&order_by=end_date&sort=desc&limit=18", "completed"],
    ["/seasons/upcoming?limit=24", "upcoming"],
    ["/seasons/" + (new Date().getFullYear() + 1) + "?limit=24", "upcomingNextYear"],
    ["/top/manga?filter=bypopularity&limit=10", "manga"],
    ["/top/manga?limit=20", "topMangaRated"],
  ];
  let loaded = 0;
  let failed = 0;
  for (const [path, key] of requests) {
    try {
      let data;
      try { data = await fetchJSON(path, { onUpdate: refreshed => { state[key] = Array.isArray(refreshed) ? refreshed : []; render(); } }); }
      catch (primaryError) {
        if (key !== "upcomingNextYear") throw primaryError;
        const year = new Date().getFullYear() + 1;
        data = await fetchJSON("/anime?status=upcoming&start_date=" + year + "-01-01&end_date=" + year + "-12-31&order_by=popularity&sort=asc&limit=24");
      }
      if (key === "upcomingNextYear" && (!Array.isArray(data) || !data.length)) {
        const year = new Date().getFullYear() + 1;
        try {
          const fallback = await fetchJSON("/anime?status=upcoming&start_date=" + year + "-01-01&end_date=" + year + "-12-31&order_by=popularity&sort=asc&limit=24");
          if (Array.isArray(fallback) && fallback.length) data = fallback;
        } catch (fallbackError) { console.warn("Next-year fallback catalog unavailable:", fallbackError.message); }
      }
      state[key] = Array.isArray(data) ? data : [];
      if (key === "airing" && !state.airing.length) {
        for (const fallbackPath of ["/anime?status=airing&order_by=members&sort=desc&limit=24", "/seasons/now?limit=24"]) {
          try {
            const fallback = await fetchJSON(fallbackPath);
            const candidates = (Array.isArray(fallback) ? fallback : []).filter(item => !/finished|complete|upcoming|not yet aired|to be announced/i.test(String(item.status || "")));
            state.airing = uniqueItems([...state.airing, ...candidates]);
            if (state.airing.length) break;
          } catch (fallbackError) { console.warn("Currently-airing fallback unavailable:", fallbackError.message); }
        }
      }
      if (key === "upcomingNextYear" && state.upcomingNextYear.length < 6) {
        const year = new Date().getFullYear() + 1;
        try {
          const extra = await fetchJSON("/anime?status=upcoming&start_date=" + year + "-01-01&end_date=" + year + "-12-31&order_by=popularity&sort=asc&limit=24");
          state.upcomingNextYear = uniqueItems([...state.upcomingNextYear, ...(Array.isArray(extra) ? extra : [])]);
        } catch (extraError) { console.warn("Additional next-year titles unavailable:", extraError.message); }
      }
      loaded += 1;
    } catch (error) {
      failed += 1;
      console.warn("Catalog section " + key + " could not load:", error.message);
      if (key === "anime" && !state.anime.length) state.anime = fallbackCatalog;
      if (key === "topRated" && !state.topRated.length) state.topRated = fallbackCatalog;
      if (key === "airing" && !state.airing.length) state.airing = fallbackCatalog.filter((item) => item.status === "Currently Airing");
      if (key === "completed" && !state.completed.length) state.completed = fallbackCatalog.filter((item) => item.status === "Finished Airing");
      if (key === "manga" && !state.manga.length) state.manga = fallbackManga;
      if (key === "topMangaRated" && !state.topMangaRated.length) state.topMangaRated = state.manga.length ? state.manga : fallbackManga;
    }
    if (key === "anime" && !state.catalogReady) {
      // Release the Home hero as soon as its primary catalog request settles;
      // the remaining shelves continue hydrating in the background.
      state.catalogReady = true;
      state.catalogFailed = loaded === 0;
      state.homePicks = shuffleItems(newGenAnime(state.anime.length ? state.anime : fallbackCatalog)).slice(0, 8);
      const initialFeaturedPool = featuredPool();
      state.featuredIndex = initialFeaturedPool.length ? Math.floor(Math.random() * initialFeaturedPool.length) : 0;
    }
    render();
  }
  state.catalogFailed = loaded === 0;
  state.catalogReady = true;
  state.homePicks = shuffleItems(newGenAnime(state.anime.length ? state.anime : fallbackCatalog)).slice(0, 8);
  const featuredPoolForVisit = featuredPool();
  state.featuredIndex = featuredPoolForVisit.length ? Math.floor(Math.random() * featuredPoolForVisit.length) : 0;
  if (loaded > 0 && failed > 0) toast(failed + " catalog section" + (failed === 1 ? "" : "s") + " could not load. Showing available sections.");
  if (loaded === 0) {
    state.anime = state.anime.length ? state.anime : fallbackCatalog;
    state.topRated = state.topRated.length ? state.topRated : fallbackCatalog;
    state.manga = state.manga.length ? state.manga : fallbackManga;
    toast("Live catalog unavailable — showing cached titles.");
  }
  persistPublicCatalogSnapshot();
  render();
}

function setRoute(route) {
  if (!PAGE_NAMES[route] && !["anime-detail", "character-detail"].includes(route)) return;
  const previousRoute = state.route;
  if (["discover", "anime-manga"].includes(route) && previousRoute !== route) {
    state.filters = { genres: [], year: "", season: "", studio: "", format: "", status: "", score: "", episodes: "", author: "" };
    state.filteredResults = null;
    state.activeFilterToken += 1;
  }
  state.route = route;
  if (PAGE_NAMES[route]) updateRouteMetadata(route);
  window.dispatchEvent(new CustomEvent("animeverse:route", { detail:route }));
  if (route === "discover") state.catalogFilter = "popular";
  if (PAGE_NAMES[route] && location.pathname !== appRoutePath(route)) history.replaceState({ route }, "", appRoutePath(route));
  render();
  document.querySelector("#page-content").focus({ preventScroll: true });
  document.querySelector("#page-content").scrollTo({ top: 0, behavior: "smooth" });
  window.scrollTo({ top: 0, behavior: "instant" });
}

window.AVApp = {
  render: () => render(true),
  getRoute: () => state.route,
  toast,
  openTitle: (id, type = "anime") => openTitleId(id, type),
  getLibraryItems: () => state.library.map(item => ({ id:String(item.mal_id ?? item.id ?? ""), title:titleOf(item), type:isManga(item)?"manga":"anime", image:animeImage(item), progress:Number(isManga(item)?item.chaptersRead:item.episodesWatched)||0, total:Number(isManga(item)?item.chapters:item.episodes)||0 })),
  getTasteData: () => ({ library: state.library.map(item => ({ ...item })), ratings: readStorage("animeverse-ratings", {}) }),
  parseMalExport,
  filterRecommendationCandidates,
  recommendationFranchiseRoot
};

function findItem(key) {
  const searchItems = state.searchResults ? Object.values(state.searchResults).flatMap((items) => Array.isArray(items) ? items : []) : [];
  const recommendationItems = state.detailRelated.map((recommendation) => {
    const entry = recommendation.entry || recommendation;
    return { ...entry, title: entry.title || entry.name, type: isManga(state.detail || {}) ? "Manga" : "TV" };
  });
  return uniqueItems([...state.anime, ...state.topRated, ...state.airing, ...state.completed, ...state.upcoming, ...state.manga, ...state.library, ...state.recommendationItems, ...searchItems, ...recommendationItems, ...(state.detail ? [state.detail] : []), ...fallbackCatalog, ...fallbackManga])
    .find((item) => animeKey(item) === String(key));
}

function updateSaveButton(button, item) {
  if (!button || !item) return;
  const saved = isSaved(item);
  button.classList.toggle("is-saved", saved);
  const signedIn = !!window.AVSync?.state?.user;
  const label = signedIn ? (saved ? "In your library" : "Add to library") : "Sign in to save to your library";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.innerHTML = `${icon(saved ? "check" : "plus")} ${signedIn && saved ? "In your library" : "Add to library"}`;
}

const SAVED_TITLES_CACHE_KEY = new URL("/__animeverse_saved_titles__", location.origin).toString();

async function cacheSavedTitlesOffline() {
  if (!("caches" in window)) return;
  const cache = await caches.open("animeverse-saved-titles-v1");
  await cache.put(SAVED_TITLES_CACHE_KEY, new Response(JSON.stringify(state.library || []), { headers:{ "Content-Type":"application/json" } }));
}

async function restoreSavedTitlesOffline() {
  if (state.library.length || !("caches" in window)) return;
  const cache = await caches.open("animeverse-saved-titles-v1");
  const response = await cache.match(SAVED_TITLES_CACHE_KEY);
  if (!response) return;
  const saved = await response.json();
  if (Array.isArray(saved) && saved.length) {
    state.library = saved;
    saveStorage("animeverse-library", saved);
    render(true);
  }
}

function libraryRatingMarkup(value) {
  const current = Math.max(0,Math.min(10,Number(value)||0));
  const labels = ["Unrated","Appalling","Horrible","Very Bad","Bad","Average","Fine","Good","Very Good","Great","Masterpiece"];
  return '<div class="av-rating-picker" data-number-wheel="score" role="group" aria-label="Choose your rating">' +
    '<button type="button" class="av-rating-choice av-rating-unrated ' + (!current?'is-selected':'') + '" data-rating-choice="0" data-wheel-number="0" aria-pressed="' + (!current) + '">Unrated</button>' +
    Array.from({length:10},(_,i)=>i+1).map(n=>'<button type="button" class="av-rating-choice ' + (n===current?'is-selected':'') + '" data-rating-choice="' + n + '" data-wheel-number="' + n + '" aria-pressed="' + (n===current) + '"><strong>' + n + '</strong><small>' + labels[n] + '</small></button>').join("") +
    '</div><p class="av-rating-caption" data-rating-caption aria-live="polite">' + labels[current] + '</p><input type="hidden" name="score" value="' + (current||"") + '">';
}
function bindRatingPicker(form) {
  if (!form) return;
  const labels = ["Unrated","Appalling","Horrible","Very Bad","Bad","Average","Fine","Good","Very Good","Great","Masterpiece"];
  form.querySelectorAll("[data-rating-choice]").forEach(button => {
    button.addEventListener("click", () => {
      const value = Number(button.dataset.ratingChoice);
      form.elements.score.value = value ? String(value) : "";
      form.querySelectorAll("[data-rating-choice]").forEach(choice => {
        const active = Number(choice.dataset.ratingChoice) === value;
        choice.classList.toggle("is-selected", active);
        choice.setAttribute("aria-pressed", String(active));
      });
      const caption = form.querySelector("[data-rating-caption]");
      if (caption) caption.textContent = labels[value];
    });
  });
  form.querySelectorAll("[data-subscore-choice]").forEach(button => {
    button.addEventListener("click", () => {
      const group = button.closest("[data-subscore-picker]");
      const value = button.dataset.subscoreChoice;
      const hidden = group?.querySelector("input[type=hidden]");
      if (hidden) hidden.value = value;
      group?.querySelectorAll("[data-subscore-choice]").forEach(choice => {
        const active = choice.dataset.subscoreChoice === value;
        choice.classList.toggle("is-selected", active);
        choice.setAttribute("aria-pressed", String(active));
      });
    });
  });
}
function formatCatalogDate(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  const parsed = new Date(text);
  if (!Number.isFinite(parsed.getTime())) return text.split("T")[0];
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function libraryProgressPicker(name,value,max,label,suffix) {
  const known = Number.isFinite(Number(max)) && Number(max)>0;
  const limit = known ? Number(max) : 5000;
  const current = Math.max(0,Math.min(limit,Number(value)||0));
  if (name === "episodesWatched" && known) {
    const wheelMax = Math.min(limit, 200);
    const numbers = Array.from({length:wheelMax+1},(_,i)=>i);
    if (limit > wheelMax) numbers.push(limit);
    return '<div class="av-mal-field av-wheel-field"><div class="av-wheel-heading"><label for="av-' + name + '">' + label + '</label>' +
      '<div class="av-mal-stepper av-wheel-stepper"><button type="button" data-step="' + name + '" data-delta="-1" aria-label="Decrease ' + label + '">−</button>' +
      '<span class="av-mal-stepper-value"><input id="av-' + name + '" name="' + name + '" type="number" inputmode="numeric" min="0" max="' + limit + '" data-max="' + limit + '" step="1" value="' + current + '"><b>' + limit + '</b></span>' +
      '<button type="button" data-step="' + name + '" data-delta="1" aria-label="Increase ' + label + '">+</button></div></div>' +
      '<div class="av-number-wheel" data-number-wheel="' + name + '" role="group" aria-label="' + label + '">' +
      numbers.map(n=>'<button type="button" class="av-wheel-number ' + (n===current?'is-selected':'') + '" data-wheel-number="' + n + '" aria-pressed="' + (n===current) + '">' + n + '</button>').join("") +
      '</div><small>Choose 0–' + limit + ' ' + suffix + '</small></div>';
  }
  return '<div class="av-mal-field av-progress-picker"><label for="av-' + name + '">' + label + '</label>' +
    '<input id="av-' + name + '" name="' + name + '" class="av-progress-native" type="number" inputmode="numeric" min="0" ' + (known?'max="' + limit + '"':'max="5000"') + ' step="1" value="' + current + '" aria-label="' + label + '">' +
    '<small>' + (known ? 'of ' + limit + ' ' + suffix : 'Enter your ' + suffix + ' progress') + '</small></div>';
}

async function openLibraryEditor(sourceItem) {
  const requestId = ++libraryEditorRequestId;
  const key = animeKey(sourceItem);
  const resource = isManga(sourceItem) ? "manga" : "anime";
  let item = { ...sourceItem };
  const existing = state.library.find(entry => animeKey(entry) === key);
  const id = sourceId(item);
  const root = document.querySelector("#modal-root");
  const today = (() => { const now = new Date(); return [now.getFullYear(), String(now.getMonth()+1).padStart(2,"0"), String(now.getDate()).padStart(2,"0")].join("-"); })();
  root.innerHTML = '<div class="av-library-backdrop"><section class="av-library-editor av-library-loading" role="dialog" aria-modal="true"><div class="av-library-loader"></div><p>Loading title details…</p></section></div>';
  try {
    const full = await fetchJSON('/' + resource + '/' + encodeURIComponent(id) + '/full');
    if (full && Number(full.mal_id) === Number(id)) item = { ...item, ...full };
  } catch (error) {
    console.warn("Could not refresh library metadata:", error.message);
  }
  if (requestId !== libraryEditorRequestId || !root.querySelector(".av-library-backdrop")) return;

  const manga = resource === "manga";
  const totalEpisodes = !manga && Number.isFinite(Number(item.episodes)) && Number(item.episodes) > 0 ? Number(item.episodes) : null;
  const totalChapters = manga && Number.isFinite(Number(item.chapters)) && Number(item.chapters) > 0 ? Number(item.chapters) : null;
  const totalVolumes = manga && Number.isFinite(Number(item.volumes)) && Number(item.volumes) > 0 ? Number(item.volumes) : null;
  const legacyStatus = existing?.libraryStatus || "plan to watch";
  const statusMap = manga
    ? { "plan to watch":"plan_to_read", watching:"reading", reading:"reading", completed:"completed", "on hold":"on_hold", dropped:"dropped" }
    : { "plan to watch":"plan_to_watch", watching:"watching", completed:"completed", "on hold":"on_hold", dropped:"dropped" };
  const reverseStatus = manga
    ? { plan_to_read:"plan to read", reading:"reading", completed:"completed", on_hold:"on hold", dropped:"dropped" }
    : { plan_to_watch:"plan to watch", watching:"watching", completed:"completed", on_hold:"on hold", dropped:"dropped" };
  const currentStatus = existing?.libraryEntry?.status || statusMap[legacyStatus] || (manga ? "plan_to_read" : "plan_to_watch");
  const progress = manga
    ? Number(existing?.libraryEntry?.chapters_read ?? existing?.chaptersRead ?? 0)
    : Number(existing?.libraryEntry?.episodes_watched ?? existing?.episodesWatched ?? 0);
  const volumesRead = Number(existing?.libraryEntry?.volumes_read ?? existing?.volumesRead ?? 0);
  const ratingMap = readStorage("animeverse-ratings", {});
  const score = existing?.libraryEntry?.score ?? ratingMap[key] ?? null;
  const startDate = existing?.libraryEntry?.start_date ?? existing?.startDate ?? "";
  const endDate = existing?.libraryEntry?.end_date ?? existing?.finishDate ?? "";
  const maxProgress = manga ? totalChapters : totalEpisodes;
  const mediaStatusOptions = manga
    ? [["reading","Reading"],["completed","Completed"],["on_hold","On-Hold"],["dropped","Dropped"],["plan_to_read","Plan to Read"]]
    : [["watching","Watching"],["completed","Completed"],["on_hold","On-Hold"],["dropped","Dropped"],["plan_to_watch","Plan to Watch"]];
  const poster = animeImage(item);
  const cover = poster || "";
  const catalogReferenceDate = manga ? (item.published?.from || item.published?.prop?.from?.string || "") : (item.aired?.from || item.aired?.prop?.from?.string || "");
  const clamp = (value, max) => Math.max(0, Math.min(max || Number.MAX_SAFE_INTEGER, Number(value) || 0));
  const stepper = (name, label, value, max, suffix, optional = false) => {
    const maxAttr = max ? ' max="' + max + '"' : "";
    return '<div class="av-mal-field"><label for="av-' + name + '">' + label + '</label><div class="av-mal-stepper"><button type="button" data-step="' + name + '" data-delta="-1" aria-label="Decrease ' + label + '">−</button><span class="av-mal-stepper-value"><input id="av-' + name + '" name="' + name + '" type="number" inputmode="numeric" min="0" data-max="' + (max || "") + '"' + maxAttr + ' step="1" value="' + clamp(value,max) + '"' + (optional ? ' placeholder="—"' : "") + '><b>' + (max || "?") + '</b></span><button type="button" data-step="' + name + '" data-delta="1" aria-label="Increase ' + label + '">+</button></div><small>' + suffix + '</small></div>';
  };
  root.innerHTML = '<div class="av-library-backdrop" data-library-backdrop><section class="av-library-editor av-mal-editor" role="dialog" aria-modal="true" aria-labelledby="av-library-title">' +
    '<button class="modal-close" type="button" data-action="close-modal" aria-label="Close">' + icon("close") + '</button>' +
    '<header class="av-mal-heading"><div class="av-mal-poster">' + (cover ? '<img loading="lazy" decoding="async" src="' + escapeHtml(cover) + '" alt="' + escapeHtml(titleOf(item)) + ' cover">' : '<span class="av-mal-poster-placeholder" aria-hidden="true">' + escapeHtml(titleOf(item).trim().charAt(0).toUpperCase() || 'A') + '</span>') + '</div><div class="av-mal-title"><span class="av-mal-badge">' + (manga ? 'MANGA' : 'ANIME') + '</span><h2 id="av-library-title">' + escapeHtml(titleOf(item)) + '</h2><p>' + (existing ? 'Edit your library entry' : 'Add to your library') + '</p></div></header>' +
    '<form id="library-editor-form" data-library-key="' + escapeHtml(key) + '">' +
    '<div class="av-mal-status-wrap"><span class="av-mal-label">Your Status</span><div class="av-status-chips" data-glide-group>' + mediaStatusOptions.map(([value,label]) => '<button type="button" class="av-status-chip ' + (currentStatus === value ? 'is-active' : '') + '" data-glide-pill data-status-choice="' + value + '" aria-pressed="' + (currentStatus === value) + '">' + label + '</button>').join("") + '</div><select class="av-status-native" name="entryStatus" required aria-label="Library status">' + mediaStatusOptions.map(([value,label]) => '<option value="' + value + '"' + (currentStatus === value ? ' selected' : '') + '>' + label + '</option>').join("") + '</select></div>' +    '<div class="av-mal-score-wrap"><span class="av-mal-label">Your Score</span>' + libraryRatingMarkup(score ?? 0) + '</div>' +
    '<div class="av-mal-progress-grid">' +
    (manga
      ? stepper("chaptersRead","Chapters Read",progress,totalChapters,"chapters") + stepper("volumesRead","Volumes Read",volumesRead,totalVolumes,"volumes")
      : libraryProgressPicker("episodesWatched",progress,totalEpisodes,"Episodes Watched","episodes")) +
    '</div>' +
    '<div class="av-mal-date-grid">' +
    '<label class="av-mal-label">Start Date<div class="av-mal-date-row"><input class="text-input" type="date" name="startDate" value="' + escapeHtml(startDate) + '"><button type="button" data-today="startDate">Today</button></div></label>' +
    '<label class="av-mal-label">Finish Date<div class="av-mal-date-row"><input class="text-input" type="date" name="endDate" value="' + escapeHtml(endDate) + '"><button type="button" data-today="endDate">Today</button></div></label>' +
    '</div>' +
    '<p class="av-mal-note">' + (manga ? (totalChapters ? 'Catalog total: ' + totalChapters + ' chapters.' : 'Chapter total is not listed; enter your progress manually.') + ' ' + (totalVolumes ? 'Volume total: ' + totalVolumes + '.' : 'Volume total is unknown.') : (totalEpisodes ? 'Catalog total: ' + totalEpisodes + ' episodes.' : 'Episode total is not listed; enter your progress manually.')) + (catalogReferenceDate ? ' Catalog ' + (manga ? 'publishing' : 'airing') + ' reference: ' + escapeHtml(formatCatalogDate(catalogReferenceDate)) + '.' : '') + '</p>' +
    '<footer class="av-mal-actions">' + (existing ? '<button class="av-mal-remove" type="button" data-action="remove-library-entry" data-hold-delete title="Hold to remove this title">Remove from Library</button>' : '<span></span>') + '<div>' + '<button class="button button-secondary" type="button" data-action="close-modal">Cancel</button><button class="button button-primary" type="submit">Save to Library</button></div></footer>' +
    '</form></section></div>';

  const form = root.querySelector("#library-editor-form");
  const progressName = manga ? "chaptersRead" : "episodesWatched";
  const progressInput = form.elements[progressName];
  const volumeInput = manga ? form.elements.volumesRead : null;
  bindRatingPicker(form);
  const episodeWheel = form.querySelector('[data-number-wheel="episodesWatched"]');
  const setEpisodeProgress = (value, scroll = true) => {
    const next = clamp(value,totalEpisodes);
    progressInput.value = String(next);
    if (!episodeWheel) return;
    episodeWheel.querySelectorAll("[data-wheel-number]").forEach(button => {
      const active = Number(button.dataset.wheelNumber) === next;
      button.classList.toggle("is-selected",active);
      button.setAttribute("aria-pressed",String(active));
    });
    const readout = form.querySelector("[data-wheel-value]");
    if (readout) readout.textContent = String(next);
    const total = form.querySelector(".av-wheel-stepper b");
    if (total) total.textContent = String(totalEpisodes || "?");
    if (scroll) episodeWheel.querySelector('[data-wheel-number="' + next + '"]')?.scrollIntoView({behavior:"instant",block:"nearest",inline:"center"});
  };
  if (episodeWheel) {
    progressInput.addEventListener("input", () => setEpisodeProgress(progressInput.value, true));
    episodeWheel.addEventListener("scroll",() => {
      const center = episodeWheel.getBoundingClientRect().left + episodeWheel.clientWidth / 2;
      let nearest = null, distance = Infinity;
      episodeWheel.querySelectorAll("[data-wheel-number]").forEach(button => {
        const rect = button.getBoundingClientRect();
        const nextDistance = Math.abs(rect.left + rect.width / 2 - center);
        if (nextDistance < distance) { distance = nextDistance; nearest = button; }
      });
      if (nearest) setEpisodeProgress(nearest.dataset.wheelNumber,false);
    },{passive:true});
    requestAnimationFrame(() => setEpisodeProgress(progress));
  }
  form.addEventListener("click", event => {
    const wheelChoice = event.target.closest('[data-number-wheel="episodesWatched"] [data-wheel-number]');
    if (wheelChoice) { setEpisodeProgress(wheelChoice.dataset.wheelNumber); wheelChoice.blur(); return; }
    const stepButton = event.target.closest("[data-step]");
    if (stepButton) {
      const input = form.elements[stepButton.dataset.step];
      if (!input) return;
      const max = stepButton.dataset.step === "chaptersRead" ? totalChapters : stepButton.dataset.step === "volumesRead" ? totalVolumes : totalEpisodes;
      const nextValue = clamp(Number(input.value) + Number(stepButton.dataset.delta),max);
      if (stepButton.dataset.step === "episodesWatched") setEpisodeProgress(nextValue, true);
      else input.value = String(nextValue);
      return;
    }
    const todayButton = event.target.closest("[data-today]");
    if (todayButton) form.elements[todayButton.dataset.today].value = today;
    if (event.target.closest('[data-action="mark-completed"]')) {
      form.elements.entryStatus.value = "completed";
      form.elements.entryStatus.dispatchEvent(new Event("change",{bubbles:true}));
      form.requestSubmit();
      return;
    }
    if (event.target.closest('[data-action="remove-library-entry"]')) {
      const removeButton = event.target.closest('[data-action="remove-library-entry"]');
      const holdConfirmed = removeButton?.dataset.holdConfirmed === "1";
      if (removeButton) delete removeButton.dataset.holdConfirmed;
      if (!holdConfirmed && !window.confirm("Remove this title from your library?")) return;
      const previousLibrarySnapshot = JSON.parse(JSON.stringify(state.library));
      state.library = state.library.filter(saved => animeKey(saved) !== key);
      saveStorage("animeverse-library", state.library);
      window.dispatchEvent(new CustomEvent("animeverse:local-change", { detail: { reason: "library-remove", media_id: String(id), media_type: manga ? "manga" : "anime" } }));
      void cacheSavedTitlesOffline();
      closeModal();
      render();
      toast("Removed from your library", () => restoreLibrarySnapshot(previousLibrarySnapshot));
    }
  });
  root.querySelector("[data-library-backdrop]")?.addEventListener("click", event => {
    if (event.target === event.currentTarget) closeModal();
  });
  [progressInput, volumeInput].filter(Boolean).forEach(input => input.addEventListener("change", () => {
    const max = input.name === "episodesWatched" ? totalEpisodes : input.name === "chaptersRead" ? totalChapters : totalVolumes;
    input.value = String(clamp(input.value,max));
  }));
  form.querySelectorAll("[data-status-choice]").forEach(button => button.addEventListener("click",() => {
    form.elements.entryStatus.value = button.dataset.statusChoice;
    form.elements.entryStatus.dispatchEvent(new Event("change",{bubbles:true}));
  }));
  const refreshStatusChips = () => form.querySelectorAll("[data-status-choice]").forEach(button => {
    const active = button.dataset.statusChoice === form.elements.entryStatus.value;
    button.classList.toggle("is-active",active);
    button.setAttribute("aria-pressed",String(active));
  });
  form.elements.entryStatus.addEventListener("change",refreshStatusChips);
  form.elements.entryStatus.addEventListener("change", () => {
    const selected = form.elements.entryStatus.value;
    if ((selected === "watching" || selected === "reading") && !form.elements.startDate.value) form.elements.startDate.value = today;
    if (selected === "completed") {
      if (maxProgress) { progressInput.value = String(maxProgress); if (!manga) setEpisodeProgress(maxProgress); }
      if (volumeInput && totalVolumes) volumeInput.value = String(totalVolumes);
      if (!form.elements.endDate.value) form.elements.endDate.value = today;
    }
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    const saveButton = form.querySelector('button[type="submit"]');
    const selectedStatus = form.elements.entryStatus.value;
    const previousLibrarySnapshot = JSON.parse(JSON.stringify(state.library));
    const previousStatus = state.library.find(saved => animeKey(saved) === key)?.libraryStatus || "";
    const completed = selectedStatus === "completed";
    const nextStart = form.elements.startDate.value || null;
    let nextEnd = form.elements.endDate.value || null;
    if (completed && !nextEnd) nextEnd = today;
    if (completed) {
      if (maxProgress) progressInput.value = String(maxProgress);
      if (volumeInput && totalVolumes) volumeInput.value = String(totalVolumes);
      if (!nextEnd) nextEnd = today;
    }
    const finalStart = ((selectedStatus === "watching" || selectedStatus === "reading") && !nextStart) ? today : nextStart;
    if (finalStart && nextEnd && nextEnd < finalStart) { toast("Finish date cannot be before the start date."); return; }
    const scoreValue = form.elements.score.value;
    window.AVMotion?.start(saveButton);
    const entryPayload = {
      media_id: String(id),
      media_type: manga ? "manga" : "anime",
      title: titleOf(item),
      cover_image: cover,
      status: selectedStatus,
      score: scoreValue ? Number(scoreValue) : null,
      episodes_watched: manga ? null : clamp(progressInput.value,totalEpisodes),
      total_episodes: manga ? null : totalEpisodes,
      season_number: null,
      chapters_read: manga ? clamp(progressInput.value,totalChapters) : null,
      total_chapters: manga ? totalChapters : null,
      volumes_read: manga ? clamp(volumeInput.value,totalVolumes) : null,
      total_volumes: manga ? totalVolumes : null,
      start_date: finalStart,
      end_date: nextEnd,
      updated_at: new Date().toISOString()
    };
    const compatibility = {
      ...item,
      mal_id: Number(id) || id,
      type: manga ? "Manga" : (item.type || "TV"),
      libraryStatus: reverseStatus[selectedStatus],
      episodesWatched: entryPayload.episodes_watched ?? 0,
      chaptersRead: entryPayload.chapters_read ?? 0,
      episodes: entryPayload.total_episodes ?? item.episodes ?? null,
      chapters: entryPayload.total_chapters ?? item.chapters ?? null,
      volumesRead: entryPayload.volumes_read ?? 0,
      volumes: entryPayload.total_volumes ?? item.volumes ?? null,
      seasons: null,
      startDate: entryPayload.start_date || "",
      finishDate: entryPayload.end_date || "",
      libraryEntry: entryPayload
    };
    const index = state.library.findIndex(saved => animeKey(saved) === key);
    if (index >= 0) state.library[index] = compatibility;
    else state.library.unshift(compatibility);
    saveStorage("animeverse-library", state.library);
    if (entryPayload.score === null) {
      const ratings = readStorage("animeverse-ratings", {});
      delete ratings[key];
      saveStorage("animeverse-ratings", ratings);
    } else {
      const ratings = readStorage("animeverse-ratings", {});
      ratings[key] = entryPayload.score;
      saveStorage("animeverse-ratings", ratings);
    }
    window.dispatchEvent(new CustomEvent("animeverse:library-entry-saved", { detail: entryPayload }));
    window.dispatchEvent(new CustomEvent("animeverse:local-change", { detail: { reason: "library-save", entry: entryPayload } }));
    if (completed && previousStatus !== "completed") window.dispatchEvent(new CustomEvent("animeverse:library-complete", { detail: { title: titleOf(item), mal_id: sourceId(item), genres: item.genres || [] } }));
    void cacheSavedTitlesOffline();
    window.AVMotion?.finish(saveButton, true);
    window.setTimeout(() => { closeModal(); render(); if (existing && previousStatus !== selectedStatus) toast("Status updated", () => restoreLibrarySnapshot(previousLibrarySnapshot)); else toast(existing ? "Library entry updated." : "Saved to your library."); }, 500);
  });
  form.querySelector('[name="entryStatus"]').focus();
}

function openDetails(key) {
  const item = findItem(key);
  if (!item) {
    const [entityType, ...idParts] = String(key).split(":");
    const resource = ["anime", "manga"].includes(entityType)
      ? entityType
      : state.route === "discover"
        ? (state.searchType === "manga" ? "manga" : "anime")
        : state.catalogType;
    openTitleId(["anime", "manga"].includes(entityType) ? idParts.join(":") : key, resource);
    return;
  }
  state.recentlyViewed = [item, ...state.recentlyViewed.filter((entry) => animeKey(entry) !== animeKey(item))].slice(0, 8);
  saveStorage("animeverse-recently-viewed", state.recentlyViewed);
  if (state.route && state.route !== "anime-detail" && state.route !== "character-detail") state.detailSourceRoute = state.route;
  state.detail = { ...item };
  state.detailLoading = true;
  state.detailSectionsLoading = true;
  state.detailError = "";
  state.detailRelated = [];
  state.detailCharacters = [];
  state.detailReviews = [];
  state.route = "anime-detail";
  const resource = isManga(item) ? "manga" : "anime";
  const id = sourceId(item);
  history.pushState({ route: "anime-detail", id, resource }, "", titlePath(resource, id, titleOf(item)));
  window.scrollTo(0, 0);
  closeModal();
  render();
  loadTitleDetails(item);
}

function supportsFirstImpression(item) {
  const format = String(item?.type || "").trim().toUpperCase();
  return !!item && !isManga(item) && !["MOVIE","MUSIC"].includes(format) && Number(item.episodes || 0) !== 1;
}

function isManga(item) {
  const mediaType = String(item?.media_type || item?.mediaType || item?.type || "").trim().toLowerCase();
  return ["manga", "manhwa", "manhua", "light novel", "novel", "one-shot", "oneshot"].includes(mediaType);
}

async function loadTitleDetails(item) {
  const key = sourceId(item);
  const resource = isManga(item) ? "manga" : "anime";
  try {
    const full = await fetchJSON(`/${resource}/${encodeURIComponent(key)}/full`);
    if (state.route !== "anime-detail" || sourceId(state.detail || {}) !== key) return;
    state.detail = full;
    state.detailLoading = false;
    state.detailSectionsLoading = true;
    updatePageMetadata(full, resource, key);
    if (/^\/(anime|manga)\/\d+\//.test(location.pathname)) history.replaceState({ route: "anime-detail", id: key, resource }, "", titlePath(resource, key, titleOf(full)));
    render();
    const [relation, reviews, characters, discoveryPool] = await Promise.allSettled([
      fetchJSON(`/${resource}/${encodeURIComponent(key)}/recommendations`),
      fetchJSON(`/${resource}/${encodeURIComponent(key)}/reviews?limit=25`),
      resource === "anime" ? fetchJSON(`/anime/${encodeURIComponent(key)}/characters`) : Promise.resolve([]),
      resource === "anime" ? fetchJSON("/anime?genres=7,14,40,41&order_by=score&sort=desc&limit=40") : Promise.resolve([]),
    ]);
    if (state.route !== "anime-detail" || sourceId(state.detail || {}) !== key) return;
    state.detailRelated = relation.status === "fulfilled" && Array.isArray(relation.value) ? relation.value : [];
    state.detailRecommendationPool = discoveryPool.status === "fulfilled" && Array.isArray(discoveryPool.value) ? discoveryPool.value : [];
    state.detailReviews = reviews.status === "fulfilled" && Array.isArray(reviews.value) ? reviews.value : [];
    state.detailCharacters = characters.status === "fulfilled" && Array.isArray(characters.value) ? characters.value.slice(0, 12) : [];
    state.detailReviewLimit = 5;
    const failed = [relation, reviews, characters].some((result) => result.status === "rejected");
    if (failed) state.detailError = "One or more optional catalog sections could not be loaded.";
  } catch (error) {
    if (state.route === "anime-detail" && sourceId(state.detail || {}) === key) {
      state.detailError = error.message;
    }
  } finally {
    if (state.route === "anime-detail" && sourceId(state.detail || {}) === key) {
      state.detailLoading = false;
      state.detailSectionsLoading = false;
      render();
    }
  }
}

function displayText(value, fallback = "") {
  if (typeof value === "string") return value.trim() || fallback;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map((entry) => displayText(entry)).filter(Boolean).join(" · ") || fallback;
  if (value && typeof value === "object") {
    for (const key of ["name", "provider_name", "title", "label", "message", "error", "type", "display_name"]) {
      const text = displayText(value[key]);
      if (text) return text;
    }
  }
  return fallback;
}

function safeExternalUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function safeTrailerEmbed(value) {
  const url = safeExternalUrl(value);
  if (!url) return "";
  const parsed = new URL(url);
  const host = parsed.hostname;
  if (!["youtube.com", "www.youtube.com", "www.youtube-nocookie.com"].includes(host)) return "";
  parsed.searchParams.set("autoplay", "0");
  parsed.searchParams.delete("mute");
  return parsed.href;
}

function mangaBridgeView(item) {
  if (isManga(item)) return "";
  const bridge = window.AVMangaBridge?.get(sourceId(item));
  if (!bridge || !Number.isInteger(bridge.adaptedThrough) || !Array.isArray(bridge.sources) || bridge.sources.length < 2 || (!bridge.complete && !Number.isInteger(bridge.nextChapter) && !Array.isArray(bridge.readingOptions))) return "";
  if (!Number.isInteger(bridge.mangaMalId) || !bridge.mangaTitle) return "";
  const mangaHref = titlePath("manga", bridge.mangaMalId, bridge.mangaTitle);
  const sources = bridge.sources.map(source => {
    const href = safeExternalUrl(source.url);
    return href ? '<a href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(source.label) + '</a>' : "";
  }).filter(Boolean).join(" · ");
  if (bridge.sources.length !== sources.split(" · ").length) return "";
  const chapterPanels = bridge.complete
    ? '<div><span>ANIME ADAPTS THROUGH</span><strong>Chapter ' + bridge.adaptedThrough + '</strong></div><div><span>CONTINUATION</span><strong>Complete · no next chapter</strong></div>'
    : Array.isArray(bridge.readingOptions)
      ? bridge.readingOptions.map(option => '<div><span>' + escapeHtml(option.label.toUpperCase()) + '</span><strong>Chapter ' + option.chapter + (option.page ? ' · page ' + option.page : '') + '</strong></div>').join("")
      : '<div><span>ANIME ADAPTS THROUGH</span><strong>Chapter ' + bridge.adaptedThrough + '</strong></div><div><span>START READING AT</span><strong>Chapter ' + bridge.nextChapter + (bridge.nextChapterPage ? ' · Page ' + bridge.nextChapterPage : '') + '</strong></div>';
  const volumeAlreadyInNote = Number.isInteger(bridge.volume) && new RegExp("\\bvolume\\s+" + bridge.volume + "\\b", "i").test(bridge.note || "");
  const volumeNote = Number.isInteger(bridge.volume) && !volumeAlreadyInNote ? ' · Volume ' + bridge.volume : "";
  const typography = value => String(value || "").replace(/'/g, "’");
  const suggestionBody = "Anime: " + titleOf(item) + " (MAL " + sourceId(item) + ")\nCurrent mapping: " + (bridge.complete ? "complete through chapter " + bridge.adaptedThrough : "chapter " + bridge.adaptedThrough + " → " + (bridge.nextChapter || "see reading options")) + "\nSuggested chapter and page:\nEvidence URL(s):\n";
  const suggestionHref = "https://github.com/Luciferly03/Animeverse/issues/new?title=" + encodeURIComponent("Manga mapping suggestion: " + titleOf(item)) + "&body=" + encodeURIComponent(suggestionBody);
  return '<section class="detail-section manga-bridge-section" data-manga-bridge="' + escapeHtml(sourceId(item)) + '">' +
    '<div class="manga-bridge-panel">' +
      '<div class="manga-bridge-kicker"><span>WHERE THE ANIME ENDS</span><span class="manga-bridge-verified">' + bridge.sources.length + ' chapter guides checked</span></div>' +
      '<h2>' + (bridge.complete ? 'The anime adapts the complete manga.' : 'Continue the story in manga.') + '</h2>' +
      '<p class="manga-bridge-intro">Finished ' + escapeHtml(typography(bridge.animePart)) + '? ' + escapeHtml(typography("Here’s the verified handoff for " + bridge.mangaTitle)) + '.</p>' +
      '<div class="manga-bridge-chapters">' + chapterPanels + '</div>' +
      '<p class="manga-bridge-note">' + escapeHtml(typography(bridge.note)) + volumeNote + '</p>' +
      '<a class="button button-primary manga-bridge-cta" href="' + escapeHtml(mangaHref) + '">Open manga details &amp; official reading links ' + icon("arrow") + '</a>' +
      '<div class="manga-bridge-source-row"><p class="manga-bridge-sources">Chapter mapping sources: ' + sources + '</p>' +
      '<a class="manga-bridge-suggest" data-manga-bridge-suggest href="' + escapeHtml(suggestionHref) + '" target="_blank" rel="noopener noreferrer">Suggest a chapter update</a></div>' +
    '</div>' +
  '</section>';
}

function franchiseTimelineView(item) {
  if (isManga(item)) return "";
  const currentId = String(sourceId(item));
  const attackOnTitan = [
    { id: "16498", title: "Attack on Titan", relation: "Season 1" },
    { id: "25777", title: "Attack on Titan Season 2", relation: "Season 2" },
    { id: "35760", title: "Attack on Titan Season 3", relation: "Season 3 · Part 1" },
    { id: "38524", title: "Attack on Titan Season 3 Part 2", relation: "Season 3 · Part 2" },
    { id: "40028", title: "Attack on Titan: The Final Season", relation: "Final Season · Part 1" },
    { id: "48583", title: "Attack on Titan: The Final Season Part 2", relation: "Final Season · Part 2" },
    { id: "51535", title: "Attack on Titan: The Final Chapters", relation: "Final Chapters" }
  ];
  const isAttackOnTitan = attackOnTitan.some(entry => entry.id === currentId);
  const relatedEntries = relationName => (item.relations || [])
    .filter(group => String(group.relation || "").toLowerCase() === relationName.toLowerCase())
    .flatMap(group => Array.isArray(group.entry) ? group.entry : [])
    .filter(entry => String(entry.type || "").toLowerCase() === "anime" && Number.isInteger(Number(entry.mal_id)) && Number(entry.mal_id) > 0)
    .map(entry => ({ id: String(entry.mal_id), title: canonicalTitles[String(entry.mal_id)] || entry.name || entry.title || "Related anime", relation: relationName }));
  const canonicalTitles = {
    "1575": "Code Geass: Lelouch of the Rebellion",
    "2904": "Code Geass: Lelouch of the Rebellion R2",
    "52991": "Frieren: Beyond Journey's End",
    "59978": "Frieren: Beyond Journey's End Season 2",
    "52588": "Kaiju No. 8",
    "59177": "Kaiju No. 8 Season 2",
    "59489": "Kaiju No. 8: Mission Recon"
  };
  const current = { id: currentId, title: canonicalTitles[currentId] || titleOf(item), relation: "This entry" };
  const frierenChain = [
    { id: "52991", title: canonicalTitles["52991"], relation: "Season 1" },
    { id: "59978", title: canonicalTitles["59978"], relation: "Season 2" }
  ];
  const kaijuChain = [
    { id: "52588", title: canonicalTitles["52588"], relation: "Season 1" },
    { id: "59177", title: canonicalTitles["59177"], relation: "Season 2" },
    { id: "59489", title: canonicalTitles["59489"], relation: "Compilation movie" }
  ];
  const isFrieren = frierenChain.some(entry => entry.id === currentId);
  const isKaiju = kaijuChain.some(entry => entry.id === currentId);
  const entries = isAttackOnTitan ? attackOnTitan : isFrieren ? frierenChain : isKaiju ? kaijuChain : [...relatedEntries("Prequel"), current, ...relatedEntries("Sequel")];
  const seen = new Set();
  const ordered = entries.filter(entry => {
    if (!entry.id || seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  }).slice(0, 12);
  if (ordered.length < 2) return "";
  const isCompleted = entry => {
    const saved = state.library.find(savedEntry => animeKey(savedEntry) === "anime:" + entry.id);
    return String(saved?.libraryStatus || saved?.status || "").toLowerCase() === "completed";
  };
  const completedCount = ordered.filter(isCompleted).length;
  const percentage = Math.round(completedCount / ordered.length * 100);
  const timeline = ordered.map((entry, index) => {
    const completed = isCompleted(entry);
    const currentEntry = entry.id === current.id;
    const href = titlePath("anime", entry.id, entry.title);
    return '<li class="' + (completed ? "is-completed " : "") + (currentEntry ? "is-current" : "") + '">' +
      '<span class="franchise-step-number">' + String(index + 1).padStart(2, "0") + '</span>' +
      '<div class="franchise-step-copy"><a href="' + escapeHtml(href) + '">' + escapeHtml(entry.title) + '</a><small>' + escapeHtml(entry.relation) + (completed ? " · Completed" : currentEntry ? " · Current title" : " · Not completed") + '</small></div>' +
      '<span class="franchise-step-state" aria-label="' + (completed ? "Completed" : currentEntry ? "Current title" : "Not completed") + '">' + (completed ? icon("check") : currentEntry ? icon("play") : icon("arrow")) + '</span>' +
      '</li>';
  }).join("");
  return '<section class="detail-section franchise-timeline-section" id="franchise-timeline" data-franchise-timeline="' + escapeHtml(current.id) + '">' +
    '<div class="franchise-timeline-heading"><div><span class="eyebrow">FRANCHISE GUIDE</span><h2>Start Here</h2><p>' + (isAttackOnTitan ? "The complete main-series watch order, from Season 1 through The Final Chapters." : "Related entries ordered from catalog prequel and sequel links.") + '</p></div><span class="franchise-entry-count">' + ordered.length + ' entries</span></div>' +
    '<div class="franchise-completion"><div><strong>You’ve completed ' + completedCount + ' of ' + ordered.length + ' entries (' + percentage + '%)</strong></div><div class="franchise-progress-track" role="progressbar" aria-label="Franchise completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + percentage + '"><span style="width:' + percentage + '%"></span></div></div>' +
    '<ol class="franchise-timeline-list">' + timeline + '</ol>' +
  '</section>';
}
function detailRecommendationBuckets(item, related = []) {
  if (isManga(item)) return "";
  const currentId = sourceId(item);
  const cachedCatalog = [
    ...state.anime, ...state.topRated, ...state.airing, ...state.trending,
    ...state.seasonNow, ...state.completed, ...state.upcoming, ...state.homePicks,
    ...state.recommendationItems, ...state.detailRecommendationPool
  ];
  const catalogById = new Map(cachedCatalog.map(candidate => [sourceId(candidate), candidate]));
  const englishTitleOverrides = {
    "22319": "Tokyo Ghoul",
    "31043": "Erased",
    "37779": "The Promised Neverland"
  };
  const pool = safeCatalog(uniqueItems([...(related || []), ...cachedCatalog].filter(candidate =>
    candidate && !isManga(candidate) && sourceId(candidate) !== currentId
  ).map(candidate => {
    const enriched = { ...(catalogById.get(sourceId(candidate)) || {}), ...candidate };
    return englishTitleOverrides[sourceId(candidate)]
      ? { ...enriched, title_english: englishTitleOverrides[sourceId(candidate)] }
      : enriched;
  })));

  const currentGenres = new Set(animeGenres(item).map(name => name.toLowerCase()));
  const overlap = candidate => animeGenres(candidate).filter(name => currentGenres.has(name.toLowerCase())).length;
  const score = candidate => Number(candidate.score) || 0;
  const sortRelevant = (a, b) => overlap(b) - overlap(a) || score(b) - score(a) || (Number(b.members) || 0) - (Number(a.members) || 0);

  const franchiseIds = new Set([currentId]);
  const knownFranchiseIds = {
    "16498": ["16498", "25777", "35760", "38524", "40028", "48583", "51535"],
    "20": ["20", "1735", "34566", "28755"],
    "1735": ["20", "1735", "34566", "28755"],
    "34566": ["20", "1735", "34566", "28755"],
    "25777": ["16498", "25777", "35760", "38524", "40028", "48583", "51535"],
    "35760": ["16498", "25777", "35760", "38524", "40028", "48583", "51535"],
    "38524": ["16498", "25777", "35760", "38524", "40028", "48583", "51535"],
    "40028": ["16498", "25777", "35760", "38524", "40028", "48583", "51535"],
    "48583": ["16498", "25777", "35760", "38524", "40028", "48583", "51535"],
    "51535": ["16498", "25777", "35760", "38524", "40028", "48583", "51535"],
    "52991": ["52991", "59978"], "59978": ["52991", "59978"],
    "52588": ["52588", "59177", "59489"], "59177": ["52588", "59177", "59489"]
  };
  (knownFranchiseIds[currentId] || []).forEach(id => franchiseIds.add(id));
  const franchiseNames = new Set();
  (item.relations || []).forEach(group => (group.entry || []).forEach(entry => {
    if (String(entry.type || "").toLowerCase() !== "anime") return;
    if (entry.mal_id) franchiseIds.add(String(entry.mal_id));
    if (entry.name) franchiseNames.add(String(entry.name).toLowerCase().trim());
  }));
  const franchiseStem = value => {
    const normalized = String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9: ]/g, " ").replace(/\s+/g, " ").trim();
    return normalized.split(":")[0].replace(/\b(?:season|series|part|cour|final season|final chapters|movie|film|special|recap)\b.*$/i, "").trim();
  };
  const currentStem = franchiseStem(titleOf(item));
  const belongsToCurrentFranchise = candidate => {
    const id = sourceId(candidate);
    const title = titleOf(candidate).toLowerCase().trim();
    const stem = franchiseStem(title);
    return franchiseIds.has(id) || franchiseNames.has(title) ||
      (currentStem.length >= 6 && (stem === currentStem || title.startsWith(currentStem + " ")));
  };
  const isUnreleased = candidate => {
    const status = String(candidate.status || "").toLowerCase();
    const releaseDate = candidate.aired?.from || candidate.release_date || candidate.releaseDate || "";
    const futureRelease = releaseDate && Number.isFinite(Date.parse(releaseDate)) && Date.parse(releaseDate) > Date.now();
    return /upcoming|not yet aired|to be announced|tba/.test(status) || !!futureRelease;
  };
  const isLateFranchiseEntry = candidate => {
    const title = titleOf(candidate);
    const numberedSeason = /\b(?:season|series|part|cour)\s*(?:[2-9]|[1-9]\d+)\b/i.test(title)
      || /\b(?:2nd|3rd|4th|5th|second|third|fourth|fifth)\s+season\b/i.test(title)
      || /\b(?:ii|iii|iv|v)\s+season\b/i.test(title);
    const sequelRelation = (candidate.relations || []).some(group => /sequel|spin.?off|side story|parent story/i.test(String(group.relation || "")));
    const knownSpinOff = /a certain dark item/i.test(title);
    const finaleMovie = String(candidate.type || "").toUpperCase() === "MOVIE"
      && /\b(?:the\s+)?(?:very\s+)?final\b|\bfinal\s+chapters?\b|\bfinale\b|\blast\s+chapter\b/i.test(title);
    return numberedSeason || sequelRelation || finaleMovie || knownSpinOff;
  };
  const eligiblePool = filterRecommendationCandidates(pool, { excludeFranchise: item })
    .filter(candidate => !franchiseIds.has(sourceId(candidate)) && !belongsToCurrentFranchise(candidate) && !isUnreleased(candidate) && !isLateFranchiseEntry(candidate));

  const sameVibe = eligiblePool.filter(candidate => overlap(candidate) > 0)
    .sort(sortRelevant).slice(0, 3);
  const usedFranchises = new Set(sameVibe.map(recommendationFranchiseKey));
  const shorterCommit = eligiblePool.filter(candidate => {
    const episodes = Number(candidate.episodes);
    return String(candidate.type || "").toUpperCase() === "TV" &&
      Number.isInteger(episodes) && episodes >= 2 && episodes <= 12 && !isUnreleased(candidate);
  }).filter(candidate => !usedFranchises.has(recommendationFranchiseKey(candidate)))
    .sort(sortRelevant).slice(0, 3);
  shorterCommit.forEach(candidate => usedFranchises.add(recommendationFranchiseKey(candidate)));

  const darkerGenres = new Set(["psychological", "mystery", "thriller", "horror", "suspense", "crime", "tragedy"]);
  const darkScore = candidate => animeGenres(candidate).filter(name => darkerGenres.has(name.toLowerCase())).length;
  const darkerTake = eligiblePool.filter(candidate => darkScore(candidate) > 0 && !usedFranchises.has(recommendationFranchiseKey(candidate)))
    .sort((a, b) => darkScore(b) - darkScore(a) || overlap(b) - overlap(a) || score(b) - score(a) || (Number(b.members) || 0) - (Number(a.members) || 0))
    .slice(0, 3);
  darkerTake.forEach(candidate => usedFranchises.add(recommendationFranchiseKey(candidate)));

  const buckets = [
    { id: "same-vibe", title: "Same Vibe", description: "More stories with a similar feel.", items: sameVibe },
    { id: "shorter-commit", title: "Shorter TV Series · 2–12 eps", description: "Short, completed or currently available TV runs.", items: shorterCommit },
    { id: "darker-deeper", title: "Darker / Deeper Take", description: "Psychological, mystery, thriller and darker stories.", items: darkerTake }
  ];
  return '<section class="detail-section if-liked-section" data-if-liked-this>' +
    '<div class="section-heading"><div><h2>If You Liked This</h2><p>Three distinct directions, matched to this title and filtered to avoid franchise repeats.</p></div></div>' +
    '<div class="if-liked-grid">' + buckets.map(bucket =>
      '<section class="if-liked-bucket" data-recommendation-bucket="' + bucket.id + '">' +
        '<div class="if-liked-heading"><div><h3>' + bucket.title + '</h3><p>' + bucket.description + '</p></div><span>' + bucket.items.length + '</span></div>' +
        (bucket.items.length ? '<div class="card-row">' + cards(bucket.items, { recommendation: true }) + '</div>' : '<div class="if-liked-empty">' + (state.detailSectionsLoading ? "Finding picks…" : "No strong matches in the loaded catalog yet.") + '</div>') +
      '</section>'
    ).join("") + '</div>' +
  '</section>';
}
function detailPageView() {
  const item = state.detail;
  if (!item) return `<div class="inline-state">Loading title details…</div>`;
  if (state.detailLoading) return `<div class="title-page detail-loading-skeleton" aria-label="Loading anime details">
    <div class="back-link skeleton detail-skeleton-back"></div>
    <header class="title-hero detail-skeleton-hero">
      <div class="title-hero-copy"><span class="skeleton detail-skeleton-kicker"></span><span class="skeleton detail-skeleton-title"></span><span class="skeleton detail-skeleton-subtitle"></span><div class="detail-skeleton-actions"><i class="skeleton"></i><i class="skeleton"></i><i class="skeleton"></i></div></div>
      <div class="title-cover"><div class="skeleton detail-cover-skeleton"></div></div>
    </header>
    <div class="title-layout"><div class="title-main"><section class="detail-section"><span class="skeleton detail-skeleton-heading"></span><span class="skeleton detail-skeleton-line"></span><span class="skeleton detail-skeleton-line"></span><span class="skeleton detail-skeleton-line short"></span></section><section class="detail-section"><span class="skeleton detail-skeleton-heading"></span><span class="skeleton detail-skeleton-line"></span></section></div><aside class="title-facts detail-skeleton-facts"><span class="skeleton detail-skeleton-panel"></span></aside></div>
  </div>`;
  const image = animeImage(item);
  const titles = [...new Set((item.title_synonyms || item.title_synonyms?.data || []).map(value => cleanDisplayText(value, titleOf(item))).filter(value => value && value.toLowerCase() !== titleOf(item).toLowerCase()))];
  const score = ratingOf(item);
  const year = item.year || item.aired?.prop?.from?.year || item.published?.prop?.from?.year || "Not listed";
  const season = displaySeason(item);
  const studios = (item.studios || []).map((entry) => entry.name).filter(Boolean);
  const producers = (item.producers || []).map((entry) => entry.name).filter(Boolean);
  const themes = (item.themes || []).map((entry) => entry.name).filter(Boolean);
  const userRating = readStorage("animeverse-ratings", {})[animeKey(item)] || 0;
  const key = animeKey(item);
  const firstImpression = readStorage("animeverse-first-impressions", {})[key] || null;
  const saved = isSaved(item);
  const savedEntry = state.library.find((entry) => animeKey(entry) === key);
  const statusPicker = "";
  const favorite = readStorage("animeverse-favorites", []).includes(animeKey(item));
  const trailerUrl = safeExternalUrl(item.trailer?.url);
  const embedUrl = safeTrailerEmbed(item.trailer?.embed_url);
  const trailerId = embedUrl?.match(/embed\/([A-Za-z0-9_-]{6,})/)?.[1] || "";
  const trailerCard = trailerId ? `<a class="trailer-thumbnail" href="${escapeHtml(embedUrl)}?autoplay=1" target="_blank" rel="noopener noreferrer" aria-label="Play official trailer for ${escapeHtml(titleOf(item))}"><img loading="lazy" src="https://img.youtube.com/vi/${trailerId}/hqdefault.jpg" alt="${escapeHtml(titleOf(item))} official trailer thumbnail"><span class="trailer-play" aria-hidden="true">${icon("play")}</span><span class="trailer-caption">Watch trailer on YouTube</span></a>` : trailerUrl ? `<a class="trailer-thumbnail trailer-thumbnail-fallback" href="${escapeHtml(trailerUrl)}" target="_blank" rel="noopener noreferrer"><span class="trailer-play" aria-hidden="true">${icon("play")}</span><span class="trailer-caption">Watch official trailer</span></a>` : "";
  const related = safeCatalog(state.detailRelated.map((entry) => {
    const target = entry.entry || entry;
    const resource = isManga(item) ? "manga" : "anime";
    const known = findItem(`${resource}:${target.mal_id}`);
    return known || (target.mal_id ? { mal_id: target.mal_id, title: target.name || target.title, type: item.type, images: target.images } : null);
  }).filter(Boolean)).slice(0, 8);
  const franchiseEnglishTitles = {
    "16498": "Attack on Titan",
    "25777": "Attack on Titan Season 2",
    "35760": "Attack on Titan Season 3",
    "38524": "Attack on Titan Season 3 Part 2",
    "40028": "Attack on Titan: The Final Season",
    "48583": "Attack on Titan: The Final Season Part 2",
    "51535": "Attack on Titan: The Final Chapters",
    "52991": "Frieren: Beyond Journey's End",
    "59978": "Frieren: Beyond Journey's End Season 2",
    "52588": "Kaiju No. 8",
    "59177": "Kaiju No. 8 Season 2",
    "59489": "Kaiju No. 8: Mission Recon"
  };
  const franchiseEntries = (item.relations || []).flatMap((relation) => (relation.entry || []).map((entry) => {
    const title = franchiseEnglishTitles[String(entry.mal_id)] || String(entry.name || entry.title || "Related entry");
    const knownEntry = findItem("anime:" + String(entry.mal_id || ""));
    const format = knownEntry?.type || (/\b(movie|film)\b/i.test(title) ? "Movie"
      : /\bova\b/i.test(title) ? "OVA"
      : /\bspecial\b/i.test(title) ? "Special"
      : /\bona\b/i.test(title) ? "ONA"
      : String(entry.type || "").toLowerCase() === "manga" ? "Manga" : "TV");
    return { mal_id: entry.mal_id, title, type: format, url: entry.url };
  })).slice(0, 8);
  const officialStreams = Array.isArray(item.streaming)
    ? item.streaming.map((entry) => ({ name: String(entry.name || "Streaming service"), href: safeExternalUrl(entry.url) })).filter((entry) => entry.href)
    : [];
  const regionName = String(window.AVSync?.profile?.country_region || "India").trim();
  const regionKey = regionName.toLowerCase();
  const regionCodes = { india:"in", "united states":"us", usa:"us", "united kingdom":"gb", uk:"gb", canada:"ca", australia:"au", japan:"jp" };
  const regionCode = regionCodes[regionKey] || "in";
  const regionLabel = regionCodes[regionKey] ? regionName : "India";
  const availabilityUrl = "https://www.justwatch.com/" + regionCode + "/search?q=" + encodeURIComponent(titleOf(item));
  const providerList = officialStreams.length
    ? officialStreams.map((platform) => `<a class="provider-pill" href="${escapeHtml(platform.href)}" target="_blank" rel="noopener noreferrer"><span class="provider-logo provider-logo-mark provider-brand-${platform.name.toLowerCase().replace(/[^a-z0-9]+/g,"-")}" aria-hidden="true"><span>${escapeHtml(platform.name.split(/\s+/).map(part => part[0]).join("").slice(0,2).toUpperCase())}</span></span><span class="provider-pill-name">${escapeHtml(platform.name)}</span> ${icon("arrow")}</a>`)
    : [`<a class="provider-pill" href="${escapeHtml(availabilityUrl)}" target="_blank" rel="noopener noreferrer"><span class="provider-logo provider-logo-mark" aria-hidden="true"><span>JW</span></span><span class="provider-pill-name">Check legal availability · ${escapeHtml(regionLabel)}</span> ${icon("arrow")}</a>`];
  const readPlatforms = [
    { name:"MANGA Plus", href:"https://mangaplus.shueisha.co.jp/titles", note:"Browse official Shueisha releases" },
    { name:"VIZ", href:"https://www.viz.com/search?search=" + encodeURIComponent(titleOf(item)), note:"Search the VIZ catalog" },
    { name:"BookWalker", href:"https://global.bookwalker.jp/search/?q=" + encodeURIComponent(titleOf(item)), note:"Search digital manga editions" },
    { name:"Kindle Store", href:"https://www.amazon.com/s?k=" + encodeURIComponent(titleOf(item) + " manga"), note:"Search ebook editions" },
  ];
  const readLinks = `<div class="provider-pill-list">${readPlatforms.map((platform) => `<a class="provider-pill" href="${platform.href}" target="_blank" rel="noopener noreferrer"><span class="provider-logo provider-logo-mark" aria-hidden="true">${escapeHtml(platform.name.slice(0,2).toUpperCase())}</span><span class="provider-pill-name">${escapeHtml(platform.name)}</span> ${icon("arrow")}</a>`).join("")}</div>`;
  const visibleProviders = state.detailProvidersExpanded ? providerList : providerList.slice(0,6);
  const streams = `<div class="provider-pill-list ${state.detailProvidersExpanded ? "is-expanded" : ""}">${visibleProviders.join("")}</div>`;
  const providerToggle = providerList.length > 6 ? `<button class="provider-more-toggle" type="button" data-action="toggle-providers">${state.detailProvidersExpanded ? "Show fewer services" : `Show ${providerList.length - 6} more services`}</button>` : "";
  const localReviews = readStorage("animeverse-reviews", {})[key] || [];
  const allReviews = [...localReviews.map((review) => ({ user: { username: readStorage("animeverse-name", "Anime fan") }, review: review.text, score: review.score, local: true })), ...(state.detailReviews || [])];
  const visibleReviews = allReviews.slice(0, state.detailReviewLimit);
  const reviews = visibleReviews
    .map((review, index) => {
      const body = String(review.review || "Review text is not available.");
      const long = body.length > 520;
      const expanded = state.expandedReviewIds.has(index);
      const preview = long && !expanded ? body.slice(0, 520).trimEnd() + "…" : body;
      return `<article class="review-card"><div class="review-heading"><strong>${escapeHtml(review.user?.username || "MyAnimeList user")}</strong><span>${review.score ? `★ ${escapeHtml(review.score)}` : "Source review"}${review.local ? " · on this device" : ""}</span></div><p>${escapeHtml(preview)}</p>${long ? `<button type="button" class="review-read-more" data-action="expand-review" data-review-index="${index}">${expanded ? "Read less" : "Read more"}</button>` : ""}</article>`;
    }).join("") + (allReviews.length > state.detailReviewLimit ? `<button type="button" class="button button-secondary button-small" data-action="load-more-reviews">Load more reviews (${Math.min(allReviews.length - state.detailReviewLimit, 5)} more)</button>` : "");
  const aliases = [...new Map([item.title_english, item.title_japanese, ...titles].map(value => cleanDisplayText(value, titleOf(item))).filter(value => value && value.toLowerCase() !== titleOf(item).toLowerCase()).map(value => [value.toLowerCase(), value])).values()];
  return `<div class="title-page">
    <button class="back-link" type="button" data-action="back-discover">${icon("arrow")} Back to discovery</button>
    <header class="title-hero" style="${image ? `--title-cover:url('${escapeHtml(image.replace(/['()]/g, ""))}')` : ""}">
      <div class="title-hero-copy"><span class="eyebrow"><span class="eyebrow-dot"></span> ${isManga(item) ? "MANGA" : "ANIME"} DETAIL</span>
      <h1>${escapeHtml(titleOf(item))}</h1>${aliases.length ? `<p class="title-aliases">${aliases.map(escapeHtml).join(" · ")}</p>` : ""}
      <div class="title-score-row">${score ? `<span class="database-score">★ ${score}<small> MAL score</small></span>` : `<span class="database-score">No source rating</span>`}${item.members ? `<span>${Number(item.members).toLocaleString()} members</span>` : ""}</div>
      <div class="title-actions"><button class="button button-primary" data-action="detail-save" data-key="${escapeHtml(key)}" title="${window.AVSync?.state?.user ? (saved ? "Edit library entry" : "Add to library") : "Sign in to save to your library"}" aria-label="${window.AVSync?.state?.user ? (saved ? "Edit library entry" : "Add to library") : "Sign in to save to your library"}">${icon(saved ? "check" : "plus")} ${saved ? "Edit Library" : "Add to My Library"}</button><button class="button button-secondary ${favorite ? "is-saved" : ""}" data-action="favorite" data-key="${escapeHtml(key)}"><span class="av-heart-wrap">${icon("heart")}<svg class="av-heart-liquid" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg></span> ${favorite ? "Favorited" : "Favorite"}</button><button class="button button-secondary" data-action="rate">${icon("star")} Rate</button>${supportsFirstImpression(item) ? `<button class="button button-secondary" data-action="first-impression">${icon("star")} ${firstImpression ? "Edit first look" : "First impression"}</button>` : ""}<button class="button button-secondary" data-action="review">${icon("book")} Write review</button><button class="button button-secondary" data-action="share">${icon("arrow")} Share</button>${statusPicker}</div>
      </div>
      <div class="title-cover">${image ? `<img loading="lazy" decoding="async" src="${escapeHtml(image)}" alt="${escapeHtml(titleOf(item))} cover art">` : fallbackImage(item)}</div>
    </header>
    <div class="title-layout"><div class="title-main">
      <section class="detail-section"><h2>Synopsis</h2><p class="detail-synopsis">${escapeHtml(cleanDisplayText(item.synopsis, titleOf(item)) || "A synopsis has not been supplied by the catalog.")}</p>${item.background ? `<p class="detail-background">${escapeHtml(cleanDisplayText(item.background, titleOf(item)))}</p>` : ""}</section>
      ${mangaBridgeView(item)}
      ${franchiseTimelineView(item)}
      <section class="detail-section"><h2>Genres &amp; themes</h2><div class="detail-tags">${[...animeGenres(item), ...themes].map((genre) => `<span>${escapeHtml(genre)}</span>`).join("") || "<span>Not listed</span>"}</div></section>
      ${isManga(item) ? `<section class="detail-section"><h2>Where to read</h2><p class="section-caption">Search official reading and ebook services. Availability depends on title, region, and subscription; these links do not confirm that a title is available.</p>${readLinks}</section>` : `<section class="detail-section"><h2>Where to watch</h2><p class="section-caption">Open catalog-listed service links, or check licensed providers in your region. Availability can change.</p>${streams}${providerToggle}<small class="provider-attribution">ANIMEVERSE does not host streams. Check each provider for current title and regional availability.</small></section>`}
      ${trailerCard ? `<section class="detail-section"><h2>Official trailer</h2><p class="section-caption">Watch the trailer on its original video platform.</p>${trailerCard}</section>` : ""}
      ${!isManga(item) ? `<section class="detail-section"><div class="section-heading"><div><h2>Main cast &amp; characters</h2><p>Main cast and Japanese voice credits.</p></div></div>${state.detailSectionsLoading && !state.detailCharacters.length ? `<div class="catalog-grid">${skeletonCards(4)}</div>` : state.detailCharacters.length ? `<div class="character-grid">${state.detailCharacters.map(characterCreditCard).join("")}</div>` : `<div class="inline-state">Character credits are not available for this title.</div>`}</section>` : ""}
      ${isManga(item) ? `<section class="detail-section"><div class="section-heading"><div><h2>Related manga &amp; anime</h2><p>Related titles and recommendations supplied by the source catalog.</p></div></div>${franchiseEntries.length ? `<div class="related-list">${franchiseEntries.map((entry) => `<button class="related-entry" data-action="open-related-title" data-key="${escapeHtml(entry.mal_id)}" data-resource="${entry.type === "Manga" ? "manga" : "anime"}"><span>${escapeHtml(entry.title)}</span><small>${escapeHtml(entry.type)}</small></button>`).join("")}</div>` : ""}${related.length ? `<div class="card-row">${cards(related)}</div>` : !franchiseEntries.length ? `<div class="inline-state">No related-title recommendations are available.</div>` : ""}</section>` : franchiseEntries.length ? `<section class="detail-section"><div class="section-heading"><div><h2>Franchise connections</h2><p>Explore the connected entries in this story universe.</p></div></div><div class="related-list">${franchiseEntries.map((entry) => `<button class="related-entry" data-action="open-related-title" data-key="${escapeHtml(entry.mal_id)}" data-resource="${entry.type === "Manga" ? "manga" : "anime"}"><span>${escapeHtml(entry.title)}</span><small>${escapeHtml(entry.type)}</small></button>`).join("")}</div></section>` : ""}
      <section class="detail-section"><h2>User reviews</h2>${reviews || `<div class="inline-state">${state.detailSectionsLoading ? "Loading source reviews…" : "No source reviews are available yet. You can add a local review above."}</div>`}</section>
    </div>        <aside class="title-facts"><h2>At a glance</h2>${fact("Japanese title", item.title_japanese)}${fact("Year", year)}${fact("Season", season)}${fact("Format", item.type)}${fact(isManga(item) ? "Chapters" : "Episodes", isManga(item) ? item.chapters : item.episodes)}${fact(isManga(item) ? "Volumes" : "Duration", isManga(item) ? item.volumes : item.duration)}${fact("Status", item.status)}${fact("Age rating", item.rating)}${fact("Studios", studios.join(", "))}${fact("Producers", producers.join(", "))}${fact("Authors / artists", (item.authors || []).map((author) => author.name).join(", "))}${fact("Publisher", (item.publishers || []).map((entry) => entry.name).join(", "))}${fact("Serialization", (item.serializations || []).map((entry) => entry.name).join(", "))}${fact("Source rating", score ? `${score} / 10` : "")}<div class="community-rating"><strong>${userRating ? `${userRating} / 10` : "Not rated"}</strong><span>${window.AVSync?.state?.user ? "Your rating · synced to your account" : "Your rating · sign in to sync"}</span></div>${state.detailError ? `<p class="inline-error">Some catalog sections could not load: ${escapeHtml(state.detailError)}</p>` : ""}</aside></div>
    ${!isManga(item) ? detailRecommendationBuckets(item, related) : ""}
  </div>`;
}

function fact(label, value) {
  if (value === undefined || value === null || value === "") return "";
  const clean = entry => String(entry ?? "").replace(/\s*\(people\)/gi, "").replace(/\b(TV|Manga)(?:\s+\1)+\b/gi, "$1").trim();
  const display = Array.isArray(value) ? value.map(clean).filter(Boolean).join(", ") : clean(value);
  return display ? `<div class="fact-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(display)}</strong></div>` : "";
}

function characterCreditCard(credit) {
  const character = credit.character || {};
  const voice = (credit.voice_actors || []).find((actor) => actor.language === "Japanese") || (credit.voice_actors || [])[0];
  const image = safeExternalUrl(character.images?.webp?.image_url || character.images?.jpg?.image_url || "");
  const voiceImage = safeExternalUrl(voice?.person?.images?.jpg?.image_url || voice?.person?.images?.webp?.image_url || "");
  const characterName = character.name || "Character";
  const voiceName = voice?.person?.name || "Voice actor";
  return `<button type="button" class="character-credit" data-character="${escapeHtml(character.mal_id || "")}" data-character-name="${escapeHtml(character.name || "")}" data-character-image="${escapeHtml(image)}" ${character.mal_id ? "" : "disabled"}>
    <span class="cast-image">${image ? `<img loading="lazy" src="${escapeHtml(image)}" alt="${escapeHtml(characterName)} portrait">` : icon("user")}</span><span class="cast-copy"><strong>${escapeHtml(characterName)}</strong><small>${escapeHtml(credit.role || "Cast")}</small><small class="voice-credit">${voiceImage ? `<img loading="lazy" decoding="async" src="${escapeHtml(voiceImage)}" alt="${escapeHtml(voiceName)} portrait">` : ""}${voice ? `Voice: ${escapeHtml(voiceName)}` : "Voice actor not listed"}</small></span></button>`;
}

function characterCard(character) {
  const image = safeExternalUrl(character.images?.webp?.image_url || character.images?.jpg?.image_url || "");
  const characterName = character.name || "Character";
  return `<button type="button" class="character-result" data-character="${escapeHtml(character.mal_id)}" data-character-name="${escapeHtml(characterName)}" data-character-image="${escapeHtml(image || "")}">${image ? `<img loading="lazy" decoding="async" src="${escapeHtml(image)}" alt="${escapeHtml(characterName)} portrait">` : `<span>${icon("user")}</span>`}<strong>${escapeHtml(characterName)}</strong><small>${Number(character.favorites || 0).toLocaleString()} favorites</small></button>`;
}

function studioCard(studio) {
  const href = safeExternalUrl(studio.url);
  return `<article class="studio-result"><span class="provider-logo">${escapeHtml((studio.name || "?").slice(0, 1))}</span><strong>${escapeHtml(studio.name || "Studio")}</strong><small>${studio.count ? `${Number(studio.count).toLocaleString()} catalog entries` : "Production company"}</small>${href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">Source profile ${icon("arrow")}</a>` : ""}</article>`;
}

function characterPageView() {
  if (!state.character) return `<div class="inline-state">Loading character profile…</div>`;
  const character = state.character;
  const image = safeExternalUrl(character.images?.webp?.image_url || character.images?.jpg?.image_url || "");
  const appearance = (character.anime || []).slice(0, 12);
  const voices = (character.voices || []).slice(0, 8);
  const isfavorite = readStorage("animeverse-character-favorites", []).includes(String(character.mal_id));
  const animeMarkup = appearance.map((entry) => `<button class="character-appearance" data-action="open-related-title" data-key="${escapeHtml(entry.anime?.mal_id || "")}">${escapeHtml(entry.anime?.name || "Anime appearance")}<small>${escapeHtml(entry.role || "Appearance")}</small></button>`).join("");
  return `<div class="page-intro"><button class="back-link" data-action="back-discover">${icon("arrow")} Back to discovery</button></div><section class="character-profile">${image ? `<img class="character-profile-image" loading="lazy" decoding="async" src="${escapeHtml(image)}" alt="${escapeHtml(character.name || "Character")} portrait">` : `<span class="character-profile-image character-placeholder">${icon("user")}</span>`}<div><div class="eyebrow"><span class="eyebrow-dot"></span> CHARACTER PROFILE</div><h1>${escapeHtml(character.name || "Character")}</h1>${character.name_kanji ? `<p>${escapeHtml(character.name_kanji)}</p>` : ""}<p>${Number(character.favorites || 0).toLocaleString()} community favorites in the source catalog</p></div></section>
    ${state.characterError ? `<div class="inline-error">Character information could not be loaded from the catalog: ${escapeHtml(state.characterError)}</div>` : ""}
    ${character.about ? `<section class="detail-section"><h2>About</h2><p class="detail-synopsis">${escapeHtml(character.about)}</p></section>` : ""}
    <section class="detail-section"><h2>Anime appearances</h2>${animeMarkup ? `<div class="appearance-list">${animeMarkup}</div>` : `<div class="inline-state">No anime appearances are listed in the source catalog.</div>`}</section>
    <section class="detail-section"><h2>Voice actors</h2>${voices.length ? `<div class="character-grid">${voices.map((entry) => { const voiceImage = safeExternalUrl(entry.person?.images?.jpg?.image_url || ""); return `<article class="character-credit"><span class="cast-image">${voiceImage ? `<img loading="lazy" decoding="async" src="${escapeHtml(voiceImage)}" alt="${escapeHtml(entry.person?.name || "Voice actor")} portrait">` : icon("user")}</span><span class="cast-copy"><strong>${escapeHtml(entry.person?.name || "Voice actor")}</strong><small>${escapeHtml(entry.language || "Language not listed")}</small></span></article>`; }).join("")}</div>` : `<div class="inline-state">Voice actor credits are not available.</div>`}</section>
    ${character.nicknames?.length ? `<section class="detail-section"><h2>Also known as</h2><div class="detail-tags">${character.nicknames.map((name) => `<span>${escapeHtml(name)}</span>`).join("")}</div></section>` : ""}
    <section class="detail-section"><h2>Relationships &amp; community favorites</h2><p class="detail-synopsis">The source catalog does not provide verified relationship data for every character. Community favorites are stored locally on this device.</p><button class="button button-secondary ${isfavorite ? "is-saved" : ""}" data-action="character-favorite" data-key="${escapeHtml(character.mal_id)}"><span class="av-heart-wrap">${icon("heart")}<svg class="av-heart-liquid" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg></span> ${isfavorite ? "favorited" : "Add to favorites"}${character.favorites ? ` · ${Number(character.favorites).toLocaleString()} source favorites` : ""}</button></section>`;
}

async function openCharacter(characterId, name = "", image = "", pushHistory = true) {
  if (!characterId) return;
  state.character = { mal_id: characterId, name, images: { jpg: { image_url: image } } };
  state.characterError = "";
  state.route = "character-detail";
  if (pushHistory) history.pushState({ route: "character-detail", id: characterId }, "", `/character/${encodeURIComponent(characterId)}/${titleSlug(name || "character")}`);
  window.scrollTo(0, 0);
  render();
  try {
    const data = await fetchJSON(`/characters/${encodeURIComponent(characterId)}/full`);
    if (state.route === "character-detail" && String(state.character?.mal_id) === String(characterId)) {
      state.character = data;
      render();
    }
  } catch (error) {
    if (state.route === "character-detail") {
      state.characterError = error.message;
      render();
    }
  }
}

function closeOnBackdrop(event) {
  if (event.target.id === "modal-root") closeModal();
}

function handleModalKey(event) {
  if (event.key === "Escape") closeModal();
}

function closeModal() {
  const root = document.querySelector("#modal-root");
  root.removeEventListener("click", closeOnBackdrop);
  root.innerHTML = "";
  root.classList.remove("rating-modal-root");
  document.removeEventListener("keydown", handleModalKey);
}

function openReviewDialog(mode) {
  const key = animeKey(state.detail || {});
  const rating = readStorage("animeverse-ratings", {})[key] || "";
  const ratingDetails = readStorage("animeverse-rating-details", {})[key] || {};
  const isRating = mode === "rating";
  const root = document.querySelector("#modal-root");
  root.classList.toggle("rating-modal-root", isRating);
  root.innerHTML = `<section class="form-dialog" role="dialog" aria-modal="true" aria-labelledby="review-dialog-title">
    <button class="modal-close" type="button" data-action="close-modal" aria-label="Close">${icon("close")}</button>
    <span class="eyebrow"><span class="eyebrow-dot"></span> ${isRating ? "YOUR RATING" : "YOUR REVIEW"}</span>
    <h2 id="review-dialog-title">${isRating ? "How would you rate this title?" : "Share a few thoughts."}</h2>
    <form id="local-review-form" data-review-mode="${mode}">
      <div class="dialog-label">Your score ${libraryRatingMarkup(rating)}</div>
      ${isRating ? `<details class="av-rating-breakdown"><summary>Detailed score breakdown (optional)</summary><div class="av-rating-subscore-grid">${["Story","Animation","Characters","Soundtrack"].map(label=>{const name=label.toLowerCase();const selected=Number(ratingDetails.subscores?.[name])||0;return `<fieldset class="av-subscore-picker" data-subscore-picker><legend>${label}</legend><input type="hidden" name="subscore_${name}" value="${selected||""}"><div class="av-subscore-options">${Array.from({length:10},(_,i)=>i+1).map(value=>`<button type="button" data-subscore-choice="${value}" aria-pressed="${value===selected}" class="${value===selected?"is-selected":""}">${value}</button>`).join("")}</div></fieldset>`;}).join("")}</div></details><fieldset class="av-mood-tags"><legend>What was the vibe?</legend>${["Peak animation","Cry warning","Turn your brain off","Slow start"].map(tag=>`<label><input type="checkbox" name="mood_tag" value="${tag}" ${ratingDetails.moodTags?.includes(tag) ? "checked" : ""}><span>${tag}</span></label>`).join("")}</fieldset>` : ""}
      ${isRating ? "" : `<label class="dialog-label">Your review<textarea class="review-input" name="review" maxlength="1200" rows="5" required placeholder="What stayed with you?"></textarea></label>`}
      <p class="modal-legal">This is saved only in this browser; it is not published to a community.</p>
      <button class="button button-primary" type="submit">${isRating ? "Save rating" : "Save review"}</button>
    </form>
  </section>`;
  root.addEventListener("click", closeOnBackdrop);
  const form = root.querySelector("#local-review-form");
  bindRatingPicker(form);
  root.querySelector("[data-rating-choice]")?.focus();
}

function openFirstImpressionDialog() {
  const item = state.detail;
  if (!supportsFirstImpression(item)) return;
  const key = animeKey(item);
  const existing = readStorage("animeverse-first-impressions", {})[key] || {};
  const syncCopy = window.AVSync?.state?.user
    ? "This first look syncs with your ANIMEVERSE account across devices."
    : "Saved on this device for now. Sign in to sync it across devices.";
  const root = document.querySelector("#modal-root");
  root.classList.add("rating-modal-root");
  root.innerHTML = `<section class="form-dialog av-first-impression-dialog" role="dialog" aria-modal="true" aria-labelledby="first-impression-title">
    <button class="modal-close" type="button" data-action="close-modal" aria-label="Close">${icon("close")}</button>
    <span class="eyebrow"><span class="eyebrow-dot"></span> FIRST WATCH REACTION</span>
    <h2 id="first-impression-title">What did you think at the start?</h2>
    <p class="section-caption">Capture your gut feeling after episode 1, 2, or 3. Your final rating stays separate.</p>
    <form id="first-impression-form">
      <label class="dialog-label">Your first impression score ${libraryRatingMarkup(existing.score || "")}</label>
      <label class="dialog-label">After which episode?
        <select name="episode_number" required>
          ${[1,2,3].map(value => `<option value="${value}" ${Number(existing.episodeNumber || 1) === value ? "selected" : ""}>Episode ${value}</option>`).join("")}
        </select>
      </label>
      <p class="modal-legal">${syncCopy} Rate the show later to reveal your score evolution.</p>
      <button class="button button-primary" type="submit">Save first impression</button>
    </form>
  </section>`;
  root.addEventListener("click", closeOnBackdrop);
  const form = root.querySelector("#first-impression-form");
  bindRatingPicker(form);
  root.querySelector("[data-rating-choice]")?.focus();
}

function saveFirstImpression(form) {
  const item = state.detail;
  if (!supportsFirstImpression(item)) return;
  const data = new FormData(form);
  const score = Number(data.get("score"));
  const episodeNumber = Number(data.get("episode_number"));
  if (!Number.isInteger(score) || score < 1 || score > 10) { toast("Choose a first impression score from 1 to 10."); return; }
  if (![1,2,3].includes(episodeNumber)) { toast("Choose episode 1, 2, or 3."); return; }
  const key = animeKey(item);
  const impressions = readStorage("animeverse-first-impressions", {});
  const existing = impressions[key] || {};
  const now = Date.now();
  impressions[key] = {
    score,
    episodeNumber,
    title: String(titleOf(item) || "Untitled").trim().slice(0,200),
    coverUrl: String(animeImage(item) || "").slice(0,2048),
    createdAt: existing.createdAt || now,
    updatedAt: now
  };
  saveStorage("animeverse-first-impressions", impressions);
  window.dispatchEvent(new Event("animeverse:local-change"));
  closeModal();
  render();
  toast("First impression saved. Your final score can complete the story.");
}

function saveLocalReview(form) {
  const key = animeKey(state.detail || {});
  const data = new FormData(form);
  const score = Number(data.get("score"));
  if (!Number.isInteger(score) || score < 1 || score > 10) { toast("Choose a rating from 1 to 10."); return; }
  const ratings = readStorage("animeverse-ratings", {});
  ratings[key] = score;
  saveStorage("animeverse-ratings", ratings);
  if (form.dataset.reviewMode === "rating") {
    const details = readStorage("animeverse-rating-details", {});
    details[key] = { subscores: Object.fromEntries(["story","animation","characters","soundtrack"].map(name => [name, Number(data.get("subscore_" + name)) || null])), moodTags: data.getAll("mood_tag").map(String).slice(0,4), updatedAt: Date.now() };
    saveStorage("animeverse-rating-details", details);
    window.dispatchEvent(new Event("animeverse:local-change"));
  }
  if (form.dataset.reviewMode === "review") {
    const reviews = readStorage("animeverse-reviews", {});
    reviews[key] = [{ score, text: String(data.get("review") || "").trim(), savedAt: Date.now() }, ...(reviews[key] || [])].slice(0, 10);
    saveStorage("animeverse-reviews", reviews);
  }
  closeModal();
  render();
  toast(form.dataset.reviewMode === "review" ? "Review saved on this device." : "Your rating was saved.");
}

async function quickProgress(key, button) {
  const index = state.library.findIndex(entry => animeKey(entry) === key);
  if (index < 0 || !button) return;
  const item = state.library[index];
  const previous = JSON.parse(JSON.stringify(item));
  const previousLibrarySnapshot = JSON.parse(JSON.stringify(state.library));
  const manga = isManga(item);
  const field = manga ? "chaptersRead" : "episodesWatched";
  const total = Number(manga ? item.chapters : item.episodes) || 0;
  const next = Math.max(0, Math.min(total || Infinity, Number(item[field]) + 1 || 1));
  if (next === Number(item[field] || 0)) return;
  window.AVMotion?.start(button);
  button.disabled = true;
  item[field] = next;
  const now = new Date();
  const today = now.toISOString().slice(0,10);
  const completedNow = total > 0 && next >= total && item.libraryStatus !== "completed";
  item.progressDates = [...new Set([...(Array.isArray(item.progressDates) ? item.progressDates : []), today])].slice(-90);
  item.progressLog = [...(Array.isArray(item.progressLog) ? item.progressLog : []), { date: now.toISOString(), delta: 1 }].slice(-180);
  if (completedNow) { item.libraryStatus = "completed"; item.finishDate = item.finishDate || today; }
  else if (next > 0) item.libraryStatus = manga ? "reading" : "watching";
  const cloudField = manga ? "chapters_read" : "episodes_watched";
  item.libraryEntry = { ...(item.libraryEntry || {}), [cloudField]: next, status: String(item.libraryStatus || (manga ? "reading" : "watching")).replaceAll(" ","_"), end_date: item.finishDate || null, updated_at: now.toISOString() };
  saveStorage("animeverse-library", state.library);
  window.dispatchEvent(new CustomEvent("animeverse:local-change", { detail: { reason:"progress", media_id:String(item.mal_id ?? item.id ?? ""), media_type:manga ? "manga" : "anime" } }));
  void cacheSavedTitlesOffline();
  const row = button.closest(".library-progress");
  const bar = row?.querySelector(".library-progress-track i");
  const readout = row?.querySelector("span");
  if (bar) { const percent = total ? Math.min(100, Math.round(next / total * 100)) : 0; bar.style.width = percent + "%"; row?.querySelector(".library-progress-track")?.setAttribute("data-progress-level", progressLevel(percent)); }
  button.classList.remove("is-progress-bounce"); void button.offsetWidth; button.classList.add("is-progress-bounce");
  if (readout) readout.textContent = next + (total ? " / " + total : "") + " " + (manga ? "chapters" : "episodes");
  try {
    if (!window.AVSync?.state?.user) throw new Error("Sign in to sync your progress.");
    await window.AVSync.syncNow();
    if (window.AVSync.state.lastError) throw new Error(window.AVSync.state.lastError);
    button.disabled = false;
    window.AVMotion?.finish(button, true);
    if (completedNow) window.dispatchEvent(new CustomEvent("animeverse:library-complete", { detail: { title: titleOf(item), mal_id: sourceId(item), genres: item.genres || [] } }));
    toast(manga ? `Chapter ${next} logged` : `Episode ${next} logged`, () => restoreLibrarySnapshot(previousLibrarySnapshot));
  } catch (error) {
    state.library[index] = previous;
    saveStorage("animeverse-library", state.library);
    window.dispatchEvent(new CustomEvent("animeverse:local-change", { detail: { reason:"progress-rollback", media_id:String(previous.mal_id ?? previous.id ?? ""), media_type:manga ? "manga" : "anime" } }));
    window.AVMotion?.finish(button, false);
    render();
    toast("Progress was rolled back because sync failed: " + (error.message || "Try again."));
  }
}

function updateProgress(key, delta) {
  const item = state.library.find((entry) => animeKey(entry) === key);
  if (!item) return;
  const manga = isManga(item);
  const field = manga ? "chaptersRead" : "episodesWatched";
  const total = Number(manga ? item.chapters : item.episodes) || 0;
  item[field] = Math.max(0, Math.min(total || Infinity, (item[field] || 0) + delta));
  if (delta > 0) {
    const now = new Date();
    const today = now.toISOString().slice(0,10);
    item.progressDates = [...new Set([...(Array.isArray(item.progressDates) ? item.progressDates : []), today])].slice(-90);
    item.progressLog = [...(Array.isArray(item.progressLog) ? item.progressLog : []), { date: now.toISOString(), delta: 1 }].slice(-180);
  }
  if (item.episodes && item.episodesWatched >= item.episodes) {
    item.libraryStatus = "completed";
    item.finishDate = item.finishDate || new Date().toISOString().slice(0,10);
    if (item.libraryEntry) item.libraryEntry = { ...item.libraryEntry, status:"completed", episodes_watched:item.episodesWatched, end_date:item.finishDate, updated_at:new Date().toISOString() };
    toast("Anime completed — removed from Continue watching.");
  } else if (item.episodesWatched > 0) item.libraryStatus = "watching";
  saveStorage("animeverse-library", state.library);
  void cacheSavedTitlesOffline();
  render();
}

async function restoreLibrarySnapshot(snapshot) {
  const current = JSON.parse(JSON.stringify(state.library));
  state.library = JSON.parse(JSON.stringify(snapshot)); saveStorage("animeverse-library", state.library);
  window.dispatchEvent(new CustomEvent("animeverse:local-change", { detail: { reason: "library-undo" } })); render();
  try { if (window.AVSync?.state?.user && typeof window.AVSync.syncNow === "function") { await window.AVSync.syncNow(); if (window.AVSync.state.lastError) throw new Error(window.AVSync.state.lastError); } toast("Change undone."); }
  catch (error) { state.library = current; saveStorage("animeverse-library", state.library); window.dispatchEvent(new CustomEvent("animeverse:local-change", { detail: { reason: "library-undo-rollback" } })); render(); toast("Undo could not sync: " + (error.message || "Please try again.")); }
}
function toast(message, undoAction = null) {
  const region = document.querySelector("#toast-region"); if (!region) return;
  clearTimeout(state.toastTimer); state.toastUndoAction = typeof undoAction === "function" ? undoAction : null;
  region.innerHTML = `<div class="toast">${icon("check")}<span>${escapeHtml(message)}</span>${state.toastUndoAction ? '<button type="button" class="av-toast-undo" data-toast-undo>Undo</button>' : ""}</div>`;
  state.toastTimer = setTimeout(() => { region.innerHTML = ""; state.toastUndoAction = null; }, state.toastUndoAction ? 4000 : 2500);
}

function syncSearchFields(value, sourceId = "") {
  const text = String(value ?? "");
  const globalInput = document.querySelector("#search-input");
  if (globalInput) globalInput.value = text;
  const clearButton = document.querySelector("#global-clear-search");
  if (clearButton) clearButton.hidden = !text.trim();
}

async function runSearch(query) {
  const trimmed = query.trim();
  if (!trimmed) return;
  const token = ++state.activeSearchToken;
  state.activeFilterToken += 1;
  state.route = "discover";
  history.pushState({ route: "discover" }, "", "/discover");
  state.searchQuery = trimmed;
  syncSearchFields(trimmed);
  if (document.activeElement?.matches("#search-input")) document.activeElement.blur();
  state.searchResults = null;
  state.searchPages = { anime: 1, manga: 1 };
  state.searchHasMore = { anime: true, manga: true };
  state.filteredResults = null;
  state.searchLoading = true;
  state.searchHistory = [trimmed, ...state.searchHistory.filter((entry) => entry.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8);
  saveStorage("animeverse-search-history", state.searchHistory);
  document.querySelector("#search-suggestions").classList.remove("open");
  document.querySelector("#search-input").setAttribute("aria-expanded", "false");
  render();
  try {
    const fetchCategory = async (type) => {
      if (type === "anime") {
        // Search is fuzzy upstream. Fetch popularity-ranked TV, score-ranked TV,
        // and broad results independently so the primary adaptation is not
        // lost when the first fuzzy page favors a special or collaboration.
        const query = encodeURIComponent(trimmed);
        const [popularTv, topScoredTv, broad] = await Promise.all([
          fetchJSON(`/anime?q=${query}&type=tv&order_by=members&sort=desc&limit=24&page=1&sfw=true`),
          fetchJSON(`/anime?q=${query}&type=tv&order_by=score&sort=desc&limit=24&page=1&sfw=true`),
          fetchJSON(`/anime?q=${query}&order_by=members&sort=desc&limit=24&page=1&sfw=true`),
        ]);
        return uniqueItems([
          ...(Array.isArray(popularTv) ? popularTv : []),
          ...(Array.isArray(topScoredTv) ? topScoredTv : []),
          ...(Array.isArray(broad) ? broad : []),
        ]);
      }
      if (type === "manga") return fetchJSON(`/manga?q=${encodeURIComponent(trimmed)}&limit=24&page=1&sfw=true`);
      if (type === "characters") return fetchJSON(`/characters?q=${encodeURIComponent(trimmed)}&limit=24`);
      return fetchJSON(`/producers?q=${encodeURIComponent(trimmed)}&limit=24`);
    };
    if (state.searchType === "all") {
      const [anime, manga, characters, studios] = await Promise.all(["anime", "manga", "characters", "studios"].map(fetchCategory));
      if (token !== state.activeSearchToken) return;
      const prioritizedAnime = rankAnimeSearch(anime, trimmed);
      state.searchResults = { anime: prioritizedAnime, manga, characters, studios };
      state.searchHasMore = { anime: anime.length >= 24, manga: manga.length >= 24 };
    } else {
      let results = await fetchCategory(state.searchType);
      if (state.searchType === "anime") results = rankAnimeSearch(results, trimmed);
      state.searchResults = { [state.searchType]: results };
      if (["anime", "manga"].includes(state.searchType)) state.searchHasMore[state.searchType] = results.length >= (state.searchType === "anime" ? 24 : 24);
    }
  } catch (error) {
    if (token !== state.activeSearchToken) return;
    console.warn("Animeverse search unavailable:", error.message);
    const matches = (items) => items.filter((item) => {
      const haystack = [item.title, item.title_english, item.title_japanese, ...(item.title_synonyms || []), item.name].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(trimmed.toLowerCase());
    });
    state.searchResults = {
      anime: rankAnimeSearch(matches(state.anime.length ? state.anime : fallbackCatalog), trimmed),
      manga: matches(state.manga.length ? state.manga : fallbackManga),
      characters: [],
      studios: [],
    };
    toast("Couldn’t reach live search. Showing catalog matches.");
  } finally {
    if (token === state.activeSearchToken) {
      state.searchLoading = false;
      render();
    }
  }
}

function showSearchSuggestions() {
  const input = document.querySelector("#search-input");
  const popup = document.querySelector("#search-suggestions");
  const query = input.value.trim().toLowerCase();
  const localTitles = uniqueItems([...state.anime, ...state.manga])
    .filter((item) => [item.title, item.title_english, item.title_japanese, ...(item.title_synonyms || [])].filter(Boolean).join(" ").toLowerCase().includes(query))
    .slice(0, 4)
    .map((item) => titleOf(item));
  const history = state.searchHistory.filter((entry) => !query || entry.toLowerCase().includes(query)).slice(0, 4);
  const titles = query ? localTitles : state.anime.slice(0, 5).map(titleOf);
  const suggestions = [...new Set([...history, ...titles])].slice(0, 6);
  const sectionName = history.length ? "Recent searches" : query ? "Suggestions" : state.catalogFailed ? "Titles to try" : "Popular from the catalog";
  const clear = state.searchHistory.length ? `<button type="button" class="suggestion-clear" data-action="clear-search-history">Clear history</button>` : "";
  popup.innerHTML = `${suggestions.length ? `<div class="suggestion-heading"><span>${sectionName}</span>${clear}</div>${suggestions.map((value) => `<button type="button" role="option" class="suggestion-item" data-search-query="${escapeHtml(value)}">${icon("search")}<span>${escapeHtml(value)}</span><small>Search</small></button>`).join("")}` : `<div class="suggestion-empty">No local suggestions — press Enter to search the catalog.</div>`}`;
  popup.classList.add("open");
  input.setAttribute("aria-expanded", "true");
}

async function applyCatalogFilters() {
  const token = ++state.activeFilterToken;
  state.activeSearchToken += 1;
  const manga = state.route === "anime-manga" && state.catalogType === "manga" || state.route === "discover" && state.searchType === "manga";
  const resource = manga ? "manga" : "anime";
  const filters = state.filters;
  const params = new URLSearchParams({ limit: "24", sfw: "true" });
  const searchTerm = state.route === "discover" ? state.searchQuery.trim() : "";
  if (searchTerm) params.set("q", searchTerm);
  if (filters.genres.length) {
    const ids = filters.genres.map((genre) => GENRE_IDS[genre]).filter(Boolean);
    if (ids.length) params.set("genres", ids.join(","));
  }
  if (filters.format) params.set("type", filters.format.toLowerCase().replace("one-shot", "one_shot").replace("light novel", "lightnovel"));
  if (filters.status) {
    const status = filters.status.toLowerCase();
    params.set("status", ({ "currently airing": "airing", "finished airing": "complete", finished: "complete", "not yet aired": "upcoming", "on hiatus": "hiatus", "not yet published": "upcoming" })[status] || status.replaceAll(" ", "_"));
  }
  if (filters.score) params.set("min_score", filters.score);
  if (filters.episodes && !manga) params.set("episodes", `${filters.episodes}-`);
  const orderBy = { popularity: "popularity", score: "score", recent: "start_date", title: "title", episodes: "episodes", newest: "mal_id" }[state.sortBy] || "popularity";
  params.set("order_by", orderBy);
  params.set("sort", ["title", "popularity", "mal_id"].includes(orderBy) ? "asc" : "desc");
  if (filters.year) {
    params.set("start_date", `${filters.year}-01-01`);
    params.set("end_date", `${filters.year}-12-31`);
  }
  const genreOnly = !filters.year && !filters.season && !filters.format && !filters.status && !filters.score && !filters.episodes && !filters.studio && !filters.author && state.sortBy === "popularity";
  if (genreOnly && !filters.genres.length) {
    state.filteredResults = null;
    render();
    return;
  }
  state.searchLoading = true;
  state.filteredResults = null;
  render();
  try {
    let data;
    if (!manga && filters.season) {
      data = await fetchJSON(`/seasons/${filters.year || new Date().getFullYear()}/${filters.season}?${new URLSearchParams({ filter: "tv" })}`);
    } else {
      data = await fetchJSON(`/${resource}?${params.toString()}`);
    }
    if (token !== state.activeFilterToken) return;
    state.filteredResults = filteredCatalog(Array.isArray(data) ? data : [], resource);
  } catch (error) {
    if (token !== state.activeFilterToken) return;
    console.warn("Filtered catalog request failed:", error.message);
    const localItems = manga ? (state.manga.length ? state.manga : fallbackManga) : (state.anime.length ? state.anime : fallbackCatalog);
    const queryFiltered = searchTerm ? localItems.filter((item) => [item.title, item.title_english, item.title_japanese, ...(item.title_synonyms || [])].filter(Boolean).join(" ").toLowerCase().includes(searchTerm.toLowerCase())) : localItems;
    state.filteredResults = filteredCatalog(queryFiltered, resource);
    toast("Live filters unavailable. Showing matching loaded titles.");
  } finally {
    if (token === state.activeFilterToken) {
      state.searchLoading = false;
      render();
    }
  }
}

function showIntro() {
  const intro = document.querySelector("#intro");
  const fullyHide = () => {
    intro.classList.add("hidden");
    intro.setAttribute("aria-hidden", "true");
    window.setTimeout(() => { if (intro.classList.contains("hidden")) intro.hidden = true; }, 240);
  };
  const isHomeRoute = state.route === "home" && location.pathname === "/";
  const alreadyShownThisSession = (() => {
    try { return sessionStorage.getItem("animeverse-intro-seen") === "1"; }
    catch { return true; }
  })();
  if (!isHomeRoute || document.documentElement.classList.contains("skip-intro-on-load") || alreadyShownThisSession) {
    intro.hidden = true;
    intro.classList.add("hidden");
    intro.setAttribute("aria-hidden", "true");
    window.dispatchEvent(new Event("animeverse:intro-dismissed"));
    return;
  }
  const enabled = readStorage("animeverse-intro", false);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!enabled || reduced) {
    fullyHide();
    window.dispatchEvent(new Event("animeverse:intro-dismissed"));
    return;
  }
  intro.hidden = false;
  intro.classList.remove("hidden");
  intro.setAttribute("aria-hidden", "false");
  try { sessionStorage.setItem("animeverse-intro-seen", "1"); } catch {}
  const dismiss = () => {
    fullyHide();
    window.dispatchEvent(new Event("animeverse:intro-dismissed"));
  };
  document.querySelector("#skip-intro").addEventListener("click", dismiss, { once: true });
  window.setTimeout(dismiss, 10000);
}

async function handleClick(event) {
  const target = event.target.closest("button,a,[data-anime-key]");
  if (!target) return;
  if (target.dataset.toastUndo !== undefined) { const undo = state.toastUndoAction; state.toastUndoAction = null; clearTimeout(state.toastTimer); document.querySelector("#toast-region").innerHTML = ""; if (undo) await undo(); return; }
  if (target.dataset.libraryType) { state.libraryMediaType = target.dataset.libraryType === "manga" ? "manga" : "anime"; state.libraryFilter = "all"; render(); return; }
  if (target.dataset.libraryFilter) { state.libraryFilter = target.dataset.libraryFilter; render(); return; }
  if (target.dataset.homeYearFilter) {
    event.preventDefault();
    setRoute("discover");
    state.filters.year = target.dataset.homeYearFilter;
    render();
    return;
  }
  if (target.dataset.route) {
    event.preventDefault();
    const route = target.dataset.route;
    document.querySelector("#mobile-more-menu").classList.remove("open");
    document.querySelector("#mobile-more-menu").setAttribute("aria-hidden", "true");
    document.querySelector(".mobile-more-toggle")?.setAttribute("aria-expanded", "false");
    setRoute(route);
    return;
  }
  if (target.dataset.action === "import-mal-xml") { event.preventDefault(); openMalImportDialog(); return; }
  if (target.dataset.action === "commit-mal-import") { await commitMalImport(target); return; }
  if (target.dataset.action === "mobile-more") {
    const menu = document.querySelector("#mobile-more-menu");
    const open = !menu.classList.contains("open");
    menu.classList.toggle("open", open);
    menu.setAttribute("aria-hidden", String(!open));
    target.setAttribute("aria-expanded", String(open));
    return;
  }
  if (target.dataset.searchQuery) {
    document.querySelector("#search-input").value = target.dataset.searchQuery;
    document.querySelector("#search-suggestions").classList.remove("open");
    runSearch(target.dataset.searchQuery);
    return;
  }
  if (target.dataset.action === "clear-search") {
    syncSearchFields("", "search-input");
    document.querySelector("#search-input").value = "";
    document.querySelector("#global-clear-search").hidden = true;
    state.searchQuery = "";
    state.searchResults = null;
    state.filteredResults = null;
    if (state.route === "discover") render();
    document.querySelector("#search-input").focus();
    showSearchSuggestions();
    return;
  }
  if (target.dataset.action === "clear-search-history") {
    state.searchHistory = [];
    saveStorage("animeverse-search-history", []);
    showSearchSuggestions();
    return;
  }
  if (target.dataset.homeShuffle !== undefined) {
    const picks = newGenAnime(state.anime.length ? state.anime : fallbackCatalog);
    state.homePicks = shuffleItems(picks).slice(0, 8);
    const pool = featuredPool();
    if (pool.length > 1) {
      const offset = 1 + Math.floor(Math.random() * (pool.length - 1));
      state.featuredIndex = (state.featuredIndex + offset) % pool.length;
    }
    render();
    return;
  }
  if (target.dataset.leaderboardType) {
    state.leaderboardType = target.dataset.leaderboardType === "manga" ? "manga" : "anime";
    render();
    return;
  }
  if (target.dataset.action === "load-more-leaderboard") {
    loadMoreLeaderboard();
    return;
  }
  if (target.dataset.heroStep !== undefined) {
    const pool = featuredPool();
    if (pool.length) {
      const requested = target.dataset.heroStep === "next" ? state.featuredIndex + 1 : target.dataset.heroStep === "-1" ? state.featuredIndex - 1 : Number(target.dataset.heroStep);
      state.featuredIndex = (requested + pool.length) % pool.length;
      setHero(pool[state.featuredIndex]);
    }
    return;
  }
  if (target.dataset.searchType) {
    state.searchType = target.dataset.searchType;
    state.filteredResults = null;
    if (state.searchQuery) {
      runSearch(state.searchQuery);
      return;
    }
    render();
    return;
  }
  if (target.dataset.filterGenre) {
    readFilterControls();
    const genre = target.dataset.filterGenre;
    state.filters.genres = state.filters.genres.includes(genre)
      ? state.filters.genres.filter((entry) => entry !== genre)
      : [...state.filters.genres, genre];
    render();
    return;
  }
  if (target.dataset.action === "load-more-catalog") {
    loadMoreCatalog();
    return;
  }
  if (target.dataset.action === "load-more-reviews") {
    state.detailReviewLimit = Math.min(state.detailReviewLimit + 5, 35);
    render();
    return;
  }
  if (target.dataset.action === "expand-review") {
    state.expandedReviewIds.add(Number(target.dataset.reviewIndex));
    render();
    return;
  }
  if (target.dataset.action === "apply-filters") {
    readFilterControls();
    applyCatalogFilters();
    return;
  }
  if (target.dataset.action === "clear-filters") {
    state.activeFilterToken += 1;
    state.searchLoading = false;
    state.filters = { genres: [], year: "", season: "", studio: "", format: "", status: "", score: "", episodes: "", author: "" };
    state.filteredResults = null;
    render();
    return;
  }
  if (target.dataset.character) {
    openCharacter(target.dataset.character, target.dataset.characterName, target.dataset.characterImage);
    return;
  }
  if (target.dataset.action === "toggle-providers") {
    state.detailProvidersExpanded = !state.detailProvidersExpanded;
    render();
    return;
  }
  if (target.dataset.action === "back-discover") {
    setRoute("discover");
    return;
  }
  if (target.dataset.action === "detail-save") {
    if (!window.AVSync?.state?.user) { window.dispatchEvent(new CustomEvent("animeverse:auth-context", { detail: { message: "Sign in to save this title to your library." } })); document.querySelector("#top-signin")?.click(); return; }
    const item = (state.detail && animeKey(state.detail) === target.dataset.key)
      ? state.detail
      : findItem(target.dataset.key);
    if (item) openLibraryEditor(item);
    else toast("This title could not be loaded. Please reopen its details and try again.");
    return;
  }
  if (target.dataset.action === "favorite") {
    const favorites = readStorage("animeverse-favorites", []);
    const next = favorites.includes(target.dataset.key) ? favorites.filter((key) => key !== target.dataset.key) : [target.dataset.key, ...favorites];
    saveStorage("animeverse-favorites", next);
    render();
    const heartButton = [...document.querySelectorAll('[data-action="favorite"]')].find(button => button.dataset.key === target.dataset.key);
    heartButton?.classList.add("av-heart-pop");
    window.setTimeout(() => heartButton?.classList.remove("av-heart-pop"), 620);
    return;
  }
  if (target.dataset.action === "rate") {
    if (state.detail && isSaved(state.detail)) openLibraryEditor(state.detail);
    else openReviewDialog("rating");
    return;
  }
  if (target.dataset.action === "first-impression") {
    openFirstImpressionDialog();
    return;
  }
  if (target.dataset.action === "review") {
    openReviewDialog("review");
    return;
  }
  if (target.dataset.action === "share") {
    const shareData = { title: titleOf(state.detail || {}), url: location.href };
    if (navigator.share) navigator.share(shareData).catch(() => {});
    else if (navigator.clipboard?.writeText) navigator.clipboard.writeText(location.href).then(() => toast("Title link copied.")).catch(() => toast("Could not copy the title link."));
    else toast("Copy this page URL to share the title.");
    return;
  }
  if (target.dataset.action === "open-related-title") {
    openTitleId(target.dataset.key, target.dataset.resource || "anime");
    return;
  }
  if (target.dataset.action === "character-favorite") {
    const favorites = readStorage("animeverse-character-favorites", []);
    const key = String(target.dataset.key);
    const next = favorites.includes(key) ? favorites.filter((entry) => entry !== key) : [key, ...favorites];
    saveStorage("animeverse-character-favorites", next);
    render();
    const heartButton = [...document.querySelectorAll('[data-action="character-favorite"]')].find(button => button.dataset.key === key);
    heartButton?.classList.add("av-heart-pop");
    window.setTimeout(() => heartButton?.classList.remove("av-heart-pop"), 620);
    return;
  }
  if (target.dataset.key && target.dataset.hero === "details") {
    openDetails(target.dataset.key);
    return;
  }
  if (target.dataset.key && (target.dataset.hero === "save" || target.dataset.save)) {
    if (!window.AVSync?.state?.user) { window.dispatchEvent(new CustomEvent("animeverse:auth-context", { detail: { message: "Sign in to save this title to your library." } })); document.querySelector("#top-signin")?.click(); return; }
    const item = findItem(target.dataset.key);
    if (item) openLibraryEditor(item);
    return;
  }
  if (target.dataset.action === "modal-save") {
    const item = findItem(target.dataset.key);
    if (item) openLibraryEditor(item);
    return;
  }
  if (target.dataset.action === "close-modal") {
    closeModal();
    return;
  }
  if (target.dataset.editLibrary) {
    const key = String(target.dataset.editLibrary || target.closest("[data-anime-key]")?.dataset.animeKey || "");
    const item = state.library.find(saved => animeKey(saved) === key) || findItem(key);
    if (item) openLibraryEditor(item);
    else toast("That library entry could not be found. Refresh and try again.");
    return;
  }
  if (target.dataset.progressQuick) { void quickProgress(target.dataset.progressQuick, target); return; }
  if (target.dataset.progress) {
    updateProgress(target.dataset.key, Number(target.dataset.progress));
    return;
  }
  if (target.dataset.action === "detail-save") {
    const item = findItem(target.dataset.key);
    if (item) openLibraryEditor(item);
    return;
  }
  if (target.dataset.genreFilter) {
    state.catalogFilter = target.dataset.genreFilter;
    render();
    return;
  }
  if (target.dataset.mood) {
    const moods = [["Need comfort", ["Slice of Life", "Comedy"]], ["Want a rush", ["Action", "Adventure"]], ["Can’t sleep", ["Mystery", "Thriller"]], ["Want to cry", ["Drama", "Romance"]], ["Epic escape", ["Adventure", "Fantasy"]], ["Quick watch", ["Supernatural", "Thriller"]]];
    const mood = moods.find(([name]) => name === target.dataset.mood);
    if (mood) {
      const genres = mood[1];
      const active = genres.every((genre) => state.selectedGenres.has(genre));
      genres.forEach((genre) => active ? state.selectedGenres.delete(genre) : state.selectedGenres.add(genre));
      state.recommendationItems = [];
      state.recommendationsError = "";
      saveStorage("animeverse-genres", [...state.selectedGenres]);
      render();
    }
    return;
  }
  if (target.dataset.action === "surprise-me") {
    const genre = GENRES[Math.floor(Math.random() * GENRES.length)];
    state.selectedGenres = new Set([genre]);
    saveStorage("animeverse-genres", [genre]);
    render();
    return;
  }
  if (target.dataset.recFilter) {
    const key = target.dataset.recFilter;
    if (Object.prototype.hasOwnProperty.call(state.recommendationFilters, key)) {
      state.recommendationFilters[key] = !state.recommendationFilters[key];
      saveStorage("animeverse-rec-filters", state.recommendationFilters);
      refreshRecommendationResults();
      document.querySelectorAll("[data-rec-filter]").forEach(button => {
        const active = state.recommendationFilters[button.dataset.recFilter] === true;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
    }
    return;
  }
  if (target.dataset.recommendGenre) {
    const genre = target.dataset.recommendGenre;
    state.selectedGenres.has(genre) ? state.selectedGenres.delete(genre) : state.selectedGenres.add(genre);
    state.recommendationItems = [];
    state.recommendationsError = "";
    saveStorage("animeverse-genres", [...state.selectedGenres]);
    render();
    return;
  }
  if (target.dataset.catalogType) {
    state.catalogType = target.dataset.catalogType;
    state.filteredResults = null;
    render();
    return;
  }
  if (target.dataset.action === "install-app") {
    if (!deferredInstallPrompt) {
      toast("In your browser menu, choose Install app or Add to Home screen.");
      return;
    }
    const installPrompt = deferredInstallPrompt;
    let promptResult;
    try {
      promptResult = installPrompt.prompt();
    } catch {
      toast("Could not open the install prompt. Try your browser menu.");
      return;
    }
    Promise.resolve(promptResult)
      .then(() => installPrompt.userChoice)
      .then(choice => {
        if (choice?.outcome === "accepted") toast("ANIMEVERSE is being installed.");
        else toast("You can install ANIMEVERSE whenever you're ready.");
      })
      .catch(() => toast("Could not open the install prompt. Try your browser menu."))
      .finally(() => {
        if (deferredInstallPrompt === installPrompt) deferredInstallPrompt = null;
        state.installAvailable = false;
        if (state.route === "settings") render();
      });
    return;
  }
  if (target.dataset.action === "export-library") {
    window.AVMotion?.start(target);
    try { exportLibraryBackup(); window.AVMotion?.finish(target, true); }
    catch (error) { window.AVMotion?.finish(target, false); toast(error.message || "Could not export your backup."); }
    return;
  }
  if (target.dataset.libraryFilter) {
    state.libraryFilter = target.dataset.libraryFilter;
    render();
    return;
  }
  if (target.dataset.save) {
    if (!window.AVSync?.state?.user) { window.dispatchEvent(new CustomEvent("animeverse:auth-context", { detail: { message: "Sign in to save this title to your library." } })); document.querySelector("#top-signin")?.click(); return; }
    const key = String(target.dataset.save);
    const libraryCard = target.closest(".library-card");
    if (libraryCard) {
      const saved = state.library.find(entry => animeKey(entry) === key);
      if (saved) {
        state.library = state.library.filter(entry => animeKey(entry) !== key);
        saveStorage("animeverse-library", state.library);
        window.dispatchEvent(new CustomEvent("animeverse:local-change", { detail: { reason:"library-remove", media_id:String(saved.mal_id ?? saved.id ?? ""), media_type:isManga(saved) ? "manga" : "anime" } }));
        render();
        toast("Removed from your library.");
      } else toast("That library entry could not be found. Refresh and try again.");
      return;
    }
    const item = findItem(key) || state.library.find(entry => animeKey(entry) === key);
    if (item) openLibraryEditor(item);
    else toast("This title could not be loaded. Please reopen it and try again.");
    return;
  }
  if (target.dataset.action === "recommend") {
    loadPersonalizedRecommendations();
    return;
  }
  if (target.dataset.action === "community") {
    toast("Community conversations are coming soon.");
    return;
  }
  if (target.dataset.action === "delete-account") {
    const root = document.querySelector("#modal-root");
    if (!root) { toast("Could not open account deletion confirmation."); return; }
    const user = window.AVSync?.state?.user;
    const providers = user?.app_metadata?.providers || [user?.app_metadata?.provider].filter(Boolean);
    const oauthOnly = providers.includes("google") && !providers.includes("email");
    root.innerHTML = `
      <div class="av-delete-backdrop" role="presentation">
        <section class="av-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="av-delete-title">
          <div class="av-delete-icon">!</div>
          <p class="eyebrow">ACCOUNT SECURITY</p>
          <h2 id="av-delete-title">Are you sure you want to leave?</h2>
          <p class="av-delete-copy">Deleting your ANIMEVERSE account is permanent. Your account and associated cloud profile will be removed. This action cannot be undone.</p>
          ${oauthOnly ? '<p class="av-delete-hint">You signed in with Google. Your active, verified Google session and typed confirmation will be used instead of a password.</p>' : '<label class="av-delete-label" for="av-delete-password">1. Enter your account password</label><input id="av-delete-password" class="text-input" type="password" autocomplete="current-password" placeholder="Your current password"><p class="av-delete-hint">We check your password to make sure it\'s really you.</p>'}
          <button type="button" class="button button-secondary button-small" data-delete-backup>Download backup first</button>
          <label class="av-delete-label" for="av-delete-confirm">${oauthOnly ? "1." : "2."} Type <strong>DELETE MY ACCOUNT</strong></label>
          <input id="av-delete-confirm" class="text-input" type="text" autocomplete="off" spellcheck="false" placeholder="Type DELETE MY ACCOUNT">
          <p class="av-delete-hint">This confirmation is required to unlock permanent deletion.</p>
          <p class="av-delete-error" data-delete-error role="alert" aria-live="assertive" hidden></p>
          <div class="av-delete-actions">
            <button type="button" class="button button-secondary" data-delete-cancel>Cancel</button>
            <button type="button" class="button button-danger" data-delete-confirm disabled>Delete my account</button>
          </div>
        </section>
      </div>`;
    const input = root.querySelector("#av-delete-confirm");
    const passwordInput = root.querySelector("#av-delete-password");
    const confirm = root.querySelector("[data-delete-confirm]");
    const cancel = root.querySelector("[data-delete-cancel]");
    const errorBox = root.querySelector("[data-delete-error]");
    const close = () => { root.innerHTML = ""; };
    const validateDelete = () => { confirm.disabled = input.value !== "DELETE MY ACCOUNT" || (!oauthOnly && !passwordInput?.value); };
    const showDeleteError = (message) => {
      errorBox.textContent = message || "Could not delete your account. Please try again.";
      errorBox.hidden = false;
      confirm.disabled = false;
      cancel.disabled = false;
      confirm.textContent = "Delete my account";
      validateDelete();
    };
    root.querySelector("[data-delete-backup]")?.addEventListener("click", exportLibraryBackup);
    input.addEventListener("input", validateDelete);
    passwordInput?.addEventListener("input", validateDelete);
    cancel.addEventListener("click", close);
    root.querySelector(".av-delete-backdrop").addEventListener("click", (event) => {
      if (event.target.classList.contains("av-delete-backdrop")) close();
    });
    confirm.addEventListener("click", async () => {
      if (input.value !== "DELETE MY ACCOUNT" || (!oauthOnly && !passwordInput?.value)) return;
      confirm.disabled = true;
      cancel.disabled = true;
      confirm.textContent = "Deleting…";
      if (!window.AVSync?.deleteAccount) {
        showDeleteError("Account deletion is unavailable right now. Refresh the page and try again.");
        return;
      }
      if (errorBox) { errorBox.hidden = true; errorBox.textContent = ""; }
      try {
        await window.AVSync.deleteAccount(passwordInput?.value || null, { verifiedSession: oauthOnly });
      } catch (error) {
        showDeleteError(error.message || "Could not delete account. Please try again.");
      }
    });
    input.focus();
    return;
  }
  if (target.dataset.action === "clear-library") {
    if (!state.library.length) { toast("Your library is already empty."); return; }
    const holdConfirmed = target.dataset.holdConfirmed === "1";
    delete target.dataset.holdConfirmed;
    if (!holdConfirmed && !window.confirm("Clear all " + state.library.length + " saved titles from this device? Export a backup first if you may want them later.")) return;
    state.library = [];
    saveStorage("animeverse-library", state.library);
    window.dispatchEvent(new CustomEvent("animeverse:local-change", { detail: { reason: "library-clear" } }));
    void cacheSavedTitlesOffline();
    render();
    toast("Your library has been cleared.");
    return;
  }
  if (target.closest("[data-theme-toggle]")) {
    const theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    saveStorage("animeverse-theme", theme);
    applyUserPreferences();
    render();
    toast(theme === "light" ? "Daylight theme enabled." : "Midnight theme enabled.");
    return;
  }
  if (target.dataset.settingsScroll) {
    document.getElementById(target.dataset.settingsScroll)?.scrollIntoView({ behavior: document.documentElement.dataset.motion === "reduce" ? "auto" : "smooth", block: "start" });
    return;
  }
  const selectedTheme = target.getAttribute("data-setting-theme");
  if (selectedTheme === "dark" || selectedTheme === "light") {
    saveStorage("animeverse-theme", selectedTheme);
    applyUserPreferences();
    render();
    toast(selectedTheme === "light" ? "Daylight theme enabled." : "Midnight theme enabled.");
    return;
  }
  const selectedAccent = target.getAttribute("data-setting-accent");
  if (["crimson", "violet", "ocean", "emerald", "amber"].includes(selectedAccent)) {
    saveStorage("animeverse-accent", selectedAccent);
    applyUserPreferences();
    render();
    toast(selectedAccent + " accent applied.");
    return;
  }
  const settingName = target.getAttribute("data-setting");
  if (["intro", "hide-ecchi", "compact", "reduced-motion"].includes(settingName)) {
    const next = target.getAttribute("aria-checked") !== "true";
    const key = settingName === "intro" ? "animeverse-intro" : settingName === "hide-ecchi" ? "animeverse-hide-ecchi" : settingName === "compact" ? "animeverse-compact" : "animeverse-reduced-motion";
    saveStorage(key, next);
    if (settingName === "intro" && next) localStorage.removeItem("animeverse-intro-seen");
    applyUserPreferences();
    render();
    toast(settingName === "intro" ? (next ? "Cinematic intro enabled." : "Cinematic intro disabled.") : settingName === "hide-ecchi" ? (next ? "Ecchi titles hidden." : "Ecchi titles visible.") : settingName === "compact" ? (next ? "Compact layout enabled." : "Comfortable layout enabled.") : (next ? "Reduced motion enabled." : "Full motion enabled."));
    return;
  }
  if (target.dataset.action === "reset-preferences") {
    if (!window.confirm("Reset appearance and experience preferences to their defaults? Your library and account will not be changed.")) return;
    ["animeverse-name","animeverse-intro","animeverse-hide-ecchi","animeverse-theme","animeverse-accent","animeverse-compact","animeverse-reduced-motion"].forEach(key => localStorage.removeItem(key));
    applyUserPreferences();
    render();
    toast("Preferences restored to defaults.");
    return;
  }
  if (target.matches("[data-anime-key]") && !target.closest("button")) {
    openDetails(target.dataset.animeKey);
  }
}

function readFilterControls() {
  document.querySelectorAll("[data-filter]").forEach((input) => {
    state.filters[input.dataset.filter] = input.value.trim();
  });
}

// Small spring-driven magnetic response for primary actions (desktop pointers only).
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || !window.matchMedia("(pointer: fine)").matches) return;
  const active = new WeakMap();
  document.addEventListener("pointermove", (event) => {
    const button = event.target.closest(".button-primary, .section-link");
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const dx = (event.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width / 2, 1);
    const dy = (event.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height / 2, 1);
    const x = Math.max(-1, Math.min(1, dx)) * 5;
    const y = Math.max(-1, Math.min(1, dy)) * 4;
    const motion = active.get(button) || { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, frame: 0 };
    motion.tx = x; motion.ty = y;
    if (!motion.frame) {
      const tick = () => {
        const ax = (motion.tx - motion.x) * 0.19;
        const ay = (motion.ty - motion.y) * 0.19;
        motion.vx = (motion.vx + ax) * 0.72;
        motion.vy = (motion.vy + ay) * 0.72;
        motion.x += motion.vx; motion.y += motion.vy;
        button.style.setProperty("--mag-x", motion.x.toFixed(2) + "px");
        button.style.setProperty("--mag-y", motion.y.toFixed(2) + "px");
        if (Math.abs(motion.tx-motion.x)+Math.abs(motion.ty-motion.y)+Math.abs(motion.vx)+Math.abs(motion.vy) > 0.08) {
          motion.frame = requestAnimationFrame(tick);
        } else {
          motion.frame = 0;
          motion.x = motion.y = motion.vx = motion.vy = 0;
          button.style.setProperty("--mag-x", "0px");
          button.style.setProperty("--mag-y", "0px");
        }
      };
      motion.frame = requestAnimationFrame(tick);
    }
    active.set(button, motion);
  });
  document.addEventListener("pointerout", (event) => {
    const button = event.target.closest(".button-primary, .section-link");
    if (!button || button.contains(event.relatedTarget)) return;
    const motion = active.get(button);
    if (motion) { motion.tx = 0; motion.ty = 0; }
  });
})();

document.addEventListener("click", handleClick);
document.addEventListener("error", (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  if (image.dataset.fallbackApplied === "true") return;
  image.dataset.fallbackApplied = "true";
  const card = image.closest(".anime-card");
  if (card) {
    const item = findItem(card.dataset.animeKey) || { title: String(image.alt || "Anime").replace(/\s+(cover art|cover)$/i, "") };
    image.replaceWith(document.createRange().createContextualFragment(fallbackImage(item)));
    return;
  }
  const titleCover = image.closest(".title-cover");
  if (titleCover && state.detail) {
    titleCover.innerHTML = fallbackImage(state.detail);
    return;
  }
  const rankPoster = image.closest(".rank-poster");
  if (rankPoster) {
    const item = findItem(rankPoster.closest(".rank-row")?.querySelector("[data-anime-key]")?.dataset.animeKey || "");
    rankPoster.innerHTML = `<span class="rank-poster-fallback">${escapeHtml(titleOf(item || { title: image.alt || "Anime" }).charAt(0).toUpperCase())}</span>`;
  }
}, true);
document.querySelector("#search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  runSearch(document.querySelector("#search-input").value);
});
document.querySelector("#page-content").addEventListener("input", (event) => {
  if (event.target.matches("[data-rec-dial]")) {
    const key = event.target.dataset.recDial;
    const value = Math.max(0, Math.min(100, Number(event.target.value) || 0));
    if (Object.prototype.hasOwnProperty.call(state.recommendationDial, key)) {
      state.recommendationDial[key] = value;
      saveStorage("animeverse-rec-dial", state.recommendationDial);
      const output = document.querySelector(`[data-dial-value="${key}"]`);
      if (output) output.value = value;
      refreshRecommendationResults();
    }
  }
});
document.querySelector("#modal-root").addEventListener("submit", (event) => {
  if (event.target.id === "local-review-form") {
    event.preventDefault();
    saveLocalReview(event.target);
  }
  if (event.target.id === "first-impression-form") {
    event.preventDefault();
    saveFirstImpression(event.target);
  }
});
document.querySelector("#search-input").addEventListener("focus", showSearchSuggestions);
document.querySelector("#search-input").addEventListener("input", (event) => {
  syncSearchFields(event.currentTarget.value, "search-input");
  showSearchSuggestions();
  const value = event.currentTarget.value.trim();
  document.querySelector("#global-clear-search").hidden = !value;
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".global-search")) {
    const suggestions = document.querySelector("#search-suggestions");
    suggestions.classList.remove("open");
    document.querySelector("#search-input").setAttribute("aria-expanded", "false");
  }
});
document.querySelector("#search-input").addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    syncSearchFields("", "search-input");
    event.currentTarget.value = "";
    document.querySelector("#global-clear-search").hidden = true;
    document.querySelector("#search-suggestions").classList.remove("open");
    event.currentTarget.setAttribute("aria-expanded", "false");
    event.currentTarget.blur();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (document.querySelector("#modal-root")?.childElementCount) {
      closeModal();
      return;
    }
    const moreMenu = document.querySelector("#mobile-more-menu");
    if (moreMenu?.classList.contains("open")) {
      moreMenu.classList.remove("open");
      moreMenu.setAttribute("aria-hidden", "true");
      document.querySelector(".mobile-more-toggle")?.setAttribute("aria-expanded", "false");
    }
    document.querySelector("#search-suggestions")?.classList.remove("open");
    document.querySelector("#search-input")?.setAttribute("aria-expanded", "false");
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.querySelector("#search-input")?.focus();
    return;
  }
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    document.querySelector("#search-input").focus();
  }
  if (event.target.matches(".anime-card") && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    openDetails(event.target.dataset.animeKey);
  }
});
document.querySelector("#page-content").addEventListener("input", (event) => {
  if (event.target.id === "display-name") {
    const cleanName = event.target.value.trim().slice(0,24) || "Anime fan";
    saveStorage("animeverse-name", cleanName);
    document.querySelector("#top-name").textContent = cleanName;
    if (window.AVProfileAvatar) window.AVProfileAvatar();
    else document.querySelector("#top-avatar").textContent = cleanName.charAt(0).toUpperCase();
    const settingsAvatar = document.querySelector("#settings-avatar");
    const settingsName = document.querySelector(".settings-profile-copy strong");
    if (settingsAvatar) settingsAvatar.textContent = cleanName.charAt(0).toUpperCase();
    if (settingsName) settingsName.textContent = cleanName;
  }
});
document.querySelector("#page-content").addEventListener("focusout", (event) => {
  const next = event.relatedTarget;
  if (renderPending && !(next && event.currentTarget.contains(next) && next.matches("input, textarea, select, button, a, [tabindex]"))) {
    queueMicrotask(() => render(true));
  }
});
document.querySelector("#page-content").addEventListener("change", async (event) => {
  if (event.target.id === "settings-import-file" && event.target.files?.[0]) {
    const file = event.target.files[0];
    try {
      const backup = JSON.parse(await file.text());
      if (backup?.app !== "ANIMEVERSE" || !Array.isArray(backup.items) || backup.items.length > 5000 || backup.items.some(item => !item || typeof item !== "object" || !(item.mal_id || item.id || item.title))) {
        throw new Error("This file is not a valid ANIMEVERSE backup.");
      }
      if (!window.confirm("Restore " + backup.items.length + " titles from this backup? This replaces the library currently saved on this device.")) {
        event.target.value = "";
        return;
      }
      state.library = backup.items;
      saveStorage("animeverse-library", state.library);
      for (const [field,key] of [["ratings","animeverse-ratings"],["reviews","animeverse-reviews"],["favorites","animeverse-favorites"],["characterfavorites","animeverse-character-favorites"],["preferredGenres","animeverse-genres"]]) {
        if (backup[field] !== undefined) saveStorage(key, backup[field]);
      }
      if (backup.preferences && typeof backup.preferences === "object") {
        const preferences = backup.preferences;
        if (typeof preferences.displayName === "string") saveStorage("animeverse-name", preferences.displayName.slice(0,24));
        if (["dark","light"].includes(preferences.theme)) saveStorage("animeverse-theme", preferences.theme);
        if (["crimson","violet","ocean","emerald","amber"].includes(preferences.accent)) saveStorage("animeverse-accent", preferences.accent);
        if (typeof preferences.intro === "boolean") saveStorage("animeverse-intro", preferences.intro);
        if (typeof preferences.hideEcchi === "boolean") saveStorage("animeverse-hide-ecchi", preferences.hideEcchi);
        if (typeof preferences.compact === "boolean") saveStorage("animeverse-compact", preferences.compact);
        if (typeof preferences.reducedMotion === "boolean") saveStorage("animeverse-reduced-motion", preferences.reducedMotion);
        applyUserPreferences();
      }
      window.dispatchEvent(new CustomEvent("animeverse:local-change", { detail: { reason: "backup-restore" } }));
      void cacheSavedTitlesOffline();
      render();
      toast("Backup restored successfully.");
    } catch (error) {
      toast(error.message || "Could not read this backup file.");
    } finally {
      event.target.value = "";
    }
    return;
  }
  if (event.target.id === "sort-catalog") {
    state.sortBy = event.target.value;
    if (state.route === "discover" || state.route === "anime-manga") {
      readFilterControls();
      applyCatalogFilters();
    }
  }
  if (event.target.matches("[data-filter]")) state.filters[event.target.dataset.filter] = event.target.value.trim();
});
function readLocationRoute() {
  const cleanTitle = location.pathname.match(/^\/(anime|manga)\/(\d+)(?:\/[^/]+)?\/?$/);
  if (cleanTitle) return { type: "title", resource: cleanTitle[1], id: cleanTitle[2] };
  const hash = location.hash.slice(1);
  const legacyTitle = hash.match(/^title\/(anime|manga)\/(.+)$/);
  if (legacyTitle) return { type: "title", resource: legacyTitle[1], id: decodeURIComponent(legacyTitle[2]) };
  const pathCharacter = location.pathname.match(/^\/character\/(\d+)(?:\/[^/]+)?\/?$/);
  if (pathCharacter) return { type: "character", id: pathCharacter[1] };
  const character = hash.match(/^character\/(.+)$/);
  if (character) return { type: "character", id: decodeURIComponent(character[1]) };
  const sharedList = location.pathname.match(/^\/lists\/([a-z0-9-]+)\/?$/i);
  if (sharedList) return { type: "list", slug: decodeURIComponent(sharedList[1]) };
  const pathRoute = location.pathname.replace(/^\//, "").replace(/\/$/, "");
  if (pathRoute === "lists") return { type: "page", route: "custom-lists" };
  const legacyRoute = PAGE_NAMES[hash] ? (hash === "anime-manga" ? "discover" : hash) : "home";
  const route = pathRoute ? (pathRoute === "home" ? "home" : pathRoute === "anime-manga" ? "discover" : pathRoute === "socials" ? "friends" : pathRoute) : legacyRoute;
  return { type: "page", route: PAGE_NAMES[route] ? route : "home" };
}

window.addEventListener("popstate", () => {
  const current = readLocationRoute();
  if (current.type === "title") { openTitleId(current.id, current.resource, false); return; }
  if (current.type === "character") { openCharacter(current.id, "", "", false); return; }
  state.route = current.route;
  updateRouteMetadata(current.route);
  window.scrollTo(0, 0);
  render();
});

state.selectedGenres = new Set(readStorage("animeverse-genres", []));
const initialLocation = readLocationRoute();
if (initialLocation.type === "page") { state.route = initialLocation.route; updateRouteMetadata(initialLocation.route); }
render();
showIntro();
loadCatalog();
if (initialLocation.type === "title") openTitleId(initialLocation.id, initialLocation.resource, false);
if (initialLocation.type === "character") openCharacter(initialLocation.id, "", "", false);


void restoreSavedTitlesOffline().then(() => cacheSavedTitlesOffline()).catch(error => console.warn("Saved titles offline cache could not be updated:", error.message));

window.addEventListener("storage", event => {
  if (!event.key) return;
  const preferenceKeys = new Set(["animeverse-theme","animeverse-accent","animeverse-compact","animeverse-reduced-motion","animeverse-intro","animeverse-hide-ecchi","animeverse-name"]);
  if (event.key === "animeverse-library") {
    try {
      const updatedLibrary = event.newValue ? JSON.parse(event.newValue) : [];
      if (!Array.isArray(updatedLibrary)) return;
      state.library = updatedLibrary;
      void cacheSavedTitlesOffline();
      render();
      toast("Your library was updated in another tab.");
    } catch {
      console.warn("Could not read library changes from another tab.");
    }
    return;
  }
  if (preferenceKeys.has(event.key)) {
    applyUserPreferences();
    if (event.key === "animeverse-name") {
      const name = readStorage("animeverse-name", "Anime fan") || "Anime fan";
      const topName = document.querySelector("#top-name");
      const topAvatar = document.querySelector("#top-avatar");
      if (topName) topName.textContent = name;
      if (window.AVProfileAvatar) window.AVProfileAvatar();
      else if (topAvatar) topAvatar.textContent = name.charAt(0).toUpperCase();
    }
    if (state.route === "settings") render();
  } else if (["animeverse-ratings","animeverse-reviews","animeverse-favorites","animeverse-character-favorites","animeverse-genres"].includes(event.key)) {
    if (event.key === "animeverse-genres") state.selectedGenres = new Set(readStorage("animeverse-genres", []));
    render();
  }
});
window.addEventListener("online", () => {
  toast("You're back online. Refreshing catalog availability…");
  if (state.catalogFailed) loadCatalog();
});
window.addEventListener("offline", () => {
  toast("You're offline. Your saved library is still available on this device.");
});
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  state.installAvailable = true;
  if (state.route === "settings") render();
});
window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  state.installAvailable = false;
  toast("ANIMEVERSE was added to your home screen.");
  if (state.route === "settings") render();
});
window.addEventListener("animeverse:guest", () => {
  state.recommendationItems = [];
  state.recommendationsError = "";
  render(true);
});
window.addEventListener("animeverse:auth-resolved", () => render(true));
window.addEventListener("animeverse:profile", () => render(true));
window.addEventListener("animeverse:authenticated", () => render(true));

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("/sw.js").catch(error => console.warn("ANIMEVERSE offline shell could not be installed:", error.message));
}
