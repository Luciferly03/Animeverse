(() => {
  "use strict";
  const TABLE = "custom_lists";
  const MAX_ITEMS = 100;
  let lists = [];
  let active = null;
  let loading = false;
  let shared = null;
  let sharedLoading = false;
  let sharedError = "";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const slugify = value => { const slug = String(value || "my-list").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,72) || "my-list"; return slug.length < 3 ? "my-" + slug : slug; };
  const client = () => window.AVSync?.client;
  const user = () => window.AVSync?.state?.user;
  const app = () => window.AVApp;
  const notify = message => window.AVApp?.toast?.(message);
  const libraryItems = () => window.AVApp?.getLibraryItems?.() || [];
  const isManagerRoute = () => window.AVApp?.getRoute?.() === "custom-lists";
  const basePath = () => location.pathname.match(/^\/lists\/?$/);
  function managerView() {
    if (!user()) return `<section class="av-lists-page"><div class="av-lists-hero"><span class="av-lists-kicker">YOUR COLLECTION, YOUR RULES</span><h1>Lists worth sharing.</h1><p>Sign in to create curated anime and manga collections with their own shareable links.</p><button class="button button-primary" type="button" data-auth-open>Sign in to create a list</button></div></section>`;
    if (active) return editorView();
    const cards = lists.length ? lists.map(list => `<article class="av-list-card"><div class="av-list-art">${list.cover_url ? `<img src="${esc(list.cover_url)}" alt="" loading="lazy">` : '<span>✦</span>'}<span class="av-list-count">${Array.isArray(list.items)?list.items.length:0} titles</span></div><div class="av-list-card-copy"><span class="av-list-visibility">${list.visibility === "public" ? "PUBLIC LIST" : "PRIVATE LIST"}</span><h3>${esc(list.title)}</h3><p>${esc(list.description || "A collection from your universe.")}</p><div class="av-list-card-actions"><button class="button button-secondary button-small" type="button" data-list-edit="${esc(list.id)}">Edit list</button>${list.visibility === "public" ? `<button class="section-link" type="button" data-list-share="${esc(list.slug)}">Share ↗</button>` : ""}</div></div></article>`).join("") : '<div class="av-lists-empty"><strong>Your first list is waiting.</strong><p>Make a collection for a mood, a genre, or the stories you want everyone to try.</p></div>';
    return `<section class="av-lists-page"><div class="av-lists-hero"><span class="av-lists-kicker">CURATE YOUR UNIVERSE</span><h1>Your lists.</h1><p>Build collections with a point of view. Share a clean link when they’re ready.</p><button class="button button-primary" type="button" data-list-new>＋ Create a list</button></div><div class="av-lists-toolbar"><div><span class="av-lists-kicker">YOUR COLLECTIONS</span><h2>${lists.length} ${lists.length === 1 ? "list" : "lists"}</h2></div><span>Up to ${MAX_ITEMS} anime and manga per list</span></div><div class="av-lists-grid">${loading ? '<div class="av-lists-empty">Loading your lists…</div>' : cards}</div></section>`;
  }
  function editorView() {
    const items = Array.isArray(active.items) ? active.items : [];
    const options = libraryItems().filter(item => !items.some(saved => saved.media_type === item.type && saved.media_id === item.id)).map(item => `<option value="${esc(item.type + ":" + item.id)}">${esc(item.title)} · ${item.type === "manga" ? "Manga" : "Anime"}</option>`).join("");
    const rows = items.map((item,index) => `<div class="av-list-item-row" draggable="true" data-list-item-index="${index}"><img src="${esc(item.cover_url || "")}" alt="" loading="lazy" onerror="this.hidden=true"><div><strong>${esc(item.title)}</strong><small>${item.media_type === "manga" ? "Manga" : "Anime"}</small></div><div class="av-list-item-controls"><button type="button" aria-label="Move up" data-list-up="${index}" ${index===0?"disabled":""}>↑</button><button type="button" aria-label="Move down" data-list-down="${index}" ${index===items.length-1?"disabled":""}>↓</button><button type="button" aria-label="Hold to remove title" title="Hold to remove" data-hold-confirm data-hold-label="Remove this title" data-list-remove="${index}">×</button></div></div>`).join("");
    return `<section class="av-lists-page"><button class="section-link" type="button" data-list-back>← All lists</button><div class="av-lists-editor-head"><span class="av-lists-kicker">LIST EDITOR</span><h1>${active.id ? "Shape your list." : "Create your list."}</h1><p>Give this collection a name, then add titles from your library.</p></div><form id="av-list-form" class="av-list-form"><label>List title<input name="title" maxlength="60" required value="${esc(active.title || "")}" placeholder="e.g. 12-Episode Thrillers"></label><label>Description<textarea name="description" rows="3" maxlength="300" placeholder="What makes these stories belong together?">${esc(active.description || "")}</textarea></label><label>Who can see it<select name="visibility"><option value="public" ${active.visibility !== "private" ? "selected" : ""}>Public · anyone with the link</option><option value="private" ${active.visibility === "private" ? "selected" : ""}>Private · only you</option></select></label><div class="av-list-items-head"><div><h2>Titles <span>${items.length}/${MAX_ITEMS}</span></h2><p>Use the arrows to set the order.</p></div></div><div class="av-list-add-row"><select id="av-list-add-select" aria-label="Choose a title to add" ${items.length>=MAX_ITEMS || !options ? "disabled" : ""}><option value="">Choose from your library…</option>${options}</select><button class="button button-secondary button-small" type="button" data-list-add ${items.length>=MAX_ITEMS || !options ? "disabled" : ""}>Add title</button></div><div class="av-list-items">${rows || '<div class="av-lists-empty">No titles yet. Add anime or manga from your library above.</div>'}</div><div class="av-list-save-row"><button class="button button-primary" type="submit">Save list</button><button class="button button-secondary" type="button" data-list-back>Cancel</button>${active.id ? '<button class="av-list-delete" type="button" data-hold-confirm data-hold-label="Delete this list" data-list-delete>Hold to delete list</button>' : ""}</div></form></section>`;
  }
  function sharedView() {
    if (sharedLoading) return '<section class="av-shared-list"><div class="av-lists-kicker">ANIMEVERSE COMMUNITY LIST</div><h1>Opening this collection…</h1></section>';
    if (sharedError || !shared) return `<section class="av-shared-list"><div class="av-lists-kicker">ANIMEVERSE COMMUNITY LIST</div><h1>This list isn’t available.</h1><p>${esc(sharedError || "It may be private, removed, or the link may be incorrect.")}</p><a class="button button-secondary" href="/lists">Explore your lists</a></section>`;
    const items = Array.isArray(shared.items) ? shared.items : [];
    const cards = items.map(item => `<a class="av-shared-title" href="/${item.media_type === "manga" ? "manga" : "anime"}/${encodeURIComponent(item.media_id)}/${slugify(item.title)}"><img src="${esc(item.cover_url || "")}" alt="" loading="lazy" onerror="this.hidden=true"><span><strong>${esc(item.title)}</strong><small>${item.media_type === "manga" ? "Manga" : "Anime"} · ${String(item.position || 0).padStart(2,"0")}</small></span><b>↗</b></a>`).join("");
    return `<section class="av-shared-list"><div class="av-lists-kicker">ANIMEVERSE COMMUNITY LIST</div><h1>${esc(shared.title)}</h1><p>${esc(shared.description || "A curated collection from the ANIMEVERSE community.")}</p><div class="av-shared-meta"><span>${items.length} titles</span><span>Curated on ANIMEVERSE</span></div><div class="av-shared-grid">${cards || "<p>This list is empty for now.</p>"}</div><a class="section-link" href="/lists">Create your own list →</a></section>`;
  }
  function renderShared() {
    const content = document.querySelector("#page-content");
    if (!content) return;
    content.innerHTML = sharedView();
    const footer = document.querySelector("#global-site-footer");
    if (footer) footer.hidden = false;
    document.title = shared ? shared.title + " | ANIMEVERSE" : "Shared List | ANIMEVERSE";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.content = shared?.description || "A curated anime and manga list on ANIMEVERSE.";
  }
  async function loadMine() {
    if (!user() || !client()) { lists = []; return; }
    loading = true;
    if (isManagerRoute()) app()?.render?.();
    try {
      const { data, error } = await client().from(TABLE).select("id,slug,title,description,visibility,cover_url,items,updated_at").eq("user_id", user().id).order("updated_at", { ascending:false });
      if (error) throw error;
      lists = Array.isArray(data) ? data : [];
    } catch (error) {
      notify(error.message || "Could not load your lists.");
    } finally {
      loading = false;
      if (isManagerRoute()) app()?.render?.();
    }
  }
  async function loadShared(slug) {
    shared = null; sharedError = ""; sharedLoading = true; renderShared();
    try {
      const { data, error } = await client().from(TABLE).select("slug,title,description,cover_url,items,updated_at").eq("slug",slug).eq("visibility","public").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("This list is private, removed, or the link is incorrect.");
      shared = data;
    } catch (error) { sharedError = error.message || "Could not open this list."; }
    finally { sharedLoading = false; renderShared(); }
  }
  function openManager() {
    history.pushState({route:"custom-lists"},"","/lists");

    // setRoute owns the app's route state and rendering.
    const nav = document.querySelector('[data-route="custom-lists"]');
    if (nav) nav.click();
    else { history.replaceState({route:"custom-lists"},"","/lists"); app()?.render?.(); }
  }
  function showEditor(list) { active = list ? JSON.parse(JSON.stringify(list)) : {id:null,slug:"",title:"",description:"",visibility:"public",items:[]}; app()?.render?.(); }
  function showManager() { active = null; app()?.render?.(); }
  async function saveList(form) {
    const currentUser = user();
    if (!currentUser || !client()) { notify("Sign in to save a list."); return; }
    const title = String(new FormData(form).get("title") || "").trim().slice(0,60);
    const description = String(new FormData(form).get("description") || "").trim().slice(0,300);
    const visibility = new FormData(form).get("visibility") === "private" ? "private" : "public";
    if (!title) { notify("Give your list a title first."); return; }
    const items = (active.items || []).slice(0,MAX_ITEMS).map((item,index)=>({media_type:item.media_type,media_id:String(item.media_id),title:String(item.title).slice(0,200),cover_url:String(item.cover_url || "").slice(0,2048),position:index+1}));
    const payload = {user_id:currentUser.id,slug:active.slug || slugify(title),title,description,visibility,cover_url:items[0]?.cover_url || null,items,updated_at:new Date().toISOString()};
    const saveButton = form.querySelector("[type=submit]");
    window.AVMotion?.start(saveButton, "Saving…");
    try {
      let result;
      if (active.id) result = await client().from(TABLE).update(payload).eq("id",active.id).eq("user_id",currentUser.id).select().single();
      else {
        let attempt = 0;
        while (attempt < 4) {
          if (attempt) payload.slug = slugify(title) + "-" + Math.random().toString(36).slice(2,6);
          result = await client().from(TABLE).insert(payload).select().single();
          if (!result.error || result.error.code !== "23505") break;
          attempt++;
        }
      }
      if (result?.error) throw result.error;
      active = null;
      await loadMine();
      notify("Your list is saved.");
      window.AVMotion?.finish(saveButton, true, "Saved");
      await new Promise(resolve => setTimeout(resolve, 650));
    } catch (error) { window.AVMotion?.finish(saveButton, false); notify(error.message || "Could not save this list."); }
  }
  async function deleteList() {
    if (!active?.id || !user()) return;
    const { error } = await client().from(TABLE).delete().eq("id",active.id).eq("user_id",user().id);
    if (error) { notify(error.message || "Could not delete this list."); return; }
    active = null; await loadMine(); notify("List deleted.");
  }
  function addSelected() {
    const select = document.querySelector("#av-list-add-select");
    const [type,id] = String(select?.value || "").split(":");
    const item = libraryItems().find(entry => entry.type === type && entry.id === id);
    if (!item || active.items.length >= MAX_ITEMS) return;
    active.items.push({media_type:item.type,media_id:item.id,title:item.title,cover_url:item.image || ""});
    app()?.render?.();
  }
  async function share(slug) {
    const url = location.origin + "/lists/" + encodeURIComponent(slug);
    try { await navigator.clipboard.writeText(url); notify("Share link copied."); }
    catch { window.prompt("Copy your list link:",url); }
  }
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-auth-open],[data-list-new],[data-list-edit],[data-list-back],[data-list-add],[data-list-remove],[data-list-up],[data-list-down],[data-list-delete],[data-list-share]");
    if (!button) return;
    if (button.hasAttribute("data-auth-open")) { document.querySelector("#top-signin")?.click(); return; }
    if (button.hasAttribute("data-list-new")) { showEditor(null); return; }
    if (button.dataset.listEdit) { showEditor(lists.find(list=>list.id===button.dataset.listEdit)); return; }
    if (button.hasAttribute("data-list-back")) { showManager(); return; }
    if (button.hasAttribute("data-list-add")) { addSelected(); return; }
    if (button.dataset.listRemove !== undefined) { if (button.dataset.holdConfirmed !== "true") return; active.items.splice(Number(button.dataset.listRemove),1); app()?.render?.(); return; }
    if (button.dataset.listUp !== undefined) { const i=Number(button.dataset.listUp); if(i>0)[active.items[i-1],active.items[i]]=[active.items[i],active.items[i-1]]; app()?.render?.(); return; }
    if (button.dataset.listDown !== undefined) { const i=Number(button.dataset.listDown); if(i<active.items.length-1)[active.items[i+1],active.items[i]]=[active.items[i],active.items[i+1]]; app()?.render?.(); return; }
    if (button.hasAttribute("data-list-delete")) { if (button.dataset.holdConfirmed !== "true") return; void deleteList(); return; }
    if (button.dataset.listShare) { void share(button.dataset.listShare); return; }
  });

  let draggedIndex = -1;
  document.addEventListener("dragstart", event => {
    const row = event.target.closest(".av-list-item-row[draggable='true']");
    if (!row) return;
    draggedIndex = Number(row.dataset.listItemIndex);
    row.classList.add("av-dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(draggedIndex));
  });
  document.addEventListener("dragover", event => {
    const row = event.target.closest(".av-list-item-row[draggable='true']");
    if (!row || draggedIndex < 0) return;
    event.preventDefault();
    document.querySelectorAll(".av-list-item-row.av-drop-target").forEach(node => node.classList.remove("av-drop-target"));
    row.classList.add("av-drop-target");
  });
  document.addEventListener("drop", event => {
    const row = event.target.closest(".av-list-item-row[draggable='true']");
    if (!row || draggedIndex < 0 || !active?.items) return;
    event.preventDefault();
    const targetIndex = Number(row.dataset.listItemIndex);
    if (targetIndex !== draggedIndex && Number.isInteger(targetIndex)) {
      const [moved] = active.items.splice(draggedIndex, 1);
      active.items.splice(targetIndex, 0, moved);
      app()?.render?.();
    }
    draggedIndex = -1;
  });
  document.addEventListener("dragend", () => {
    draggedIndex = -1;
    document.querySelectorAll(".av-list-item-row.av-dragging,.av-list-item-row.av-drop-target").forEach(node => node.classList.remove("av-dragging","av-drop-target"));
  });


  let touchDrag = null;
  let touchDragPending = null;
  document.addEventListener("pointerdown", event => {
    if (event.pointerType !== "touch" || event.target.closest("button,input,select,a")) return;
    const row = event.target.closest(".av-list-item-row[draggable='true']");
    if (!row || !active?.items) return;
    const start = { row, x:event.clientX, y:event.clientY, pointerId:event.pointerId, index:Number(row.dataset.listItemIndex), timer:0 };
    start.timer = window.setTimeout(() => {
      touchDrag = start;
      row.classList.add("av-dragging");
      if (navigator.vibrate) navigator.vibrate(12);
    }, 180);
    touchDragPending = start;
  }, { passive:true });
  document.addEventListener("pointermove", event => {
    if (touchDragPending && !touchDrag && Math.hypot(event.clientX-touchDragPending.x,event.clientY-touchDragPending.y)>10) {
      window.clearTimeout(touchDragPending.timer);
      touchDragPending = null;
      return;
    }
    if (!touchDrag || event.pointerId !== touchDrag.pointerId) return;
    event.preventDefault();
    const delta = event.clientY - touchDrag.y;
    touchDrag.row.style.transform = "translateY(" + Math.max(-90,Math.min(90,delta)) + "px) rotate(.6deg)";
    const target = document.elementFromPoint(event.clientX,event.clientY)?.closest(".av-list-item-row[draggable='true']");
    document.querySelectorAll(".av-list-item-row.av-drop-target").forEach(node => node.classList.remove("av-drop-target"));
    if (target && target !== touchDrag.row) target.classList.add("av-drop-target");
  }, { passive:false });
  document.addEventListener("pointerup", event => {
    if (touchDragPending) window.clearTimeout(touchDragPending.timer);
    touchDragPending = null;
    if (!touchDrag || event.pointerId !== touchDrag.pointerId) return;
    const target = document.elementFromPoint(event.clientX,event.clientY)?.closest(".av-list-item-row[draggable='true']");
    const targetIndex = target ? Number(target.dataset.listItemIndex) : touchDrag.index;
    if (Number.isInteger(targetIndex) && targetIndex !== touchDrag.index && active?.items) {
      const [moved] = active.items.splice(touchDrag.index,1);
      active.items.splice(targetIndex,0,moved);
      app()?.render?.();
    }
    touchDrag.row.style.removeProperty("transform");
    touchDrag.row.classList.remove("av-dragging");
    document.querySelectorAll(".av-list-item-row.av-drop-target").forEach(node => node.classList.remove("av-drop-target"));
    touchDrag = null;
  });
  document.addEventListener("pointercancel", () => {
    if (touchDragPending) window.clearTimeout(touchDragPending.timer);
    touchDragPending = null;
    if (touchDrag) {
      touchDrag.row.style.removeProperty("transform");
      touchDrag.row.classList.remove("av-dragging");
      touchDrag = null;
    }
  });

  document.addEventListener("submit", event => {
    if (event.target.id !== "av-list-form") return;
    event.preventDefault(); void saveList(event.target);
  });
  window.addEventListener("animeverse:route", event => { if (event.detail === "custom-lists") { active = null; void loadMine(); } });
  window.addEventListener("animeverse:cloud-ready", () => { if (isManagerRoute()) void loadMine(); });
  window.addEventListener("popstate", () => {
    const match = location.pathname.match(/^\/lists\/([a-z0-9-]+)\/?$/i);
    if (match) void loadShared(decodeURIComponent(match[1]));
    else if (basePath()) { active = null; void loadMine(); }
    else { shared = null; sharedLoading = false; sharedError = ""; }
  });
  window.addEventListener("DOMContentLoaded", () => {
    const match = location.pathname.match(/^\/lists\/([a-z0-9-]+)\/?$/i);
    if (match) { if (!sharedLoading) void loadShared(decodeURIComponent(match[1])); }
    else if (basePath()) { if (window.AVApp?.getRoute?.() !== "custom-lists") openManager(); else void loadMine(); }
  });
  window.AVLists = { view:managerView, open:openManager, refresh:loadMine };
  if (document.readyState !== "loading") {
    const match = location.pathname.match(/^\/lists\/([a-z0-9-]+)\/?$/i);
    if (match) void loadShared(decodeURIComponent(match[1]));
  }
})();