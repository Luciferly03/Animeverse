const { chromium } = require("playwright");
const fs = require("node:fs/promises");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: "block" });
  await context.addInitScript(() => {
    window.AVSync = { state: { user: { id: "library-ui-test-user", email: "library-ui@example.test" } }, syncNow: async () => ({}) };
    localStorage.setItem("animeverse-intro", "false");
    localStorage.setItem("animeverse-library", JSON.stringify([
      { mal_id: 101, title: "Test Anime", type: "TV", episodes: 12, episodesWatched: 4, libraryStatus: "watching", progressDates: [new Date().toISOString().slice(0,10)], libraryEntry: { score: 8 } },
      { mal_id: 202, title: "Test Manga", type: "Manga", chapters: 50, chaptersRead: 10, libraryStatus: "reading", libraryEntry: { score: 9 } },
      { mal_id: 303, title: "Planned Manga", type: "Manga", chapters: 20, chaptersRead: 0, libraryStatus: "plan to read", libraryEntry: { score: null } }
    ]));
  });
  const page = await context.newPage();
  page.on("pageerror", error => console.error("BROWSER PAGE ERROR:", error.stack || error.message));
  page.on("console", message => { if (message.type() === "error") console.error("BROWSER CONSOLE ERROR:", message.text()); });
  await page.route("**/auth.js*", route => route.abort());
  await page.route("**/sync.js*", route => route.abort());
  try {
    await page.goto((process.env.BASE_URL || "http://127.0.0.1:4173") + "/#library", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".library-overview", { timeout: 15000 });
    const stats = await page.locator(".library-stat").allTextContents();
    if (stats.length !== 5 || !stats.some(text => text.includes("In progress") && text.includes("2")) || !stats.some(text => text.includes("Planning") && text.includes("1")) || !stats.some(text => text.includes("Total titles") && text.includes("3"))) {
      throw new Error("Library status summary is incorrect: " + JSON.stringify(stats));
    }
    const average = await page.locator(".library-average strong").textContent();
    if (average.trim() !== "8.5") throw new Error("Average score should be 8.5, received " + average);
    const progress = await page.locator(".library-overview-track").evaluateAll(nodes => nodes.map(node => Number(node.getAttribute("aria-valuenow"))));
    if (JSON.stringify(progress) !== JSON.stringify([33, 14])) throw new Error("Anime/manga progress calculation is incorrect: " + JSON.stringify(progress));
    if (!(await page.locator(".av-watch-streak").textContent()).includes("1-day streak")) throw new Error("Library streak did not use recent progress history.");
    if (await page.locator('.library-progress-track[data-progress-level="amber"]').count() !== 1) throw new Error("33% progress should use the amber milestone.");
    await page.locator('[data-library-type="manga"]').click();
    await page.locator('[data-library-filter="reading"]').click();
    if (await page.locator(".library-card").count() !== 1 || !(await page.locator(".library-card").first().innerText()).includes("Test Manga")) {
      throw new Error("Reading shelf did not filter manga entries correctly.");
    }
    await page.locator('[data-library-filter="plan to read"]').click();
    if (await page.locator(".library-card").count() !== 1 || !(await page.locator(".library-card").first().innerText()).includes("Planned Manga")) {
      throw new Error("Plan to read shelf did not filter manga entries correctly.");
    }
    await page.locator('[data-library-filter="all"]').click();
    await page.locator('[data-library-type="anime"]').click();
    await page.locator('[data-progress-quick="anime:101"]').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").find(item => item.mal_id === 101)?.episodesWatched === 5);
    await page.locator("[data-toast-undo]").click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").find(item => item.mal_id === 101)?.episodesWatched === 4);
    if (await page.locator("[data-toast-undo]").count()) throw new Error("Undo toast did not close after restoring progress.");

    const animeCard = page.locator(".library-card").filter({ hasText: "Test Anime" }).first();
    await animeCard.locator("[data-edit-library]").click();
    await page.locator("#library-editor-form").waitFor({ state: "visible" });
    if (!(await page.locator(".av-mal-editor").isVisible())) throw new Error("Edit progress from the library card did not open the editor.");
    await page.locator(".modal-close[data-action=\"close-modal\"]").click();
    await page.locator(".av-mal-editor").waitFor({ state: "detached" });

    const downloadEvent = page.waitForEvent("download");
    await page.locator('[data-action="export-library"]').click();
    const download = await downloadEvent;
    const path = "/tmp/animeverse-library-backup.json";
    await download.saveAs(path);
    const backup = JSON.parse(await fs.readFile(path, "utf8"));
    if (backup.app !== "ANIMEVERSE" || backup.schemaVersion !== 1 || backup.items.length !== 3 || backup.items[1].title !== "Test Manga") {
      throw new Error("JSON backup does not contain the expected library data.");
    }
    const xmlPath = "/tmp/animeverse-mal-export.xml";
    await fs.writeFile(xmlPath, `<?xml version="1.0" encoding="UTF-8"?>
<myanimelist>
  <anime><series_animedb_id>101</series_animedb_id><series_title>Test Anime Updated</series_title><series_episodes>24</series_episodes><my_status>Completed</my_status><my_score>7</my_score><my_watched_episodes>24</my_watched_episodes><my_start_date>2024-01-01</my_start_date><my_finish_date>2024-02-01</my_finish_date></anime>
  <anime><series_animedb_id>404</series_animedb_id><series_title>Imported Anime</series_title><series_episodes>12</series_episodes><my_status>watching</my_status><my_score>9</my_score><my_watched_episodes>5</my_watched_episodes></anime>
  <manga><series_mangadb_id>505</series_mangadb_id><series_title>Imported Manga</series_title><series_chapters>80</series_chapters><series_volumes>10</series_volumes><my_status>reading</my_status><my_score>8</my_score><my_read_chapters>42</my_read_chapters><my_read_volumes>4</my_read_volumes></manga>
</myanimelist>`);
    await page.locator('[data-action="import-mal-xml"]').click();
    await page.locator("#mal-import-title").waitFor({ state: "visible", timeout: 5000 });
    if (!(await page.locator(".av-mal-import").isVisible())) throw new Error("Import MAL XML must open a visible preview dialog before file selection.");
    await page.locator("#mal-import-file").setInputFiles(xmlPath);
    await page.waitForFunction(() => document.querySelector("#mal-import-preview")?.textContent.includes("3 titles found"));
    if (await page.locator('[data-action="commit-mal-import"]').isDisabled()) throw new Error("MAL import preview did not enable the import action.");
    await page.locator('[data-action="commit-mal-import"]').click();
    const imported = await page.evaluate(() => ({
      items: JSON.parse(localStorage.getItem("animeverse-library") || "[]"),
      ratings: JSON.parse(localStorage.getItem("animeverse-ratings") || "{}")
    }));
    if (imported.items.length !== 5) throw new Error("MAL import should merge 2 new titles into the existing 3: " + imported.items.length);
    const updated = imported.items.find(item => item.mal_id === 101);
    const newAnime = imported.items.find(item => item.mal_id === 404);
    const newManga = imported.items.find(item => item.mal_id === 505);
    if (updated?.title !== "Test Anime Updated" || updated.libraryStatus !== "completed") throw new Error("MAL import did not update an existing matching title.");
    if (newAnime?.episodesWatched !== 5 || newAnime.libraryStatus !== "watching" || imported.ratings["anime:404"] !== 9) throw new Error("MAL anime status, progress, or score was not imported.");
    if (newManga?.chaptersRead !== 42 || newManga?.volumesRead !== 4 || newManga.libraryStatus !== "reading" || imported.ratings["manga:505"] !== 8) throw new Error("MAL manga status, progress, or score was not imported.");
    const rejectsDtd = await page.evaluate(() => {
      try { window.AVApp.parseMalExport('<!DOCTYPE myanimelist [<!ENTITY x "x">]><myanimelist/>'); return false; }
      catch { return true; }
    });
    if (!rejectsDtd) throw new Error("MAL XML parser must reject DTD/entity declarations.");

    const savedAnimeCard = page.locator(".library-card").filter({ hasText: "Test Anime Updated" }).first();
    await savedAnimeCard.locator("[data-save]").click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("animeverse-library") || "[]").every(item => item.mal_id !== 101));
    if (await page.locator(".library-card").filter({ hasText: "Test Anime Updated" }).count()) throw new Error("Library checkmark did not remove the saved anime.");
    const syncSource = await fs.readFile("sync.js", "utf8");
    const ratingMigration = await fs.readFile("supabase/migrations/202612240001_rating_details_sync.sql", "utf8");
    if (!syncSource.includes("animeverse-rating-details") || !syncSource.includes("row.subscores") || !syncSource.includes("row.mood_tags")) {
      throw new Error("Cloud sync is missing rating subscore or mood-tag push/pull mapping.");
    }
    if (!/add column if not exists subscores jsonb/i.test(ratingMigration) || !/add column if not exists mood_tags text\[\]/i.test(ratingMigration)) {
      throw new Error("Supabase rating detail migration is missing the required columns.");
    }
    console.log("PASS: library insights, backup export, MAL XML preview, merge, anime/manga progress and ratings.");

  } finally {
    await context.close();
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
