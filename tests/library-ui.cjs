const { chromium } = require("playwright");
const fs = require("node:fs/promises");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: "block" });
  await context.addInitScript(() => {
    localStorage.setItem("animeverse-intro", "false");
    localStorage.setItem("animeverse-library", JSON.stringify([
      { mal_id: 101, title: "Test Anime", type: "TV", episodes: 12, episodesWatched: 4, libraryStatus: "watching", libraryEntry: { score: 8 } },
      { mal_id: 202, title: "Test Manga", type: "Manga", chapters: 50, chaptersRead: 10, libraryStatus: "reading", libraryEntry: { score: 9 } },
      { mal_id: 303, title: "Planned Manga", type: "Manga", chapters: 20, chaptersRead: 0, libraryStatus: "plan to read", libraryEntry: { score: null } }
    ]));
  });
  const page = await context.newPage();
  page.on("pageerror", error => console.error("BROWSER PAGE ERROR:", error.stack || error.message));
  page.on("console", message => { if (message.type() === "error") console.error("BROWSER CONSOLE ERROR:", message.text()); });
  await page.route("**/auth.js*", route => route.abort());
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
    await page.locator('[data-library-filter="reading"]').click();
    if (await page.locator(".library-card").count() !== 1 || !(await page.locator(".library-card").first().innerText()).includes("Test Manga")) {
      throw new Error("Reading shelf did not filter manga entries correctly.");
    }
    await page.locator('[data-library-filter="plan to read"]').click();
    if (await page.locator(".library-card").count() !== 1 || !(await page.locator(".library-card").first().innerText()).includes("Planned Manga")) {
      throw new Error("Plan to read shelf did not filter manga entries correctly.");
    }
    await page.locator('[data-library-filter="all"]').click();
    const downloadEvent = page.waitForEvent("download");
    await page.locator('[data-action="export-library"]').click();
    const download = await downloadEvent;
    const path = "/tmp/animeverse-library-backup.json";
    await download.saveAs(path);
    const backup = JSON.parse(await fs.readFile(path, "utf8"));
    if (backup.app !== "ANIMEVERSE" || backup.schemaVersion !== 1 || backup.items.length !== 3 || backup.items[1].title !== "Test Manga") {
      throw new Error("JSON backup does not contain the expected library data.");
    }
    console.log("PASS: library insights, progress math, manga shelves, and JSON backup export.");
  } finally {
    await context.close();
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
