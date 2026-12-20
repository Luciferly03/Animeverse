const { chromium } = require("playwright");
const baseURL = process.env.BASE_URL || "https://animeverse.animeeverse.workers.dev/?__worker_smoke=1";

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await context.addInitScript(() => {
    localStorage.setItem("animeverse-intro", "false");
    localStorage.setItem("animeverse-library", JSON.stringify([
      { mal_id: 101, title: "Settings Test Anime", type: "TV", episodes: 12, episodesWatched: 3, libraryStatus: "watching" },
      { mal_id: 202, title: "Settings Test Manga", type: "Manga", chapters: 40, chaptersRead: 4, libraryStatus: "reading" }
    ]));
  });
  const page = await context.newPage();
  page.on("pageerror", error => { throw error; });
  await page.route("**/auth.js*", route => route.abort());
  await page.route("https://api.tenrai.org/v1/**", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ data: [] })
  }));

  try {
    const url = new URL(baseURL);
    url.hash = "settings";
    await page.goto(url.toString(), { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Make yourself at home." }).waitFor({ timeout: 15000 });
    for (const section of ["Your profile", "Appearance", "Experience", "Data & privacy", "Account"]) {
      if (!await page.getByRole("heading", { name: section }).isVisible()) throw new Error("Missing settings section: " + section);
    }

    await page.locator("#display-name").fill("Anime Explorer");
    await page.locator("#settings-appearance").scrollIntoViewIfNeeded();
    await page.locator('[data-setting-theme="light"]').click();
    if (await page.locator("html").getAttribute("data-theme") !== "light") throw new Error("Light theme did not apply.");
    await page.locator('[data-setting-accent="violet"]').click();
    if (await page.locator("html").evaluate(el => getComputedStyle(el).getPropertyValue("--accent").trim()) !== "#A78BFA") throw new Error("Accent color did not apply.");
    await page.locator('[data-setting="compact"]').click();
    if (await page.locator("html").getAttribute("data-density") !== "compact") throw new Error("Compact layout did not apply.");
    await page.locator('[data-setting="reduced-motion"]').click();
    if (await page.locator("html").getAttribute("data-motion") !== "reduce") throw new Error("Reduced motion did not apply.");

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Make yourself at home." }).waitFor();
    if (await page.locator("html").getAttribute("data-theme") !== "light") throw new Error("Theme preference did not persist.");
    if (await page.locator("html").getAttribute("data-density") !== "compact") throw new Error("Density preference did not persist.");
    if (await page.locator("#display-name").inputValue() !== "Anime Explorer") throw new Error("Display name did not persist.");

    const downloadPromise = page.waitForEvent("download");
    await page.locator('[data-action="export-library"]').click();
    const download = await downloadPromise;
    if (!download.suggestedFilename().endsWith(".json")) throw new Error("Library backup did not export as JSON.");

    const restoreBackup = JSON.stringify({
      app: "ANIMEVERSE", schemaVersion: 1, exportedAt: new Date().toISOString(),
      items: [{ mal_id: 303, title: "Restored Test Title", type: "TV", episodes: 8, episodesWatched: 2, libraryStatus: "watching" }],
      ratings: {}, reviews: {}, favourites: [], characterFavourites: [], preferredGenres: []
    });
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#settings-import-file").setInputFiles({
      name: "animeverse-test-backup.json", mimeType: "application/json", buffer: Buffer.from(restoreBackup)
    });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").some(item => item.mal_id === 303));
    if (await page.locator(".settings-data-summary strong").first().textContent() !== "1") throw new Error("Restored library summary did not update.");

    page.once("dialog", dialog => dialog.accept());
    await page.locator('[data-action="clear-library"]').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").length === 0);
    console.log("Settings checks passed: responsive sections, theme, accent, compact mode, reduced motion, persistence, display name, backup export/import, and confirmed library clearing.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
