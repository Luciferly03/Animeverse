const { chromium } = require("playwright");

const baseURL = process.env.BASE_URL || "https://animeverse.aclclouds.online";
const failures = [];
const apiResponses = [];
const apiFailures = [];

(async () => {
  const browser = await chromium.launch({ headless: true });
  // Keep the UI smoke test unauthenticated without letting a previously
  // registered service worker serve auth.js from cache and recreate the gate.
  const context = await browser.newContext({
    viewport: { width: 1365, height: 900 },
    serviceWorkers: "block"
  });
  const page = await context.newPage();
  page.on("pageerror", error => failures.push(error.stack || error.message));
  page.on("response", response => {
    if (response.url().includes("api.tenrai.org")) apiResponses.push({ status: response.status(), url: response.url() });
    if (response.url().includes("profile.js")) console.log("Profile asset:", response.url(), "cache:", response.headers()["cache-control"] || "unset");
  });
  page.on("requestfailed", request => {
    if (request.url().includes("api.tenrai.org")) apiFailures.push({ url: request.url(), error: request.failure()?.errorText });
  });

  // Authentication is tested separately; this smoke test isolates the app UI.
  await page.route("**/*auth.js*", route => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem("animeverse-intro", "false");
    window.__libraryLocalChanges = 0;
    window.addEventListener("animeverse:local-change", () => { window.__libraryLocalChanges += 1; });
  });

  try {
    const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
    if (!response || !response.ok()) throw new Error("Homepage did not return a successful response.");

    const securityHeaders = response.headers();
    for (const header of ["x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "strict-transport-security", "content-security-policy"]) {
      if (!securityHeaders[header]) throw new Error("Missing security response header: " + header);
    }
    if (securityHeaders["x-content-type-options"] !== "nosniff") throw new Error("X-Content-Type-Options is not nosniff.");
    if (securityHeaders["x-frame-options"] !== "DENY") throw new Error("X-Frame-Options is not DENY.");
    if (!securityHeaders["cache-control"]?.includes("no-store")) throw new Error("HTML app shell must not be stored in the browser cache.");
    const csp = securityHeaders["content-security-policy"];
    const scriptPolicy = csp.split(";").map(part => part.trim()).find(part => part.startsWith("script-src "));
    if (!scriptPolicy || scriptPolicy.includes("'unsafe-inline'") || scriptPolicy.includes("'unsafe-eval'")) throw new Error("CSP script-src is missing or permits unsafe inline/eval scripts.");
    if (!csp.includes("frame-ancestors 'none'") || !csp.includes("object-src 'none'")) throw new Error("CSP is missing anti-framing or object restrictions.");
    const legalResponse = await page.request.get(new URL("/legal.html", baseURL).toString());
    if (!legalResponse.ok() || !legalResponse.headers()["content-security-policy"]) throw new Error("Legal page is missing its security policy.");
    const inlineExecutableScripts = await page.locator("script:not([src])").evaluateAll(nodes => nodes.filter(node => !["application/ld+json"].includes((node.type || "").toLowerCase())).length);
    if (inlineExecutableScripts) throw new Error("Unexpected inline executable script weakens the strict CSP.");

    const manifestResponse = await page.request.get(new URL("/manifest.json", baseURL).toString());
    if (!manifestResponse.ok()) throw new Error("PWA manifest did not load: HTTP " + manifestResponse.status() + " " + (await manifestResponse.text()).slice(0,180));
    const manifest = await manifestResponse.json();
    if (manifest.display !== "standalone" || !Array.isArray(manifest.icons) || !manifest.icons.length) throw new Error("PWA manifest is missing install metadata.");
    const serviceWorkerResponse = await page.request.get(new URL("/sw.js", baseURL).toString());
    if (!serviceWorkerResponse.ok()) throw new Error("Offline service worker did not load.");
    const swCache = serviceWorkerResponse.headers()["cache-control"] || "";
    if (!swCache.includes("no-cache") || swCache.includes("immutable")) throw new Error("Service worker must be revalidated rather than cached immutably.");
    const appScriptSrc = await page.locator('script[src*="app.js"]').getAttribute("src");
    const appScriptResponse = await page.request.get(new URL(appScriptSrc, baseURL).toString());
    if (!appScriptResponse.ok() || !(appScriptResponse.headers()["cache-control"] || "").includes("immutable")) throw new Error("Versioned app bundle is not cached immutably.");
    // Service-worker registration is covered by the manifest/script response check;
    // block registration in this isolated UI context so cached auth.js cannot mask the app.
    try { await page.waitForFunction(() => !!document.querySelector("#page-content .home-welcome h1")?.textContent.includes("Find your next")); } catch (error) { console.log("Initial render page errors:", JSON.stringify(failures)); console.log("Initial page content:", await page.locator("#page-content").innerText().catch(() => "unavailable")); throw error; }

    await page.keyboard.press("Tab");
    const firstKeyboardTargetIsSkipLink = await page.evaluate(() => document.activeElement?.classList?.contains("skip-link") === true);
    if (!firstKeyboardTargetIsSkipLink) throw new Error("Skip-to-content link is not the first keyboard focus target.");

    for (const width of [320, 360, 390, 768, 1365]) {
      await page.setViewportSize({ width, height: 900 });
      const dimensions = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      if (dimensions.document > dimensions.viewport + 1 || dimensions.body > dimensions.viewport + 1) {
        throw new Error("Homepage overflows horizontally at " + width + "px: " + JSON.stringify(dimensions));
      }
    }
    await page.setViewportSize({ width: 1365, height: 900 });

    // Navigate through the app router without depending on a particular responsive CTA.
    await page.locator('[data-route="discover"]').first().evaluate(element => element.click());
    await page.waitForFunction(() => document.querySelector("#current-section")?.textContent.trim().toLowerCase() === "discover");
    await page.waitForFunction(() => document.querySelectorAll("#catalog-grid .anime-card button.card-save").length > 0, undefined, { timeout: 60000 });

    // Exercise the actual catalogue Save button's delegated click handler.
    // The card grid can be visually transitioning while data is already rendered,
    // so dispatch the click on the real button instead of relying on hover timing.
    const firstSaveButton = page.locator("#catalog-grid .anime-card button.card-save").first();
    await firstSaveButton.evaluate(button => button.click());
    await page.waitForSelector("#library-editor-form", { timeout: 15000 });
    if (!await page.locator(".av-mal-heading").isVisible()) throw new Error("MAL-style title header is missing.");
    if (await page.locator('[data-status-choice]').count() < 4) throw new Error("Interactive library status chips are missing.");
    if (!await page.locator('[data-number-wheel="score"]').isVisible()) throw new Error("MAL score wheel is missing.");
    if (!await page.locator('[data-number-wheel="episodesWatched"], [name="chaptersRead"]').first().isVisible()) throw new Error("Media progress control is missing.");
    if (!await page.locator('[name="startDate"]').isVisible() || !await page.locator('[name="endDate"]').isVisible()) throw new Error("Start and finish date inputs are missing.");
    await page.locator('[data-status-choice="watching"]').click();
    await page.locator('[data-number-wheel="score"] [data-wheel-number="8"]').click();
    await page.locator('[name="startDate"]').fill("2026-12-20");
    await page.locator('#library-editor-form button[type="submit"]').click();
    const animePayload = await page.evaluate(() => {
      const library = JSON.parse(localStorage.getItem("animeverse-library") || "[]");
      return library.find(item => item.libraryEntry?.media_type === "anime")?.libraryEntry || null;
    });
    const requiredEntryKeys = ["media_id","media_type","title","cover_image","status","score","episodes_watched","total_episodes","season_number","chapters_read","total_chapters","volumes_read","total_volumes","start_date","end_date","updated_at"];
    if (!animePayload || requiredEntryKeys.some(key => !Object.prototype.hasOwnProperty.call(animePayload,key))) throw new Error("Anime entry did not save the exact required payload schema.");
    if (animePayload.status !== "watching" || animePayload.score !== 8 || !animePayload.start_date) throw new Error("Anime status, score, or start date did not persist.");
    if (await page.evaluate(() => window.__libraryLocalChanges) < 1) throw new Error("Saving an entry did not trigger the cloud-sync event.");
    await page.waitForFunction(() => Number(document.querySelector("#library-count")?.textContent || 0) > 0);
    await page.locator('[data-route="library"]').first().click();
    await page.waitForSelector(".library-card", { timeout: 10000 });
    await page.waitForSelector(".library-overview", { timeout: 5000 });
    if (await page.locator(".library-stat").count() < 5) throw new Error("Library overview is missing its collection summary cards.");
    if (!await page.locator('[data-library-filter="reading"]').isVisible()) throw new Error("Library is missing its manga Reading shelf.");
    if (!await page.locator('[data-library-filter="plan to read"]').isVisible()) throw new Error("Library is missing its manga Plan to read shelf.");
    const backupDownload = page.waitForEvent("download");
    await page.locator('[data-action="export-library"]').click();
    const backup = await backupDownload;
    if (!/^animeverse-backup-\d{4}-\d{2}-\d{2}\.json$/.test(backup.suggestedFilename())) throw new Error("Library backup download filename is invalid.");


    // Exercise the manga branch separately, including its own progress fields and payload.
    await page.locator('[data-route="anime-manga"]').first().click();
    await page.locator('[data-catalog-type="manga"]').click();
    await page.waitForFunction(() => document.querySelectorAll("#catalog-grid .anime-card button.card-save").length > 0, undefined, { timeout: 60000 });
    await page.locator("#catalog-grid .anime-card button.card-save").first().evaluate(button => button.click());
    await page.waitForSelector("#library-editor-form", { timeout: 15000 });
    if (!await page.locator('[name="chaptersRead"]').isVisible()) throw new Error("Manga chapter counter is missing.");
    if (!await page.locator('[name="volumesRead"]').isVisible()) throw new Error("Manga volume counter is missing.");
    await page.setViewportSize({ width: 390, height: 844 });
    const modalBounds = await page.locator(".av-mal-editor").boundingBox();
    if (!modalBounds || modalBounds.x < 0 || modalBounds.x + modalBounds.width > 390) throw new Error("MAL editor overflows the 390px mobile viewport.");
    const mangaStatuses = await page.locator('[name="entryStatus"] option').evaluateAll(options => options.map(option => option.value));
    if (JSON.stringify(mangaStatuses) !== JSON.stringify(["reading","completed","on_hold","dropped","plan_to_read"])) throw new Error("Manga status options are incorrect: " + mangaStatuses.join(","));
    await page.locator('[name="entryStatus"]').selectOption("reading");
    await page.locator('[name="chaptersRead"]').fill("1");
    await page.locator('[name="volumesRead"]').fill("1");
    await page.locator('#library-editor-form button[type="submit"]').click();
    const mangaPayload = await page.evaluate(() => {
      const library = JSON.parse(localStorage.getItem("animeverse-library") || "[]");
      return library.find(item => item.libraryEntry?.media_type === "manga")?.libraryEntry || null;
    });
    if (!mangaPayload || requiredEntryKeys.some(key => !Object.prototype.hasOwnProperty.call(mangaPayload,key))) throw new Error("Manga entry did not save the exact required payload schema.");
    if (mangaPayload.status !== "reading" || mangaPayload.chapters_read !== 1 || mangaPayload.volumes_read !== 1) throw new Error("Manga progress/status did not persist correctly.");
    await page.locator('.mobile-nav [data-route="library"]').click();
    await page.waitForSelector(".library-card", { timeout: 10000 });
    await page.setViewportSize({ width: 1365, height: 900 });

    // Core navigation should render each page without an uncaught exception.
    for (const route of ["discover", "anime-manga", "recommendations", "leaderboards", "profile", "settings", "community", "friends"]) {
      await page.locator('[data-route="' + route + '"]').first().click();
      await page.waitForFunction(route => document.querySelector("#current-section")?.textContent.trim().toLowerCase() === (route === "anime-manga" ? "anime & manga" : route), route);
      await page.waitForFunction(() => !!document.querySelector("#page-content")?.innerText.trim());
      if (route === "friends" && !document.querySelector("#page-content")?.innerText.includes("Sign in to connect")) throw new Error("Friends route did not show the signed-out privacy state.");
    }

    // Recommendation action must finish and return the button to an enabled state.
    await page.locator('[data-route="recommendations"]').first().click();
    await page.locator('[data-mood="Cozy"]').click();
    await page.waitForFunction(() => [...document.querySelectorAll("[data-recommend-genre]")].filter(button => button.getAttribute("aria-pressed") === "true").length >= 2);
    await page.locator('[data-mood="Cozy"]').click();
    await page.waitForFunction(() => [...document.querySelectorAll("[data-recommend-genre]")].every(button => button.getAttribute("aria-pressed") !== "true"));
    await page.locator('[data-recommend-genre="Action"]').click();
    await page.locator('[data-action="recommend"]').click();
    await page.waitForFunction(() => {
      const button = document.querySelector('[data-action="recommend"]');
      return button && !button.disabled;
    }, undefined, { timeout: 90000 });
    try {
      await page.waitForFunction(
        () => document.querySelectorAll(".result-section .anime-card").length > 0,
        undefined,
        { timeout: 45000 }
      );
    } catch (error) {
      console.log("Recommendation status at timeout:", await page.locator(".recommend-status").textContent().catch(() => ""));
      console.log("Tenrai responses:", JSON.stringify(apiResponses));
      console.log("Tenrai request failures:", JSON.stringify(apiFailures));
      throw error;
    }

    const recommendationStatus = await page.locator(".recommend-status").textContent().catch(() => "");
    const recommendationCount = await page.locator(".result-section .anime-card").count();
    console.log("Recommendation result:", recommendationStatus, "cards:", recommendationCount);
    console.log("Tenrai responses:", JSON.stringify(apiResponses));
    console.log("Tenrai request failures:", JSON.stringify(apiFailures));

    // Check the responsive shell at a common phone width.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.mobile-nav [data-route="home"]').click();
    const mobileNav = await page.locator(".mobile-nav").isVisible();
    if (!mobileNav) throw new Error("Mobile navigation is not visible at 390px.");

    const authPage = await browser.newPage();
    const authErrors = [];
    authPage.on("pageerror", error => authErrors.push(error.stack || error.message));
    await authPage.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
    await authPage.waitForSelector("#auth-gate", { timeout: 20000 });
    await authPage.waitForSelector('#auth-form input[name="email"]', { timeout: 10000 });
    await authPage.waitForSelector('#auth-form input[name="password"]', { timeout: 10000 });
    await authPage.waitForSelector('[data-provider="discord"]', { timeout: 10000 });
    await authPage.locator('[data-mode="signup"]').click();
    await authPage.waitForSelector('#auth-form input[name="email"]', { timeout: 10000 });
    await authPage.waitForFunction(() => {
      const form = document.querySelector("#auth-form");
      const submit = form?.querySelector('button[type="submit"]');
      return !!form &&
        !form.querySelector('input[name="password"]') &&
        !form.querySelector('input[name="displayName"]') &&
        submit?.textContent.includes("Verify email");
    }, undefined, { timeout: 10000 });

    // Signup is intentionally email-first: password setup happens only after email verification.
    await authPage.locator('[data-mode="login"]').click();
    await authPage.waitForSelector('#auth-form input[name="password"]', { timeout: 10000 });
    await authPage.waitForSelector('#auth-form input[name="email"]', { timeout: 10000 });
    if (authErrors.length) throw new Error("Authentication UI JavaScript errors: " + authErrors.join(" | "));
    await authPage.close();

    if (failures.length) throw new Error("Browser JavaScript errors: " + failures.join(" | "));
    console.log("PASS: auth screen, homepage, catalog cards, save-to-library, core routes including Friends, recommendations, and mobile navigation.");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error("SMOKE TEST FAILED:", error);
  process.exitCode = 1;
});
