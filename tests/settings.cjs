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
    await page.waitForFunction(() => window.AVSync?.state?.authResolved === true, null, { timeout: 10000 });
    if (await page.locator(".settings-data-summary strong").first().textContent() !== "0" || await page.locator("#library-count").textContent() !== "0") throw new Error("Guest Settings and sidebar must both hide the local library count.");
    await page.evaluate(() => { window.AVSync.state.user = { id: "settings-test-user", email: "settings@example.test" }; window.dispatchEvent(new Event("animeverse:auth-resolved")); });
    await page.waitForFunction(() => document.querySelector(".settings-data-summary strong")?.textContent === "2");
    await page.keyboard.press("Control+k");
    if (await page.locator("#search-input").evaluate(el => document.activeElement === el) !== true) throw new Error("Ctrl+K did not focus global search.");
    await page.locator("#search-input").blur();
    const installEvent = await page.evaluate(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      event.prompt = async () => {};
      event.userChoice = Promise.resolve({ outcome: "accepted", platform: "web" });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
    if (!installEvent) throw new Error("PWA install prompt was not intercepted.");
    if (await page.locator('[data-action="install-app"]').textContent() !== "Install app") throw new Error("Install app action did not appear.");
    await page.locator('[data-action="install-app"]').click();
    for (const section of ["Your profile", "Appearance", "Experience", "Data & privacy", "Account"]) {
      if (!await page.getByRole("heading", { name: section }).isVisible()) throw new Error("Missing settings section: " + section);
    }

    await page.locator("#display-name").fill("Anime Explorer");
    await page.locator("#settings-appearance").scrollIntoViewIfNeeded();
    await page.locator('[data-setting-theme="light"]').click();
    try {
      await page.waitForFunction(() => document.documentElement.dataset.theme === "light", null, { timeout: 3000 });
    } catch {
      throw new Error("Light theme did not apply. Stored preference: " + await page.evaluate(() => localStorage.getItem("animeverse-theme")) + "; button: " + await page.locator('[data-setting-theme="light"]').getAttribute("data-setting-theme"));
    }
    if (await page.locator('meta[name="theme-color"]').getAttribute("content") !== "#F6F5F8") throw new Error("Browser theme color did not follow light mode.");
    await page.locator('[data-setting-accent="violet"]').click();
    await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() === "#A78BFA");
    await page.locator('[data-setting="compact"]').click();
    await page.waitForFunction(() => document.documentElement.dataset.density === "compact");
    await page.locator('[data-setting="reduced-motion"]').click();
    await page.waitForFunction(() => document.documentElement.dataset.motion === "reduce");

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Make yourself at home." }).waitFor();
    await page.waitForFunction(() => window.AVSync?.state?.authResolved === true, null, { timeout: 10000 });
    await page.evaluate(() => { window.AVSync.state.user = { id: "settings-test-user", email: "settings@example.test" }; window.dispatchEvent(new Event("animeverse:auth-resolved")); });
    await page.waitForFunction(() => document.querySelector(".settings-data-summary strong")?.textContent === "2");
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
      ratings: {}, reviews: {}, favourites: [], characterFavourites: [], preferredGenres: [],
      preferences: { displayName: "Restored Fan", theme: "dark", accent: "ocean", intro: false, compact: false, reducedMotion: false }
    });
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#settings-import-file").setInputFiles({
      name: "animeverse-test-backup.json", mimeType: "application/json", buffer: Buffer.from(restoreBackup)
    });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").some(item => item.mal_id === 303));
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark" && document.documentElement.dataset.density === "comfortable" && document.documentElement.dataset.motion === "full");
    if (await page.locator("#display-name").inputValue() !== "Restored Fan") throw new Error("Backup did not restore display name.");
    if (await page.locator("html").evaluate(el => getComputedStyle(el).getPropertyValue("--accent").trim()) !== "#38BDF8") throw new Error("Backup did not restore accent color.");
    if (await page.locator(".settings-data-summary strong").first().textContent() !== "1") throw new Error("Restored library summary did not update.");

    await page.locator("#settings-import-file").setInputFiles({
      name: "invalid-backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "OTHER", items: [] }))
    });
    await page.waitForFunction(() => document.querySelector(".toast")?.textContent.includes("valid ANIMEVERSE backup"));
    if (!await page.evaluate(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").some(item => item.mal_id === 303))) throw new Error("Invalid backup changed the existing library.");

    page.once("dialog", dialog => dialog.dismiss());
    await page.locator('[data-action="clear-library"]').evaluate(button => button.click());
    if (!await page.evaluate(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").some(item => item.mal_id === 303))) throw new Error("Cancelling clear-library confirmation still deleted data.");

    const crossTabItems = [
      { mal_id: 303, title: "Restored Test Title", type: "TV", episodes: 8, episodesWatched: 2, libraryStatus: "watching" },
      { mal_id: 404, title: "Another Tab Title", type: "Manga", chapters: 20, chaptersRead: 5, libraryStatus: "reading" }
    ];
    await page.evaluate(items => {
      const value = JSON.stringify(items);
      localStorage.setItem("animeverse-library", value);
      window.dispatchEvent(new StorageEvent("storage", { key: "animeverse-library", newValue: value }));
    }, crossTabItems);
    await page.waitForFunction(() => document.querySelector(".settings-data-summary strong")?.textContent === "2");
    if (!await page.evaluate(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").some(item => item.mal_id === 404))) throw new Error("Cross-tab library update was not applied.");

    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    if (!await page.locator(".toast").textContent().then(text => text.toLowerCase().includes("offline"))) throw new Error("Offline state notification is missing.");
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    if (!await page.locator(".toast").textContent().then(text => text.toLowerCase().includes("back online"))) throw new Error("Online recovery notification is missing.");

    const clearButton = page.locator('[data-action="clear-library"]');
    page.once("dialog", dialog => dialog.accept());
    await clearButton.evaluate(button => button.click());
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").length === 0);
    console.log("Settings checks passed: responsive sections, keyboard search shortcut, PWA install prompt, theme, accent, compact mode, reduced motion, persistence, display name, backup export/import validation, hold-to-confirm library clearing, and network recovery.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
