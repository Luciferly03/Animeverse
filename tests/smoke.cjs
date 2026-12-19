const { chromium } = require("playwright");

const baseURL = process.env.BASE_URL || "https://animeverse.aclclouds.online";
const failures = [];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  page.on("pageerror", error => failures.push(error.message));

  // Authentication is tested separately; this smoke test isolates the app UI.
  await page.route("**/auth.js", route => route.abort());
  await page.addInitScript(() => localStorage.setItem("animeverse-intro", "false"));

  try {
    const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
    if (!response || !response.ok()) throw new Error("Homepage did not return a successful response.");

    await page.waitForSelector("#page-content h1", { timeout: 30000 });
    await page.waitForSelector(".anime-card", { timeout: 45000 });

    // Regression: card-level save must add the title to the library.
    await page.locator(".anime-card").first().locator(".card-save").click();
    await page.waitForFunction(() => Number(document.querySelector("#library-count")?.textContent || 0) > 0);
    await page.locator('[data-route="library"]').first().click();
    await page.waitForSelector(".library-card", { timeout: 10000 });

    // Core navigation should render each page without an uncaught exception.
    for (const route of ["discover", "anime-manga", "recommendations", "leaderboards", "profile", "settings", "community"]) {
      await page.locator('[data-route="' + route + '"]').first().click();
      await page.waitForSelector("#page-content h1", { timeout: 10000 });
    }

    // Recommendation action must finish and return the button to an enabled state.
    await page.locator('[data-route="recommendations"]').first().click();
    await page.locator('[data-recommend-genre="Action"]').click();
    await page.locator('[data-action="recommend"]').click();
    await page.waitForFunction(() => {
      const button = document.querySelector('[data-action="recommend"]');
      return button && !button.disabled;
    }, undefined, { timeout: 90000 });

    // Check the responsive shell at a common phone width.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('[data-route="home"]').first().click();
    const mobileNav = await page.locator(".mobile-nav").isVisible();
    if (!mobileNav) throw new Error("Mobile navigation is not visible at 390px.");

    if (failures.length) throw new Error("Browser JavaScript errors: " + failures.join(" | "));
    console.log("PASS: homepage, catalog cards, save-to-library, core routes, recommendations action, and mobile navigation.");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error("SMOKE TEST FAILED:", error);
  process.exitCode = 1;
});
