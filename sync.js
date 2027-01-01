(() => {
  const SUPABASE_URL = "https://nytgvprcjydzargtyxau.supabase.co";
  const SUPABASE_KEY = "sb_publishable_t-ddZ7p3PXS2yFEfvrKBxw_7eBFGHNp";
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const blockedProfileWords = ["fuck","shit","bitch","bastard","asshole","dick","pussy","cunt","motherfucker","slut","whore","nazi","terrorist","chutiya","madarchod","behenchod","bhosdi","gaand","randi","harami","kamina"];
  function validUsernameFormat(value) { return /^[a-z0-9_.]{3,20}$/.test(String(value || "").trim().toLowerCase()); }
  function profileTextError(value, label) {
    const clean = String(value || "").toLowerCase()
      .replace(/[0]/g, "o").replace(/[1!]/g, "i").replace(/[3]/g, "e")
      .replace(/[4@]/g, "a").replace(/[5$]/g, "s").replace(/[7]/g, "t");
    const compact = clean.replace(/[^a-z0-9]/g, "");
    const words = clean.split(/[^a-z0-9]+/).filter(Boolean);
    // Catch joined variations such as "Kfuck", while keeping "grape" valid.
    if (blockedProfileWords.some(word => compact.includes(word)) || words.includes("rape")) {
      return label + " contains language that isn't allowed on ANIMEVERSE.";
    }
    return "";
  }
  const GENRES = ["Action","Adventure","Comedy","Drama","Fantasy","Mystery","Romance","Sci-Fi","Slice of Life","Sports","Supernatural","Thriller"];
  const COUNTRIES = ["India","United States","United Kingdom","Canada","Australia","Afghanistan","Albania","Algeria","Argentina","Austria","Bangladesh","Belgium","Bhutan","Brazil","China","Denmark","Egypt","Finland","France","Germany","Greece","Hong Kong","Indonesia","Iran","Iraq","Ireland","Israel","Italy","Japan","Kenya","Malaysia","Maldives","Mexico","Nepal","Netherlands","New Zealand","Nigeria","Norway","Pakistan","Philippines","Poland","Portugal","Qatar","Saudi Arabia","Singapore","South Africa","South Korea","Spain","Sri Lanka","Sweden","Switzerland","Thailand","Turkey","Ukraine","United Arab Emirates","Vietnam","Other"];
  const state = { user: null, profile: null, ready: false, authResolved: false, syncing: false, timer: null, lastError: "", startPromise: null };
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const typeOf = item => {
    const value = String(item?.libraryEntry?.media_type || item?.media_type || item?.mediaType || item?.type || "").trim().toLowerCase();
    return ["manga","manhwa","manhua","light novel","novel","one-shot","oneshot"].includes(value) ? "manga" : "anime";
  };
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
    const { data: privateDetails, error: privateError } = await client.from("profile_private_details").select("*").eq("user_id", user.id).maybeSingle();
    if (privateError) throw privateError;
    state.profile = { ...data, dob: privateDetails?.dob || null, country_region: privateDetails?.country_region || "India", product_updates_opt_in: !!privateDetails?.product_updates_opt_in };
    data = state.profile;
    write("animeverse-name", data.display_name || "Anime fan");
    window.dispatchEvent(new CustomEvent("animeverse:profile", { detail: data }));
    return data;
  }

  function localRows() {
    const library = read("animeverse-library", []);
    const ratings = read("animeverse-ratings", {});
    const ratingDetails = read("animeverse-rating-details", {});
    const reviews = read("animeverse-reviews", {});
    const firstImpressions = read("animeverse-first-impressions", {});
    const items = library.map(item => {
      const type = typeOf(item), id = idOf(item), key = mediaKey(type,id);
      const saved = item.libraryEntry && typeof item.libraryEntry === "object" ? item.libraryEntry : {};
      const legacyStatus = String(item.libraryStatus || (type === "manga" ? "plan to read" : "plan to watch")).toLowerCase();
      const statusMap = { watching:"watching", reading:"reading", completed:"completed", "on hold":"on_hold", on_hold:"on_hold", dropped:"dropped", "plan to watch":"plan_to_watch", plan_to_watch:"plan_to_watch", "plan to read":"plan_to_read", plan_to_read:"plan_to_read" };
      const status = saved.status || statusMap[legacyStatus] || (type === "manga" ? "plan_to_read" : "plan_to_watch");
      const cover = saved.cover_image || item.images?.webp?.large_image_url || item.images?.jpg?.large_image_url || null;
      const score = saved.score ?? (Object.prototype.hasOwnProperty.call(ratings,key) ? Number(ratings[key]) : null);
      const entry = {
        media_id: String(id), media_type: type, title: saved.title || item.title_english || item.title || "Untitled",
        cover_image: cover || "", status, score: score === null ? null : Number(score),
        episodes_watched: type === "anime" ? Number(saved.episodes_watched ?? item.episodesWatched ?? 0) : null,
        total_episodes: type === "anime" ? (saved.total_episodes ?? item.episodes ?? null) : null,
        season_number: type === "anime" ? (saved.season_number ?? item.seasons ?? null) : null,
        chapters_read: type === "manga" ? Number(saved.chapters_read ?? item.chaptersRead ?? 0) : null,
        total_chapters: type === "manga" ? (saved.total_chapters ?? item.chapters ?? null) : null,
        volumes_read: type === "manga" ? Number(saved.volumes_read ?? item.volumesRead ?? 0) : null,
        total_volumes: type === "manga" ? (saved.total_volumes ?? item.volumes ?? null) : null,
        start_date: saved.start_date || item.startDate || null,
        end_date: saved.end_date || item.finishDate || null,
        updated_at: saved.updated_at || new Date().toISOString()
      };
      const { score: _localScore, ...metadataEntry } = entry;
      return {
        user_id: state.user.id, media_type: type, media_id: id, title: entry.title,
        cover_url: cover, status: entry.status,
        progress: type === "manga" ? entry.chapters_read : entry.episodes_watched,
        total_episodes: entry.total_episodes, season_number: entry.season_number,
        chapters_read: entry.chapters_read, total_chapters: entry.total_chapters,
        volumes_read: entry.volumes_read, total_volumes: entry.total_volumes,
        start_date: entry.start_date, end_date: entry.end_date, updated_at: entry.updated_at,
        metadata: { ...item, libraryEntry: metadataEntry }
      };
    });
    const ratingRows = Object.entries(ratings).map(([key,score]) => {
      const [type,...id] = key.split(":");
      if (!["anime","manga"].includes(type) || !Number(score)) return null;
      const details = ratingDetails[key] && typeof ratingDetails[key] === "object" ? ratingDetails[key] : null;
      const localUpdatedAt = details?.updatedAt ? (Number(details.updatedAt) || Date.parse(details.updatedAt)) : Date.now();
      const row = { user_id: state.user.id, media_type: type, media_id: id.join(":"), score: Number(score), updated_at: new Date(localUpdatedAt).toISOString() };
      if (details) {
        const subscores = details.subscores && typeof details.subscores === "object" ? details.subscores : {};
        row.subscores = Object.fromEntries(["story","animation","characters","soundtrack"].map(name => [name, Number(subscores[name]) >= 1 && Number(subscores[name]) <= 10 ? Number(subscores[name]) : null]).filter(([,value]) => value !== null));
        row.mood_tags = Array.isArray(details.moodTags) ? details.moodTags.map(String).filter(tag => ["Peak animation","Cry warning","Turn your brain off","Slow start"].includes(tag)).slice(0,4) : [];
      }
      return row;
    }).filter(Boolean);
    const reviewRows = Object.entries(reviews).flatMap(([key,list]) => {
      const [type,...id] = key.split(":");
      if (!["anime","manga"].includes(type)) return [];
      return (Array.isArray(list) ? list : []).filter(item => item.text && Number(item.score)).map(item => ({
        user_id: state.user.id, media_type: type, media_id: id.join(":"), score: Number(item.score), body: String(item.text).slice(0,1200)
      }));
    });
    const firstImpressionRows = Object.entries(firstImpressions).map(([key, impression]) => {
      const [type,...id] = key.split(":");
      if (type !== "anime" || !impression || typeof impression !== "object") return null;
      const score = Number(impression.score), episodeNumber = Number(impression.episodeNumber);
      const title = String(impression.title || "Untitled").trim().slice(0,200);
      if (!id.length || !Number.isInteger(score) || score < 1 || score > 10 || ![1,2,3].includes(episodeNumber) || !title) return null;
      const createdAt = Number(impression.createdAt) || Date.parse(impression.createdAt) || Date.now();
      const updatedAt = Number(impression.updatedAt) || Date.parse(impression.updatedAt) || createdAt;
      return {
        user_id: state.user.id, media_type: "anime", media_id: id.join(":"),
        title, cover_url: String(impression.coverUrl || "").slice(0,2048) || null,
        score, episode_number: episodeNumber,
        created_at: new Date(createdAt).toISOString(), updated_at: new Date(updatedAt).toISOString()
      };
    }).filter(Boolean);
    return { items, ratingRows, reviewRows, firstImpressionRows };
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
      const { data: cloudRatings, error: cloudRatingsError } = await client.from("ratings").select("media_type,media_id").eq("user_id", state.user.id);
      if (cloudRatingsError) throw cloudRatingsError;
      const localRatingKeys = new Set(rows.ratingRows.map(row => mediaKey(row.media_type,row.media_id)));
      for (const row of cloudRatings || []) {
        if (localRatingKeys.has(mediaKey(row.media_type,row.media_id))) continue;
        const { error } = await client.from("ratings").delete().eq("user_id",state.user.id).eq("media_type",row.media_type).eq("media_id",row.media_id);
        if (error) throw error;
      }
      if (rows.firstImpressionRows.length) {
        const { error } = await client.from("first_impressions").upsert(rows.firstImpressionRows, { onConflict: "user_id,media_type,media_id" });
        if (error) throw error;
      }
      const { data: cloudFirstImpressions, error: firstImpressionsError } = await client.from("first_impressions").select("media_type,media_id").eq("user_id", state.user.id);
      if (firstImpressionsError) throw firstImpressionsError;
      const localFirstImpressionKeys = new Set(rows.firstImpressionRows.map(row => mediaKey(row.media_type,row.media_id)));
      for (const row of cloudFirstImpressions || []) {
        if (localFirstImpressionKeys.has(mediaKey(row.media_type,row.media_id))) continue;
        const { error } = await client.from("first_impressions").delete().eq("user_id",state.user.id).eq("media_type",row.media_type).eq("media_id",row.media_id);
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
    const [libraryResult, ratingResult, reviewResult, firstImpressionResult] = await Promise.all([
      client.from("library_items").select("*").eq("user_id", state.user.id),
      client.from("ratings").select("*").eq("user_id", state.user.id),
      client.from("reviews").select("*").eq("user_id", state.user.id).order("created_at", { ascending: false }).limit(500),
      client.from("first_impressions").select("*").eq("user_id", state.user.id)
    ]);
    for (const result of [libraryResult,ratingResult,reviewResult,firstImpressionResult]) if (result.error) throw result.error;
    const localLibrary = read("animeverse-library", []);
    const byKey = new Map(localLibrary.map(item => [mediaKey(typeOf(item),idOf(item)), item]));
    const ratings = read("animeverse-ratings", {});
    const ratingDetails = read("animeverse-rating-details", {});
    for (const row of ratingResult.data || []) {
      const key = mediaKey(row.media_type,row.media_id);
      ratings[key] = Number(row.score);
      const localDetails = ratingDetails[key] && typeof ratingDetails[key] === "object" ? ratingDetails[key] : null;
      const localUpdatedAt = localDetails?.updatedAt ? (Number(localDetails.updatedAt) || Date.parse(localDetails.updatedAt) || 0) : 0;
      const cloudUpdatedAt = row.updated_at ? Date.parse(row.updated_at) || 0 : 0;
      const localHasDetails = !!(Object.keys(localDetails?.subscores || {}).length || (Array.isArray(localDetails?.moodTags) && localDetails.moodTags.length));
      const cloudSubscores = row.subscores && typeof row.subscores === "object" ? row.subscores : {};
      const cloudMoodTags = Array.isArray(row.mood_tags) ? row.mood_tags : [];
      const cloudHasDetails = !!(Object.keys(cloudSubscores).length || cloudMoodTags.length);
      // Keep newer offline edits and never replace populated local details with cloud defaults.
      if (localDetails && (localUpdatedAt > cloudUpdatedAt || (localHasDetails && !cloudHasDetails))) continue;
      ratingDetails[key] = {
        ...(localDetails || {}),
        subscores: cloudSubscores,
        moodTags: cloudMoodTags,
        updatedAt: cloudUpdatedAt || Date.now()
      };
    }
    write("animeverse-ratings", ratings);
    write("animeverse-rating-details", ratingDetails);
    const firstImpressions = read("animeverse-first-impressions", {});
    for (const row of firstImpressionResult.data || []) {
      const key = mediaKey("anime",row.media_id);
      const local = firstImpressions[key] && typeof firstImpressions[key] === "object" ? firstImpressions[key] : null;
      const localUpdatedAt = local ? (Number(local.updatedAt) || Date.parse(local.updatedAt) || 0) : 0;
      const cloudUpdatedAt = row.updated_at ? Date.parse(row.updated_at) || 0 : 0;
      if (local && localUpdatedAt > cloudUpdatedAt) continue;
      firstImpressions[key] = {
        score: Number(row.score), episodeNumber: Number(row.episode_number),
        title: String(row.title || "Untitled"), coverUrl: String(row.cover_url || ""),
        createdAt: Date.parse(row.created_at) || Date.now(),
        updatedAt: cloudUpdatedAt || Date.now()
      };
    }
    write("animeverse-first-impressions", firstImpressions);
    const displayStatus = { watching:"watching", reading:"reading", completed:"completed", on_hold:"on hold", dropped:"dropped", plan_to_watch:"plan to watch", plan_to_read:"plan to read" };
    for (const row of libraryResult.data || []) {
      const item = row.metadata && typeof row.metadata === "object" ? { ...row.metadata } : {};
      const type = row.media_type;
      const entry = {
        media_id: String(row.media_id), media_type: type, title: row.title,
        cover_image: row.cover_url || row.cover_image || "",
        status: row.status, score: Object.prototype.hasOwnProperty.call(ratings, mediaKey(type,row.media_id)) ? Number(ratings[mediaKey(type,row.media_id)]) : null,
        episodes_watched: type === "anime" ? Number(row.progress ?? row.episodes_watched ?? 0) : null,
        total_episodes: row.total_episodes ?? null, season_number: row.season_number ?? null,
        chapters_read: row.chapters_read ?? (type === "manga" ? row.progress : null),
        total_chapters: row.total_chapters ?? null, volumes_read: row.volumes_read ?? null,
        total_volumes: row.total_volumes ?? null,
        start_date: row.start_date || null, end_date: row.end_date || null,
        updated_at: row.updated_at || new Date().toISOString()
      };
      item.mal_id = row.media_id;
      item.media_type = type;
      item.type = type === "manga" ? (item.type || "Manga") : (item.type || "TV");
      item.title = item.title || row.title;
      if (entry.cover_image && !item.images) item.images = { webp: { large_image_url: entry.cover_image } };
      item.libraryStatus = displayStatus[row.status] || row.status;
      item.episodesWatched = entry.episodes_watched ?? 0;
      item.chaptersRead = entry.chapters_read ?? 0;
      item.volumesRead = entry.volumes_read ?? 0;
      item.episodes = entry.total_episodes;
      item.chapters = entry.total_chapters;
      item.volumes = entry.total_volumes;
      item.seasons = entry.season_number;
      item.startDate = entry.start_date || "";
      item.finishDate = entry.end_date || "";
      item.libraryEntry = entry;
      byKey.set(mediaKey(type,row.media_id), item);
    }
    write("animeverse-library", [...byKey.values()]);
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
    state.timer = setTimeout(() => {
      if (state.syncing) { queue(); return; }
      void pushLocal();
    }, 900);
  }

  async function updateProfile(changes) {
    if (!state.user) throw new Error("Please sign in first.");
    const allowed = {
      display_name: String(changes.display_name ?? state.profile?.display_name ?? "Anime fan").trim().slice(0,32) || "Anime fan",
      username: changes.username ? String(changes.username).trim().toLowerCase() : (state.profile?.username || null),
      bio: String(changes.bio ?? state.profile?.bio ?? "").trim().slice(0,240),
      favorite_genres: Array.isArray(changes.favorite_genres) ? changes.favorite_genres.filter(x => GENRES.includes(x)) : (state.profile?.favorite_genres || []),
      avatar_url: Object.prototype.hasOwnProperty.call(changes, "avatar_url") ? (changes.avatar_url || null) : (state.profile?.avatar_url || null),
      preferences: changes.preferences && typeof changes.preferences === "object" ? {
        format: ["anime","manga","both"].includes(changes.preferences.format) ? changes.preferences.format : (state.profile?.preferences?.format || "both"),
        length: ["short","medium","long"].includes(changes.preferences.length) ? changes.preferences.length : (state.profile?.preferences?.length || "medium"),
        audio: ["sub","dub","either"].includes(changes.preferences.audio) ? changes.preferences.audio : (state.profile?.preferences?.audio || "sub"),
        vibes: Array.isArray(changes.preferences.vibes) ? changes.preferences.vibes.filter(v => ["Dark Fantasy","OP Protagonist","Plot Twists","Emotional","World Building","10/10 Endings","Mind Games","Romance"].includes(v)) : (state.profile?.preferences?.vibes || []),
        avatar_preset: ["moon","fox","fire","sakura","sword","dragon","star","mask"].includes(changes.preferences.avatar_preset) ? changes.preferences.avatar_preset : (state.profile?.preferences?.avatar_preset || ""),
        banner_preset: ["crimson","midnight","nebula","obsidian","sakura-dusk","emerald"].includes(changes.preferences.banner_preset) ? changes.preferences.banner_preset : (state.profile?.preferences?.banner_preset || "crimson"),
        top4: Array.isArray(changes.preferences.top4) ? changes.preferences.top4.filter(key => typeof key === "string" && /^(anime|manga):[a-zA-Z0-9_-]+$/.test(key)).slice(0,4) : (state.profile?.preferences?.top4 || []),
        show_activity: typeof changes.preferences.show_activity === "boolean" ? changes.preferences.show_activity : state.profile?.preferences?.show_activity !== false
      } : (state.profile?.preferences || { format:"both", length:"medium", audio:"sub", vibes:[], avatar_preset:"", banner_preset:"crimson", top4:[] }),
      is_public: typeof changes.is_public === "boolean" ? changes.is_public : state.profile?.is_public !== false
    };
    const nameError = profileTextError(allowed.display_name, "Display name");
    if (nameError) throw new Error(nameError);
    const usernameError = profileTextError(allowed.username, "Username");
    if (usernameError) throw new Error(usernameError);
    if (allowed.username && !validUsernameFormat(allowed.username)) throw new Error("Username must be 3–20 letters, numbers, underscores, or a dot.");
    if (allowed.username && allowed.username !== state.profile?.username && !await isUsernameAvailable(allowed.username)) throw new Error("That username is already taken. Try another one.");
    const { data, error } = await client.from("profiles").update({ ...allowed, updated_at: new Date().toISOString() }).eq("id",state.user.id).select("*").single();
    if (error) {
      if (error.code === "23505") throw new Error("That username is already taken. Try another one.");
      throw error;
    }
    if (Object.prototype.hasOwnProperty.call(changes, "dob")) {
      const privatePayload = { user_id:state.user.id, dob:changes.dob || null, country_region:String(changes.country_region ?? state.profile?.country_region ?? "India").trim().slice(0,80) || "India", product_updates_opt_in:!!(changes.product_updates_opt_in ?? state.profile?.product_updates_opt_in), updated_at:new Date().toISOString() };
      const { error: privateError } = await client.from("profile_private_details").upsert(privatePayload, { onConflict:"user_id" });
      if (privateError) throw privateError;
    }
    const previousAvatar = state.profile?.avatar_url || null;
    state.profile = { ...data, dob: Object.prototype.hasOwnProperty.call(changes, "dob") ? (changes.dob || null) : (state.profile?.dob || null), country_region: changes.country_region ?? state.profile?.country_region ?? "India", product_updates_opt_in: changes.product_updates_opt_in ?? state.profile?.product_updates_opt_in ?? false };
    if (Object.prototype.hasOwnProperty.call(changes, "avatar_url") && !state.profile.avatar_url && previousAvatar) await removeAvatarObject(previousAvatar);
    write("animeverse-name", data.display_name);
    window.dispatchEvent(new CustomEvent("animeverse:profile", { detail: state.profile }));
    return state.profile;
  }

  async function removeAvatarObject(url) {
    if (!state.user || !url) return;
    const prefix = SUPABASE_URL + "/storage/v1/object/public/avatars/";
    if (!String(url).startsWith(prefix)) return;
    const path = decodeURIComponent(String(url).slice(prefix.length));
    if (!path.startsWith(state.user.id + "/") || !/^avatar-[a-zA-Z0-9-]+\.(jpg|png|webp)$/.test(path.split("/").pop())) return;
    const { error } = await client.storage.from("avatars").remove([path]);
    if (error) console.warn("Avatar cleanup deferred:", error.message);
  }

  async function uploadAvatar(file) {
    if (!state.user) throw new Error("Please sign in first.");
    if (window.AVAvatarStudio) await window.AVAvatarStudio.validate(file);
    else if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) throw new Error("Choose a JPG, PNG, or WebP image under 2 MB.");
    const ext = file.type.split("/")[1].replace("jpeg","jpg");
    const uniqueId = window.crypto?.randomUUID?.() || (Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
    const path = state.user.id + "/avatar-" + uniqueId + "." + ext;
    const previousAvatar = state.profile?.avatar_url || null;
    const { error: uploadError } = await client.storage.from("avatars").upload(path,file,{ upsert:false, contentType:file.type, cacheControl:"3600" });
    if (uploadError) throw uploadError;
    const { data } = client.storage.from("avatars").getPublicUrl(path);
    const { data: profile, error } = await client.from("profiles").update({ avatar_url:data.publicUrl, updated_at:new Date().toISOString() }).eq("id",state.user.id).select("*").single();
    if (error) { await client.storage.from("avatars").remove([path]); throw error; }
    state.profile = { ...profile, dob: state.profile?.dob || null };
    if (previousAvatar && previousAvatar !== data.publicUrl) await removeAvatarObject(previousAvatar);
    window.dispatchEvent(new CustomEvent("animeverse:profile", { detail: state.profile }));
    return state.profile;
  }

  async function deleteAccount(password, options = {}) {
    if (!state.user?.email) throw new Error("This account does not have an email address to verify.");
    if (options.verifiedSession) {
      const providers = state.user.app_metadata?.providers || [state.user.app_metadata?.provider].filter(Boolean);
      if (!providers.includes("google")) throw new Error("Google session verification is only available for Google accounts.");
      const { data, error: sessionError } = await client.auth.getUser();
      if (sessionError || !data?.user || data.user.id !== state.user.id) throw new Error("Your Google session could not be verified. Sign in again and retry.");
    } else {
      if (!password) throw new Error("Enter your account password to continue.");
      const verification = await client.auth.signInWithPassword({ email: state.user.email, password });
      if (verification.error) throw new Error("That password is incorrect. Please try again.");
    }
    const { data, error } = await client.functions.invoke("account-actions", { body: { action: "delete-account" } });
    if (error) {
      let message = error.message || "The account deletion request failed.";
      const response = error.context;
      if (response && typeof response.clone === "function") {
        try {
          const payload = await response.clone().json();
          if (typeof payload?.error === "string" && payload.error.trim()) message = payload.error.trim();
          else if (typeof payload?.message === "string" && payload.message.trim()) message = payload.message.trim();
        } catch {}
      }
      throw new Error(message);
    }
    if (data?.error) throw new Error(data.error);
    await client.auth.signOut();
    localStorage.removeItem("animeverse-library");
    localStorage.removeItem("animeverse-name");
    localStorage.removeItem("animeverse-theme");
    window.dispatchEvent(new Event("animeverse:signed-out"));
    location.reload();
  }

  async function isUsernameAvailable(username) {
    const clean = String(username || "").trim().toLowerCase();
    if (!validUsernameFormat(clean)) return false;
    const { data, error } = await client.rpc("is_animeverse_username_available", { p_username: clean });
    if (error?.code === "PGRST202") {
      // Compatibility while the privacy migration is being applied. This
      // reads only the public username's row identifier, never profile fields.
      const legacy = await client.from("profiles").select("id").eq("username", clean).neq("id", state.user.id).limit(1);
      if (legacy.error) throw legacy.error;
      return !legacy.data?.length;
    }
    if (error) throw error;
    return data === true;
  }

  function renderOnboarding(profile) {
    if (!profile || profile.onboarding_completed || document.querySelector("#av-onboarding")) return;
    const root = document.createElement("div");
    root.id = "av-onboarding";
    root.className = "av-overlay";
    const suggestedName = profile.display_name || state.user?.user_metadata?.display_name || "";
    const existingDob = profile.dob ? String(profile.dob).split("-") : [];
    const existingUsername = (profile.username && !profile.username.startsWith("user_") ? profile.username : "") || String(state.user?.user_metadata?.username || "").trim().toLowerCase();
    const providers = state.user?.app_metadata?.providers || [];
    const needsGooglePassword = providers.includes("google") && !providers.includes("email");
    const identityStep = needsGooglePassword ? 2 : 1;
    const profileStep = needsGooglePassword ? 3 : 2;
    const favoritesStep = profileStep + 1;
    const avatarStep = profileStep + 2;
    root.innerHTML = `
      ${needsGooglePassword ? '<div class="av-onboarding-step" data-step="1"><div class="av-onboarding-icon">⌑</div><h2>Create a password.</h2><p>Add a password so you can also sign in with your email.</p><label>Password<div class="av-password-input-wrap"><input id="av-google-password" type="password" minlength="8" autocomplete="new-password" placeholder="Create a strong password" required><button type="button" class="av-password-eye" data-password-target="av-google-password" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></label><label>Re-enter password<div class="av-password-input-wrap"><input id="av-google-password-confirm" type="password" minlength="8" autocomplete="new-password" placeholder="Type it again" required><button type="button" class="av-password-eye" data-password-target="av-google-password-confirm" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></label><small class="av-password-rules">At least 8 characters, one uppercase letter, one lowercase letter, and one number.</small><p class="av-form-error" id="av-password-error" aria-live="polite"></p><button type="button" class="av-primary" id="av-save-google-password">Save password <span>→</span></button></div>' : ''}
      <section class="av-dialog av-onboarding-dialog" role="dialog" aria-modal="true" aria-labelledby="av-onboarding-title">
        <div class="av-onboarding-top"><span class="av-kicker">ANIMEVERSE • ACCOUNT SETUP</span><span class="av-step-count">STEP <b id="av-step-number">1</b> OF ${needsGooglePassword ? 5 : 4}</span></div>
        <div class="av-progress"><span id="av-progress-fill"></span></div>
        <div class="av-onboarding-step" data-step="${identityStep}">
          <div class="av-onboarding-icon">✦</div><h2 id="av-onboarding-title">Create your identity.</h2>
          <p>This is how the ANIMEVERSE community will know you.</p>
          <label>Display name<input name="display_name" form="av-onboarding-form" maxlength="32" required value="${esc(suggestedName)}" placeholder="What should we call you?"></label>
          <label>Unique username<div class="av-username-field"><span>@</span><input name="username" form="av-onboarding-form" maxlength="20" minlength="3" pattern="[a-zA-Z0-9_.]{3,20}" required value="${esc(existingUsername)}" placeholder="your_handle" autocomplete="username"></div><small id="av-username-status">3–20 characters · letters, numbers, underscores, or a dot</small></label>
          <p class="av-form-error" id="av-step-error" aria-live="polite"></p>
          <button type="button" class="av-primary" id="av-next-step">Continue <span>→</span></button>
        </div>
        <form id="av-onboarding-form" class="av-onboarding-step av-account-details-step" data-step="${profileStep}" hidden>
          <div class="av-onboarding-icon">⌖</div><h2>Make it yours.</h2>
          <p>Choose your region and birthdate so we can keep your experience appropriate. Your birthdate stays private.</p>
          <label>Country / Region<select name="country_region" required>${COUNTRIES.map(country => '<option value="' + esc(country) + '"' + ((profile.country_region || "India") === country ? " selected" : "") + '>' + esc(country) + '</option>').join("")}</select></label>
          <div class="av-birthdate-field"><label>Date of birth <span class="av-required-tag">REQUIRED</span></label>
            <div class="av-birthdate-grid"><select name="dob_day" aria-label="Day" required><option value="">Day</option>${Array.from({length:31},(_,i)=>'<option value="'+(i+1)+'"'+(existingDob[2] === String(i+1).padStart(2,"0") ? " selected" : "")+'>'+(i+1)+'</option>').join("")}</select><select name="dob_month" aria-label="Month" required><option value="">Month</option>${["January","February","March","April","May","June","July","August","September","October","November","December"].map((m,i)=>'<option value="'+(i+1)+'"'+(existingDob[1] === String(i+1).padStart(2,"0") ? " selected" : "")+'>'+m+'</option>').join("")}</select><select name="dob_year" aria-label="Year" required><option value="">Year</option>${Array.from({length:new Date().getFullYear()-1900+1},(_,i)=>new Date().getFullYear()-i).map(y=>'<option value="'+y+'"'+(existingDob[0] === String(y) ? " selected" : "")+'>'+y+'</option>').join("")}</select></div>
            <small>Your exact birthdate is stored privately and never appears on your public profile.</small>
          </div>
          <label class="av-consent-row"><input name="product_updates_opt_in" type="checkbox" ${profile.product_updates_opt_in ? "checked" : ""}><span><strong>Send me occasional ANIMEVERSE news and tips.</strong><small>Optional. You can change this later.</small></span></label>
          <div class="av-account-privacy-note">By continuing, you agree to our <a href="legal.html#terms" target="_blank" rel="noopener">Terms</a> and acknowledge our <a href="legal.html#privacy" target="_blank" rel="noopener">Privacy Policy</a>.</div>
          <p class="av-form-error" id="av-details-error" aria-live="polite"></p>
          <div class="av-onboarding-actions"><button type="button" class="av-secondary" id="av-back-step">Back</button><button type="button" class="av-primary" id="av-continue-favorites">Continue <span>→</span></button></div>
        </form>
        <div class="av-onboarding-step" data-step="${favoritesStep}" hidden>
          <div class="av-onboarding-icon">✦</div><h2>Pick your top anime.</h2>
          <p>Choose up to three favorites. This helps us shape your ANIMEVERSE experience. You can skip this for now.</p>
          <label class="av-anime-search"><span aria-hidden="true">⌕</span><input id="av-anime-search" type="search" autocomplete="off" placeholder="Search any anime…" aria-label="Search anime titles"></label>
          <div class="av-picks-count"><span>YOUR FAVORITES</span><strong><b id="av-top-anime-count">0</b> / 3 selected</strong></div>
          <div class="av-anime-picks" id="av-anime-picks" aria-live="polite"><div class="av-anime-loading"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
          <p class="av-form-error" id="av-favorites-error" aria-live="polite"></p>
          <div class="av-onboarding-actions av-onboarding-actions-split"><button type="button" class="av-secondary" id="av-back-favorites">Back</button><button type="button" class="av-secondary av-skip-inline" id="av-skip-favorites">Skip for now</button><button type="button" class="av-primary" id="av-continue-avatar">Continue <span>→</span></button></div>
        </div>
        <div class="av-onboarding-step" data-step="${avatarStep}" hidden>
          <div class="av-onboarding-icon">◎</div><h2>Add your profile picture.</h2>
          <p>Choose a look that feels like you. Upload a photo or start with one of these presets.</p>
          <div class="av-avatar-studio av-avatar-dropzone" tabindex="0" aria-label="Drop or paste a profile photo here">
            <button type="button" class="av-avatar-preview" id="av-onboarding-avatar-preview" aria-label="Choose a profile photo" title="Choose a profile photo">${profile.avatar_url ? '<img src="' + esc(profile.avatar_url) + '" alt="Profile picture">' : '<span class="av-avatar-monogram">' + esc(String(profile.display_name || profile.username || state.user?.email?.split("@")[0] || "A").trim().charAt(0).toUpperCase() || "A") + '</span>'}</button>
            <div class="av-avatar-upload-copy"><strong>YOUR PROFILE PHOTO <span class="av-optional">OPTIONAL</span></strong><p>JPG, PNG or WebP · max 2 MB.</p><button type="button" class="av-upload-button" id="av-upload-photo">Upload photo</button><input class="av-file-input" name="avatar" id="av-onboarding-avatar" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload profile photo"></div>
          </div>
          <div class="av-avatar-presets" role="group" aria-label="Choose an avatar preset">
            ${[
              {id:"moon",label:"Moon",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 15.2A8.7 8.7 0 0 1 8.8 3.6 8.9 8.9 0 1 0 20.4 15.2Z"/><path d="m16.5 3 .5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5Z"/></svg>'},
              {id:"fox",label:"Fox",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 8 1.5-5L10 7h4l4.5-4L20 8l-1 9-7 4-7-4-1-9Z"/><path d="m8 13 4 3 4-3M9 11h.01M15 11h.01"/></svg>'},
              {id:"fire",label:"Flame",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c4.4 0 7-3 7-7.1 0-3.1-1.8-5.4-4.8-8.9.1 2.8-1.3 4.1-2.2 4.7C12 7.1 9.5 4.5 7.1 2 7.4 6.4 4.5 9.4 4.5 14.6 4.5 19 7.5 22 12 22Z"/><path d="M12 22c-2.1 0-3.5-1.5-3.5-3.6 0-1.7 1-3.1 2.7-4.9.1 1.5.7 2.2 1.3 2.6.5-1.1 1.2-1.8 2-2.4.7 4.4-.1 8.3-2.5 8.3Z"/></svg>'},
              {id:"sakura",label:"Sakura",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2c1.2 0 2.2 2.1 2.1 4.2 1.6-1.4 3.8-2 4.7-1.1s.3 3.1-1.1 4.7c2.1-.1 4.2.9 4.2 2.1s-2.1 2.2-4.2 2.1c1.4 1.6 2 3.8 1.1 4.7s-3.1.3-4.7-1.1c.1 2.1-.9 4.2-2.1 4.2s-2.2-2.1-2.1-4.2c-1.6 1.4-3.8 2-4.7 1.1s-.3-3.1 1.1-4.7C4.2 15.3 2.1 14.3 2.1 13.1s2.1-2.2 4.2-2.1C4.9 9.4 4.3 7.2 5.2 6.3s3.1-.3 4.7 1.1C9.8 5.3 10.8 3.2 12 3.2Z"/><circle cx="12" cy="13" r="1.7"/></svg>'},
              {id:"sword",label:"Sword",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 4.5 5-2-2 5L8 17l-3-3 9.5-9.5Z"/><path d="m5 14-2 2 5 5 2-2M12 7l5 5"/></svg>'},
              {id:"dragon",label:"Dragon",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18c2-1 2-3 1-5l4 1 2-4 3 2 5-3-1 5 3 3-5 1-3 4-3-3-4 1-2-2Z"/><path d="m8 14 2 1m5 1h.01M11 8l-1-4 4 2 2-3 1 5"/></svg>'}
            ].map(preset => '<button type="button" class="av-avatar-preset" data-avatar-preset="'+preset.id+'" aria-label="'+preset.label+' avatar" aria-pressed="'+(profile.preferences?.avatar_preset === preset.id)+'"><span class="av-avatar-preset-art av-avatar-preset-art-'+preset.id+'">'+preset.svg+'</span><small>'+preset.label+'</small></button>').join("")}
          </div>
          <p class="av-form-error" id="av-finish-error" aria-live="polite"></p>
          <div class="av-onboarding-actions av-avatar-actions"><button type="button" class="av-secondary" id="av-back-avatar">Back</button><button type="button" class="av-primary" id="av-finish-step">Finish setup <span>→</span></button></div>
        </div>
      </section>`;
    document.body.append(root);
    const totalSteps = needsGooglePassword ? 5 : 4;
    const showStep = step => {
      root.querySelectorAll(".av-onboarding-step").forEach(el => { el.hidden = Number(el.dataset.step) !== step; });
      root.querySelector("#av-step-number").textContent = String(step);
      root.querySelector(".av-step-count").innerHTML = `STEP <b id="av-step-number">${step}</b> OF ${totalSteps}`;
      root.querySelector("#av-progress-fill").style.width = `${Math.round(step / totalSteps * 100)}%`;
    };
    const usernameInput = root.querySelector('[name="username"]');
    const usernameStatus = root.querySelector("#av-username-status");
    let checkTimer;
    usernameInput.addEventListener("input", () => {
      clearTimeout(checkTimer);
      usernameStatus.textContent = "Checking availability…";
      usernameStatus.className = "";
      checkTimer = setTimeout(async () => {
        const value = usernameInput.value.trim().toLowerCase();
        if (!validUsernameFormat(value)) {
          usernameStatus.textContent = "Use 3–20 letters, numbers, underscores, or a dot.";
          usernameStatus.className = "is-error";
          return;
        }
        try {
          const blocked = profileTextError(value, "Username");
          if (blocked) { usernameStatus.textContent = blocked; usernameStatus.className = "is-error"; return; }
          const available = await isUsernameAvailable(value);
          usernameStatus.textContent = available ? "✓ Username is available" : "That username is already taken.";
          usernameStatus.className = available ? "is-success" : "is-error";
        } catch { usernameStatus.textContent = "Could not check username. Try again."; usernameStatus.className = "is-error"; }
      }, 350);
    });
    root.querySelector("#av-next-step").addEventListener("click", async () => {
      const displayName = root.querySelector('[name="display_name"]').value.trim();
      const username = usernameInput.value.trim().toLowerCase();
      const error = root.querySelector("#av-step-error");
      error.textContent = "";
      if (displayName.length < 1 || displayName.length > 32) { error.textContent = "Display name must be 1–32 characters."; return; }
      const displayError = profileTextError(displayName, "Display name");
      const usernameError = profileTextError(username, "Username");
      if (displayError || usernameError) { error.textContent = displayError || usernameError; return; }
      if (!validUsernameFormat(username)) { error.textContent = "Username must be 3–20 letters, numbers, underscores, or a dot."; return; }
      const next = root.querySelector("#av-next-step");
      next.disabled = true; next.textContent = "Checking…";
      try {
        if (!await isUsernameAvailable(username)) throw new Error("That username is already taken. Try another one.");
        showStep(profileStep);
      } catch (e) { error.textContent = e.message || "Could not verify username."; }
      finally { next.disabled = false; next.innerHTML = 'Continue <span>→</span>'; }
    });
    root.querySelector("#av-back-step").addEventListener("click", () => showStep(identityStep));
    const readDob = () => {
      const form = root.querySelector("#av-onboarding-form");
      const day = Number(form.elements.dob_day.value), month = Number(form.elements.dob_month.value), year = Number(form.elements.dob_year.value);
      if (!day || !month || !year) throw new Error("Please enter your complete date of birth.");
      const candidate = new Date(Date.UTC(year,month-1,day));
      if (candidate.getUTCFullYear() !== year || candidate.getUTCMonth() !== month-1 || candidate.getUTCDate() !== day || candidate > new Date()) throw new Error("Please enter a valid birthdate.");
      return [year,String(month).padStart(2,"0"),String(day).padStart(2,"0")].join("-");
    };
    const saveDetails = async () => {
      const button = root.querySelector("#av-continue-favorites");
      const error = root.querySelector("#av-details-error");
      button.disabled = true; button.textContent = "Saving details…"; error.textContent = "";
      try {
        const username = usernameInput.value.trim().toLowerCase();
        if (!await isUsernameAvailable(username)) throw new Error("That username was just taken. Go back and choose another.");
        const form = root.querySelector("#av-onboarding-form");
        const dob = readDob();
        await updateProfile({ display_name:root.querySelector('[name="display_name"]').value.trim(), username, dob, country_region:form.elements.country_region.value, product_updates_opt_in:form.elements.product_updates_opt_in.checked });
        showStep(favoritesStep);
      } catch (e) { error.textContent = e.message || "Could not save your details. Please try again."; }
      finally { button.disabled = false; button.innerHTML = 'Continue <span>→</span>'; }
    };
    const saveFavorites = async (skip = false) => {
      const button = root.querySelector("#av-continue-avatar");
      const error = root.querySelector("#av-favorites-error");
      const selected = skip ? [] : selectedTopAnime.slice(0,3);
      if (!skip && selected.length > 3) { error.textContent = "Choose up to three anime."; return; }
      button.disabled = true; error.textContent = "";
      try {
        await updateProfile({ preferences:{ ...(state.profile?.preferences || {}), top4:selected } });
        showStep(avatarStep);
      } catch (e) { error.textContent = e.message || "Could not save your picks. Please try again."; }
      finally { button.disabled = false; button.innerHTML = 'Continue <span>→</span>'; }
    };
    const finish = async () => {
      const button = root.querySelector("#av-finish-step");
      const error = root.querySelector("#av-finish-error");
      button.disabled = true; button.textContent = "Finishing setup…"; error.textContent = "";
      try {
        const avatar = processedAvatarFile;
        if (avatar) await uploadAvatar(avatar);
        else if (avatarPresetTouched || !state.profile?.avatar_url) await updateProfile({ avatar_url:avatarPresetTouched ? null : state.profile?.avatar_url, preferences:{ ...(state.profile?.preferences || {}), avatar_preset:selectedAvatarPreset } });
        const { data, error: completeError } = await client.from("profiles").update({ onboarding_completed:true, updated_at:new Date().toISOString() }).eq("id",state.user.id).select("*").single();
        if (completeError) throw completeError;
        state.profile = { ...(state.profile || {}), ...(data || {}), onboarding_completed:true };
        root.remove();
        window.dispatchEvent(new CustomEvent("animeverse:profile", { detail:state.profile }));
        window.dispatchEvent(new CustomEvent("animeverse:onboarding-complete", { detail:state.profile }));
      } catch (e) {
        error.textContent = e.message || "Could not finish your profile. Please try again.";
        button.disabled = false; button.innerHTML = 'Finish setup <span>→</span>';
      }
    };
    root.querySelector("#av-continue-favorites").addEventListener("click", saveDetails);
    root.querySelector("#av-back-favorites").addEventListener("click", () => showStep(profileStep));
    root.querySelector("#av-continue-avatar").addEventListener("click", () => saveFavorites(false));
    root.querySelector("#av-skip-favorites").addEventListener("click", () => saveFavorites(true));
    root.querySelector("#av-back-avatar").addEventListener("click", () => showStep(favoritesStep));
    root.querySelector("#av-finish-step").addEventListener("click", finish);
    const existingTopAnime = Array.isArray(profile.preferences?.top4) ? profile.preferences.top4.slice(0,3) : [];
    const selectedTopAnime = [...new Set(existingTopAnime)];
    const onboardingFallbackAnime = [
      { mal_id:52991, title:"Frieren: Beyond Journey’s End" },
      { mal_id:16498, title:"Attack on Titan" },
      { mal_id:40748, title:"Jujutsu Kaisen" },
      { mal_id:5114, title:"Fullmetal Alchemist: Brotherhood" },
      { mal_id:1, title:"Cowboy Bebop" },
      { mal_id:11061, title:"Hunter x Hunter" },
      { mal_id:21, title:"One Piece" },
      { mal_id:44511, title:"Chainsaw Man" },
      { mal_id:9253, title:"Steins;Gate" },
      { mal_id:32182, title:"Mob Psycho 100" },
      { mal_id:33352, title:"Violet Evergarden" },
      { mal_id:1535, title:"Death Note" }
    ];
    const picksGrid = root.querySelector("#av-anime-picks");
    const searchInput = root.querySelector("#av-anime-search");
    let animeSearchTimer = 0;
    const updateAnimeRanks = () => {
      root.querySelector("#av-top-anime-count").textContent = String(selectedTopAnime.length);
      picksGrid.querySelectorAll(".av-anime-pick").forEach(label => {
        const input = label.querySelector("input");
        const rank = selectedTopAnime.indexOf(input.value);
        input.checked = rank >= 0;
        label.classList.toggle("is-selected", rank >= 0);
        const badge = label.querySelector(".av-anime-rank");
        if (badge) badge.textContent = rank >= 0 ? "#" + (rank + 1) : "";
      });
    };
    const renderAnimeResults = items => {
      if (!items.length) { picksGrid.innerHTML = '<p class="av-anime-empty">No titles found. Try another search.</p>'; return; }
      picksGrid.innerHTML = items.map(item => {
        const id = String(item.mal_id || item.id || "");
        const name = esc(item.title_english || item.title || "Untitled anime");
        const image = item.images?.webp?.large_image_url || item.images?.jpg?.large_image_url || "";
        const value = "anime:" + id;
        const posterFallback = '<span class="av-anime-poster-fallback"><b>'+esc((item.title_english || item.title || "A").trim().charAt(0))+'</b><small>'+name+'</small></span>';
        return '<label class="av-anime-pick"><input type="checkbox" name="top_anime" value="'+esc(value)+'" '+(selectedTopAnime.includes(value) ? "checked" : "")+'><span class="av-anime-poster">'+(image ? '<img src="'+esc(image)+'" alt="" loading="lazy" decoding="async">' : posterFallback)+'<i class="av-anime-rank"></i><strong>'+name+'</strong><small>ANIME</small></span></label>';
      }).join("");
      picksGrid.querySelectorAll('input[name="top_anime"]').forEach(input => input.addEventListener("change", () => {
        const index = selectedTopAnime.indexOf(input.value);
        if (input.checked && index < 0) {
          if (selectedTopAnime.length >= 3) { input.checked = false; root.querySelector("#av-favorites-error").textContent = "You can choose up to three favorites."; return; }
          selectedTopAnime.push(input.value);
        } else if (!input.checked && index >= 0) selectedTopAnime.splice(index,1);
        root.querySelector("#av-favorites-error").textContent = "";
        updateAnimeRanks();
      }));
      updateAnimeRanks();
    };
    let animeSearchRequestId = 0;
    const loadAnimePicks = async query => {
      const requestId = ++animeSearchRequestId;
      const normalizedQuery = String(query || "").trim().toLowerCase();
      const cacheKey = "animeverse-onboarding-picks:v1:" + (normalizedQuery || "top");
      const cached = read(cacheKey, null);
      if (Array.isArray(cached?.items) && cached.items.length) renderAnimeResults(cached.items);
      else {
        const localMatches = normalizedQuery
          ? onboardingFallbackAnime.filter(item => item.title.toLowerCase().includes(normalizedQuery))
          : onboardingFallbackAnime;
        renderAnimeResults(localMatches.length ? localMatches : onboardingFallbackAnime);
      }
      try {
        const path = normalizedQuery
          ? "/anime?q=" + encodeURIComponent(query) + "&limit=24&sfw=true&order_by=popularity&sort=asc"
          : "/top/anime?limit=12";
        const results = await window.AVFetchCatalog(path);
        if (requestId !== animeSearchRequestId) return;
        if (Array.isArray(results) && results.length) {
          try { write(cacheKey, { savedAt:Date.now(), items:results }); } catch {}
          renderAnimeResults(results);
        }
      } catch (error) {
        if (requestId !== animeSearchRequestId) return;
        console.warn("Onboarding anime catalog unavailable; keeping fallback titles:", error.message);
      }
    };
    searchInput.addEventListener("input", () => {
      clearTimeout(animeSearchTimer);
      animeSearchTimer = setTimeout(() => loadAnimePicks(searchInput.value.trim()), 450);
    });
    void loadAnimePicks("");
    const avatarInput = root.querySelector("#av-onboarding-avatar");
    const avatarPreview = root.querySelector("#av-onboarding-avatar-preview");
    let processedAvatarFile = null;
    let selectedAvatarPreset = profile.preferences?.avatar_preset || "moon";
    let avatarPresetTouched = false;
    const setAvatarPreset = preset => {
      avatarPresetTouched = true;
      selectedAvatarPreset = preset;
      avatarPreview.dataset.preset = preset;
      const artwork = root.querySelector('[data-avatar-preset="' + preset + '"] .av-avatar-preset-art')?.innerHTML || '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/></svg>';
      avatarPreview.innerHTML = '<span class="av-avatar-monogram av-avatar-monogram-art">'+artwork+'</span>';
      root.querySelectorAll("[data-avatar-preset]").forEach(button => button.setAttribute("aria-pressed",String(button.dataset.avatarPreset === preset)));
      avatarInput.value = "";
      processedAvatarFile = null;
      root.querySelector("#av-finish-error").textContent = "";
    };
    root.querySelector("#av-upload-photo").addEventListener("click", () => avatarInput.click());
    avatarPreview.addEventListener("click", () => avatarInput.click());
    root.querySelectorAll("[data-avatar-preset]").forEach(button => button.addEventListener("click", () => setAvatarPreset(button.dataset.avatarPreset)));
    if (!profile.avatar_url) setAvatarPreset(selectedAvatarPreset);
    else root.querySelectorAll("[data-avatar-preset]").forEach(button => button.setAttribute("aria-pressed",String(button.dataset.avatarPreset === profile.preferences?.avatar_preset)));
    avatarInput.addEventListener("change", async () => {
      const file = avatarInput.files?.[0];
      if (!file) return;
      try {
        processedAvatarFile = await window.AVAvatarStudio.open(file);
        if (!processedAvatarFile) { avatarInput.value = ""; return; }
        root.querySelector("#av-finish-error").textContent = "";
        const reader = new FileReader();
        reader.onload = () => { avatarPreview.innerHTML = '<img src="' + reader.result + '" alt="Profile picture preview">'; };
        reader.readAsDataURL(processedAvatarFile);
      } catch (error) {
        root.querySelector("#av-finish-error").textContent = error.message || "Could not process this photo.";
        avatarInput.value = ""; processedAvatarFile = null;
      }
    });

    
    if (needsGooglePassword) {
      root.querySelectorAll(".av-password-eye").forEach(toggle => { toggle.addEventListener("click", () => { const input = root.querySelector("#" + toggle.dataset.passwordTarget); const reveal = input.type === "password"; input.type = reveal ? "text" : "password"; toggle.setAttribute("aria-label", reveal ? "Hide password" : "Show password"); toggle.setAttribute("aria-pressed", String(reveal)); }); });
      root.querySelector("#av-save-google-password").addEventListener("click", async () => {
        const password = root.querySelector("#av-google-password").value;
        const confirmation = root.querySelector("#av-google-password-confirm").value;
        const error = root.querySelector("#av-password-error");
        const button = root.querySelector("#av-save-google-password");
        error.textContent = "";
        if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) { error.textContent = "Use at least 8 characters with uppercase, lowercase, and a number."; return; }
        if (password !== confirmation) { error.textContent = "The passwords do not match. Please re-enter them."; return; }
        button.disabled = true; button.textContent = "Saving password…";
        try {
          const { error: passwordError } = await client.auth.updateUser({ password });
          if (passwordError) throw passwordError;
          showStep(identityStep);
        } catch (e) { error.textContent = e.message || "Could not save your password. Please try again."; }
        finally { button.disabled = false; button.innerHTML = 'Save password <span>→</span>'; }
      });
    }
    showStep(needsGooglePassword ? 1 : identityStep);
    if (existingUsername) usernameInput.dispatchEvent(new Event("input"));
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
          write("animeverse-rating-details", {});
          write("animeverse-first-impressions", {});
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
      } finally {
        state.authResolved = true;
        window.dispatchEvent(new CustomEvent("animeverse:auth-resolved"));
      }
    })();
    return state.startPromise;
  }

  async function findFriend(username) {
    if (!state.user) throw new Error("Please sign in first.");
    const { data, error } = await client.rpc("animeverse_find_user", { p_username:String(username || "").trim() });
    if (error) throw error;
    return data;
  }
  async function searchUsers(query) {
    if (!state.user) throw new Error("Please sign in first.");
    const { data, error } = await client.rpc("animeverse_search_users", { p_query:String(query || "").trim() });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  }
  async function sendFriendRequest(username) {
    if (!state.user) throw new Error("Please sign in first.");
    const { data, error } = await client.rpc("animeverse_send_friend_request", { p_username:String(username || "").trim() });
    if (error) throw error;
    return data;
  }
  async function getFriendCenter() {
    if (!state.user) throw new Error("Please sign in first.");
    const { data, error } = await client.rpc("animeverse_friend_center", {});
    if (error) throw error;
    return data || { friends:[], incoming:[], outgoing:[] };
  }
  async function respondFriendRequest(requestId, accept) {
    if (!state.user) throw new Error("Please sign in first.");
    const { data, error } = await client.rpc("animeverse_respond_friend_request", { p_request_id:requestId, p_accept:!!accept });
    if (error) throw error;
    return data;
  }
  async function removeFriend(friendId) {
    if (!state.user) throw new Error("Please sign in first.");
    const { data, error } = await client.rpc("animeverse_remove_friend", { p_friend_id:friendId });
    if (error) throw error;
    return data;
  }
  async function getFriendProfile(username) {
    if (!state.user) throw new Error("Please sign in first.");
    const { data, error } = await client.rpc("animeverse_get_friend_profile", { p_username:String(username || "").trim() });
    if (error) throw error;
    return data;
  }

  window.AVSync = { validateProfileText: profileTextError, client, get state(){ return state; }, get profile(){ return state.profile; }, refreshProfile:loadProfile, updateProfile, uploadAvatar, removeAvatar:() => updateProfile({ avatar_url:null }), isUsernameAvailable, deleteAccount, syncNow, queue, findFriend, searchUsers, sendFriendRequest, getFriendCenter, getFriendsCenter:getFriendCenter, getFriends:getFriendCenter, respondFriendRequest, removeFriend, getFriendProfile };
  window.addEventListener("animeverse:authenticated", start);
  window.addEventListener("animeverse:signed-out", () => {
    state.user = null; state.profile = null; state.ready = false; state.startPromise = null;
    state.authResolved = true;
    window.dispatchEvent(new CustomEvent("animeverse:auth-resolved"));
    document.querySelector("#av-onboarding")?.remove();
  });
  window.addEventListener("animeverse:local-change", queue);
  client?.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      state.user = session.user;
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") void start();
    } else if (event === "INITIAL_SESSION" || event === "SIGNED_OUT") {
      state.user = null; state.profile = null; state.ready = false; state.startPromise = null;
      state.authResolved = true;
      window.dispatchEvent(new CustomEvent("animeverse:auth-resolved"));
      document.querySelector("#av-onboarding")?.remove();
    }
  });
  client?.auth.getSession().then(({data, error}) => {
    if (error) throw error;
    if (data.session?.user) {
      state.user = data.session.user;
      void start();
    } else {
      state.authResolved = true;
      window.dispatchEvent(new CustomEvent("animeverse:auth-resolved"));
    }
  }).catch(error => {
    state.authResolved = true;
    state.lastError = error?.message || "Could not restore your session.";
    window.dispatchEvent(new CustomEvent("animeverse:auth-resolved"));
  });
})();
