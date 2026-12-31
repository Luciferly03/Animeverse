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
    const headingStyle = await page.locator(".home-hero h1").evaluate(element => ({
      family: getComputedStyle(element).fontFamily,
      tracking: parseFloat(getComputedStyle(element).letterSpacing)
    }));
    if (!headingStyle.family.includes("Space Grotesk") || headingStyle.tracking < -2) {
      throw new Error("Home display heading is not using the intended Space Grotesk typography: " + JSON.stringify(headingStyle));
    }

    const heroLayout=await page.evaluate(()=>{
      const top=document.querySelector(".home-hero-topline"),copy=document.querySelector(".home-hero-copy"),poster=document.querySelector(".hero-poster-slot"),hero=document.querySelector(".home-hero");
      if(!top||!copy||!poster||!hero)return null;
      const a=copy.getBoundingClientRect(),b=poster.getBoundingClientRect(),h=hero.getBoundingClientRect();
      return {copy:{left:a.left,right:a.right,top:a.top,bottom:a.bottom},poster:{left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height},hero:{left:h.left,right:h.right,bottom:h.bottom}};
    });
    if(!heroLayout||heroLayout.poster.width<90||heroLayout.poster.height<130||heroLayout.copy.right>heroLayout.poster.left+1||heroLayout.poster.right>heroLayout.hero.right+1) {
      throw new Error("Mobile Home hero poster and title do not occupy separate, contained columns: "+JSON.stringify(heroLayout));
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

    const filterDetails=page.locator(".discover-filter-details");
    if(await filterDetails.count()!==1||!await filterDetails.isVisible()) throw new Error("Discover Filters disclosure is not visible.");
    if(await filterDetails.evaluate(node=>node.open)) throw new Error("Discover filters should be collapsed by default.");
    if(!await page.locator(".discover-genre-strip").isVisible()) throw new Error("Horizontal genre pills should remain visible above the fold.");
    await filterDetails.locator("summary").click();
    if(!await filterDetails.evaluate(node=>node.open)) throw new Error("Discover Filters disclosure did not open.");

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

    // Authenticated-profile visual fixture; it does not call Supabase or persist account data.
    await page.evaluate(() => {
      window.AVSync = {
        state: { authResolved:true, user:{ id:"visual-fixture", email:"layout@example.invalid" } },
        profile: { display_name:"Layout Test", username:"layout_test", bio:"Profile layout fixture.", is_public:true,
          preferences:{ format:"both", length:"medium", audio:"sub", vibes:["Plot Twists"], genres:["Mystery"] } }
      };
      localStorage.setItem("animeverse-library","[]");
      setRoute("profile");
    });
    await page.locator('[data-action="toggle-profile-editor"]').first().click();
    const editor = page.locator("#av-profile-editor:not([hidden])");
    await editor.waitFor({state:"visible"});
    const bounds = await editor.evaluate(node => {
      const r=node.getBoundingClientRect(), s=getComputedStyle(node);
      const ancestors=[];
      for(let p=node.parentElement;p;p=p.parentElement){
        const a=getComputedStyle(p), ar=p.getBoundingClientRect();
        ancestors.push({tag:p.tagName,id:p.id,className:String(p.className||""),rect:{top:ar.top,bottom:ar.bottom,height:ar.height},position:a.position,top:a.top,bottom:a.bottom,marginTop:a.marginTop,marginBottom:a.marginBottom,transform:a.transform,filter:a.filter,perspective:a.perspective,animation:a.animationName,overflowY:a.overflowY,maxHeight:a.maxHeight});
      }
      return {
        rect:{top:r.top,bottom:r.bottom,height:r.height,left:r.left,right:r.right,width:r.width},
        viewport:{innerHeight,visualViewport:visualViewport?.height},
        computed:{position:s.position,top:s.top,right:s.right,bottom:s.bottom,left:s.left,margin:s.margin,marginTop:s.marginTop,marginBottom:s.marginBottom,transform:s.transform,animationName:s.animationName,animationDuration:s.animationDuration,height:s.height,minHeight:s.minHeight,maxHeight:s.maxHeight,boxSizing:s.boxSizing,paddingTop:s.paddingTop,paddingBottom:s.paddingBottom,borderTopWidth:s.borderTopWidth,borderBottomWidth:s.borderBottomWidth,overflowY:s.overflowY},
        ancestors
      };
    });
    console.log("EDIT PROFILE BOX DIAGNOSTICS: "+JSON.stringify(bounds));
    if (bounds.left < -1 || bounds.right > 391 || bounds.width > 391 || bounds.top < -1 || bounds.bottom > 845) throw new Error("Edit Profile exceeds 390x844 viewport: "+JSON.stringify(bounds));
    const nameInput = page.locator('#av-profile-editor input[name="display_name"]');
    await nameInput.focus();
    await page.waitForTimeout(120);
    const field = await nameInput.evaluate(node => { const r=node.getBoundingClientRect(); return {top:r.top,bottom:r.bottom,viewport:innerHeight}; });
    if (field.top < -1 || field.bottom > field.viewport + 1) throw new Error("Focused Edit Profile field is not visible: "+JSON.stringify(field));
    await page.locator('[data-editor-tab="taste"]').click();
    if (!(await page.locator('[data-editor-panel="taste"]').isVisible())) throw new Error("Taste tab did not open.");
    await page.locator('[data-editor-tab="look"]').click();
    if (!(await page.locator('[data-editor-panel="look"]').isVisible())) throw new Error("Banner & Avatar tab did not open.");
    console.log("PASS: 390x844 navigation, overflow, profile editor fixture, tabs, and focused-field visibility.");
  } finally {
    await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
