const { chromium } = require("playwright");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  let server = null;
  let baseUrl = process.env.BASE_URL || "";
  if (!baseUrl) {
    const root = path.resolve(__dirname, "..");
    const staticRoot = fs.existsSync(path.join(root, "dist", "index.html")) ? path.join(root, "dist") : root;
    const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".svg":"image/svg+xml", ".json":"application/json", ".webmanifest":"application/manifest+json", ".png":"image/png", ".webp":"image/webp", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".ico":"image/x-icon" };
    server = http.createServer((request, response) => {
      const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
      const candidate = path.resolve(staticRoot, "." + pathname);
      const safe = candidate.startsWith(staticRoot + path.sep) || candidate === path.join(staticRoot, "index.html");
      const file = safe && fs.existsSync(candidate) && fs.statSync(candidate).isFile() ? candidate : path.join(staticRoot, "index.html");
      response.setHeader("Content-Type", mime[path.extname(file).toLowerCase()] || "application/octet-stream");
      fs.createReadStream(file).pipe(response);
    });
    await new Promise(resolve => server.listen(4173, "127.0.0.1", resolve));
    baseUrl = "http://127.0.0.1:4173/";
  }
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  page.on("pageerror", error => console.error("BROWSER PAGE ERROR:", error.stack || error.message));
  page.on("console", message => { if (message.type() === "error") console.error("BROWSER CONSOLE ERROR:", message.text()); });
  try {
    await page.addInitScript(() => localStorage.setItem("animeverse-intro", "false"));
    await page.route("**/auth.js*", (route) => route.abort());
    await page.route("https://api.tenrai.org/**", (route) => route.abort());
    await page.route("https://api.jikan.moe/**", (route) => route.abort());
    await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".mobile-nav", { state: "visible" });
    await page.waitForFunction(() => !!window.AVApp, undefined, { timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    const headingStyle = await page.locator(".home-hero h2").evaluate(element => ({
      family: getComputedStyle(element).fontFamily,
      tracking: parseFloat(getComputedStyle(element).letterSpacing)
    }));
    if (!headingStyle.family.includes("Space Grotesk") || headingStyle.tracking < -2) {
      throw new Error("Home display heading is not using the intended Space Grotesk typography: " + JSON.stringify(headingStyle));
    }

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
    if (server) await new Promise(resolve => server.close(resolve));
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
