const { chromium } = require("playwright");

const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:"block" });
  await context.addInitScript(() => {
    window.AVSync = { state: { user: { id: "library-editor-test-user", email: "library-editor@example.test" } } };
    localStorage.setItem("animeverse-intro","false");
    localStorage.setItem("animeverse-library",JSON.stringify([
      {mal_id:101,title:"Test Anime",type:"TV",episodes:24,episodesWatched:0,libraryStatus:"plan to watch"},
      {mal_id:202,title:"Test Manga",type:"Manga",chapters:120,volumes:12,chaptersRead:0,volumesRead:0,libraryStatus:"plan to read"}
    ]));
  });
  const page=await context.newPage();
  await page.route("https://api.tenrai.org/v1/**",route=>{
    const url=new URL(route.request().url());
    let data=[];
    if(url.pathname==="/v1/anime/101/full") data={mal_id:101,title:"Test Anime",type:"TV",episodes:24};
    if(url.pathname==="/v1/manga/202/full") data={mal_id:202,title:"Test Manga",type:"Manga",chapters:120,volumes:12};
    return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({data})});
  });
  await page.route("**/auth.js*",route=>route.abort());
  await page.route("**/sync.js*",route=>route.abort());
  try {
    const appUrl=new URL(process.env.BASE_URL||"http://127.0.0.1:4173/");
    appUrl.hash="library";
    await page.goto(appUrl.toString(),{waitUntil:"domcontentloaded"});
    await page.waitForSelector(".library-card",{timeout:15000});

    await page.locator('[data-edit-library="anime:101"]').click();
    const dialog=page.locator(".av-mal-editor");
    await dialog.waitFor();
    if(await dialog.locator(".av-mal-badge").innerText()!=="ANIME") throw new Error("Anime media badge is incorrect.");
    if(await dialog.locator('[name="entryStatus"]').inputValue()!=="plan_to_watch") throw new Error("New anime must default to Plan to Watch.");
    if(await dialog.locator('[data-status-choice]').count()!==5) throw new Error("Anime status chips are missing.");
    await dialog.locator('[data-status-choice="watching"]').click();
    if(await dialog.locator('[name="entryStatus"]').inputValue()!=="watching"||await dialog.locator('[data-status-choice="watching"]').getAttribute("aria-pressed")!=="true") throw new Error("Status chip selection did not update the saved status.");
    const animeStatuses=await dialog.locator('[name="entryStatus"] option').evaluateAll(nodes=>nodes.map(n=>n.value));
    if(JSON.stringify(animeStatuses)!==JSON.stringify(["watching","completed","on_hold","dropped","plan_to_watch"])) throw new Error("Anime status options are incorrect.");
    if(await dialog.locator('[name="episodesWatched"]').getAttribute("data-max")!=="24") throw new Error("Anime episode maximum is missing.");
    const episodeStepper=dialog.locator('[name="episodesWatched"]').locator("xpath=ancestor::div[contains(@class,'av-mal-stepper')]");
    if(await episodeStepper.count()!==1) throw new Error("Episode progress stepper is missing.");
    if(await episodeStepper.locator('[data-step="episodesWatched"]').count()!==2) throw new Error("Episode progress stepper must have decrement and increment controls.");
    await episodeStepper.locator('[data-delta="1"]').click();
    if(await dialog.locator('[name="episodesWatched"]').inputValue()!=="1") throw new Error("Episode increment did not update progress.");
    await episodeStepper.locator('[data-delta="-1"]').click();
    if(await dialog.locator('[name="episodesWatched"]').inputValue()!=="0") throw new Error("Episode decrement did not update progress.");
    const stepperValue=await episodeStepper.locator('.av-mal-stepper-value b').innerText();
    if(stepperValue!=="24") throw new Error("Episode stepper does not show the catalog total.");
    if(await dialog.locator('[name="seasonNumber"]').count()!==0) throw new Error("Anime season field should be removed.");
    const scoreWheel=dialog.locator('[data-number-wheel="score"]');
    await scoreWheel.locator('[data-wheel-number="5"]').click();
    if(await dialog.locator("[data-rating-caption]").innerText()!=="Average") throw new Error("Score 5 label should be Average.");
    await scoreWheel.locator('[data-wheel-number="8"]').click();
    if(await dialog.locator("[data-rating-caption]").innerText()!=="Very Good") throw new Error("Score 8 label should be Very Good.");
    await scoreWheel.locator('[data-wheel-number="9"]').click();
    if(await dialog.locator("[data-rating-caption]").innerText()!=="Great") throw new Error("Score 9 label should be Great.");
    await scoreWheel.locator('[data-wheel-number="10"]').click();
    if(await dialog.locator("[data-rating-caption]").innerText()!=="Masterpiece") throw new Error("Score 10 label should be Masterpiece.");
    if(await dialog.locator('[name="score"]').inputValue()!=="10") throw new Error("Score wheel selection failed.");
    if(await dialog.locator('[data-action="mark-completed"],.av-mark-completed').count()!==0) throw new Error("Duplicate Completed footer action must be removed.");
    const startRow=dialog.locator('[name="startDate"]').locator("xpath=..");
    const dateLayout=await startRow.evaluate(el=>{const input=el.querySelector("input"),button=el.querySelector("button"),a=input.getBoundingClientRect(),b=button.getBoundingClientRect(),p=el.getBoundingClientRect();return {inputRight:a.right,buttonRight:b.right,rowRight:p.right,buttonWidth:b.width};});
    if(dateLayout.inputRight>dateLayout.rowRight+1||dateLayout.buttonRight>dateLayout.rowRight+1||dateLayout.buttonWidth>100) throw new Error("Today button or date input overflows its row: "+JSON.stringify(dateLayout));
    await dialog.locator('[name="entryStatus"]').selectOption("watching");
    if(await dialog.locator('[name="startDate"]').inputValue()!==today()) throw new Error("Watching did not auto-fill today's start date.");
    await dialog.locator('[data-today="endDate"]').click();
    if(await dialog.locator('[name="endDate"]').inputValue()!==today()) throw new Error("Finish date Today action failed.");
    await dialog.locator('[name="endDate"]').fill("");
    await dialog.locator('[data-today="startDate"]').click();
    if(await dialog.locator('[name="startDate"]').inputValue()!==today()) throw new Error("Start date Today action failed.");
    await dialog.locator('[data-status-choice="completed"]').click();
    await dialog.locator('button[type="submit"]').click();
    await page.waitForFunction(()=>!document.querySelector(".av-mal-editor"));
    if (!(await page.locator(".av-completion-overlay").count())) throw new Error("Completed status did not trigger its CSS animation.");
    await page.evaluate(() => { document.documentElement.dataset.motion = "reduce"; window.dispatchEvent(new CustomEvent("animeverse:library-complete", { detail: { title: "Jujutsu Kaisen", mal_id: 40748 } })); });
    if (await page.locator(".av-completion-overlay").count()) throw new Error("In-app reduced motion must skip completion animations.");
    await page.evaluate(() => { delete document.documentElement.dataset.motion; window.dispatchEvent(new CustomEvent("animeverse:library-complete", { detail: { title: "Jujutsu Kaisen", mal_id: 40748 } })); });
    if (!(await page.locator(".av-completion-overlay").getAttribute("class")).includes("motif-jjk")) throw new Error("Jujutsu Kaisen did not select its signature motif.");
    await page.evaluate(() => document.querySelector(".av-completion-overlay")?.remove());
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("animeverse:library-complete", { detail: { title: "One Punch Man", mal_id: 30276 } })));
    if (await page.locator(".av-completion-overlay").count()) throw new Error("System reduced motion must skip completion animations.");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    if(await page.evaluate(()=>JSON.parse(localStorage.getItem("animeverse-library")).find(x=>x.mal_id===101)?.libraryStatus)!=="completed") throw new Error("One-tap Completed did not save the completed status.");
    if (!(await page.locator("[data-toast-undo]").count())) throw new Error("Status change should expose a four-second Undo action.");
    await page.locator("[data-toast-undo]").click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("animeverse-library")).find(x=>x.mal_id===101)?.libraryStatus==="plan to watch");
    await page.locator('[data-edit-library="anime:101"]').click();
    await dialog.waitFor();
    await dialog.locator('[data-rating-choice="10"]').click();
    await dialog.locator('[data-today="startDate"]').click();
    await dialog.locator('[data-status-choice="completed"]').click();
    await dialog.locator('button[type="submit"]').click();
    await page.waitForFunction(()=>!document.querySelector(".av-mal-editor"));
    if(await dialog.locator('[name="episodesWatched"]').count()!==0) throw new Error("Completed action did not close the editor.");
    await page.locator('[data-edit-library="anime:101"]').click();
    await dialog.waitFor();
    if(await dialog.locator('[name="episodesWatched"]').inputValue()!=="24") throw new Error("Completed did not fill maximum anime progress.");
    if(await dialog.locator('[name="endDate"]').inputValue()!==today()) throw new Error("Completed did not auto-fill finish date.");
    const backdrop=await page.locator(".av-library-backdrop").evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
    if(backdrop.x>1||backdrop.y>1||backdrop.w<389||backdrop.h<843) throw new Error("Modal backdrop does not cover the viewport: "+JSON.stringify(backdrop));
    await dialog.locator('button[type="submit"]').click();
    let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("animeverse-library")).find(x=>x.mal_id===101).libraryEntry);
    const expected=["media_id","media_type","title","cover_image","status","score","episodes_watched","total_episodes","season_number","chapters_read","total_chapters","volumes_read","total_volumes","start_date","end_date","updated_at"];
    if(JSON.stringify(Object.keys(saved))!==JSON.stringify(expected)) throw new Error("Anime entry schema keys differ: "+JSON.stringify(Object.keys(saved)));
    if(saved.status!=="completed"||saved.episodes_watched!==24||saved.score!==10||saved.season_number!==null||saved.start_date!==today()||saved.end_date!==today()) throw new Error("Anime completion payload is incorrect: "+JSON.stringify(saved));

    await page.locator('[data-edit-library="anime:101"]').click();
    await dialog.waitFor();
    if(!await dialog.locator('[data-action="remove-library-entry"]').isVisible()) throw new Error("Remove action is missing for an existing entry.");
    const removeButton = dialog.locator('[data-action="remove-library-entry"]');
    await removeButton.dispatchEvent("pointerdown", { pointerId: 1, button: 0, clientX: 12, clientY: 12 });
    await page.waitForTimeout(820);
    if(await page.evaluate(()=>JSON.parse(localStorage.getItem("animeverse-library")).some(x=>x.mal_id===101))) throw new Error("Remove from Library did not delete the entry.");
    await page.locator("[data-toast-undo]").click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("animeverse-library")).some(x=>x.mal_id===101));

    await page.locator('[data-library-type="manga"]').click();
    await page.locator('[data-edit-library="manga:202"]').click();
    await dialog.waitFor();
    if(await dialog.locator(".av-mal-badge").innerText()!=="MANGA") throw new Error("Manga media badge is incorrect.");
    if(await dialog.locator('[name="entryStatus"]').inputValue()!=="plan_to_read") throw new Error("New manga must default to Plan to Read.");
    const mangaStatuses=await dialog.locator('[name="entryStatus"] option').evaluateAll(nodes=>nodes.map(n=>n.value));
    if(JSON.stringify(mangaStatuses)!==JSON.stringify(["reading","completed","on_hold","dropped","plan_to_read"])) throw new Error("Manga status options are incorrect.");
    await dialog.locator('[data-step="chaptersRead"][data-delta="1"]').click();
    await dialog.locator('[data-step="volumesRead"][data-delta="1"]').click();
    if(await dialog.locator('[name="chaptersRead"]').inputValue()!=="1"||await dialog.locator('[name="volumesRead"]').inputValue()!=="1") throw new Error("Manga progress steppers failed.");
    await dialog.locator('[name="entryStatus"]').selectOption("reading");
    if(await dialog.locator('[name="startDate"]').inputValue()!==today()) throw new Error("Reading did not auto-fill today's start date.");
    await dialog.locator('[name="entryStatus"]').selectOption("completed");
    if(await dialog.locator('[name="chaptersRead"]').inputValue()!=="120"||await dialog.locator('[name="volumesRead"]').inputValue()!=="12") throw new Error("Completed did not fill manga chapter and volume totals.");
    await dialog.locator('button[type="submit"]').click();
    saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("animeverse-library")).find(x=>x.mal_id===202).libraryEntry);
    if(saved.media_type!=="manga"||saved.status!=="completed"||saved.chapters_read!==120||saved.total_chapters!==120||saved.volumes_read!==12||saved.total_volumes!==12||saved.episodes_watched!==null||saved.season_number!==null) throw new Error("Manga entry payload is incorrect: "+JSON.stringify(saved));
    console.log("PASS: MAL editor anime/manga modes, exact statuses/schema, steppers, auto dates, completion rules, viewport sizing, edit, and removal.");
  } finally { await context.close(); await browser.close(); }
})().catch(error=>{console.error(error);process.exit(1);});
