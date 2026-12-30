const { chromium } = require("playwright");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const root = path.resolve(__dirname, "..");
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    const candidate = path.resolve(root, "." + pathname);
    const safe = candidate.startsWith(root + path.sep) || candidate === path.join(root, "index.html");
    const file = safe && fs.existsSync(candidate) && fs.statSync(candidate).isFile() ? candidate : path.join(root, "index.html");
    const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".svg":"image/svg+xml", ".json":"application/json" };
    response.setHeader("Content-Type", mime[path.extname(file).toLowerCase()] || "application/octet-stream");
    fs.createReadStream(file).pipe(response);
  });
  await new Promise(resolve => server.listen(4174, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless:true });
  const page = await browser.newPage({ viewport:{width:1365,height:900}, serviceWorkers:"block" });
  const pageErrors = [];
  const stylesheetResponses = [];
  const apiRequests = [];
  const failedAssetResponses = [];
  const consoleErrors = [];
  let captureSearchErrors = false;
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("response", response => {
    const request = response.request();
    if (request.resourceType() === "stylesheet") stylesheetResponses.push({url:response.url(),status:response.status(),type:response.headers()["content-type"] || ""});
    if (new URL(response.url()).origin === "http://127.0.0.1:4174" && response.status() >= 400) failedAssetResponses.push({url:response.url(),status:response.status()});
  });
  page.on("console", message => { if (captureSearchErrors && message.type() === "error") consoleErrors.push(message.text()); });
  const fixtures = {
    demon: [
      {mal_id:10,title:"Demon Slayer Commercial",title_english:"Demon Slayer Commercial",type:"CM",popularity:1,members:999999},
      {mal_id:11,title:"Demon Slayer: Mugen Train",title_english:"Demon Slayer: Mugen Train",type:"Movie",popularity:2,members:800000},
      {mal_id:12,title:"Demon Slayer OVA",title_english:"Demon Slayer OVA",type:"OVA",popularity:3,members:300000},
      {mal_id:13,title:"Demon Slayer Special",title_english:"Demon Slayer Special",type:"Special",popularity:4,members:200000},
      {mal_id:38000,title:"Demon Slayer",title_english:"Demon Slayer: Kimetsu no Yaiba",type:"TV",rating:"R - 17+ (violence & profanity)",popularity:30,members:1500000}
    ],
    titan: [
      {mal_id:16498,title:"Shingeki no Kyojin",title_english:"Attack on Titan",type:"TV",rating:"R - 17+ (violence & profanity)",popularity:20,members:2200000},
      {mal_id:35122,title:"Shingeki no Kyotou",title_english:"Attack on Skytree",title_synonyms:["Attack on Titan"],type:"Movie",score:6.39,popularity:2,members:28141},
      {mal_id:25777,title:"Shingeki no Kyojin Season 2",title_english:"Attack on Titan Season 2",type:"TV",score:8.55,popularity:10,members:3096896},
      {mal_id:99901,title:"Attack on Titan: Chibi Theater",title_english:"Attack on Titan: Chibi Theater",type:"Special",popularity:2,members:200000}
    ]
  };
  try {
    await page.route("**/auth.js*", route => route.fulfill({status:200,contentType:"application/javascript",body:""}));
    await page.route("https://api.tenrai.org/v1/**", async route => {
      const url = new URL(route.request().url());
      apiRequests.push(url);
      const query = (url.searchParams.get("q") || "").toLowerCase();
      const data = url.pathname === "/v1/anime" && query.includes("demon") ? fixtures.demon : url.pathname === "/v1/anime" && query.includes("attack") ? fixtures.titan : [];
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({data})});
    });
    await page.route("https://api.jikan.moe/v4/**", route => route.abort());
    await page.addInitScript(() => { localStorage.removeItem("animeverse-intro"); sessionStorage.clear(); });
    await page.goto("http://127.0.0.1:4174/",{waitUntil:"domcontentloaded"});
    await page.locator("#search-input").waitFor({state:"visible"});
    await page.locator("#intro").waitFor({state:"hidden"});
    if (await page.locator("#skip-intro").isVisible()) throw new Error("The intro gate should be skipped by default.");
    const deepLinkContext = await browser.newContext({ viewport:{width:1365,height:900}, serviceWorkers:"block" });
    const deepLinkPage = await deepLinkContext.newPage();
    await deepLinkPage.addInitScript(() => { localStorage.removeItem("animeverse-intro"); sessionStorage.clear(); });
    await deepLinkPage.goto("http://127.0.0.1:4174/discover",{waitUntil:"domcontentloaded"});
    await deepLinkPage.locator("#search-input").waitFor({state:"visible"});
    const deepLinkIntro = await deepLinkPage.locator("#intro").evaluate(node => ({hidden:node.hidden, classHidden:node.classList.contains("hidden"), ariaHidden:node.getAttribute("aria-hidden")}));
    if (!(deepLinkIntro.hidden || deepLinkIntro.classHidden || deepLinkIntro.ariaHidden === "true")) throw new Error("Direct /discover entry must suppress the splash immediately: "+JSON.stringify(deepLinkIntro));
    await deepLinkContext.close();
    await page.locator("#search-input").waitFor({state:"visible"});
    await page.locator("#search-input").fill("Demon Slayer");
    captureSearchErrors = true;
    await page.locator("#search-form").evaluate(form => form.requestSubmit());
    await page.getByText("Demon Slayer: Kimetsu no Yaiba",{exact:true}).first().waitFor({state:"visible",timeout:15000});
    await page.locator('[data-anime-key="anime:38000"]').waitFor({state:"visible",timeout:15000});
    const safetyPipeline = await page.evaluate(() => {
      const samples = [
        {mal_id:1,rating:"R - 17+ (violence & profanity)",genres:[{name:"Action"}]},
        {mal_id:2,rating:"R+ - Mild Nudity",genres:[{name:"Action"}]},
        {mal_id:3,rating:"PG-13",genres:[{name:"Ecchi"}]},
        {mal_id:4,rating:"Rx"},
        {mal_id:5,rating:"PG-13",explicit_genres:[{name:"Hentai"}]}
      ];
      const defaultIds = safeCatalog(samples).map(item=>item.mal_id);
      localStorage.setItem("animeverse-hide-ecchi","true");
      const strictIds = safeCatalog(samples).map(item=>item.mal_id);
      localStorage.removeItem("animeverse-hide-ecchi");
      return {defaultIds,strictIds};
    });
    if (![1,2,3].every(id => safetyPipeline.defaultIds.includes(id)) || safetyPipeline.defaultIds.includes(4) || safetyPipeline.defaultIds.includes(5)) throw new Error("Default mature filter incorrectly handles R-17+, R+, Ecchi, Rx or Hentai: "+JSON.stringify(safetyPipeline));
    if (safetyPipeline.strictIds.includes(3)) throw new Error("Optional Hide ecchi setting did not filter Ecchi titles.");
    await page.evaluate(() => { localStorage.removeItem("animeverse-hide-ecchi"); setRoute("settings"); });
    await page.locator('[data-setting="hide-ecchi"]').click();
    if (await page.evaluate(() => localStorage.getItem("animeverse-hide-ecchi")) !== "true") throw new Error("Settings toggle did not persist the optional ecchi filter.");
    await page.locator('[data-setting="hide-ecchi"]').click();
    await page.evaluate(() => setRoute("discover"));
    await page.locator("#search-form").evaluate(form => form.requestSubmit());
    await page.locator('[data-anime-key="anime:38000"]').waitFor({state:"visible",timeout:15000});
    const titles = await page.locator(".anime-card .card-title").allTextContents();
    if (titles.some(title => /commercial/i.test(title))) throw new Error("Commercial entry leaked into anime search results.");
    if (!apiRequests.some(url => url.pathname === "/v1/anime" && url.searchParams.get("type") === "tv" && url.searchParams.get("order_by") === "members" && url.searchParams.get("sort") === "desc")) throw new Error("Search did not request the upstream popularity-sorted TV catalog.");
    if (titles[0] !== "Demon Slayer: Kimetsu no Yaiba") throw new Error("Exact title match was not ranked first: "+JSON.stringify(titles));
    if (titles.indexOf("Demon Slayer: Mugen Train") > titles.indexOf("Demon Slayer OVA")) throw new Error("Movie did not rank ahead of OVA.");
    if (titles.indexOf("Demon Slayer OVA") > titles.indexOf("Demon Slayer Special")) throw new Error("OVA did not rank ahead of Special.");
    if (pageErrors.length) throw new Error("Browser runtime errors during anime search: "+pageErrors.join(" | "));
    if (consoleErrors.length) throw new Error("Browser console errors during anime search: "+consoleErrors.join(" | "));
    if (!titles.length) throw new Error("Anime search rendered no visible cards.");
    const firstResult = await page.locator(".catalog-toolbar span").first().textContent();
    const visibleCards = await page.locator(".anime-card").count();
    const displayedCount = Number((firstResult || "").match(/\d+/)?.[0] || -1);
    if (!/results/.test(firstResult || "") || displayedCount !== visibleCards) throw new Error("Search count did not match rendered cards: "+firstResult+" vs "+visibleCards);

    await page.goto("http://127.0.0.1:4174/discover",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => window.AVApp?.getRoute() === "discover", null, {timeout:10000});
    const discoverState = await page.evaluate(() => ({
      pathname:location.pathname,
      route:window.AVApp?.getRoute(),
      hasPage:!!document.querySelector("#page-content"),
      pageText:document.querySelector("#page-content")?.innerText.slice(0,500) || "",
      hasDiscoverQuery:!!document.querySelector("#discover-query"),
      pageHtml:document.querySelector("#page-content")?.innerHTML.slice(0,1400) || ""
    }));
    if (!discoverState.hasDiscoverQuery) throw new Error("Discover route rendered without its search form: "+JSON.stringify(discoverState));
    await page.locator("#discover-query").waitFor({state:"visible",timeout:10000});
    await page.locator("#discover-query").fill("Attack on Titan");
    if (await page.locator("#search-input").inputValue() !== "Attack on Titan") throw new Error("Discover search did not synchronize the header search field.");
    await page.locator("#discover-search-form button[type=\"submit\"]").click();
    await page.locator('[data-anime-key="anime:16498"]').waitFor({state:"visible",timeout:15000});
    if (!(await page.getByText("Attack on Titan",{exact:true}).count())) throw new Error("Attack on Titan TV entry (MAL 16498) did not render through safeCatalog().");
    const titanTitles = await page.locator(".anime-card .card-title").allTextContents();
    if (titanTitles.indexOf("Attack on Titan Season 2") < 0 || titanTitles.indexOf("Attack on Skytree") < 0 || titanTitles.indexOf("Attack on Titan Season 2") > titanTitles.indexOf("Attack on Skytree")) throw new Error("Primary TV title match must rank above a synonym-only movie match: "+JSON.stringify(titanTitles));
    await page.goto("http://127.0.0.1:4174/manga/2/berserk", {waitUntil:"networkidle"});
    const background = await page.locator("body").evaluate(node => getComputedStyle(node).backgroundColor);
    if (background === "rgb(255, 255, 255)" || background === "rgba(0, 0, 0, 0)") throw new Error("Deep-linked title route did not load the dark app stylesheet: "+background);
    const deepLinkStylesheets = await page.evaluate(() => Array.from(document.styleSheets).map(sheet => sheet.href).filter(Boolean));
    const deepLinkStylePaths = deepLinkStylesheets.map(url => new URL(url).pathname);
    if (deepLinkStylePaths.length < 2 || !deepLinkStylePaths.includes("/styles.css") || !deepLinkStylePaths.includes("/profile-showcase.css") || deepLinkStylePaths.some(path => path.startsWith("/manga/2/"))) throw new Error("Deep-linked title route did not resolve root-relative stylesheets: "+JSON.stringify(deepLinkStylePaths));
    if (stylesheetResponses.length < 2 || stylesheetResponses.some(item => item.status !== 200 || !item.type.includes("text/css"))) throw new Error("App shell stylesheet responses were not valid CSS: "+JSON.stringify(stylesheetResponses));
    if (failedAssetResponses.length) throw new Error("Deep-linked route returned failed local assets: "+JSON.stringify(failedAssetResponses));
    console.log("PASS: mature-rating safety pipeline, Demon Slayer/Attack on Titan browser rendering, optional ecchi setting, session intro, search ranking, and deep-link assets.");
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exit(1); });
