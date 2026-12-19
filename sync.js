(() => {
  const SUPABASE_URL = "https://nytgvprcjydzargtyxau.supabase.co";
  const SUPABASE_KEY = "sb_publishable_t-ddZ7p3PXS2yFEfvrKBxw_7eBFGHNp";
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const GENRES = ["Action","Adventure","Comedy","Drama","Fantasy","Mystery","Romance","Sci-Fi","Slice of Life","Sports","Supernatural","Thriller"];
  const state = { user: null, profile: null, ready: false, syncing: false, timer: null, lastError: "", startPromise: null };
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const typeOf = item => ["Manga","Manhwa","Manhua","Light Novel","Novel","One-shot"].includes(item.type) ? "manga" : "anime";
  const idOf = item => String(item.mal_id ?? item.id ?? item.title_english ?? item.title ?? "");
  const mediaKey = (type,id) => type + ":" + id;

  async function getUser() {
    if (!client) return null;
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    state.user = data.user;
    return state.user;
  }

  async function loadProfile() {
    const user = await getUser();
    if (!user) { state.profile = null; return null; }
    let { data, error } = await client.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) throw error;
    if (!data) {
      const displayName = user.user_metadata?.display_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Anime fan";
      const generatedUsername = "user_" + user.id.replace(/-/g, "").slice(0, 12);
      const created = await client.from("profiles").insert({ id: user.id, username: generatedUsername, display_name: displayName }).select("*").single();
      if (created.error) throw created.error;
      data = created.data;
    }
    state.profile = data;
    write("animeverse-name", data.display_name || "Anime fan");
    window.dispatchEvent(new CustomEvent("animeverse:profile", { detail: data }));
    return data;
  }

  function localRows() {
    const library = read("animeverse-library", []);
    const ratings = read("animeverse-ratings", {});
    const reviews = read("animeverse-reviews", {});
    const items = library.map(item => {
      const type = typeOf(item), id = idOf(item), key = mediaKey(type,id);
      return {
        user_id: state.user.id, media_type: type, media_id: id,
        title: item.title_english || item.title || "Untitled",
        cover_url: item.images?.webp?.large_image_url || item.images?.jpg?.large_image_url || null,
        status: item.libraryStatus || (type === "manga" ? "plan to read" : "plan to watch"),
        progress: Number(item.episodesWatched || item.chaptersRead || 0),
        total_episodes: item.episodes || null,
        metadata: item
      };
    });
    const ratingRows = Object.entries(ratings).map(([key,score]) => {
      const [type,...id] = key.split(":");
      if (!["anime","manga"].includes(type) || !Number(score)) return null;
      return { user_id: state.user.id, media_type: type, media_id: id.join(":"), score: Number(score) };
    }).filter(Boolean);
    const reviewRows = Object.entries(reviews).flatMap(([key,list]) => {
      const [type,...id] = key.split(":");
      if (!["anime","manga"].includes(type)) return [];
      return (Array.isArray(list) ? list : []).filter(item => item.text && Number(item.score)).map(item => ({
        user_id: state.user.id, media_type: type, media_id: id.join(":"), score: Number(item.score), body: String(item.text).slice(0,1200)
      }));
    });
    return { items, ratingRows, reviewRows };
  }

  async function pushLocal() {
    if (!state.user || state.syncing) return;
    state.syncing = true;
    try {
      const rows = localRows();
      if (rows.items.length) {
        const { error } = await client.from("library_items").upsert(rows.items, { onConflict: "user_id,media_type,media_id" });
        if (error) throw error;
      }
      const { data: cloudItems, error: cloudListError } = await client.from("library_items").select("media_type,media_id").eq("user_id", state.user.id);
      if (cloudListError) throw cloudListError;
      const localKeys = new Set(rows.items.map(item => mediaKey(item.media_type,item.media_id)));
      const removed = (cloudItems || []).filter(item => !localKeys.has(mediaKey(item.media_type,item.media_id)));
      for (const item of removed) {
        const { error } = await client.from("library_items").delete().eq("user_id",state.user.id).eq("media_type",item.media_type).eq("media_id",item.media_id);
        if (error) throw error;
      }
      if (rows.ratingRows.length) {
        const { error } = await client.from("ratings").upsert(rows.ratingRows, { onConflict: "user_id,media_type,media_id" });
        if (error) throw error;
      }
      if (rows.reviewRows.length) {
        // Reviews are append-only; avoid duplicate upload by retaining a local sync fingerprint.
        const known = new Set(read("animeverse-synced-review-fingerprints", []));
        const fresh = rows.reviewRows.filter(row => {
          const fp = [row.media_type,row.media_id,row.score,row.body].join("|");
          if (known.has(fp)) return false;
          row.__fingerprint = fp;
          return true;
        });
        if (fresh.length) {
          const payload = fresh.map(({__fingerprint,...row}) => row);
          const { error } = await client.from("reviews").insert(payload);
          if (error) throw error;
          write("animeverse-synced-review-fingerprints", [...known, ...fresh.map(row => row.__fingerprint)].slice(-1000));
        }
      }
      state.lastError = "";
      window.dispatchEvent(new CustomEvent("animeverse:sync", { detail: { status: "saved" } }));
    } catch (error) {
      state.lastError = error.message || "Cloud sync failed";
      console.warn("ANIMEVERSE cloud sync:", state.lastError);
      window.dispatchEvent(new CustomEvent("animeverse:sync", { detail: { status: "error", message: state.lastError } }));
    } finally { state.syncing = false; }
  }

  async function pullCloud() {
    if (!state.user) return;
    const [libraryResult, ratingResult, reviewResult] = await Promise.all([
      client.from("library_items").select("*").eq("user_id", state.user.id),
      client.from("ratings").select("*").eq("user_id", state.user.id),
      client.from("reviews").select("*").eq("user_id", state.user.id).order("created_at", { ascending: false }).limit(500)
    ]);
    for (const result of [libraryResult,ratingResult,reviewResult]) if (result.error) throw result.error;
    const localLibrary = read("animeverse-library", []);
    const byKey = new Map(localLibrary.map(item => [mediaKey(typeOf(item),idOf(item)), item]));
    for (const row of libraryResult.data || []) {
      const item = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
      item.mal_id = row.media_id;
      item.type = row.media_type === "manga" ? (item.type || "Manga") : (item.type || "TV");
      item.title = item.title || row.title;
      item.libraryStatus = row.status;
      item.episodesWatched = row.progress;
      if (row.total_episodes) item.episodes = row.total_episodes;
      byKey.set(mediaKey(row.media_type,row.media_id), item);
    }
    write("animeverse-library", [...byKey.values()]);
    const ratings = read("animeverse-ratings", {});
    for (const row of ratingResult.data || []) ratings[mediaKey(row.media_type,row.media_id)] = Number(row.score);
    write("animeverse-ratings", ratings);
    const reviews = read("animeverse-reviews", {});
    const syncedFingerprints = new Set(read("animeverse-synced-review-fingerprints", []));
    for (const row of reviewResult.data || []) {
      const key = mediaKey(row.media_type,row.media_id);
      const fp = [row.media_type,row.media_id,row.score,row.body].join("|");
      syncedFingerprints.add(fp);
      if (!Array.isArray(reviews[key])) reviews[key] = [];
      if (!reviews[key].some(item => [row.media_type,row.media_id,item.score,item.text].join("|") === fp)) {
        reviews[key].push({ score: Number(row.score), text: row.body, savedAt: Date.parse(row.created_at) || Date.now() });
      }
    }
    write("animeverse-reviews", reviews);
    write("animeverse-synced-review-fingerprints", [...syncedFingerprints].slice(-1000));
  }

  async function syncNow() {
    if (!state.user) return;
    await pushLocal();
    if (!state.lastError) await pullCloud();
    window.dispatchEvent(new CustomEvent("animeverse:sync", { detail: { status: state.lastError ? "error" : "saved" } }));
  }

  function queue() {
    if (!state.user) return;
    clearTimeout(state.timer);
    state.timer = setTimeout(() => pushLocal(), 900);
  }

  async function updateProfile(changes) {
    if (!state.user) throw new Error("Please sign in first.");
    const allowed = {
      display_name: String(changes.display_name || "").trim().slice(0,32) || "Anime fan",
      username: changes.username ? String(changes.username).trim().toLowerCase().replace(/[^a-z0-9_]/g,"").slice(0,20) : null,
      bio: String(changes.bio || "").trim().slice(0,240),
      favorite_genres: Array.isArray(changes.favorite_genres) ? changes.favorite_genres.filter(x => GENRES.includes(x)) : (state.profile?.favorite_genres || [])
    };
    const { data, error } = await client.from("profiles").update({ ...allowed, updated_at: new Date().toISOString() }).eq("id",state.user.id).select("*").single();
    if (error) throw error;
    state.profile = data;
    write("animeverse-name", data.display_name);
    window.dispatchEvent(new CustomEvent("animeverse:profile", { detail: data }));
    return data;
  }

  async function uploadAvatar(file) {
    if (!state.user) throw new Error("Please sign in first.");
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Choose a JPG, PNG, or WebP image.");
    if (file.size > 2 * 1024 * 1024) throw new Error("Avatar must be 2 MB or smaller.");
    const ext = file.type.split("/")[1].replace("jpeg","jpg");
    const path = state.user.id + "/avatar." + ext;
    const { error: uploadError } = await client.storage.from("avatars").upload(path,file,{ upsert:true, contentType:file.type, cacheControl:"3600" });
    if (uploadError) throw uploadError;
    const { data } = client.storage.from("avatars").getPublicUrl(path);
    const { data: profile, error } = await client.from("profiles").update({ avatar_url:data.publicUrl, updated_at:new Date().toISOString() }).eq("id",state.user.id).select("*").single();
    if (error) throw error;
    state.profile = profile;
    window.dispatchEvent(new CustomEvent("animeverse:profile", { detail: profile }));
    return profile;
  }

  function renderOnboarding(profile) {
    if (!profile || profile.onboarding_completed || document.querySelector("#av-onboarding")) return;
    const root = document.createElement("div");
    root.id = "av-onboarding";
    root.className = "av-overlay";
    root.innerHTML = '<section class="av-dialog"><div class="av-kicker">WELCOME TO YOUR UNIVERSE</div><h2>Let’s make it yours.</h2><p>Set up your public-facing profile and choose what you love.</p><form id="av-onboarding-form"><label>Display name<input name="display_name" maxlength="32" required value="' + esc(profile.display_name || "Anime fan") + '"></label><label>Username<input name="username" maxlength="20" pattern="[a-zA-Z0-9_]{3,20}" placeholder="your_handle" required></label><label>About you<textarea name="bio" maxlength="240" placeholder="What kind of stories do you love?"></textarea></label><fieldset><legend>Favourite genres</legend><div class="av-genres">' + GENRES.map(g => '<label><input type="checkbox" name="genre" value="' + g + '"><span>' + g + '</span></label>').join("") + '</div></fieldset><button class="av-primary" type="submit">Enter ANIMEVERSE <span>→</span></button><p class="av-form-error" aria-live="polite"></p></form></section>';
    document.body.append(root);
    root.querySelector("form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget, data = new FormData(form), button = form.querySelector("button[type=submit]");
      button.disabled = true; button.textContent = "Saving your profile…";
      try {
        const saved = await updateProfile({
          display_name:data.get("display_name"), username:data.get("username"), bio:data.get("bio"),
          favorite_genres:data.getAll("genre")
        });
        const { error } = await client.from("profiles").update({ onboarding_completed:true }).eq("id",state.user.id);
        if (error) throw error;
        state.profile = { ...saved, onboarding_completed:true };
        root.remove();
        window.dispatchEvent(new CustomEvent("animeverse:profile", { detail:state.profile }));
      } catch(error) {
        form.querySelector(".av-form-error").textContent = error.message || "Could not save profile.";
        button.disabled = false; button.textContent = "Try again";
      }
    });
  }

  function esc(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }

  async function start() {
    if (!client || state.startPromise) return state.startPromise;
    state.startPromise = (async () => {
      try {
        const profile = await loadProfile();
        if (!profile) return;
        const previousOwner = localStorage.getItem("animeverse-cloud-owner");
        if (previousOwner && previousOwner !== state.user.id) {
          // Never merge one account's private local collection into another account.
          write("animeverse-library", []);
          write("animeverse-ratings", {});
          write("animeverse-reviews", {});
          write("animeverse-synced-review-fingerprints", []);
        }
        localStorage.setItem("animeverse-cloud-owner", state.user.id);
        await pullCloud();
        await pushLocal();
        renderOnboarding(state.profile);
        state.ready = true;
        window.dispatchEvent(new CustomEvent("animeverse:cloud-ready", { detail:state.profile }));
      } catch(error) {
        state.lastError = error.message || "Cloud sync unavailable";
        console.warn("ANIMEVERSE cloud sync is not ready:", state.lastError);
        window.dispatchEvent(new CustomEvent("animeverse:sync", { detail:{ status:"error", message:state.lastError } }));
      }
    })();
    return state.startPromise;
  }

  window.AVSync = { client, get state(){ return state; }, get profile(){ return state.profile; }, refreshProfile:loadProfile, updateProfile, uploadAvatar, syncNow, queue };
  window.addEventListener("animeverse:authenticated", start);
  window.addEventListener("animeverse:signed-out", () => {
    state.user = null; state.profile = null; state.ready = false; state.startPromise = null;
    document.querySelector("#av-onboarding")?.remove();
  });
  window.addEventListener("animeverse:local-change", queue);
  client?.auth.onAuthStateChange((event, session) => {
    if (!session?.user) {
      state.user = null; state.profile = null; state.ready = false; state.startPromise = null;
      document.querySelector("#av-onboarding")?.remove();
    } else if (event === "SIGNED_IN") start();
  });
  client?.auth.getSession().then(({data}) => { if (data.session?.user) start(); });
})();
