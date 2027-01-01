const assert = require("node:assert/strict");
const bridgeVm = require("node:vm");
const fs = require("node:fs");
const app = fs.readFileSync("app.js", "utf8");
const chat = fs.readFileSync("chat.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("styles.css", "utf8");
const pagesBuild = fs.readFileSync("scripts/build-pages.sh", "utf8");
const serviceWorker = fs.readFileSync("sw.js", "utf8");
const mangaBridgeSource = fs.readFileSync("manga-bridge.js", "utf8");
const showcase = fs.readFileSync("profile-showcase.js", "utf8");
assert.match(showcase, /const localFirstImpressions = read\("animeverse-first-impressions", \{\}\)/, "guest score evolution can read local first impressions");
assert.match(showcase, /const localRatings = read\("animeverse-ratings", \{\}\)/, "guest score evolution can read local final ratings");
assert.match(showcase, /renderScoreEvolution\?\.\(localFirstImpressions, localRatings, true\)/, "score evolution renders from local ratings even for signed-out visitors");
assert.match(showcase, /const library = signedIn \? read\("animeverse-library", \[\]\) : \[\]/, "signed-out profile collection remains empty");
const friends = fs.readFileSync("friends.js", "utf8");
const sync = fs.readFileSync("sync.js", "utf8");
const auth = fs.readFileSync("auth.js", "utf8");
const motion = fs.readFileSync("motion.js", "utf8");
const lists = fs.readFileSync("custom-lists.js", "utf8");
const profile = fs.readFileSync("profile.js", "utf8");
const libraryUx = fs.readFileSync("library-ux.js", "utf8");
const libraryUxCss = fs.readFileSync("library-ux.css", "utf8");

assert.match(app, /function shuffleItems\(items\)/, "home picks are shuffled per visit");
assert.match(app, /state\.homePicks = shuffleItems/, "home visit picks are refreshed after catalog load");
assert.match(app, /data-home-shuffle/, "home has a one-tap surprise-me control");
assert.match(app, /topMangaRated/, "manga leaderboard loads a dedicated top-rated source");
assert.match(app, /const visibleProviders = state\.detailProvidersExpanded \? providerList : providerList\.slice\(0,6\)/, "provider pills show a compact initial set with an explicit expand option");
assert.match(app, /featuredIndex: Math\.floor\(Math\.random\(\) \* fallbackCatalog\.length\)/, "featured title is not pinned to a hardcoded default");
assert.match(app, /function rankAnimeSearch\(items, query\)/, "all anime searches use the shared global ranking function");
assert.match(app, /\.filter\(item => String\(item\?\.type \|\| ""\)\.toUpperCase\(\) !== "CM"\)/, "commercial entries are excluded from all anime searches");
assert.match(app, /formatPriority = \{ TV: 0, MOVIE: 1, OVA: 2, SPECIAL: 3, "TV SPECIAL": 3 \}/, "anime search prefers TV, Movie, OVA, then Special");
assert.match(app, /SEARCH_TITLE_ALIASES/, "English search aliases match original-language catalog titles");
assert.match(app, /order_by=score&sort=desc/, "anime search includes an independent score-ranked TV query");
assert.match(app, /animeverse-api:v3/, "search cache namespace is invalidated after query strategy changes");
assert.match(app, /compactMeta/, "anime cards use compact rating, year and episode metadata");
assert.match(app, /detail-loading-skeleton/, "detail loading uses a layout-matched skeleton");
assert.match(app, /home-site-footer/, "home includes its own global footer");
assert.match(app, /if \(!window\.AVSync\?\.state\?\.user\)/, "signed-out profile fallback renders only the guest card");
assert.match(css, /content-visibility:auto/, "off-screen page sections skip unnecessary rendering");
const cssWithoutDetailBackdrop = css.replace(/\.title-hero::before\s*\{[^}]*\}/g, "");
assert.doesNotMatch(cssWithoutDetailBackdrop, /(?<!backdrop-)filter:\s*blur\(/, "only the isolated detail backdrop may use a blur filter");
assert.ok(css.includes(".title-hero::before{filter:blur(14px)"), "detail poster ambience is blurred in its isolated backdrop layer");
assert.ok((css.match(/backdrop-filter\s*:/g) || []).length <= 15, "Phase 4B poster and trailer controls preserve the existing backdrop-filter performance budget");
assert.match(css, /home-discovery-preview \.card-row::-webkit-scrollbar/, "home trending rail hides its horizontal scrollbar");
assert.match(css, /\.home-hero \.hero-content h1\{[^}]*font-size:clamp\(40px,4\.5vw,64px\)/, "flagship Home hero keeps its display scale");
assert.match(app, /settings-panel-icon">\$\{icon\("lock"\)\}/, "Account uses a distinct lock icon");
assert.match(css, /\.settings-preference-list\{border:0/, "Experience uses a flat preference list with hairline row dividers");
assert.match(css, /\.rank-poster:before\{content:""/, "leaderboard poster slots show a paint placeholder");
assert.match(pagesBuild, /esbuild@0\.25\.0 app\.js[\s\S]*--minify/, "Pages build minifies app.js");
assert.match(pagesBuild, /esbuild@0\.25\.0 styles\.css[\s\S]*--minify/, "Pages build minifies styles.css");
assert.doesNotMatch(app, /isAttackOnTitanQuery|ensureAttackOnTitanMain|prioritizeAnimeSearch|snickers|attack on skytree/, "anime search ranking contains no title-specific hacks");
assert.doesNotMatch(app, /FRIEREN_FALLBACK|FEATURED_FALLBACK_ART/, "featured hero has no Frieren-only fallback");
assert.match(css, /::-webkit-search-cancel-button/, "native search clear button is hidden");
assert.match(app, /favorite \? "Favorited" : "Favorite"/, "detail favorite button uses title case");
assert.ok(app.includes("profile: () => window.profileView?.() || profileView()"), "profile route uses the full profile module");
assert.match(app, /data-leaderboard-type="manga"/, "leaderboard has a manga category");
assert.match(app, /Number\.isInteger\(Number\(sourceId\(item\)\)\) && Number\(sourceId\(item\)\) > 0/, "leaderboard rows without valid detail IDs are excluded");
assert.match(chat, /data-chat-emoji/, "chat supports quick emoji insertion");
assert.match(chat, /data-chat-copy/, "chat supports copying a message");
assert.match(chat, /data-chat-unread/, "chat updates unread badges");
const moreStart = html.indexOf('id="mobile-more-menu"');
const navStart = html.indexOf('class="mobile-nav"');
const overflowMenu = html.slice(moreStart, navStart);
const mobileNav = html.slice(navStart);
assert.ok(!overflowMenu.includes('data-route="friends"'), "Socials is not duplicated in the overflow menu");
assert.ok(mobileNav.includes('data-route="friends"'), "Socials remains in the bottom navigation");
assert.ok(app.includes('["community", "leaderboards", "settings"]'), "Socials does not activate the overflow-menu button");
assert.ok(pagesBuild.includes("profile-showcase.js") && pagesBuild.includes("profile-showcase.css") && pagesBuild.includes("chat.js") && pagesBuild.includes("sw-update.js") && pagesBuild.includes("sw-update.css"), "Cloudflare Pages artifact includes profile showcase and chat runtime files");
assert.ok(pagesBuild.includes("motion.js"), "Cloudflare Pages artifact includes the motion runtime");
assert.ok(pagesBuild.includes("cp index.html legal.html") && pagesBuild.includes("app.js library-ux.js library-ux.css avatar-studio.js sync.js"), "Pages copy step publishes avatar-studio.js");
assert.ok(pagesBuild.includes("for asset in canonical.js auth.js manga-bridge.js library-ux.js avatar-studio.js") && pagesBuild.includes("app.js library-ux.js library-ux.css avatar-studio.js sync.js"), "Pages minification loop includes avatar-studio.js");
assert.ok(pagesBuild.includes("test -s dist/avatar-studio.js"), "Pages artifact asserts avatar-studio.js exists");
assert.match(serviceWorker, /animeverse-shell-v118/, "Phase 2 auth assets invalidate the offline shell cache");
assert.match(serviceWorker, /auth\.js\?v=20270101-p4b-fixes-v2/, "auth UI is precached with the current release version");
assert.match(serviceWorker, /styles\.css\?v=20270101-p4c-rescue-pr1-v2/, "Phase 3 styles are precached with the current release version");
assert.match(serviceWorker, /motion\.js\?v=20261230-pr110-v1/, "motion runtime is precached by the service worker");
assert.match(html, /mobile-search-toggle/, "mobile topbar exposes the expandable search control");
assert.match(motion, /prefers-reduced-motion: reduce/, "motion runtime respects reduced-motion preferences");
assert.match(motion, /document\.documentElement\.dataset\.motion === "reduce"/, "motion runtime respects the in-app Reduce motion switch");
assert.match(css, /html\[data-motion="reduce"\]/, "in-app Reduce motion disables the CSS animation layer");
assert.match(motion, /data-hold-delete/, "destructive actions require a completed hold gesture on pointer devices");
assert.match(motion, /1600\);/, "success confirmation remains visible 500ms longer");
assert.match(motion, /av-shelf-stretch/, "horizontal poster shelves use restrained edge resistance");
assert.match(motion, /av-content-handoff/, "skeleton replacement triggers a content handoff");
assert.match(motion, /av-route-enter/, "route changes use a lightweight transition");
assert.doesNotMatch(motion, /av-tilt-active|pointer tilt/i, "poster hover remains restrained without tilt gimmicks");
assert.match(css, /\.anime-card:hover \.poster-wrap img\{transform:scale\(1\.03\)\}/, "poster hover uses a restrained 1.03 scale");
assert.match(css, /\.rank-meta\s*\{\s*display:flex;[^}]*gap:6px/, "leaderboard type and year metadata have visible separation");
assert.match(css, /\.hero-meta\s*\{[^}]*ui-monospace[^}]*font-variant-numeric:\s*tabular-nums/, "home hero metadata uses tabular monospace numerals");
assert.doesNotMatch(css, /\.anime-card:hover \.poster-wrap,\s*\.anime-card:focus-within \.poster-wrap\s*\{[^}]*box-shadow:\s*0 8px 22px[^}]*\}/, "poster hover has no legacy glow");
assert.match(css, /animation:intro-enter-in \.38s/, "intro entrance animation stays under 400ms");
assert.match(css, /\.anime-card:hover \.card-title[^\{]*\{text-decoration:underline/, "poster title underlines on hover");
assert.match(motion, /touchmove/, "mobile sheets use a rubber-band pull gesture");
assert.match(motion, /data-glide-group/, "recommendation filter groups use a shared sliding pill");
assert.match(app, /class="av-status-chips" data-glide-group/, "library status chips expose the shared sliding pill");
assert.match(app, /class="library-tabs" data-glide-group/, "library tabs expose the shared sliding pill");
assert.match(app, /class="search-type-tabs" data-glide-group/, "Discover tabs expose the shared sliding pill");
assert.match(profile, /class="av-editor-tabs" data-glide-group/, "Edit Profile tabs expose the shared sliding pill");
assert.match(app, /leaderboard-switch[\s\S]{0,100}data-glide-group/, "leaderboard tabs expose the shared sliding pill");
assert.match(app, /data-glide-pill data-status-choice/, "library status choices participate in the sliding pill");
assert.match(css, /\.toggle:active \{ transform:scaleX\(1\.12\) scaleY\(\.9\); \}/, "settings toggles squash on press");
assert.match(css, /\.av-status-chips\.has-glide-active::before/, "library status pill glides between statuses");
assert.doesNotMatch(css, /button\[data-action="favorite"\] svg,\.av-heart-toggle svg \{[^}]*transition:fill/i, "favorite heart motion avoids layout/paint property transitions");
assert.match(motion, /data-chat-share-open/, "share and message popovers anchor to their trigger");
assert.match(chat, /aria-haspopup="true" aria-expanded="false"/, "chat action menu exposes its trigger relationship to assistive technology");
assert.doesNotMatch(motion, /gsap|framer-motion|anime\.js|lottie/i, "motion runtime has no animation-library dependency");
assert.match(app, /data-progress-quick/, "library offers an optimistic +1 episode or chapter action");
assert.match(app, /async function quickProgress/, "quick progress sync can roll back on cloud failure");
assert.match(app, /av-heart-pop/, "favorite toggle triggers liquid-heart feedback");
assert.match(app, /data-action="character-favorite" data-key=.*av-heart-wrap/, "character favorites use the same liquid heart treatment");
assert.match(app, /data-hold-delete title="Hold to clear this device library"/, "clearing a library requires a hold");
assert.match(app, /class="leaderboard-switch \$\{manga \? "is-manga"/, "leaderboard Anime/Manga switch has a gliding active state");
assert.match(auth, /auth-mode-switch ' \+ \(signup \? 'is-signup'/, "auth tabs have a shared sliding active pill");
assert.match(lists, /draggable="true" data-list-item-index/, "custom list entries support drag reordering");
assert.match(lists, /data-hold-delete title="Hold to delete this list"/, "custom list deletion requires a hold");
assert.match(lists, /AVMotion\?\.start\(saveButton\)/, "saving a custom list morphs into progress feedback");
assert.match(profile, /data-progress-target="avatar"/, "avatar upload has a progress target");
assert.match(profile, /AVMotion\?\.start\(button\)/, "Edit Profile save begins button progress feedback");
assert.match(profile, /AVMotion\?\.finish\(button, true\)/, "Edit Profile save holds its success state before rerender");
assert.match(css, /av-liquid-heart/, "favorite hearts use a liquid spring animation");
assert.match(css, /av-skeleton-handoff/, "skeleton handoff uses opacity and transform");
assert.match(css, /av-button-progress/, "async action buttons morph into progress indicators");
assert.ok(serviceWorker.includes("/profile-showcase.js?v=20270101-p4c-bugbash-v2") && serviceWorker.includes("/profile-showcase.css?v=20261227-pr93-v1"), "offline shell caches profile showcase assets");
assert.match(serviceWorker, /request\.destination === "script" \|\| request\.destination === "style"/, "JS and CSS use online-first revalidation");
assert.match(serviceWorker, /return \(await caches\.match\(request\)\) \|\| Response\.error\(\)/, "JS/CSS retain cached offline fallback");
const cacheName = serviceWorker.match(/^const CACHE_NAME = ["']([^"']+)["'];?$/m)?.[1];
assert.ok(cacheName && cacheName.startsWith("animeverse-shell-"), "service worker declares the expected shell cache namespace");
assert.match(css, /\.title-hero::before\{[^}]*filter:blur\(/, "detail pages use a blurred poster backdrop");
assert.match(css, /\.card-row-skeleton \.poster-wrap\.skeleton/, "home catalog loading posters use shimmer geometry");
assert.match(css, /\.modal-root \.detail-modal,\.modal-root \.form-dialog\{[^}]*border-radius:21px 21px 0 0/, "mobile quick actions use bottom-sheet geometry");
assert.match(css, /\.av-delete-backdrop\{display:grid;place-items:center;padding:16px\}/, "account deletion confirmation is centered with mobile edge spacing");
assert.match(css, /\.av-onboarding-step \.av-onboarding-actions\{position:sticky/, "onboarding actions stay thumb-reachable while the step scrolls");
assert.match(app, /dna\.meaningfulEntries === 1 \? "SIGNAL" : "SIGNALS"/, "Taste DNA uses singular and plural labels correctly");
assert.doesNotMatch(app, /title="Surprise me">⤨|featured title[^<]*[‹›]/, "featured controls use SVG icons instead of missing glyphs");
assert.doesNotMatch(profile, /<fieldset|<legend|LIVE PREVIEW|av-settings-mark/, "profile editor uses modern groups without legacy fieldsets or redundant preview");
assert.doesNotMatch(app, /ANIMEVERSE CONTROL ROOM|settings-hero-mark/, "settings no longer uses the control-room banner");
const matureFilter = app.slice(app.indexOf("function isMatureTitle"), app.indexOf("\nfunction isEcchiTitle"));
assert.doesNotMatch(matureFilter, /r\s*\+|r\s*-\s*17\+/i, "R+ and R-17+ ratings are not treated as adult content");
assert.match(app, /function isEcchiTitle\(item\)/, "ecchi filtering is a separate optional preference");
assert.match(app, /data-setting="hide-ecchi"/, "users can opt into hiding ecchi titles from Settings");
assert.match(css, /\.leaderboard-summary/, "leaderboard has responsive summary styling");
assert.match(app, /function mangaBridgeView\(item\)/, "anime details render the manga continuation panel");
assert.match(app, /function franchiseTimelineView\(item\)/, "anime details render a relation-backed franchise timeline");
assert.match(app, /Kaiju No\. 8: Mission Recon/, "Kaiju franchise timeline uses the canonical English compilation-film title");
assert.match(app, /knownFranchiseIds\[currentId\]/, "known multi-season franchises are excluded as a complete group, not only by direct sequel links");
assert.match(app, /option\.label\.toUpperCase\(\)/, "manga bridge option labels use the same uppercase treatment across franchises");
assert.match(css, /\.review-read-more\{[^}]*background:transparent/, "review expansion is styled as a clean text action, not a gray button");
assert.match(css, /\.toast-region:has\(\.sw-update-toast\)/, "PWA update notice is moved away from the right-side detail facts panel");
assert.match(css, /\.manga-bridge-source-row \.manga-bridge-suggest \{[^}]*text-decoration:underline/, "manga correction link is visibly underlined");
assert.match(css, /\.if-liked-bucket \.card-title \{[^}]*overflow-wrap:anywhere/, "recommendation titles wrap instead of being harshly clipped");
const detailViewStart = app.indexOf("function detailPageView()");
const detailViewEnd = app.indexOf("\nfunction fact(", detailViewStart);
const detailView = app.slice(detailViewStart, detailViewEnd);
assert.ok(detailView.indexOf("</aside></div>") < detailView.indexOf("detailRecommendationBuckets(item, related)"), "full-width recommendations render after the two-column detail layout");
assert.match(app, /knownEntry\?\.type \|\|/, "franchise connections prefer catalog media types before inferring Movie, OVA and Special labels");
assert.match(app, /const franchiseEnglishTitles =/, "franchise connection labels use canonical English names for audited franchises");
assert.match(app, /function detailRecommendationBuckets\(item, related = \[\]\)/, "anime details render three evidence-based recommendation buckets");
assert.ok(app.includes("isLateFranchiseEntry"), "standalone recommendations exclude numbered sequel seasons");
assert.ok(app.includes("Sign in to connect"), "signed-out socials render a guest state instead of a loading skeleton");
assert.match(app, /data-recommendation-bucket=/, "each recommendation lane exposes a stable test hook");
assert.match(app, /title: "Shorter TV Series · 2–12 eps"/, "shorter bucket is explicitly limited to TV series with 2–12 episodes");
assert.match(css, /\.if-liked-grid \{ display:grid; grid-template-columns:minmax\(0,1fr\)/, "recommendation lanes stack full-width below the detail columns");

assert.match(app, /data-franchise-timeline=/, "franchise timeline exposes a stable testable section");
assert.match(app, /data-manga-bridge=/, "manga bridge section is keyed to its anime source");
assert.ok(html.includes('manga-bridge.js?v=20261227-pr93-v1'), "manga bridge data module is loaded before app runtime");
assert.ok(pagesBuild.includes("manga-bridge.js"), "Pages artifact includes the manga bridge data module");
const bridgeSandbox = { window: {} };
bridgeVm.runInNewContext(mangaBridgeSource, bridgeSandbox);
const bridgeApi = bridgeSandbox.window.AVMangaBridge;
const frierenS1 = bridgeApi.get(52991);
const frierenS2 = bridgeApi.get(59978);
assert.equal(frierenS1.nextChapter, 61, "Frieren season 1 maps to verified chapter 61");
assert.equal(frierenS2.nextChapter, 81, "Frieren season 2 maps to verified chapter 81");
for (const mapping of [frierenS1, frierenS2]) {
  assert.equal(mapping.nextChapter, mapping.adaptedThrough + 1, "manga handoff follows the verified adapted-through chapter");
  assert.equal(mapping.sources.length, 2, "each manga handoff has two independent chapter-guide sources");
}
assert.equal(bridgeApi.get(16499), null, "unverified anime titles never receive an inferred manga chapter");
assert.equal(bridgeApi.get(55701).nextChapter, 140, "Demon Slayer Hashira Training maps to chapter 140");
assert.equal(bridgeApi.get(59192).nextChapter, 158, "Demon Slayer Infinity Castle Part 1 maps to chapter 158");
assert.equal(bridgeApi.get(51009).nextChapter, 138, "Jujutsu Kaisen season 2 maps to chapter 138");
assert.equal(bridgeApi.get(11061).nextChapter, 340, "Hunter x Hunter 2011 maps to chapter 340");
assert.equal(bridgeApi.get(49387).nextChapter, 101, "Vinland Saga season 2 restarts chapter 101");
assert.equal(bridgeApi.get(49387).nextChapterPage, 1, "Vinland Saga page-level handoff preserves the unadapted opening of chapter 101");
assert.equal(bridgeApi.get(57555).nextChapter, 53, "Chainsaw Man Reze Arc maps to chapter 53");
assert.equal(bridgeApi.get(51535).complete, true, "Attack on Titan final special is marked as a complete adaptation, not a fake continuation");
assert.equal(bridgeApi.get(16498).nextChapter, 35, "Attack on Titan season 1 maps to chapter 35");
assert.equal(bridgeApi.get(25777).nextChapter, 51, "Attack on Titan season 2 maps to chapter 51");
assert.equal(bridgeApi.get(35760).nextChapter, 73, "Attack on Titan season 3 part 1 maps to chapter 73");
assert.equal(bridgeApi.get(38524).nextChapter, 91, "Attack on Titan season 3 part 2 maps to chapter 91");
assert.equal(bridgeApi.get(40028).nextChapter, 117, "Attack on Titan Final Season part 1 maps to chapter 117");
assert.equal(bridgeApi.get(48583).nextChapter, 131, "Attack on Titan Final Season part 2 maps to chapter 131");
assert.equal(bridgeApi.get(44511).readingOptions[0].page, 23, "Chainsaw Man season 1 preserves the remaining pages in chapter 38");
assert.equal(bridgeApi.get(59192).readingOptions[0].page, 7, "Demon Slayer Infinity Castle preserves the uncovered pages in chapter 157");
assert.equal(bridgeApi.entries().length, 23, "curated manga handoff catalog grows to 23 source-backed anime entries");
assert.equal(bridgeApi.get(32182).nextChapter, 51, "Mob Psycho 100 season 1 maps to chapter 51");
assert.equal(bridgeApi.get(37510).nextChapter, 92, "Mob Psycho 100 season 2 maps to chapter 92");
assert.equal(bridgeApi.get(50172).complete, true, "Mob Psycho 100 season 3 is marked as a complete manga adaptation");
assert.equal(bridgeApi.get(38883).nextChapter, 293, "Haikyu!! TO THE TOP maps to chapter 293");
assert.equal(bridgeApi.get(52588).nextChapter, 39, "Kaiju No. 8 season 1 maps to chapter 39");
assert.equal(bridgeApi.get(59177).nextChapter, 83, "Kaiju No. 8 season 2 maps to chapter 83");


assert.equal(bridgeApi.get(58567).readingOptions.length, 2, "Solo Leveling exposes both evidence-backed catch-up and next-arc reading paths");
assert.ok(bridgeApi.entries().every(mapping => mapping.sources.length >= 2), "every curated mapping includes at least two chapter-guide sources");

const timelineStart = app.indexOf("function franchiseTimelineView(");
const timelineEnd = app.indexOf("\nfunction detailPageView()", timelineStart);
assert.ok(timelineStart >= 0 && timelineEnd > timelineStart, "franchise timeline renderer exists");
const timelineRenderer = bridgeVm.runInNewContext(app.slice(timelineStart, timelineEnd) + "\nfranchiseTimelineView", {
  state: { library: [{ mal_id: 1001, type: "TV", libraryStatus: "completed" }] },
  isManga: () => false,
  animeKey: item => "anime:" + String(item.mal_id || item.id),
  titleOf: item => item.title,
  sourceId: item => item.mal_id,
  titlePath: (resource, id, title) => "/" + resource + "/" + id + "/" + String(title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
  escapeHtml: value => String(value),
  icon: name => "<svg>" + name + "</svg>"
});
const timelineHtml = timelineRenderer({
  mal_id: 1002,
  type: "TV",
  title: "Current Show",
  relations: [
    { relation: "Prequel", entry: [{ mal_id: 1001, type: "anime", name: "Prequel Show" }] },
    { relation: "Sequel", entry: [{ mal_id: 1003, type: "anime", name: "Sequel Show" }] }
  ]
});
assert.ok(timelineHtml.includes("You’ve completed 1 of 3 entries (33%)"), "franchise completion meter derives its count from completed library entries");
assert.ok(timelineHtml.indexOf("Prequel Show") < timelineHtml.indexOf("Current Show") && timelineHtml.indexOf("Current Show") < timelineHtml.indexOf("Sequel Show"), "franchise timeline orders prequels, current title and sequels");
const aotTimelineHtml = timelineRenderer({
  mal_id: 16498,
  type: "TV",
  title: "Attack on Titan",
  relations: []
});
assert.equal((aotTimelineHtml.match(/<li class=/g) || []).length, 7, "Attack on Titan timeline contains all seven curated main-series entries");
for (const title of ["Attack on Titan Season 2", "Attack on Titan Season 3", "Attack on Titan Season 3 Part 2", "Attack on Titan: The Final Season", "Attack on Titan: The Final Season Part 2", "Attack on Titan: The Final Chapters"]) {
  assert.ok(aotTimelineHtml.includes(title), "Attack on Titan timeline includes " + title);
}
assert.doesNotMatch(aotTimelineHtml, /Shingeki no Kyojin|Sousou no Frieren/, "curated franchise timeline uses consistent English display titles");
const frierenTimeline = timelineRenderer({ mal_id: 59978, type: "TV", title: "Sousou no Frieren 2nd Season", relations: [] });
assert.ok(frierenTimeline.includes("Frieren: Beyond Journey's End") && frierenTimeline.includes("Frieren: Beyond Journey's End Season 2"), "both Frieren seasons share a consistent English two-entry timeline");
const kaijuTimeline = timelineRenderer({ mal_id: 52588, type: "TV", title: "Kaijuu 8-gou", relations: [] });
assert.ok(kaijuTimeline.includes("Kaiju No. 8 Season 2") && kaijuTimeline.includes("Kaiju No. 8: Mission Recon"), "both Kaiju seasons use the same curated three-entry English franchise chain");
assert.equal((kaijuTimeline.match(/<li class=/g) || []).length, 3, "Kaiju franchise chain has two seasons and its released compilation movie");
const kaijuS2Timeline = timelineRenderer({ mal_id: 59177, type: "TV", title: "Kaijuu 8-gou Season 2", relations: [] });
assert.equal((kaijuS2Timeline.match(/<li class=/g) || []).length, 3, "Kaiju season 2 renders the same three-entry franchise chain as season 1");
assert.ok(kaijuS2Timeline.includes("Kaiju No. 8: Mission Recon"), "Kaiju season 2 uses the canonical released movie title too");
assert.doesNotMatch(aotTimelineHtml, /% complete/, "franchise completion percentage is not duplicated beside the count");

const bridgeStart = app.indexOf("function mangaBridgeView(item)");
const bridgeEnd = app.indexOf("\nfunction franchiseTimelineView", bridgeStart);
const bridgeRenderer = bridgeVm.runInNewContext(app.slice(bridgeStart, bridgeEnd) + "\nmangaBridgeView", {
  window: { AVMangaBridge: { get: () => ({
    animePart: "Season 1",
    adaptedThrough: 34,
    nextChapter: 35,
    mangaMalId: 23390,
    mangaTitle: "Attack on Titan",
    volume: 9,
    note: "Continue at chapter 35 in volume 9.",
    sources: [{ label: "Guide A", url: "https://example.com/a" }, { label: "Guide B", url: "https://example.com/b" }]
  }) } },
  isManga: () => false,
  sourceId: () => 16498,
  titleOf: () => "Attack on Titan",
  titlePath: () => "/manga/23390/attack-on-titan",
  safeExternalUrl: value => value,
  escapeHtml: value => String(value),
  icon: () => "<svg></svg>"
});
const bridgeHtml = bridgeRenderer({ title: "Attack on Titan" });
assert.match(bridgeHtml, /Continue at chapter 35 in volume 9\./, "manga bridge keeps volume information in the note");
assert.doesNotMatch(bridgeHtml, /volume 9\. · Volume 9/i, "manga bridge does not repeat a volume already present in the note");
assert.match(bridgeHtml, /github\.com\/Luciferly03\/Animeverse\/issues\/new/, "mapping suggestions open a browser-based issue form instead of mailto");
assert.match(bridgeHtml, /manga-bridge-source-row/, "mapping suggestion is grouped inline with its sources");


const qualityStart = app.indexOf("const RECOMMENDATION_MIN_SCORE");
const qualityEnd = app.indexOf("\nfunction fallbackImage", qualityStart);
const qualitySource = app.slice(qualityStart, qualityEnd);
const recommendationHelpers = bridgeVm.runInNewContext(`
  const uniqueItems = items => {
    const seen = new Set();
    return items.filter(item => {
      const key = (item.type === "Manga" ? "manga:" : "anime:") + String(item.mal_id ?? item.id ?? item.title);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const isManga = item => item.type === "Manga";
  const isMatureTitle = () => false;
  const isEcchiTitle = () => false;
  const readStorage = () => false;
  const cleanDisplayText = value => String(value || "").trim();
  const titleOf = item => item.title_english || item.title || "Untitled";
  const sourceId = item => String(item.mal_id ?? item.id ?? titleOf(item));
  const animeKey = item => (item.type === "Manga" ? "manga:" : "anime:") + String(item.mal_id ?? item.id ?? item.title);
  const animeGenres = item => (item.genres || []).map(genre => String(genre.name || genre));
  ${qualitySource}
  ({ filterRecommendationCandidates, recommendationFranchiseRoot, recommendationFranchiseKey, buildRecommendationTasteDNA, recommendationToneFit, scoreRecommendationCandidates })
`);
const franchiseFixtures = [
  { mal_id: 1, title: "Gintama: The Very Final", type: "Movie", score: 9.0 },
  { mal_id: 2, title: "Gintama Season 4", type: "TV", score: 9.1 },
  { mal_id: 3, title: "Gintama Season 2", type: "TV", score: 8.8 },
  { mal_id: 4, title: "Gintama: Enchousen", type: "TV", score: 8.7 },
  { mal_id: 5, title: "Gintama. Silver Soul Arc - Second Half War", type: "TV", score: 8.6 },
  { mal_id: 6, title: "Attack on Titan Season 3 Part 2", type: "TV", score: 9.0 },
  { mal_id: 7, title: "Attack on Titan: The Final Chapters", type: "TV", score: 9.0 },
  { mal_id: 8, title: "Bleach: Thousand-Year Blood War", type: "TV", score: 9.0 },
  { mal_id: 9, title: "Black Clover Season 2", type: "TV", score: 8.0 },
  { mal_id: 10, title: "Kingdom Season 3", type: "TV", score: 8.0 },
  { mal_id: 11, title: "Steel Ball Run: JoJo's Bizarre Adventure", type: "TV", score: 9.0 },
  { mal_id: 12, title: "JoJo's Bizarre Adventure Part 7: Steel Ball Run", type: "TV", score: 9.1 },
  { mal_id: 13, title: "Horror Collector", type: "TV", score: 5.79, genres: [{ name: "Horror" }] },
  { mal_id: 14, title: "Spy x Family", type: "TV", score: 8.2 },
  { mal_id: 15, title: "Spy x Family Season 2", type: "TV", score: 8.4 },
  { mal_id: 16, title: "Fullmetal Alchemist", type: "TV", score: 8.1 },
  { mal_id: 17, title: "Fullmetal Alchemist: Brotherhood", type: "TV", score: 9.1 },
  { mal_id: 18, title: "Naruto", type: "TV", score: 8.3 },
  { mal_id: 19, title: "Naruto Shippuuden", type: "TV", score: 8.4 },
  { mal_id: 20, title: "Gintama: The Movie: The Final Chapter: Be Forever Yorozuya", type: "TV", score: 8.7 },
  { mal_id: 21, title: "Fullmetal Alchemist", type: "Manga", score: 9.0 },
  { mal_id: 22, title: "Mob Psycho 100 II", type: "TV", score: 8.5 },
  { mal_id: 23, title: "A Certain Dark Item", type: "TV", score: 7.49 }
];
const filteredFranchiseFixtures = recommendationHelpers.filterRecommendationCandidates(franchiseFixtures);
const dnaFixtures = [
  { mal_id: 701, title: "Completed Action", type: "TV", libraryStatus: "completed", genres: [{ name: "Action" }, { name: "Adventure" }] },
  { mal_id: 702, title: "Currently Watching Comedy", type: "TV", libraryStatus: "watching", genres: [{ name: "Comedy" }] },
  { mal_id: 703, title: "Dropped Dark Thriller", type: "TV", libraryStatus: "dropped", genres: [{ name: "Thriller" }, { name: "Psychological" }], synopsis: "betrayal and psychological games" }
];
const dnaRatings = { "anime:701": 10, "anime:702": 5, "anime:703": 10 };
const dna = recommendationHelpers.buildRecommendationTasteDNA(dnaFixtures, dnaRatings);
assert.ok(dna.genreWeights.Action > dna.genreWeights.Comedy, "completed and highly rated titles carry more Taste DNA weight");
assert.equal(dna.genreWeights.Thriller, undefined, "a dropped thriller does not create a negative or positive genre vote");
assert.equal(dna.toneWeights.betrayal, undefined, "a single dropped dark show cannot distort the user's tone profile");
const scoredFixtures = [
  { mal_id: 710, title: "Short Action Story", type: "TV", media_type: "anime", score: 8.2, episodes: 12, status: "Finished Airing", genres: [{ name: "Action" }] },
  { mal_id: 711, title: "Long Action Story", type: "TV", media_type: "anime", score: 8.5, episodes: 24, status: "Finished Airing", genres: [{ name: "Action" }] },
  { mal_id: 712, title: "Filler Action Story", type: "TV", media_type: "anime", score: 8.1, episodes: 12, status: "Finished Airing", genres: [{ name: "Action" }], themes: [{ name: "Filler" }] },
  { mal_id: 713, title: "Unfinished Action Story", type: "TV", media_type: "anime", score: 8.4, episodes: 10, status: "Currently Airing", genres: [{ name: "Action" }] },
  { mal_id: 714, title: "Wrong Media Story", type: "TV", media_type: "manga", score: 9.5, episodes: 10, status: "Finished Airing", genres: [{ name: "Action" }] }
];
const localRanked = recommendationHelpers.scoreRecommendationCandidates(scoredFixtures, dnaFixtures, dnaRatings,
  { tone: 15, pacing: 80, stakes: 20 }, { completedOnly: true, weekendBinge: true, noFiller: true });
assert.deepEqual(Array.from(localRanked, item => item.mal_id), [710], "local filters run after hard anime exclusions and before ranking");
assert.ok(localRanked[0].recommendationMatchScore >= 0 && localRanked[0].recommendationMatchScore <= 100, "deterministic match scores stay within 0–100");
assert.ok(recommendationHelpers.recommendationToneFit({ title: "Psychological betrayal thriller", genres: [{ name: "Thriller" }] }, { tone: 100 }) < recommendationHelpers.recommendationToneFit({ title: "Warm wholesome comedy", genres: [{ name: "Comedy" }] }, { tone: 100 }), "The Dial favors the selected lighthearted end of the tone spectrum");
const sequelLeakFixtures = [
  { mal_id: 301, title: "Bungo Stray Dogs 5", type: "TV", score: 8.2 },
  { mal_id: 302, title: "Bungo Stray Dogs 4", type: "TV", score: 8.1 },
  { mal_id: 303, title: "Higurashi: When They Cry - Kai", type: "TV", score: 8.0 },
  { mal_id: 304, title: "Kuma Kuma Kuma Bear Punch!", type: "TV", score: 7.2 },
  { mal_id: 305, title: "86", type: "TV", score: 8.2 },
  { mal_id: 306, title: "Odd Taxi", type: "TV", score: 8.1 }
];
const sequelLeakFiltered = recommendationHelpers.filterRecommendationCandidates(sequelLeakFixtures);
assert.doesNotMatch(JSON.stringify(sequelLeakFiltered), /Bungo Stray Dogs [45]|Higurashi: When They Cry - Kai|Kuma Kuma Kuma Bear Punch/i, "bare-number, Kai and Punch sequels never enter standalone recommendations");
assert.ok(sequelLeakFiltered.some(item => item.title === "86"), "numeric standalone title 86 is not mistaken for a sequel");
assert.equal(recommendationHelpers.recommendationFranchiseRoot(sequelLeakFixtures[0]), recommendationHelpers.recommendationFranchiseRoot(sequelLeakFixtures[1]), "Bungo Stray Dogs numbered seasons share a franchise root");
assert.equal(JSON.stringify(Array.from(filteredFranchiseFixtures, item => item.mal_id)), JSON.stringify([14, 16, 18]), "recommendations exclude sequels, finales, movies and low-score entries, and deduplicate franchise remakes");
assert.equal(recommendationHelpers.recommendationFranchiseRoot(franchiseFixtures[10]), recommendationHelpers.recommendationFranchiseRoot(franchiseFixtures[11]), "alternate Steel Ball Run title forms resolve to one JoJo franchise root");
assert.equal(recommendationHelpers.recommendationFranchiseRoot(franchiseFixtures[15]), recommendationHelpers.recommendationFranchiseRoot(franchiseFixtures[16]), "Fullmetal Alchemist and Brotherhood resolve to one franchise root");
assert.equal(recommendationHelpers.recommendationFranchiseKey(franchiseFixtures[15]), recommendationHelpers.recommendationFranchiseKey(franchiseFixtures[20]), "anime and manga adaptations share one franchise identity");
assert.ok(!filteredFranchiseFixtures.some(item => item.mal_id === 21), "Find my anime never returns manga entries");
assert.ok(!filteredFranchiseFixtures.some(item => item.mal_id === 22), "Find my anime rejects roman-numeral sequel titles such as Mob Psycho 100 II");
assert.ok(!filteredFranchiseFixtures.some(item => item.mal_id === 23), "Known spin-offs do not enter standalone discovery shelves");
assert.equal(recommendationHelpers.recommendationFranchiseRoot(franchiseFixtures[17]), recommendationHelpers.recommendationFranchiseRoot(franchiseFixtures[18]), "Naruto and Shippuden resolve to one franchise root");
const attackRoot = { mal_id: 16498, title: "Attack on Titan", type: "TV", score: 8.5 };
assert.equal(JSON.stringify(Array.from(recommendationHelpers.filterRecommendationCandidates([attackRoot, ...franchiseFixtures], { excludeFranchise: attackRoot }), item => item.mal_id)), JSON.stringify([14, 16, 18]), "detail recommendations exclude the current title's entire franchise");
const recStart = app.indexOf("function detailRecommendationBuckets(item, related = [])");
const recEnd = app.indexOf("\nfunction detailPageView()", recStart);
const recommendationRenderer = bridgeVm.runInNewContext(app.slice(recStart, recEnd) + "\ndetailRecommendationBuckets", {
  state: {
    anime: [
      { mal_id: 1002, title: "Short Commit Pick", type: "TV", score: 8.2, episodes: 12, genres: [{ name: "Comedy" }] },
      { mal_id: 1003, title: "Too Long Pick", type: "TV", score: 8.1, episodes: 13, genres: [{ name: "Action" }] },
      { mal_id: 1004, title: "Darker Pick", type: "TV", score: 8.3, episodes: 24, genres: [{ name: "Psychological" }, { name: "Thriller" }] },
      { mal_id: 1005, title: "Current Show Season 2", type: "TV", score: 8.1, episodes: 12, genres: [{ name: "Action" }] },
      { mal_id: 1006, title: "Upcoming Short Film", type: "Movie", episodes: 1, status: "Not yet aired", genres: [{ name: "Action" }] },
      { mal_id: 1007, title: "One Episode Special", type: "Special", episodes: 1, genres: [{ name: "Action" }] },
      { mal_id: 1008, title: "Upcoming TV Pick", type: "TV", episodes: 12, status: "Upcoming", genres: [{ name: "Action" }] },
      { mal_id: 1009, title: "From the New World", type: "TV", score: 8.1, episodes: 25, genres: [{ name: "Action" }, { name: "Psychological" }] },
      { mal_id: 1010, title: "Boogiepop Phantom", type: "TV", score: 7.8, episodes: 12, genres: [{ name: "Psychological" }, { name: "Mystery" }] },
      { mal_id: 1011, title: "Boogiepop and Others", type: "TV", score: 7.4, episodes: 18, genres: [{ name: "Psychological" }, { name: "Mystery" }] }
    ],
    topRated: [], airing: [], trending: [], seasonNow: [], completed: [], upcoming: [], homePicks: [], recommendationItems: [], detailRecommendationPool: [],
    detailLoading: false
  },
  isManga: item => item.type === "Manga",
  filterRecommendationCandidates: recommendationHelpers.filterRecommendationCandidates,
  recommendationFranchiseKey: recommendationHelpers.recommendationFranchiseKey,
  recommendationFranchiseRoot: recommendationHelpers.recommendationFranchiseRoot,
  sourceId: item => String(item.mal_id),
  titleOf: item => item.title_english || item.title || "Untitled",
  animeKey: item => "anime:" + String(item.mal_id),
  uniqueItems: items => {
    const seen = new Set();
    return items.filter(item => {
      const id = String(item.mal_id);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  },
  safeCatalog: items => items,
  animeGenres: item => (item.genres || []).map(genre => genre.name || genre),
  cards: items => items.map(item => "<article>" + item.title + "</article>").join(""),
  escapeHtml: value => String(value)
});
const bucketHtml = recommendationRenderer(
  { mal_id: 999, title: "Current Show", type: "TV", genres: [{ name: "Action" }], relations: [{ relation: "Sequel", entry: [{ mal_id: 1005, type: "anime", name: "Current Show Season 2" }] }] },
  [{ mal_id: 1001, title: "Same Vibe Pick", type: "TV", score: 8.4, genres: [{ name: "Action" }] }]
);
assert.match(bucketHtml, /data-recommendation-bucket="same-vibe"[\s\S]*?Same Vibe Pick/, "Same Vibe uses genre-matched catalog recommendations");
assert.doesNotMatch(bucketHtml, /Current Show Season 2/, "sequels from the current franchise are excluded from every lane");
assert.doesNotMatch(bucketHtml.match(/data-recommendation-bucket="shorter-commit"[\s\S]*?<\/section>/)?.[0] || "", /Upcoming Short Film|One Episode Special|Upcoming TV Pick/, "movies, specials and unreleased titles are never shorter-series picks");
assert.doesNotMatch(bucketHtml.match(/data-recommendation-bucket="shorter-commit"[\s\S]*?<\/section>/)?.[0] || "", /Same Vibe Pick/, "a title already shown in Same Vibe is not repeated in Shorter Commit");
assert.doesNotMatch(bucketHtml.match(/data-recommendation-bucket="darker-deeper"[\s\S]*?<\/section>/)?.[0] || "", /Darker Pick.*Darker Pick/, "a recommendation cannot be duplicated inside a lane");
assert.match(bucketHtml, /data-recommendation-bucket="shorter-commit"[\s\S]*?Short Commit Pick/, "Shorter Commit selects titles with at most 12 episodes");
assert.doesNotMatch(bucketHtml.match(/data-recommendation-bucket="shorter-commit"[\s\S]*?<\/section>/)?.[0] || "", /Too Long Pick/, "Shorter Commit excludes titles above 12 episodes");
assert.match(bucketHtml, /data-recommendation-bucket="darker-deeper"[\s\S]*?Darker Pick/, "Darker / Deeper Take selects psychological and thriller titles");
const bucketCards = [...bucketHtml.matchAll(/<article>(.*?)<\/article>/g)].map(match => match[1]);
assert.equal(bucketCards.filter(title => title === "From the New World").length, 1, "a darker title already used in Same Vibe never repeats in Darker / Deeper Take");
assert.equal(bucketCards.filter(title => /Boogiepop/i.test(title)).length, 1, "Boogiepop Phantom and Boogiepop and Others share one franchise slot across all buckets");
const darkerBucketHtml = bucketHtml.match(/data-recommendation-bucket="darker-deeper"[\s\S]*?<\/section>/)?.[0] || "";
assert.doesNotMatch(darkerBucketHtml, /From the New World|Boogiepop/i, "Darker / Deeper Take excludes every franchise already assigned to an earlier bucket");

assert.match(app, /data-manga-bridge-suggest/, "manga bridge lets users suggest corrections with source evidence");

assert.ok(serviceWorker.includes("/manga-bridge.js?v=20261227-pr93-v1"), "offline shell caches the manga bridge data module");

assert.match(app, /<a class="rank-row rank-row-premium" href=/, "leaderboard rows are real title links");
assert.ok(app.includes('alt="${escapeHtml(title)} poster"'), "leaderboard posters have descriptive alt text");
assert.match(friends, /av-social-guest-layout[\s\S]*?Find your people[\s\S]*?Shared collections[\s\S]*?Private chats/, "signed-out Socials uses an asymmetric feature preview");
assert.match(auth, /data-auth-close/, "auth gate has a visible close action");

assert.match(css, /\.mobile-chat-unread/, "mobile unread badge is styled");
assert.match(app, /const compactMeta =/, "card metadata uses a compact, readable line");
assert.match(app, /Year unknown/, "recommendation cards visibly label unavailable year metadata");
assert.match(app, /cards\(bucket\.items, \{ recommendation: true \}\)/, "recommendation cards explicitly render score, year and episode metadata fields");
assert.doesNotMatch(app, /author\.type \?/, "author type metadata is not appended to displayed author names");
for (const asset of ["canonical.js", "auth.js", "manga-bridge.js", "app.js", "profile.js", "friends.js", "chat.js", "styles.css"]) {
  const htmlVersion = html.includes(asset + "?v=") ? html.split(asset + "?v=")[1].split('"')[0] : "";
  const shellVersion = serviceWorker.includes("/" + asset + "?v=") ? serviceWorker.split("/" + asset + "?v=")[1].split('"')[0] : "";
  assert.ok(htmlVersion && htmlVersion === shellVersion, asset + " cache-busting version matches the service-worker shell");
}
assert.match(app, /let results = await fetchCategory\(state\.searchType\)/, "single-category anime search results are mutable before ranking");
assert.match(app, /rankAnimeSearch\(uniqueItems\(\[\.\.\.\(state\.searchResults\[type\] \|\| \[\]\), \.\.\.incoming\]\), state\.searchQuery\)/, "anime pagination reapplies global ranking and commercial filtering");
assert.match(css, /\.global-search input \{ flex: 1 1 0; min-width: 0; width: auto; box-sizing: border-box;/, "global search input shrinks without clipping the first character");
assert.match(showcase, /icon:"◆",title:"Collector"/, "public Collector achievement uses a visible icon glyph");
assert.match(showcase, /title:"Collector"[\s\S]*?viewBox="0 0 24 24"/, "private Collector achievement uses a vector icon instead of a missing font glyph");
assert.doesNotMatch(app, /frieren-featured-fallback\.svg/, "hero has no orphaned title-specific SVG fallback");
assert.match(app, /type=tv&order_by=members&sort=desc/, "anime search asks the upstream catalog for popular TV adaptations");
assert.match(html, /id="search-input"/, "Discover uses the persistent topbar search input");
assert.doesNotMatch(app, /discover-query|discover-search-form/, "Discover does not render or bind a duplicate search form");
assert.match(app, /const activeCount = state\.searchType === "all"/, "search toolbar derives counts from rendered result lists");
const localRefs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]).filter(value => !value.startsWith("/") && !value.startsWith("#") && !/^[a-z][a-z0-9+.-]*:/i.test(value));
assert.deepEqual(localRefs, [], "all local index.html assets and legal links are root-relative for deep routes");
assert.match(showcase, /profile\.favorite_genres[\s\S]*library\.flatMap/, "profile genre explorer uses saved genres plus collection genres");
assert.match(fs.readFileSync("profile.js", "utf8"), /genreCount/, "top profile genre count uses the same combined genre source as Genre Explorer");

const updateClient = fs.readFileSync("sw-update.js", "utf8");
const updateStyles = fs.readFileSync("sw-update.css", "utf8");
assert.ok(html.includes('href="/sw-update.css?v=20261227-pr93-v1"'), "PWA update notification styles are loaded with a cache-busting version");
assert.ok(html.includes('src="/sw-update.js?v=20261227-pr93-v1"'), "PWA update notification controller is loaded with a cache-busting version");
assert.ok(serviceWorker.includes("self.skipWaiting()"), "new service workers activate without waiting for old tabs to close");
assert.ok(serviceWorker.includes("self.clients.claim()"), "new service workers take control of existing clients");
assert.ok(serviceWorker.includes('"/sw-update.js?v=20261227-pr93-v1"') && serviceWorker.includes('"/sw-update.css?v=20261227-pr93-v1"'), "PWA update assets are versioned in the offline shell");
assert.ok(updateClient.includes("registration.update()"), "the page explicitly checks for a new service-worker version");
assert.ok(updateClient.includes("controllerchange"), "the page detects when a new service worker takes control");
assert.ok(updateClient.includes("A new ANIMEVERSE version is ready."), "returning users receive a clear update notification");
assert.ok(updateClient.includes("location.reload()"), "users can refresh into the newly activated app");
assert.ok(updateStyles.includes(".sw-update-refresh"), "the update refresh action has a dedicated accessible style");


assert.match(app, /function recommendationFranchiseRoot\(item\)/, "recommendations derive franchise roots from title variants and normalized sequel markers");
assert.match(app, /key: "boogiepop", pattern: \/\\bboogiepop\\b\/i/, "Boogiepop entries share one cross-title franchise root");
assert.match(app, /RECOMMENDATION_MIN_SCORE = 7/, "recommendation lanes enforce a seven-out-of-ten quality floor");
assert.match(app, /function scoreRecommendationCandidates\(candidates, library, ratings, dial, filters\)/, "recommendation ranking is a deterministic local scoring pass");
assert.match(app, /const mediaType = String\(item\.media_type \|\| item\.mediaType \|\| ""\)\.toLowerCase\(\)/, "hard exclusions require explicit anime media type before scoring");
assert.match(app, /filterRecommendationCandidates\(\(Array\.isArray\(candidates\) \? candidates : \[\]\)\.filter/, "hard exclusions are applied before recommendation scoring");
assert.match(app, /function buildRecommendationTasteDNA\(library, ratings = \{\}\)/, "Taste DNA is derived locally from library signals and ratings");
assert.match(app, /String\(item\.libraryStatus \|\| ""\)\.toLowerCase\(\) === "dropped"\) continue/, "dropped titles never become negative Taste DNA votes regardless of status casing");
assert.match(app, /function recommendationResultsMarkup\(\)/, "recommendation results are built from cached catalog data");
assert.match(app, /Your preferences stay on this device/, "recommendation UI explains local preference handling without developer jargon");
assert.match(app, /visibleLibraryCount = window\.AVSync\?\.state\?\.user \? state\.library\.length : 0/, "guest sidebar library badge is always zero");
assert.match(app, /data-leaderboard-type="manga"/, "leaderboard retains its anime and manga category switch");
assert.doesNotMatch(app, /leaderboard-summary/, "leaderboard avoids redundant KPI tiles");
assert.match(css, /backdrop-filter:\s*blur\(14px\)/, "sticky topbar blurs the scrolling content behind it");
assert.match(css, /background:\s*rgba\(13, 13, 18, \.97\)/, "sticky topbar has a near-opaque fallback surface");
const avatarSyncSource = fs.readFileSync("sync.js", "utf8");
assert.match(avatarSyncSource, /av-avatar-preset-art-/, "avatar presets use branded vector artwork rather than platform emoji");
assert.doesNotMatch(avatarSyncSource, /icon:"[🌙🦊🔥🌸⚔️🐉]/, "avatar presets no longer use raw OS emoji glyphs");


assert.match(app, /if \(!item \|\| isManga\(item\)/, "Find my anime rejects manga before scoring");
const findAnimeLoader = app.match(/function loadPersonalizedRecommendations\(\) \{[\s\S]*?\n\}/)?.[0] || "";
assert.doesNotMatch(findAnimeLoader, /fetchJSON\(/, "Find my anime performs no additional Jikan or catalog requests");
assert.match(app, /detailRecommendationPool: \[\]/, "detail recommendations keep a dedicated expanded candidate pool");
assert.match(app, /slider\("tone","Story tone"/, "The Dial exposes a live tone slider");
assert.match(app, /slider\("pacing","Pacing"/, "The Dial exposes a live pacing slider");
assert.match(app, /slider\("stakes","Stakes"/, "The Dial exposes a live stakes slider");
assert.match(app, /filterButton\("completedOnly","Completed only"/, "Completed Only is a local recommendation filter");
assert.match(app, /filterButton\("weekendBinge","Weekend binge"/, "Weekend Binge is a local 12-episode filter");
assert.match(app, /filterButton\("noFiller","No filler"/, "No Filler is a local filter");
assert.match(app, /saveStorage\("animeverse-rec-dial", state\.recommendationDial\)/, "Dial preferences persist locally");
assert.match(app, /saveStorage\("animeverse-rec-filters", state\.recommendationFilters\)/, "recommendation filters persist locally");
assert.match(app, /const savedFranchises = new Set/, "saved franchise roots are excluded before scoring");
assert.match(app, /a certain dark item/i, "known spin-off entry is excluded from standalone recommendations");
assert.match(app, /const trendingFranchises = new Set\(trendingItems\.map\(recommendationFranchiseKey\)\)[\s\S]*?const currentlyAiringItems = franchiseUnique\(airingSource, trendingFranchises, 8\)/, "Currently airing excludes franchises already used by Trending now");
assert.match(app, /const trendingItems = franchiseUnique\(\[\.\.\.recentTrending, \.\.\.safeCatalog\(state\.anime\)\], new Set\(\), 10\)/, "Trending has an independent franchise budget and does not consume seasonal titles");
assert.match(app, /section\("Currently airing", "Fresh episodes and stories unfolding right now\.", currentlyAiringItems\)/, "Currently airing is deduplicated against Trending now");
assert.match(app, /const gemBaseFilter = item => isRecommendationStandalone\(item\)[\s\S]*?Number\(item\.score\) >= 7\.0/, "Hidden gems use the requested 7.0 score floor and standalone anime filter");
assert.match(app, /const hiddenGems = \(nicheGems\.length >= 4 \? nicheGems : broaderGems\.length >= 4 \? broaderGems : expandedGems\)\.slice\(0, 6\)/, "Hidden gems target four to six franchise-unique titles with progressively broader popularity fallback");
assert.match(app, /const nicheGems = filterRecommendationCandidates\(gemPool\.filter/, "Hidden-gem fallback thresholds are applied after franchise deduplication");
assert.match(app, /const knownSpinOff = \/a certain dark item\/i\.test\(titleText\)/, "known spin-offs are excluded from standalone anime recommendations");
assert.match(app, /variants\.some\(value => \/\\b\(\?:ii/, "Roman-numeral sequel checks cover every title variant");
assert.match(app, /hiddenGemsExtra/, "Hidden gems have an additional catalog page to avoid a one-card shelf");
assert.match(css, /\.toast-region:has\(\.sw-update-toast\) \{ left: 50%; right: auto; bottom: 24px/, "service-worker update toast is bottom-centered");
assert.match(css, /#auth-gate \.auth-close-button \{ position:absolute; z-index:5; top:15px; right:15px/, "auth close control is inset from the card corner");
const profileSource = fs.readFileSync("profile.js", "utf8");
assert.match(profileSource, /avatarPresets = \[/, "profile editor defines its own avatar preset collection");
assert.match(profileSource, /item\.svg/, "profile editor renders custom SVG avatar artwork");
assert.doesNotMatch(profileSource, /animeversesupport@gmail\.com/, "profile frontend contains no support-email privilege check");
assert.match(fs.readFileSync("robots.txt", "utf8"), /Sitemap: https:\/\/www\.animeverse\.aclclouds\.online\/sitemap\.xml/, "robots sitemap uses the canonical www host");

assert.match(app, /status=airing&order_by=members/, "Currently airing has an independent catalog fallback");
assert.match(app, /const nextYearItems = franchiseUnique\(state\.upcomingNextYear, comingSoonFranchises, 8\)/, "Next year excludes franchises already in Coming soon");
assert.match(app, /numericInstallment = variants\.some/, "bare trailing-number sequels are excluded");
assert.match(app, /knownSubtitleSequel/, "known Kai and Punch subtitle sequels are excluded");
assert.match(app, /key: "bungo stray dogs"/, "Bungo Stray Dogs seasons share one franchise root");
assert.match(app, /key: "higurashi"/, "Higurashi subtitle sequels share one franchise root");
assert.match(app, /key: "kuma kuma kuma bear"/, "Kuma Kuma Kuma Bear subtitle sequels share one franchise root");
assert.match(app, /!!window\.AVSync\?\.state\?\.user && state\.library\.some/, "guest saved indicators do not expose saved state");
assert.match(app, /const visibleLibrary = signedInUser \? state\.library : \[\]/, "Settings counts use the same signed-in library visibility");
assert.match(css, /\.toggle\[aria-checked="true"\] \{ background: var\(--accent\); \}/, "active settings toggle follows selected accent");
assert.match(css, /\.auth-mode-switch \{ position:relative; overflow:hidden/, "auth sliding pill is clipped to its rounded track");
assert.match(css, /\.auth-clean-card \{\s*position:relative/, "auth close control is anchored to its card");
assert.match(css, /\.auth-mode-switch\{min-height:52px;flex-shrink:0/, "mobile auth switch keeps a stable touch target");
assert.match(css, /#auth-gate \.auth-visual-panel\{display:none\}/, "desktop auth art panel is hidden on mobile");
assert.match(css, /\.settings-rail\{display:flex;flex-wrap:nowrap/, "Settings tabs remain horizontally scrollable on mobile");
assert.match(css, /\.av-profile-form>\.av-editor-tabs\{align-self:start/, "Edit Profile tabs do not stretch vertically");
assert.match(css, /-webkit-box-shadow:0 0 0 1000px #121218 inset/, "Chrome autofill retains the dark auth field surface");
assert.match(showcase, /av-profile-mini-stats/, "profile highlights retain the stats row");
assert.doesNotMatch(showcase, /Profile strength/, "profile highlights remove the duplicate progress meter");
assert.match(auth, /You already have an account with this email/, "duplicate signup uses plain-English recovery copy");
assert.match(lists, /av-list-skeleton/, "Custom Lists loading uses card-shaped skeletons");
assert.match(app, /state\.catalogReady && source\.length >=/, "leaderboard pagination waits until initial catalog loading completes");

console.log("ANIMEVERSE discovery, profile, chat, mobile UI and cache strategy checks passed.");

 
// Gemini live-site audit regressions: mature content defaults, legal links, guest actions and review length.
assert.match(app, /function isMatureTitle\(item\)/, "mature titles are identified before public catalog rendering");
assert.match(app, /function safeCatalog\(items\)/, "public catalog lists filter mature titles by default");
assert.match(app, /Number\(item\.popularity\) > 2500/, "hidden gems exclude mainstream popularity ranks");
assert.match(app, /Popular this season/, "seasonal home row is clearly labeled");
assert.match(app, /\["\/seasons\/now\?limit=24", "seasonNow"\]/, "seasonal carousel uses the current-season catalog endpoint");
assert.match(app, /Read more/, "long source reviews are expandable instead of bloating the detail page");
assert.match(app, /window\.scrollTo\(0, 0\)/, "route changes reset the document scroll position");
assert.match(app, /You’re exploring as a guest/, "guest settings explain how to sign in");
assert.match(html, /href="\/legal\.html#privacy"/, "app footer links to the privacy section");
assert.match(friends, /av-taste-match/, "friend collections expose the Taste Match comparison feature");
assert.match(friends, /shared\.length >= 3/, "Taste Match avoids scoring tiny samples");
assert.match(css, /\.av-taste-match/, "Taste Match has responsive presentation styles");
const legal = fs.readFileSync("legal.html", "utf8");
assert.match(auth, /href="\/legal\.html#terms"/, "auth gate links to terms");
assert.match(auth, /href="\/legal\.html#privacy"/, "auth gate links to privacy");
assert.match(friends, /data-auth-open>Sign in or create account/, "guest Socials gate has a working sign-in action");
assert.doesNotMatch(legal, /Keep it updated as the product, data flows/, "internal legal drafting note is removed");

assert.match(app, /async function loadMoreCatalog\(\)/, "anime and manga catalog support pagination");
assert.match(app, /searchPages: \{ anime: 1, manga: 1 \}/, "search results track independent anime and manga pages");
assert.match(app, /searchHasMore: \{ anime: true, manga: true \}/, "search pagination tracks whether more results are available");
assert.match(app, /page=\$\{nextSearchPage\}/, "search can fetch additional result pages instead of stopping at the first 24");
assert.match(app, /data-action="load-more-catalog"/, "catalog exposes a load-more control");
assert.match(app.slice(app.indexOf("function isRecommendationStandalone"), app.indexOf("\nfunction filterRecommendationCandidates")), /isMatureTitle\(item\)/, "recommendations filter mature titles before scoring");
assert.ok(app.includes("The highest-rated stories."), "leaderboards use the clean fan-facing page heading");

assert.match(app, /if \(route === "anime-manga"\) return "\/anime-manga"/, "Anime & Manga has its own catalog route");
assert.match(app, /"anime-manga": catalogView/, "Anime & Manga renders the full catalog view independently of Discover");
assert.match(fs.readFileSync("profile.js", "utf8"), /Choose a username to create a shareable public link/, "profile does not show a fake /username URL");

assert.match(app, /Where to read/, "manga detail pages include official reading-service discovery");
assert.match(app, /justwatch\.com\//, "missing title-specific stream links fall back to a regional JustWatch availability lookup");
assert.match(app, /provider-logo provider-logo-mark[\s\S]*platform\.name\.split\(\/\\s\+\//, "stream providers render provider-name monograms rather than relying on a missing icon font");
assert.match(app, /provider-logo provider-logo-mark[\s\S]*JW/, "regional availability fallback is clearly labeled with the JustWatch monogram");
assert.match(app, /Watch official trailer/, "title trailers open on their source platform instead of an empty embedded frame");

const worker = fs.readFileSync("worker.js", "utf8");
assert.ok(worker.includes("image && /^https:\\/\\//i.test(image)"), "crawler social images are restricted to HTTPS URLs");
const proxy = fs.readFileSync("proxy.js", "utf8");
const vercel = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
assert.match(app, /API_FALLBACKS = \["https:\/\/api\.jikan\.moe\/v4"\]/, "catalog has a Jikan fallback if Tenrai is unavailable");
assert.match(app, /requestFrom\(fallback\)/, "fallback provider is attempted after retryable primary API errors");
assert.match(app, /function titlePath\(resource, id, title\)/, "anime and manga detail pages have clean shareable URLs");
assert.match(app, /function readLocationRoute\(\)/, "clean URLs and legacy hash links are both routable");
assert.match(app, /pathCharacter = location\.pathname\.match/, "character profiles use clean path URLs");
assert.match(app, /`\/character\/\$\{encodeURIComponent\(characterId\)\}/, "opening a character pushes a clean URL instead of a hash URL");
assert.match(app, /rank-poster-fallback/, "leaderboard poster failures receive a local fallback");
assert.match(worker, /async function withTitleMetadata/, "crawler receives title-specific server-rendered metadata on Worker hosting");
assert.match(worker, /TITLE_ROUTE\.test\(pathname\)/, "Worker serves the app shell for clean title URLs");
assert.match(worker, /CHARACTER_ROUTE\.test\(pathname\)/, "Worker serves the app shell for clean character URLs");
assert.ok(vercel.rewrites.some((rule) => rule.source === "/anime/:id/:slug"), "Vercel rewrites clean anime title URLs");
assert.ok(vercel.rewrites.some((rule) => rule.source === "/manga/:id/:slug"), "Vercel rewrites clean manga title URLs");

assert.match(app, /function updatePageMetadata\(item, resource, id\)/, "detail pages update their document and social metadata");
assert.match(app, /function updateRouteMetadata\(route\)/, "section navigation resets document metadata");
assert.match(app, /api\.jikan\.moe\/v4/, "catalog fallback points to Jikan v4");
assert.match(app, /requestFrom\(API\)/, "primary Tenrai API remains first choice");
assert.match(app, /requestFrom\(fallback\)/, "Jikan fallback is only attempted after retryable Tenrai failures");
assert.match(worker, /withTitleMetadata/, "Worker adds per-title crawler metadata");
assert.match(worker, /https:\/\/api\.tenrai\.org\/v1/, "Worker resolves title metadata from the catalog API");
assert.ok(vercel.rewrites.some((rule) => rule.source === "/anime/:id/:slug"), "Vercel handles clean anime detail URLs");
assert.ok(vercel.rewrites.some((rule) => rule.source === "/manga/:id/:slug"), "Vercel handles clean manga detail URLs");

assert.match(app, /const legacyRoute = PAGE_NAMES\[hash\]/, "legacy hash routes remain supported when loading at the site root");

assert.match(worker, /https:\/\/api\.jikan\.moe/, "Worker CSP and crawler metadata allow the Jikan fallback");

assert.match(app, /function appRoutePath\(route\)/, "primary navigation uses clean paths rather than hashes");
assert.match(app, /skip-intro-on-load/, "direct title URLs bypass the intro overlay");
assert.doesNotMatch(html, /history\.replaceState\(null, "", location\.pathname \+ location\.search \+ "#"/, "HTML shell does not rewrite clean routes back to hashes");
assert.match(worker, /"\/socials": \{/, "Worker has crawlable metadata for Socials");

assert.doesNotMatch(html, /Catalog data via Tenrai API with Jikan fallback|Tenrai API with Jikan fallback/, "catalog providers are not exposed in the global footer");

assert.match(app, /Array\.isArray\(item\.streaming\)/, "detail pages prefer direct catalog streaming links");
assert.doesNotMatch(app, /google\.com\/search\?q=/, "watch providers no longer send users to generic Google searches");

assert.doesNotMatch(html, /data-route="community"/, "unfinished community rooms are not exposed in primary navigation");
assert.match(app, /data-route="friends">Meet other fans/, "home community teaser leads to live Socials");

assert.match(app, /hero\.querySelector\("\.hero h1"\)/, "featured Home title updates target the page h1");
assert.match(app, /recommendation-grid/, "recommendation results use a balanced grid");
assert.match(css, /\.recommendation-grid\{grid-template-columns:repeat\(4/, "recommendation grid uses four columns on desktop");

assert.ok(app.includes('<h1>${escapeHtml(titleOf(featured))}</h1>'), "featured Home title is the page h1");
assert.doesNotMatch(app + friends + legal, /favourite/i, "user-facing copy uses consistent American English spelling");

assert.match(proxy, /async function proxy\(request\)/, "Vercel serves title-specific metadata before the SPA shell");
assert.match(proxy, /API_BASES = \["https:\/\/api\.tenrai\.org\/v1", "https:\/\/api\.jikan\.moe\/v4"\]/, "Vercel metadata uses the catalog fallback chain");
assert.ok(vercel.proxy?.entrypoint === "proxy.js", "Vercel Routing Middleware is configured for detail metadata");
assert.doesNotMatch(JSON.stringify(vercel.proxy), /matcher/, "Vercel matcher is configured only in proxy.js to avoid conflicting declarations");
assert.match(proxy, /export const config = \{\s*matcher:/, "proxy.js owns the Vercel route matcher");

assert.match(app, /\[404, 429\]\.includes\(primaryError\.status\)/, "catalog falls back when Tenrai lacks an endpoint as well as during outages");



assert.equal((sync.match(/id="av-anime-search"/g) || []).length, 1, "onboarding Step 3 renders exactly one anime search input");
assert.match(sync, /onboardingFallbackAnime/, "onboarding favorites have a local fallback catalog");
assert.match(sync, /window\.AVFetchCatalog\(path\)/, "onboarding requests share the app catalog cache and rate limiter");
assert.doesNotMatch(sync, /api\.jikan\.moe\/v4/, "onboarding no longer bypasses the shared catalog provider");
assert.match(app, /animeverse-api:v4:/, "catalog responses persist in localStorage across app opens");
assert.match(app, /catalogInflight = new Map\(\)/, "identical catalog requests are deduplicated while in flight");
assert.match(app, /age < CACHE_TTL \* 12/, "catalog serves stale data while refreshing in the background");
assert.match(app, /popularSeasonItems = franchiseUnique\(state\.seasonNow, trendingFranchises, 8\)/, "Popular this season excludes Trending now franchises");
assert.match(profile, /top-avatar-preset/, "topbar renders the selected avatar preset artwork");
assert.match(profile, /avatarPresets\.find\(item => item\.id === currentProfile\.preferences\?\.avatar_preset\)/, "topbar selects the same avatar preset as the profile page");
assert.match(profile, /esc\(name\) \+ ' avatar">/, "uploaded topbar avatar includes accessible alternative text");
assert.match(css, /\.library-progress\{display:grid;grid-template-columns:minmax\(0,1fr\)/, "library progress controls stack vertically inside narrow cards");
assert.match(app, /class="library-progress-label"[^>]*>\$\{watched\}\$\{total \? "\/" \+ total : ""\} \$\{unit\}/, "library progress uses compact single-line chapter and episode labels");
assert.match(css, /#auth-gate \.auth-mode-switch button\.active\{background:transparent;box-shadow:none;border-radius:999px\}/, "auth active tab cannot draw a second pill over the sliding indicator");
assert.match(css, /#auth-gate \.auth-mode-switch::before\{border-radius:999px\}/, "auth sliding indicator uses rounded pill geometry");

assert.doesNotMatch(app, /TONIGHT’S PICK|home-kicker|Browse catalog →|Explore all \$\{icon\("arrow"\)\}/, "Home no longer renders the flagged eyebrow, kickers, or routine arrows");
assert.doesNotMatch(app, /av-preview-label|rank-open|<span>0[1-5]<\/span>|settings-hero-glow|PREFERENCES SAVED ON THIS DEVICE/, "guest Library, leaderboard rows, and Settings omit the flagged labels and decoration");
assert.match(css, /\.av-library-guest-intro > \.button \{ display: table/, "guest Library CTA occupies its own line");
assert.match(css, /\.av-library-guest-intro > small \{ display: block/, "guest Library helper copy sits below the CTA");
assert.match(css, /body:has\(\.community-preview-layout\) \.page-content \{ min-height: 0; \}/, "Socials page releases the full-viewport minimum height that created the dead void");
assert.match(css, /\.hero-poster \{ aspect-ratio: 0\.708/, "Home hero poster reserves the artwork's natural aspect ratio");
assert.doesNotMatch(html, /#i-spark/, "recommendation navigation no longer references the sparkle symbol");
assert.match(app, /icon\("sliders"\).*The Dial/s, "The Dial uses a controls icon instead of a sparkle");
assert.match(app, /icon\("refresh-cw"\)\} Refresh my matches/, "Refresh my matches uses a refresh icon instead of a sparkle");
assert.match(css, /\.settings-profile-card \{ border-color: transparent/, "Settings profile callout is flattened into the parent panel");
assert.match(css, /\.settings-theme-preview \{ border-color: transparent/, "Settings appearance preview removes the third nested border");
assert.equal((css.match(/:root\s*\{/g) || []).length, 1, "styles.css has one canonical :root token block");
assert.ok((css.match(/!important/g) || []).length <= 573, "visual audit adds no !important overrides");

assert.ok(html.includes("app.js?v=20270101-p4c-rescue-pr1-v1"), "HTML references the Phase 4B follow-up app bundle version");
assert.ok(html.includes("styles.css?v=20270101-p4c-rescue-pr1-v3"), "HTML references the Phase 4B follow-up stylesheet version");
assert.match(html, /sync\.js\?v=20270101-p4c-socials-v2/, "HTML references the Phase 4C sync bundle version");

assert.match(serviceWorker, /sync\.js\?v=20270101-p4c-socials-v2/, "offline shell precaches the Phase 4C sync bundle");
assert.match(serviceWorker, /animeverse-shell-v118/, "offline shell cache is bumped for the Phase 4B review fixes");
assert.match(serviceWorker, /app\.js\?v=20270101-p4c-rescue-pr1-v1/, "offline shell precaches the Phase 4B follow-up app bundle");
assert.match(serviceWorker, /styles\.css\?v=20270101-p4c-rescue-pr1-v2/, "offline shell precaches the Phase 4C stylesheet");

assert.match(sync, /client\.from\("profile_private_details"\)\.select\("\*"\)/, "DOB and private settings load from the owner-only private table");
assert.match(sync, /cover_url: cover, status: entry\.status/, "library sync writes the canonical cover_url column");
assert.doesNotMatch(sync, /cover_url: cover, cover_image: cover/, "library sync no longer writes the duplicate cover_image column");
assert.doesNotMatch(sync, /episodes_watched: entry\.episodes_watched/, "library sync no longer writes the duplicate episodes_watched column");
assert.doesNotMatch(profile, /profile\.preferences\?\./, "public profile rendering does not expose private profile preferences");
assert.match(app, /detailReviewLimit/, "detail reviews are paginated");
assert.match(app, /data-action="load-more-leaderboard"/, "anime and manga leaderboards support pagination");
assert.match(app, /data-action="expand-review"/, "full review text is inserted only after an explicit Read more action");
assert.match(app, /home-hero-topline[\s\S]*hero-poster-slot/, "Home hero separates title metadata from the poster for mobile stacking");
assert.match(app, /discover-genre-strip[\s\S]*discover-filter-details/, "Discover keeps genre pills visible outside the collapsed filter panel");
assert.match(app, /poster-score/, "Catalog cards show a compact score badge over poster artwork");
assert.match(app, /Sign in to save to your library/, "Signed-out card and hero save controls explain the required sign-in");
assert.match(app, /Sign in to save this title to your library/, "Guest save actions request contextual authentication copy");
assert.match(auth, /animeverse:auth-context/, "Auth gate supports contextual sign-in messages without changing auth flows");
assert.match(app, /provider-pill-list[\s\S]*provider-pill/, "Where to watch and read services render as compact pill badges");
assert.match(app, /trailer-thumbnail[\s\S]*img\.youtube\.com/, "Title details use a YouTube trailer thumbnail with a play affordance");
assert.match(app, /const rows = ranked\.slice\(3\)/, "Leaderboard rows begin at rank four");
assert.match(app, /const podium = ranked\.slice\(0,3\)/, "Leaderboard podium uses the true top three");
assert.match(app, /providerList\.length > 6/, "Streaming provider expansion appears whenever more than six services exist");
assert.match(app, /class="leaderboard-podium"/, "Leaderboard renders a dedicated top-three podium");
assert.doesNotMatch(app, /av-mark-completed/, "Library editor has no duplicate Completed footer action");
assert.match(lists, /data-list-template="weekend"[\s\S]*data-list-template="mind"[\s\S]*data-list-template="comfort"/, "Empty custom lists offer three starter templates");
assert.match(css, /\.home-hero-topline[\s\S]*@media\(max-width:760px\)[\s\S]*\.home-hero \.hero-poster-slot/, "Home hero stacks the poster and copy on mobile");
assert.match(css, /\.card-save\{width:36px;height:36px;min-width:36px;min-height:36px[^}]*\}/, "Quick-add targets are at least 36px on desktop");
assert.match(css, /\.card-save\{width:44px;height:44px;min-width:44px;min-height:44px[^}]*\}/, "Quick-add targets are at least 44px on touch layouts");
assert.match(css, /rgba\(255,255,255,\.85\)/, "Hero active controls have high-contrast indicators");
assert.match(css, /\.breadcrumb\.is-home #current-section\{display:none\}/, "Desktop hides the redundant Home breadcrumb label");
assert.match(app, /socialProfile = state\.route === "friends" \? window\.AVFriends\?\.getProfile/, "Public friend profiles contribute a nested Socials breadcrumb");
assert.match(friends, /getProfile:\(\) => state\.profile/, "Friends exposes its active public profile for breadcrumb rendering");
assert.ok(html.includes("friends.js?v=20270101-p4c-rescue-pr1-v2") && serviceWorker.includes("/friends.js?v=20270101-p4c-rescue-pr1-v2"), "Friends breadcrumb asset cache key is synchronized");

assert.match(css, /\.av-mal-date-row input[^}]*box-sizing:border-box/, "Library date inputs stay within their row");

assert.match(app, /expanded \? "Read less" : "Read more"/, "expanded reviews can be collapsed again");
assert.doesNotMatch(app, /<details class="review-read-more"/, "full review text is not kept in the initial page DOM");
assert.match(app, /page=101/, "hidden-gems discovery queries beyond the mainstream catalog pages");
assert.doesNotMatch(app, /inaka no hitozuma-tachi/i, "mature filtering contains no hardcoded title exceptions");
assert.match(app, /attack on titan\\|shingeki no kyojin\\|your name/, "mainstream hits are excluded from hidden gems");
assert.match(app, /const recentTrending = safeCatalog\(state\.trending\)\.filter/, "Trending now is built from recent catalog titles");
assert.match(app, /const trendingItems = franchiseUnique\(\[\.\.\.recentTrending, \.\.\.safeCatalog\(state\.anime\)\], new Set\(\), 10\)/, "Trending has an independent franchise budget and does not consume seasonal titles");
assert.match(app, /DISPLAY_TITLE_OVERRIDES/, "catalog title labels normalize common romaji and English aliases");
assert.match(app, /"31043": "Erased"/, "Erased uses normal title casing");
assert.match(app, /"20": \["20", "1735", "34566", "28755"\]/, "Naruto and Shippuden are treated as one franchise");
assert.match(app, /finaleMovie/, "finale movies are filtered out of recommendation entry points");
assert.match(app, /const signedIn = !!window\.AVSync\?\.state\?\.user;\s*const safeLibrary = signedIn \? safeCatalog\(state\.library\) : \[\]/, "guest home does not display private library entries");
assert.match(app, /if \(!window\.AVSync\?\.state\?\.user\)\s*\{\s*return '<section class="av-profile-panel av-profile-guest"/, "guest library route asks for sign-in instead of showing seeded personal data");
assert.match(app, /window\.AVSync\?\.state\?\.user && item\.recommendationSource/, "personalized recommendation reasons are hidden from guests");
assert.match(app, /animeverse:guest", \(\) => \{\s*state\.recommendationItems = \[\]/, "signing out clears previously personalized recommendation results");
assert.match(app, /function leaderboardSkeletonRows\(count = 8\)/, "leaderboards use row-shaped skeletons while loading");
assert.match(app, /leaderboardSkeletonRows\(8\)/, "leaderboard initial loading uses row skeletons");
assert.match(app, /alt="\$\{escapeHtml\(characterName\)\} portrait"/, "character portraits have meaningful alt text");
assert.match(app, /alt="\$\{escapeHtml\(voiceName\)\} portrait"/, "voice actor portraits have meaningful alt text");
assert.doesNotMatch(app, /alt=""/, "character and voice actor images do not use empty alt text");
assert.match(app, /readStorage\("animeverse-intro", false\)/, "the splash intro is opt-in rather than a first-visit gate");
assert.match(html, /id="intro" aria-hidden="true" hidden/, "intro is hidden in the initial HTML to prevent a flash or gate");
assert.match(css, /\.card-title > a\{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap\}/, "trending card titles ellipsize instead of clipping");
assert.match(css, /\.mobile-nav\{background:rgba\(13,13,18,\.985\)!important\}/, "mobile navigation uses an opaque surface to prevent scroll bleed");
assert.match(css, /html\[data-theme="light"\] \.mobile-nav\{background:rgba\(255,255,255,\.985\)!important\}/, "opaque mobile navigation respects the light theme");
assert.match(css, /\.rank-row-skeleton/, "leaderboard loading rows have dedicated shimmer styling");
assert.match(auth, /auth-eye-icon/ , "password visibility toggle uses a crisp inline eye icon");
assert.doesNotMatch(auth, /aria-pressed="false">◉/, "password visibility toggle no longer uses the dot glyph");
assert.match(css, /catalog-grid:has\(> \.anime-card:nth-child\(8\):last-child\)/, "seven/eight-item catalog grids use balanced columns");
assert.match(fs.readFileSync("tests/mobile-layout.cjs", "utf8"), /http\.createServer/, "mobile browser test starts its own static server in CI");

assert.match(sync, /const \{ score: _localScore, \.\.\.metadataEntry \} = entry/, "library metadata no longer duplicates personal scores");


const headers = fs.readFileSync("_headers", "utf8");
assert.ok(headers.includes("https://api.jikan.moe"), "CSP permits the anime poster search API");
assert.ok(headers.includes("/*.js") && headers.includes("Cache-Control: public, max-age=0, must-revalidate"), "unhashed JavaScript assets must revalidate");
assert.ok(headers.includes("/*.css") && headers.includes("Cache-Control: public, max-age=0, must-revalidate"), "unhashed CSS assets must revalidate");
assert.ok(!headers.includes("immutable"), "unhashed assets are not marked immutable");
assert.ok(serviceWorker.includes('fetch(request, { cache: "no-store" })'), "online JS/CSS fetch bypasses browser HTTP cache");
assert.ok(html.includes('src="/sw-update.js?v=20261227-pr93-v1"') && html.includes('href="/sw-update.css?v=20261227-pr93-v1"'), "PWA update assets have cache-busting versions");
assert.ok(app.includes('episodeCount === 1 ? " ep" : " eps"'), "episode labels use singular ep");
assert.ok(app.includes("function cleanDisplayText(value, title = \"\" )") || app.includes("function cleanDisplayText(value, title = \"\")"), "catalog text cleanup helper exists");
assert.ok(app.includes("function displaySeason(item)"), "season labels are title-cased");
assert.ok(app.includes("hero-poster"), "featured hero uses a contained poster");
assert.ok(css.includes("object-fit:contain") && css.includes(".hero-poster"), "featured poster is not stretched");
assert.ok(css.includes(".modal-root:has(.av-mal-editor)") && css.includes("rgba(4,4,8,.96)"), "rating editor backdrop is opaque");


// PR #68 search-ranking fixtures reproduce the live Onigiri and Attack on Skytree failures.
const vm = require("node:vm");
const normalizerSource = app.slice(app.indexOf("function normalizeSearchText("), app.indexOf("\nfunction rankAnimeSearch("));
const rankerSource = app.slice(app.indexOf("function rankAnimeSearch("), app.indexOf("\nfunction filteredCatalog("));
const rankAnimeSearchFixture = vm.runInNewContext(normalizerSource + "\n" + rankerSource + "\nrankAnimeSearch");
const demonSlayerFixture = [
  { mal_id: 99901, title: "Onigiri", type: "TV", score: 5.35, members: 12000, popularity: 9000, episodes: 13 },
  { mal_id: 38000, title: "Kimetsu no Yaiba", title_english: "Demon Slayer: Kimetsu no Yaiba", type: "TV", score: 8.39, members: 2400000, popularity: 100 },
  { mal_id: 99902, title: "Demon Slayer: Promo Special", type: "SPECIAL", score: 5.1, members: 100, popularity: 30000, episodes: 1 }
];
const rankedDemonSlayer = rankAnimeSearchFixture(demonSlayerFixture, "Demon Slayer");
assert.equal(rankedDemonSlayer[0].mal_id, 38000, "exact Demon Slayer franchise match outranks unrelated Onigiri and low-score promo entries");
const attackOnTitanFixture = [
  { mal_id: 99903, title: "Attack on Skytree", type: "SPECIAL", score: 6.39, members: 800, popularity: 20000, episodes: 1 },
  { mal_id: 16498, title: "Attack on Titan", type: "TV", score: 8.54, members: 3500000, popularity: 1, episodes: 25 },
  { mal_id: 25777, title: "Attack on Titan Season 2", type: "TV", score: 8.55, members: 1800000, popularity: 150, episodes: 12 }
];
const rankedAttackOnTitan = rankAnimeSearchFixture(attackOnTitanFixture, "Attack on Titan");
assert.equal(rankedAttackOnTitan[0].mal_id, 16498, "canonical Attack on Titan series ranks first");
assert.equal(rankedAttackOnTitan[1].mal_id, 25777, "Attack on Titan Season 2 outranks unrelated one-episode Skytree special");
assert.ok(app.includes("data-subscore-choice"), "optional score breakdown uses compact segmented rating controls");
assert.ok(css.includes(".rating-modal-root{background:rgba(4,4,8,.96)!important"), "rating modal backdrop is opaque from its first paint");
assert.ok(css.includes(".av-profile-guest{width:100%;max-width:none"), "signed-out profile card fills its parent width");
assert.ok(css.includes(".hero-poster-skeleton"), "featured hero skeleton reserves the poster's final geometry");

assert.equal(cacheName, serviceWorker.match(/^const CACHE_NAME = ["']([^"']+)["'];?$/m)?.[1], "cache version is read from the service worker source");
assert.ok(html.includes('src="/app.js?v=20270101-p4c-rescue-pr1-v1"') && serviceWorker.includes('/app.js?v=20270101-p4c-rescue-pr1-v1'), "HTML and offline shell reference the current application bundle");
assert.doesNotMatch(app, /class="poster-rating"/, "anime cards show their rating only once in metadata");
assert.doesNotMatch(app, /class="home-welcome"/, "Home has one featured hero rather than stacked banners");
assert.ok(app.includes('<h1>${escapeHtml(titleOf(featured))}</h1>'), "featured Home title is the page h1");
assert.ok(app.includes('animeImage(item, "medium")') && /src="\$\{escapeHtml\(animeImage\(item, "medium"\)\)\}"/.test(app), "leaderboard rows request medium poster assets");
assert.ok(app.includes('loading="eager" fetchpriority="high"'), "first ten leaderboard posters load eagerly");
assert.doesNotMatch(html, /Catalog data via Tenrai API with Jikan fallback|Tenrai API with Jikan fallback/, "global footer never exposes catalog providers");
assert.ok(css.includes('--font-sans: "Space Grotesk"') && css.includes("#page-content :is(h1,h2,h3,h4,h5,h6){font-family:var(--font-sans)"), "page headings use the shared Space Grotesk token");
assert.match(css, /\.card-row\{scrollbar-width:none/, "all poster shelves hide native scrollbars");
assert.match(css, /\.select-field\{appearance:none/, "catalog selects use consistent custom chevrons");

const profileShowcase = fs.readFileSync("profile-showcase.js", "utf8");
const profileShowcaseCss = fs.readFileSync("profile-showcase.css", "utf8");
const firstImpressionMigration = fs.readFileSync("supabase/migrations/20261225020508_first_impression_tracking.sql", "utf8");
assert.match(app, /data-action="first-impression"/, "episodic anime detail pages expose a first-impression action");
assert.match(app, /function supportsFirstImpression\(/, "first-impression capture excludes movies, music and one-episode titles");
assert.match(app, /function openFirstImpressionDialog\(/, "first-impression action opens a dedicated capture dialog");
assert.match(app, /function saveFirstImpression\(/, "first-impression score is validated and saved independently of the final rating");
assert.match(app, /firstImpressions: readStorage\("animeverse-first-impressions"/, "account backup export preserves first-impression history");
assert.match(app, /episodeNumber,/, "first-impression record preserves which early episode was scored");
assert.match(sync, /client\.from\("first_impressions"\)\.upsert/, "first impressions sync to the signed-in user's Supabase rows");
assert.match(sync, /client\.from\("first_impressions"\)\.select/, "first impressions pull back from Supabase on another device");
assert.match(sync, /write\("animeverse-first-impressions", firstImpressions\)/, "cloud first impressions merge into local state");
assert.match(sync, /write\("animeverse-first-impressions", \{\}\)/, "first impressions are cleared when switching accounts");
assert.match(profile, /window\.renderScoreEvolution/, "profile rendering exposes the score-evolution component");
assert.match(profile, /publicData\.first_impressions/, "public profile reads only the visibility-gated score-evolution payload");
assert.match(profileShowcase, /scoreEvolution/, "own profile includes first-impression versus final-score highlights");
assert.match(profileShowcaseCss, /\.av-evolution-card\.is-up/, "score evolution cards have distinct positive and negative states");
assert.match(firstImpressionMigration, /enable row level security/i, "first impressions table enables RLS");
assert.match(firstImpressionMigration, /auth\.uid\(\).*user_id/s, "first-impression rows are restricted to their owner");
assert.match(firstImpressionMigration, /'first_impressions'/, "public profile RPC includes the first-impression summary");


// v92 Home shelf separation, year consolidation, and auth-pill breathing room.
assert.match(app, /const trendingFranchises = new Set\(trendingItems\.map\(recommendationFranchiseKey\)\)/, "Currently airing excludes franchises already used by Trending now");
assert.match(app, /state\.airingExtra/, "Currently airing loads a second live catalog page for shelf diversity");
assert.match(app, /const showSeparateNextYear = nextYearItems\.length >= 4/, "Next-year shelf is hidden rather than shown as a lonely one-card row");
assert.match(app, /data-home-year-filter/, "Coming soon exposes a year filter when next-year titles are available");
assert.match(css, /\.home-year-filter/, "Coming soon year filter has matching premium styling");
assert.match(css, /auth-mode-switch::before[^}]*top:6px; bottom:6px; left:6px; width:calc\(50% - 6px\)/, "auth sliding pill is inset from the outer track");

assert.ok(html.includes("app.js?v=20270101-p4c-rescue-pr1-v1") && serviceWorker.includes("/app.js?v=20270101-p4c-rescue-pr1-v1"), "HTML and offline shell use the same editorial app bundle");


// Deterministic Taste Engine guardrails: hard exclusions precede scoring,
// interactions use the already-hydrated catalog, and dropped entries are neutral.
const standaloneStart = app.indexOf("function isRecommendationStandalone(item)");
const standaloneEnd = app.indexOf("\nfunction filterRecommendationCandidates", standaloneStart);
const standaloneSource = app.slice(standaloneStart, standaloneEnd);
assert.match(app, /const RECOMMENDATION_MIN_SCORE = 7;/, "recommendations enforce a 7.0 catalog-score floor");
assert.match(standaloneSource, /score < RECOMMENDATION_MIN_SCORE/, "sub-7 titles are rejected before recommendation ranking");
assert.match(standaloneSource, /numericInstallment/, "bare-number sequel titles are excluded");
assert.match(standaloneSource, /\\b\(\?:ii\|iii\|iv\|v\|vi\|vii\|viii\|ix\|x\)/, "Roman-numeral sequel titles are excluded");
assert.match(standaloneSource, /knownSubtitleSequel/, "known subtitle sequels are excluded");
const scoreStart = app.indexOf("function scoreRecommendationCandidates");
const scoreEnd = app.indexOf("\nfunction fallbackImage", scoreStart);
const scoreSource = app.slice(scoreStart, scoreEnd);
assert.ok(scoreSource.indexOf("mediaType !== \"anime\"") < scoreSource.indexOf("recommendationMatchScore"), "only anime candidates pass hard exclusions before scoring");
assert.match(scoreSource, /filterRecommendationCandidates/, "franchise-root deduplication and sequel filtering happen before scoring");
assert.match(scoreSource, /savedFranchises\.has\(recommendationFranchiseKey\(item\)\)/, "already-saved franchises are excluded");
assert.match(scoreSource, /episodes > 12/, "weekend binge filter caps results at 12 episodes");
assert.match(scoreSource, /activeFilters\.completedOnly/, "completed-only filter is applied locally");
assert.match(scoreSource, /activeFilters\.noFiller/, "no-filler filter is applied locally");
assert.match(app, /String\(item\.libraryStatus \|\| \"\"\)\.toLowerCase\(\) === \"dropped\"/, "dropped titles are excluded case-insensitively from positive Taste DNA signals");
const localLoaderStart = app.indexOf("function loadPersonalizedRecommendations()");
const localLoaderEnd = app.indexOf("\n}", localLoaderStart) + 2;
const localLoaderSource = app.slice(localLoaderStart, localLoaderEnd);
assert.doesNotMatch(localLoaderSource, /fetchJSON|fetch\(|jikan\.moe|api\.tenrai/i, "Find my anime recalculates without issuing catalog network requests");
assert.match(app, /animeverse-public-catalog:v1/, "recommendations reuse the versioned local catalog snapshot");
assert.match(app, /data-rec-dial/, "The Dial exposes instant local slider controls");
assert.match(app, /data-rec-filter/, "recommendation filters expose local toggle controls");
assert.match(css, /\.recommend-dial-grid/, "Taste Engine controls have responsive styling");
assert.match(css, /@media\(max-width:760px\)[\s\S]*\.recommend-filter-grid\{grid-template-columns:1fr\}/, "recommendation controls stack cleanly on mobile");
assert.match(css, /\.taste-dna-panel/, "Taste DNA has a dedicated visual section");

const sitemap = fs.readFileSync("sitemap.xml", "utf8");
const llms = fs.readFileSync("llms.txt", "utf8");
assert.ok(html.includes("<h1>Find your next favorite.</h1>"), "static home shell exposes the first-visit heading before app hydration");
assert.ok(html.includes("fonts.googleapis.com/css2?family=Space+Grotesk"), "Space Grotesk stylesheet is explicitly loaded");
assert.match(css, /font-size:max\(12px,1em\)/, "home secondary labels retain a readable 12px minimum");
assert.ok(html.includes("<h1>Find your next favorite.</h1>"), "static home shell exposes the first-visit heading before app hydration");
assert.ok(app.includes("The conversation keeps going after the episode."), "home community copy uses a more human fan voice");
assert.match(pagesBuild, /robots\.txt sitemap\.xml llms\.txt sw\.js/, "Pages output publishes llms.txt");
assert.match(llms, /ANIMEVERSE is an anime and manga discovery, tracking, and community platform/, "llms.txt describes the product accurately");
assert.equal((sitemap.match(/<loc>https:\/\/www\.animeverse\.aclclouds\.online/g) || []).length, 6, "all six sitemap URLs use the canonical www host");


assert.doesNotMatch(html, /class="sidebar-note"|class="nav-new"/, "navigation has no filler promo panel or decorative NEW badges");
assert.doesNotMatch(html, /notification-button/, "the shell does not advertise unavailable notifications");
assert.doesNotMatch(app, /class="home-shortcuts"/, "Home does not repeat primary navigation as shortcut cards");
assert.doesNotMatch(app, /Every story opens a new world\. Explore the title/, "featured copy does not invent a generic synopsis when source text is missing");

assert.doesNotMatch(app, /home-discover-cta/, "Home has one primary action in the featured-title hero");

assert.match(headers, /style-src[^\n]*https:\/\/fonts\.googleapis\.com/, "CSP explicitly permits the Space Grotesk stylesheet");

assert.match(html, /<symbol id="i-sliders"/, "recommendation sliders icon exists in the shared SVG sprite");
assert.match(html, /<symbol id="i-refresh-cw"/, "recommendation refresh icon exists in the shared SVG sprite");
assert.doesNotMatch(app, /Explore all\s*→/, "Trending now link has no literal arrow glyph");
assert.match(app, /Trending now[\s\S]{0,220}Explore all/, "Trending now retains its Discover link");
assert.match(css, /body:has\(\.av-social-guest-layout\) \.main-shell>\.page-content\{display:flex;flex:1 1 auto;align-items:center/, "signed-out Socials content is vertically balanced");
assert.match(css, /\.main-shell>#global-site-footer\{margin-top:auto\}/, "shared footer remains docked below the page content");

const declaredSymbols = new Set(Array.from(html.matchAll(/<symbol\s+id="i-([^"]+)"/g), match => match[1]));
const usedSymbols = new Set([
  ...Array.from(html.matchAll(/<use[^>]+href="#i-([^"]+)"/g), match => match[1]),
  ...Array.from(app.matchAll(/icon\("([^"]+)"\)/g), match => match[1])
]);
for (const symbol of usedSymbols) assert.ok(declaredSymbols.has(symbol), "SVG symbol exists: #i-" + symbol);
assert.match(html, /<symbol id="i-lock"/, "Account card lock icon exists in the shared sprite");
assert.match(html, /<symbol id="i-star"/, "rating star icon exists in the shared sprite");
assert.doesNotMatch(html, /<symbol id="i-spark"/, "unused sparkle symbol is removed");
assert.ok(!html.includes("Discover. Track. Connect."), "stale social tagline is absent from metadata");
assert.match(css, /\.main-shell\{display:flex;flex:1 1 auto;flex-direction:column;min-height:100dvh/, "main shell fills the viewport as a flex column");
assert.match(css, /\.main-shell>#global-site-footer\{margin-top:auto\}/, "global footer is docked to the bottom of the app shell");
assert.match(css, /body:has\(\.av-social-guest-layout\) \.main-shell>\.page-content\{display:flex;flex:1 1 auto;align-items:center/, "signed-out Socials content is vertically balanced");
assert.doesNotMatch(css, /body:has\(\.av-social-guest-layout\) \.main-shell\{min-height:0\}/, "Socials no longer collapses the app shell and floats the footer");
assert.match(app, /Can’t sleep/, "recommendation mood labels use human language");
assert.match(app, /icon\("star"\)/, "rating action uses the star icon instead of the removed sparkle symbol");
assert.doesNotMatch(css, /\.title-cover\.av-tilt-active/, "poster tilt styles are removed");
assert.match(app, /\["Quick watch", \["Supernatural", "Thriller"\]\]/, "quick mood label does not duplicate the Weekend binge filter");
assert.doesNotMatch(app, /\["Weekend binge", \["Supernatural", "Thriller"\]\]/, "Weekend binge appears only as the dedicated duration filter");

// Phase 3 avatar regression guards.
const avatarStudio = fs.readFileSync("avatar-studio.js", "utf8");
new vm.Script(avatarStudio);
assert.ok(avatarStudio.includes("async function validate(file)"), "avatar uploads validate image MIME and magic bytes");
assert.ok(avatarStudio.includes("file.size>LIMIT"), "avatar cropper rejects files over 2 MiB");
assert.ok(avatarStudio.includes("canvas.toBlob"), "avatar cropper exports through canvas re-encoding");
assert.ok(avatarStudio.includes('canvas width="256" height="256"'), "avatar cropper exports at 256×256");
const publicProfileMarkup = profile.slice(profile.indexOf("const publicProfileView"), profile.indexOf("window.profileView = publicProfileView"));
assert.doesNotMatch(publicProfileMarkup, /profile\\.(?:email|dob|auth_metadata)/i, "public profile DOM rendering never references private profile fields");
assert.ok(avatarStudio.includes('"image/webp"'), "avatar cropper prefers WebP output");
assert.ok(sync.includes("removeAvatarObject(previousAvatar)"), "avatar replacement and removal clean up the old object");
assert.ok(profile.includes("avatar_url:null, preferences:"), "choosing a preset clears an uploaded photo");
assert.ok(profile.includes('data-action="remove-avatar"'), "profile editor exposes a remove-photo action");
assert.ok(profile.includes("publicAvatarPreset"), "public profiles render the saved avatar preset");
assert.ok(profile.includes("publicBanner"), "public profiles render the saved banner preset");
assert.ok(html.includes("avatar-studio.js?v=20261231-p3-avatar-v1"), "avatar crop studio is loaded in the app shell");
assert.ok(html.includes("styles.css?v=20270101-p4c-rescue-pr1-v3") && serviceWorker.includes("/styles.css?v=20270101-p4c-rescue-pr1-v3"), "Phase 3 stylesheet cache key is synchronized");
assert.ok(serviceWorker.includes("avatar-studio.js?v=20261231-p3-avatar-v1"), "avatar crop studio is cached in the PWA shell");

// Phase 3.5 library UX regression guards.
new vm.Script(libraryUx);
assert.match(app, /data-library-type="anime"/, "library has an Anime/Manga instant switcher");
assert.match(app, /libraryStreak\(\)/, "watch streak derives from existing progress history");
assert.match(app, /data-toast-undo/, "library toast exposes an actionable Undo control");
assert.match(app, /restoreLibrarySnapshot/, "Undo restores the exact prior library snapshot");
assert.match(app, /data-progress-level="\$\{progressLevel\(percent\)\}"/, "progress bars expose milestone levels");
assert.match(app, /animeverse:library-complete/, "completion state emits an animation event");
assert.match(libraryUx, /prefers-reduced-motion: reduce/, "completion animation respects system reduced motion");
assert.match(libraryUx, /dataset\.motion==="reduce"/, "completion animation respects in-app reduced motion");
assert.match(libraryUxCss, /motif-jjk[\s\S]*motif-opm[\s\S]*motif-demon-slayer/, "signature completion motifs are included");
assert.match(html, /library-ux\.js\?v=20261231-p3-5-library-v1/, "library UX JS is loaded");
assert.match(html, /library-ux\.css\?v=20261231-p3-5-library-v1/, "library UX CSS is loaded");
assert.match(serviceWorker, /animeverse-shell-v118/, "Phase 4C follow-up invalidates the app shell cache");
assert.ok(serviceWorker.includes("library-ux.js?v=20261231-p3-5-library-v1") && serviceWorker.includes("library-ux.css?v=20261231-p3-5-library-v1"), "library UX assets are cached");
assert.ok(pagesBuild.includes("library-ux.js") && pagesBuild.includes("library-ux.css"), "Pages build copies, minifies and verifies library UX assets");


// Phase 4C Socials, presence privacy and chat reliability regression guards.
assert.match(friends, /av-social-slim-header/, "Socials uses the slim editorial header");
assert.match(friends, /data-referral-qr-open/, "one Invite friends action opens the combined link and QR sheet");
assert.doesNotMatch(friends, /av-referral-panel|av-friends-orbit/, "redundant invite panel and orb hero are removed");
assert.match(friends, /show_activity === false/, "activity visibility opt-out prevents presence publication");
assert.match(friends, /config:\{ private:true, presence:/, "presence uses private realtime channels and fails closed without authorization");
assert.match(friends, /presence\.unavailable\.add\(id\)/, "unavailable private presence is not misreported as offline");
assert.match(friends, /data-presence-toggle/, "members can control their own activity visibility");
assert.match(sync, /show_activity: typeof changes\.preferences\.show_activity === "boolean"/, "activity visibility persists in the existing profile preferences");
assert.match(chat, /function renderMessages\(\)/, "chat messages render with grouped timestamps and pending states");
assert.match(chat, /data-chat-retry/, "failed optimistic messages expose an inline retry action");
assert.match(chat, /av-chat-bubble-skeletons/, "initial chat loading uses message bubble skeletons");
assert.match(chat, /if\(!currentWindow\|\|!nextWindow\)/, "wholesale chat render is limited to first mount");
assert.match(chat, /currentThread\.innerHTML=nextThread\.innerHTML/, "live updates patch only the message thread instead of replacing the chat dialog");
assert.match(chat, /state\.messages\.push\(message\)/, "messages appear optimistically before the send RPC resolves");
assert.match(chat, /dayLabel\(message\.created_at\)/, "chat messages include Today/Yesterday date grouping");
assert.match(chat, /if\(label!==lastDay\)\{[\s\S]*?previous=null;/, "message grouping resets across date dividers");
assert.match(chat, /state\.messages\.filter\(m=>!m\._pending&&!m\._failed\)\.map\(m=>m\.id\)/, "reaction queries exclude unsaved optimistic message IDs");
assert.match(css, /\.av-chat-send-failed button\{[^}]*font-size:12px/, "chat retry control remains legible on mobile");
assert.ok(css.includes(".av-chat-thread-head .av-chat-block{display:block;flex:0 0 auto;min-height:32px;padding:7px 8px;font-size:12px}"), "mobile block action remains legible");
assert.match(css, /\.av-presence-visibility\{[^}]*font-size:12px/, "activity visibility control remains legible");
assert.match(css, /\.av-social-slim-stats\{[^}]*font-size:12px/, "Socials stats remain legible");
assert.match(css, /\.av-chat-day-divider\{[^}]*font-size:11px/, "chat day divider meets the 11px minimum");
assert.match(css, /height:100dvh;max-height:100dvh/, "mobile chat fills the dynamic viewport");
assert.match(css, /env\(safe-area-inset-bottom,0px\)/, "chat composer respects the iOS bottom safe area");
assert.match(css, /av-chat-bubble-skeletons/, "chat skeleton styles are present");
assert.ok(html.includes("sync.js?v=20270101-p4c-socials-v2") && html.includes("friends.js?v=20270101-p4c-rescue-pr1-v2") && html.includes("chat.js?v=20270101-p4c-rescue-pr1-v2"), "Phase 4C JS assets use the new cache version");
assert.ok(serviceWorker.includes("animeverse-shell-v118") && serviceWorker.includes("sync.js?v=20270101-p4c-socials-v2") && serviceWorker.includes("friends.js?v=20270101-p4c-rescue-pr1-v2") && serviceWorker.includes("chat.js?v=20270101-p4c-rescue-pr1-v2"), "Phase 4C assets and PWA shell cache are synchronized");
assert.ok(pagesBuild.includes("friends.js") && pagesBuild.includes("chat.js"), "Pages build continues to copy and minify Socials and chat modules");

assert.match(app, /libraryProgressPicker\("episodesWatched",progress,totalEpisodes,"Episodes Watched","episodes"\)/, "episode progress uses the upgraded wheel picker");
assert.ok(app.includes('class="av-mal-stepper av-wheel-stepper"') && app.includes(`data-step="' + name + '" data-delta="-1"`), "episode wheel includes synchronized stepper controls");
assert.match(app, /state\.detailSectionsLoading = true/, "detail sections have an independent progressive loading state");
assert.match(app, /Main cast and Japanese voice credits/, "detail cast copy no longer names Tenrai");
assert.match(css, /#current-section\{[^}]*text-overflow:ellipsis/, "breadcrumb title truncates on one line");
const bugBashCss = css.slice(css.indexOf("Phase 4C.1 bug-bash refinements"));
assert.doesNotMatch(bugBashCss, /!important\s*[;}]/, "Phase 4C.1 styling adds no important overrides");
assert.match(serviceWorker, /app\.js\?v=20270101-p4c-rescue-pr1-v1/, "app bundle cache key is synchronized");
assert.match(serviceWorker, /styles\.css\?v=20270101-p4c-rescue-pr1-v2/, "stylesheet cache key is synchronized");

assert.match(fs.readFileSync("chat.js", "utf8"), /av-chat-share-search/, "collection sharing includes a searchable title picker");
assert.match(fs.readFileSync("styles.css", "utf8"), /av-chat-share-cover/, "collection sharing renders poster thumbnails");
assert.match(fs.readFileSync("app.js", "utf8"), /Detailed score breakdown \(optional\)/, "rating sub-scores remain in the optional detailed breakdown");
assert.match(fs.readFileSync("styles.css", "utf8"), /av-profile-editor \.av-editor-panel\[data-editor-panel="basics"\]/, "profile editor uses responsive structured sections");

assert.match(css, /\.av-chat-thread-panel\{position:relative/, "collection picker has a positioned desktop anchor");
assert.match(css, /\.av-chat-share-picker\{[^}]*display:flex;flex-direction:column;bottom:108px/, "desktop collection picker stays above the composer and pins its header");
assert.match(css, /\.av-chat-share-close\{[^}]*min-width:44px;min-height:44px/, "collection picker close control meets 44px touch target");
assert.match(css, /\.av-subscore-options button\{[^}]*min-width:0;min-height:44px/, "rating subscore controls meet 44px touch target without forcing horizontal overflow");
assert.match(css, /@media\(max-width:700px\)\{[\s\S]*?\.av-subscore-options\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\);gap:6px\}[\s\S]*?\.av-subscore-options button\{min-width:0;min-height:44px/, "mobile rating breakdown uses a five-column grid with 44px touch targets");
assert.match(chat, /new URL\(item\.image,location\.origin\)/, "shared collection poster URLs are protocol validated");
assert.ok(html.includes("friends.js?v=20270101-p4c-rescue-pr1-v2") && serviceWorker.includes("/friends.js?v=20270101-p4c-rescue-pr1-v2"), "Friends cache key is synchronized after the Taste Match update");


// PR #128 Edit Profile visual regression guards.
assert.match(css, /\.av-profile-editor \.av-editor-tabs\{position:relative;top:auto/, "Edit Profile tabs remain in normal flow instead of sticking over fields");
assert.match(css, /\.av-profile-editor \.av-profile-form\{align-content:start\}/, "Edit Profile form content starts at the top without a stretched blank grid gap");
assert.match(css, /\.av-profile-editor:not\(\[hidden\]\)\{overflow-y:auto;overflow-x:hidden;margin:0;padding:0\}/, "Edit Profile sheet remains scrollable and does not inherit clipped overflow or margins");
assert.match(css, /\.av-profile-editor \.av-editor-tabs\.has-glide-active button\.is-active\{background:transparent;box-shadow:none\}/, "Edit Profile uses only the glide pill for its active tab indicator");
assert.ok(html.includes("styles.css?v=20270101-p4c-rescue-pr1-v3") && serviceWorker.includes("/styles.css?v=20270101-p4c-rescue-pr1-v3"), "PR #128 editor fix synchronizes the stylesheet cache key");
assert.match(serviceWorker, /animeverse-shell-v118/, "PR #128 editor fix invalidates the offline app shell");


// PR #128 Socials + chat compactness regression guards.
assert.match(css, /\.av-friends-tabs>button:not\(\.button\)\{display:inline-flex;align-items:center;justify-content:center;min-height:44px;height:44px;max-height:44px/, "Socials tabs remain compact, centered 44px pills");
assert.match(css, /\.av-chat-message-footer\{display:flex;align-items:center;justify-content:flex-end;gap:6px/, "chat timestamp, actions and delivery status share one horizontal footer");
assert.match(chat, /function inboxPreview\(value\)/, "chat inbox formats structured title-share previews");
assert.match(chat, /return "🎴 Shared "\+title/, "chat inbox displays a clean shared-title preview");
assert.match(chat, /<div class="av-chat-message-footer"><time>/, "chat message timestamp and controls are grouped into one footer");
assert.ok(html.includes("styles.css?v=20270101-p4c-rescue-pr1-v3") && serviceWorker.includes("/styles.css?v=20270101-p4c-rescue-pr1-v3"), "Socials/chat stylesheet cache key is synchronized");
assert.ok(html.includes("chat.js?v=20270101-p4c-rescue-pr1-v2") && serviceWorker.includes("/chat.js?v=20270101-p4c-rescue-pr1-v2"), "chat module cache key is synchronized");
assert.match(serviceWorker, /animeverse-shell-v118/, "offline shell cache is bumped for the Socials/chat fixes");
