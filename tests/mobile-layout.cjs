const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  try {
    await page.addInitScript(() => localStorage.setItem("animeverse-intro", "false"));
    await page.route("**/auth.js*", (route) => route.abort());
    await page.route("https://api.tenrai.org/**", (route) => route.abort());
    await page.route("https://api.jikan.moe/**", (route) => route.abort());
    await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173/", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".mobile-nav", { state: "visible" });

    const navCount = await page.locator(".mobile-nav a").count();
    if (navCount !== 5) throw new Error(`Expected five mobile nav items, received ${navCount}.`);
    const initialWidth = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
    }));
    if (initialWidth.document > initialWidth.viewport + 1) {
      throw new Error("Home page has horizontal overflow on a 390px mobile viewport: " + JSON.stringify(initialWidth));
    }

    await page.locator('.mobile-nav a[data-route="friends"]').click();
    await page.waitForFunction(() => location.pathname === "/socials" && window.AVApp?.getRoute() === "friends");
    await page.locator('.mobile-nav a[data-route="discover"]').click();
    await page.waitForFunction(() => location.pathname === "/discover" && window.AVApp?.getRoute() === "discover");

    const finalWidth = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
    }));
    if (finalWidth.document > finalWidth.viewport + 1) {
      throw new Error("Discover page has horizontal overflow on mobile: " + JSON.stringify(finalWidth));
    }
    if (await page.locator('.mobile-nav [data-route="community"]').count()) {
      throw new Error("Unfinished Community navigation is still visible on mobile.");
    }
    console.log("PASS: mobile bottom navigation, clean routes, and horizontal overflow checks.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
