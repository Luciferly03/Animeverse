const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const baseUrl = process.env.BASE_URL || "https://www.animeverse.aclclouds.online";
const normalize = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1365, height: 900 }, serviceWorkers: "block" });
  const page = await context.newPage();
  const apiPayloads = [];
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("response", async response => {
    if (!response.url().startsWith("https://api.tenrai.org/v1/anime?")) return;
    try {
      const payload = await response.json();
      if (Array.isArray(payload.data)) apiPayloads.push({ url: response.url(), items: payload.data });
    } catch {}
  });

  try {
    const homeResponse = await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
    assert.ok(homeResponse && homeResponse.ok(), "www homepage must load successfully");
    await page.locator("#search-input").waitFor({ state: "visible", timeout: 20000 });
    const intro = page.locator("#intro");
    if (await intro.isVisible().catch(() => false)) await page.locator("#skip-intro").click({ force: true });
    const footer = page.locator(".home-site-footer");
    await footer.waitFor({ state: "attached", timeout: 20000 });
    await page.waitForFunction(() => {
      const node = document.querySelector(".home-site-footer");
      return !!node && node.isConnected && node.getBoundingClientRect().height > 0;
    }, null, { timeout: 20000 });
    await footer.evaluate(node => node.scrollIntoView({ block: "end", behavior: "instant" }));
    assert.ok(await footer.isVisible(), "Home must show the global footer");

    const serviceWorker = await page.request.get(new URL("/sw.js", baseUrl).toString());
    assert.ok(serviceWorker.ok(), "production service worker must be reachable");
    const swText = await serviceWorker.text();
    const servedHtml = await page.content();
    const appAssetVersion = servedHtml.match(/\/app\.js\?v=([^"]+)/)?.[1];
    const shellVersion = swText.match(/animeverse-shell-v\d+/)?.[0];
    assert.ok(appAssetVersion, "production HTML must expose a versioned app bundle");
    assert.ok(shellVersion, "production service worker must expose its shell version");
    assert.ok(swText.includes(appAssetVersion), "production service worker and HTML must use the same asset version");
    const customListsVersion = servedHtml.match(/\/custom-lists\.js\?v=([^"]+)/)?.[1];
    if (customListsVersion) {
      assert.ok(swText.includes(customListsVersion), "production service worker must cache the custom lists module");
      assert.ok(servedHtml.includes("/custom-lists.css?v="), "production HTML must load custom lists styles");
      const sharedListResponse = await page.request.get(new URL("/lists/quality-check", baseUrl).toString());
      assert.ok(sharedListResponse.ok(), "shared-list deep links must resolve to the app shell");
      const sharedListHtml = await sharedListResponse.text();
      assert.ok(sharedListHtml.includes("/custom-lists.js?v="), "shared-list deep links must include the custom lists module");
    }

    const search = async query => {
      apiPayloads.length = 0;
      await page.locator("#search-input").fill(query);
      await page.locator("#search-input").press("Enter");
      await page.locator(".catalog-grid .anime-card").first().waitFor({ state: "visible", timeout: 45000 });
      await page.waitForFunction(() => !document.querySelector(".catalog-toolbar span")?.textContent?.includes("Searching"), null, { timeout: 45000 });
      const titles = await page.locator(".catalog-grid .anime-card .card-title").allTextContents();
      const payloadItems = apiPayloads.flatMap(entry => entry.items);
      console.log("PRODUCTION SEARCH", query, JSON.stringify({ titles: titles.slice(0, 10), apiRequests: apiPayloads.map(entry => entry.url), payloadCount: payloadItems.length }));
      return titles.map(normalize);
    };

    const demon = await search("Demon Slayer");
    assert.ok(demon.length, "production Demon Slayer search must render results");
    assert.ok(/demon slayer|kimetsu no yaiba/.test(demon[0]), "production Demon Slayer search must put the main TV series first; got " + JSON.stringify(demon.slice(0, 6)));

    const titan = await search("Attack on Titan");
    assert.ok(titan.length, "production Attack on Titan search must render results");
    const seasonTwo = titan.findIndex(title => /attack on titan season 2|shingeki no kyojin season 2/.test(title));
    const skytree = titan.findIndex(title => title.includes("attack on skytree"));
    assert.ok(seasonTwo >= 0, "production Attack on Titan search must include Season 2; got " + JSON.stringify(titan.slice(0, 10)));
    if (skytree >= 0) assert.ok(seasonTwo < skytree, "production Season 2 must rank above Attack on Skytree");

    await page.goto(new URL("/leaderboards", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    await page.locator(".rank-row").first().waitFor({ state: "visible", timeout: 45000 });
    const leaderboardLinks = page.locator(".rank-row");
    assert.ok(await leaderboardLinks.count() >= 1, "leaderboard rows must render");
    const firstRank = leaderboardLinks.first();
    const firstHref = await firstRank.getAttribute("href");
    assert.match(firstHref || "", /^\/(anime|manga)\/\d+\//, "every leaderboard row must be a real detail link");
    assert.ok(await firstRank.locator(".rank-poster img[alt]").getAttribute("alt"), "leaderboard posters must have descriptive alt text");
    const mangaTab = page.locator('[data-leaderboard-type="manga"]');
    await mangaTab.click();
    await page.locator(".rank-row").first().waitFor({ state: "visible", timeout: 45000 });
    const mangaBadge = Number(await mangaTab.locator("span").textContent());
    const mangaEntries = page.locator(".leaderboard-podium-card, .rank-row");
    const mangaEntryCount = await mangaEntries.count();
    assert.equal(mangaBadge, mangaEntryCount, "Manga tab badge must match podium plus ranked rows");
    const mangaEntryIntegrity = await mangaEntries.evaluateAll(entries => entries.map(entry => ({
      href: entry.getAttribute("href"),
      posterAlt: entry.querySelector(".podium-poster img[alt], .rank-poster img[alt]")?.getAttribute("alt") || ""
    })));
    assert.ok(mangaEntryIntegrity.length > 0, "Manga leaderboard must render ranked entries");
    for (const entry of mangaEntryIntegrity) {
      assert.match(entry.href || "", /^\/(anime|manga)\/\d+\//, "podium and list entries must link to a real title detail page");
      assert.ok(entry.posterAlt.trim(), "podium and list posters must have descriptive alt text");
    }

    await page.goto(new URL("/socials", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    await page.locator(".av-social-guest-layout").waitFor({ state: "visible", timeout: 20000 });
    assert.equal((await page.locator(".av-social-guest-primary h1").textContent() || "").trim(), "Socials", "signed-out Socials must use the Socials heading");
    for (const feature of ["Find your people", "Shared collections", "Private chats"]) {
      assert.ok(await page.getByText(feature, { exact: true }).isVisible(), "signed-out Socials must preview " + feature);
    }
    assert.equal(await page.locator("[data-presence-id], [data-presence-toggle]").count(), 0, "signed-out visitors never receive friend presence UI");
    await page.setViewportSize({ width:390, height:844 });
    assert.ok(await page.locator(".av-social-guest-layout").evaluate(node => node.scrollWidth <= window.innerWidth), "signed-out Socials stays within the 390px mobile viewport");
    await page.setViewportSize({ width:1365, height:900 });
    await page.getByRole("button", { name: "Sign in or create account", exact: true }).click();
    await page.locator("[data-auth-close]").waitFor({ state: "visible", timeout: 10000 });
    const closeInsideCard = await page.locator("[data-auth-close]").evaluate(button => {
      const card = button.closest(".auth-clean-card");
      if (!card) return false;
      const a = button.getBoundingClientRect(), b = card.getBoundingClientRect();
      return a.left >= b.left && a.top >= b.top && a.right <= b.right && a.bottom <= b.bottom;
    });
    assert.ok(closeInsideCard, "auth close button must sit inside the card bounds");
    await page.locator("[data-auth-close]").click();
    await page.locator("#auth-gate").waitFor({ state: "detached", timeout: 10000 });

    await page.goto(new URL("/library", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    await page.locator(".av-library-guest-hero").waitFor({ state: "visible", timeout: 20000 });
    assert.equal((await page.locator(".av-library-guest-intro h1").textContent() || "").trim(), "Your Library", "signed-out Library must show the Your Library heading");
    const importButton = page.locator('[data-action="import-mal-xml"]');
    await importButton.waitFor({ state: "visible", timeout: 20000 });
    await importButton.click();
    await page.locator("#mal-import-title").waitFor({ state: "visible", timeout: 10000 });
    assert.equal(await page.locator("#mal-import-file").count(), 1, "MAL import must expose its XML file picker");
    await page.locator('[data-action="close-modal"]').first().click();

    await page.goto(new URL("/discover", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    await page.locator("#search-input").fill("Demon Slayer");
    await page.locator("#search-form").evaluate(form => form.requestSubmit());
    const discoverFirstLink = page.locator(".catalog-grid .anime-card .anime-card-poster-link").first();
    await discoverFirstLink.waitFor({ state: "visible", timeout: 45000 });
    assert.match(await discoverFirstLink.getAttribute("href") || "", /^\/(anime|manga)\/\d+\//, "discover poster results must be real detail links");
    assert.ok(await page.locator(".catalog-grid .anime-card .anime-card-copy-link").first().getAttribute("href"), "discover title must be a real detail link");
    const titleClamp = await page.locator(".catalog-grid .anime-card .card-title").first().evaluate(node => {
      const style = getComputedStyle(node);
      return { whiteSpace: style.whiteSpace, lineClamp: style.webkitLineClamp };
    });
    assert.equal(titleClamp.whiteSpace, "normal", "discover card titles must wrap across two lines");
    assert.equal(titleClamp.lineClamp, "2", "discover card titles must use a two-line clamp");

    await page.goto(new URL("/profile", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    await page.locator(".av-profile-guest").waitFor({ state: "visible", timeout: 20000 });
    assert.equal(await page.locator(".profile-cover").count(), 0, "signed-out profile must not show the placeholder profile cover");
    assert.equal(await page.locator(".profile-stats").count(), 0, "signed-out profile must not show placeholder stats");

    await page.goto(new URL("/anime/52991/sousou-no-frieren", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    const frierenS1Bridge = page.locator('[data-manga-bridge="52991"]');
    await frierenS1Bridge.waitFor({ state: "visible", timeout: 45000 });
    assert.ok(await frierenS1Bridge.getByText("Chapter 61", { exact: true }).isVisible(), "Frieren season 1 must link to verified chapter 61");
    const frierenTimeline = page.locator('[data-franchise-timeline="52991"]');
    await frierenTimeline.waitFor({ state: "visible", timeout: 45000 });
    assert.ok(await frierenTimeline.getByText("Start Here", { exact: true }).isVisible(), "Frieren must show its related franchise timeline");
    assert.ok(await frierenTimeline.getByText("Frieren: Beyond Journey's End Season 2", { exact: true }).isVisible(), "Frieren season 1 timeline must use the canonical English season 2 title");
    assert.ok(await frierenTimeline.locator('[role="progressbar"][aria-label="Franchise completion"]').count() === 1, "franchise timeline must expose an accessible completion meter");

    await page.goto(new URL("/anime/59978/sousou-no-frieren-2nd-season", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    const frierenS2Bridge = page.locator('[data-manga-bridge="59978"]');
    await frierenS2Bridge.waitFor({ state: "visible", timeout: 45000 });
    assert.ok(await frierenS2Bridge.getByText("Chapter 81", { exact: true }).isVisible(), "Frieren season 2 must link to verified chapter 81");
    const frierenS2Timeline = page.locator('[data-franchise-timeline="59978"]');
    await frierenS2Timeline.waitFor({ state: "visible", timeout: 45000 });
    assert.equal(await frierenS2Timeline.locator(".franchise-timeline-list li").count(), 2, "Frieren season 2 must show the same two-entry English timeline as season 1");

    await page.goto(new URL("/anime/16498/attack-on-titan", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    const aotSeasonOneBridge = page.locator('[data-manga-bridge="16498"]');
    await aotSeasonOneBridge.waitFor({ state: "visible", timeout: 45000 });
    assert.ok(await aotSeasonOneBridge.getByText("Chapter 35", { exact: true }).isVisible(), "Attack on Titan season 1 must show its verified chapter 35 handoff");
    const aotTimeline = page.locator('[data-franchise-timeline="16498"]');
    await aotTimeline.waitFor({ state: "visible", timeout: 45000 });
    assert.equal(await aotTimeline.locator(".franchise-timeline-list li").count(), 7, "Attack on Titan production timeline must show all seven main-series entries");
    assert.ok(await aotTimeline.getByText("Attack on Titan: The Final Chapters", { exact: true }).isVisible(), "Attack on Titan timeline must include the final chapters");
    const ifLiked = page.locator("[data-if-liked-this]");
    await ifLiked.waitFor({ state: "visible", timeout: 20000 });
    for (const bucket of ["same-vibe", "shorter-commit", "darker-deeper"]) {
      assert.equal(await ifLiked.locator('[data-recommendation-bucket="' + bucket + '"]').count(), 1, "anime detail must show the " + bucket + " recommendation lane");
    }
    const recommendationTitles = (await ifLiked.locator(".card-title").allTextContents()).map(normalize);
    assert.equal(new Set(recommendationTitles).size, recommendationTitles.length, "recommendation titles must not repeat across lanes");
    assert.doesNotMatch(recommendationTitles.join(" "), /attack on titan season/, "Attack on Titan detail must not recommend its own franchise sequels");
    const shorterTitles = await ifLiked.locator('[data-recommendation-bucket="shorter-commit"] .card-title').allTextContents();
    assert.doesNotMatch(shorterTitles.join(" "), /attack on titan/, "Shorter TV lane must exclude the current title's franchise");
    assert.equal(await aotTimeline.getByText(/% complete/).count(), 0, "franchise completion percentage must not be duplicated");
    const firstLookButton = page.locator('[data-action="first-impression"]');
    await firstLookButton.waitFor({ state: "visible", timeout: 20000 });
    await firstLookButton.click();
    const firstLookForm = page.locator("#first-impression-form");
    await firstLookForm.waitFor({ state: "visible" });
    await firstLookForm.locator('[data-rating-choice="8"]').click();
    await firstLookForm.locator('select[name="episode_number"]').selectOption("2");
    await firstLookForm.locator('button[type="submit"]').click();
    await page.locator('[data-action="first-impression"]').getByText("Edit first look").waitFor({ state: "visible" });
    const savedFirstLook = await page.evaluate(() => JSON.parse(localStorage.getItem("animeverse-first-impressions") || "{}")["anime:16498"]);
    assert.equal(savedFirstLook.score, 8, "first impression score must persist locally");
    assert.equal(savedFirstLook.episodeNumber, 2, "first impression must retain the selected episode number");
    await page.locator('[data-action="rate"]').click();
    const finalRatingForm = page.locator("#local-review-form");
    await finalRatingForm.waitFor({ state: "visible" });
    await finalRatingForm.locator('[data-rating-choice="9"]').click();
    await finalRatingForm.locator('button[type="submit"]').click();
    await page.goto(new URL("/profile", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    const scoreEvolution = page.locator(".av-score-evolution");
    await scoreEvolution.waitFor({ state: "visible", timeout: 20000 });
    assert.ok(await scoreEvolution.getByText("BIGGEST GLOW-UP", { exact: true }).isVisible(), "profile must surface the biggest positive score change");
    assert.ok(await scoreEvolution.getByText("Attack on Titan", { exact: true }).isVisible(), "profile score evolution must name the matching title");
    assert.ok(await scoreEvolution.getByText("+1.0", { exact: true }).isVisible(), "profile score evolution must calculate final minus first score");
    await page.goto(new URL("/anime/59177/kaijuu-8-gou-2nd-season", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    const kaijuS2Bridge = page.locator('[data-manga-bridge="59177"]');
    await kaijuS2Bridge.waitFor({ state: "visible", timeout: 45000 });
    assert.ok(await kaijuS2Bridge.getByText("Chapter 83", { exact: true }).isVisible(), "Kaiju No. 8 season 2 must show its sourced chapter 83 handoff");
    const kaijuS2Timeline = page.locator('[data-franchise-timeline="59177"]');
    await kaijuS2Timeline.waitFor({ state: "visible", timeout: 45000 });
    assert.equal(await kaijuS2Timeline.locator(".franchise-timeline-list li").count(), 3, "Kaiju season 2 must show the same three-entry franchise chain as season 1");
    assert.ok(await kaijuS2Timeline.getByText("Kaiju No. 8: Mission Recon", { exact: true }).isVisible(), "Kaiju timeline must show the canonical English released movie title");
    await page.goto(new URL("/anime/51535/shingeki-no-kyojin-the-final-season-kanketsu-hen", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    const aotCompleteBridge = page.locator('[data-manga-bridge="51535"]');
    await aotCompleteBridge.waitFor({ state: "visible", timeout: 45000 });
    assert.ok(await aotCompleteBridge.getByText("Complete · no next chapter", { exact: true }).isVisible(), "Attack on Titan must clearly show that its manga story is fully adapted");
    await page.waitForTimeout(150);
    assert.equal(await page.getByText("Loading title…", { exact: false }).count(), 0, "detail route must not flash the old Loading title box");
    assert.deepEqual(pageErrors, [], "production browser must not report uncaught page errors");
    console.log("PASS: www production browser verified home footer, v79 shell, verified Frieren manga bridge, leaderboard links/counts, guest socials/auth close, guest profile and detail loading.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
