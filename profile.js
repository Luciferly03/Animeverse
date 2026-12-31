(() => {
  const genres = ["Action","Adventure","Comedy","Drama","Fantasy","Mystery","Romance","Sci-Fi","Slice of Life","Sports","Supernatural","Thriller"];
  const avatarPresets = [
    {id:"moon",label:"Moon",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 15.2A8.7 8.7 0 0 1 8.8 3.6 8.9 8.9 0 1 0 20.4 15.2Z"/><path d="m16.5 3 .5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5Z"/></svg>'},
    {id:"fox",label:"Fox",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 8 1.5-5L10 7h4l4.5-4L20 8l-1 9-7 4-7-4-1-9Z"/><path d="m8 13 4 3 4-3M9 11h.01M15 11h.01"/></svg>'},
    {id:"fire",label:"Flame",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c4.4 0 7-3 7-7.1 0-3.1-1.8-5.4-4.8-8.9.1 2.8-1.3 4.1-2.2 4.7C12 7.1 9.5 4.5 7.1 2 7.4 6.4 4.5 9.4 4.5 14.6 4.5 19 7.5 22 12 22Z"/><path d="M12 22c-2.1 0-3.5-1.5-3.5-3.6 0-1.7 1-3.1 2.7-4.9.1 1.5.7 2.2 1.3 2.6.5-1.1 1.2-1.8 2-2.4.7 4.4-.1 8.3-2.5 8.3Z"/></svg>'},
    {id:"sakura",label:"Sakura",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2c1.2 0 2.2 2.1 2.1 4.2 1.6-1.4 3.8-2 4.7-1.1s.3 3.1-1.1 4.7c2.1-.1 4.2.9 4.2 2.1s-2.1 2.2-4.2 2.1c1.4 1.6 2 3.8 1.1 4.7s-3.1.3-4.7-1.1c.1 2.1-.9 4.2-2.1 4.2s-2.2-2.1-2.1-4.2c-1.6 1.4-3.8 2-4.7 1.1s-.3-3.1 1.1-4.7C4.2 15.3 2.1 14.3 2.1 13.1s2.1-2.2 4.2-2.1C4.9 9.4 4.3 7.2 5.2 6.3s3.1-.3 4.7 1.1C9.8 5.3 10.8 3.2 12 3.2Z"/><circle cx="12" cy="13" r="1.7"/></svg>'},
    {id:"sword",label:"Sword",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 4.5 5-2-2 5L8 17l-3-3 9.5-9.5Z"/><path d="m5 14-2 2 5 5 2-2M12 7l5 5"/></svg>'},
    {id:"dragon",label:"Dragon",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18c2-1 2-3 1-5l4 1 2-4 3 2 5-3-1 5 3 3-5 1-3 4-3-3-4 1-2-2Z"/><path d="m8 14 2 1m5 1h.01M11 8l-1-4 4 2 2-3 1 5"/></svg>'},
    {id:"star",label:"Star",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.9 6 6.6.9-4.8 4.7 1.1 6.6-5.8-3.1-5.8 3.1 1.1-6.6-4.8-4.7 6.6-.9L12 2Z"/></svg>'},
    {id:"mask",label:"Mask",svg:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5 12 2l9 3.5v6.2c0 5-3.6 8.3-9 10.3-5.4-2-9-5.3-9-10.3V5.5Z"/><path d="M7.5 10.5c1.2-1 2.4-1 3.5 0m2 0c1.1-1 2.3-1 3.5 0M9 15c2 1.2 4 1.2 6 0"/></svg>'}
  ];
  const defaultPreferences = { format:"both", length:"medium", audio:"sub", vibes:[] };
  const tasteSummary = (prefs, selectedGenres) => {
    const format = ({anime:"Anime",manga:"Manga",both:"Anime & Manga"})[prefs.format] || "Anime & Manga";
    const length = ({short:"Short series",medium:"Medium-length series",long:"Long-running series"})[prefs.length] || "Medium-length series";
    const audio = ({sub:"Subbed",dub:"Dubbed",either:"Sub or dub"})[prefs.audio] || "Subbed";
    const vibes = (prefs.vibes || []).slice(0,2);
    const genresText = selectedGenres?.length ? selectedGenres.slice(0,2).map(value => String(value).replace(/\b\w/g, character => character.toUpperCase())).join(" & ") : "stories of every kind";
    return "You enjoy " + length.toLowerCase() + " " + format + " with " + audio + " audio, especially " + genresText + (vibes.length ? " and " + vibes.join(" / ") + " vibes." : ".");
  };
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  window.renderScoreEvolution = (firstImpressions, ratings, showEmpty = false) => {
    const scoreByKey = new Map();
    if (Array.isArray(ratings)) {
      ratings.forEach(row => scoreByKey.set(String(row.media_type || "anime") + ":" + String(row.media_id), Number(row.score)));
    } else if (ratings && typeof ratings === "object") {
      Object.entries(ratings).forEach(([key, value]) => scoreByKey.set(key, Number(value)));
    }
    const entries = Array.isArray(firstImpressions) ? firstImpressions : Object.entries(firstImpressions || {}).map(([key,value]) => ({
      media_type:"anime", media_id:key.replace(/^anime:/,""), ...value
    }));
    const comparisons = entries.map(item => {
      const key = String(item.media_type || "anime") + ":" + String(item.media_id || "");
      const initial = Number(item.score), final = scoreByKey.get(key);
      return { title:String(item.title || "Untitled"), initial, final, delta:final-initial, episode:Number(item.episode_number || item.episodeNumber || 1) };
    }).filter(item => Number.isFinite(item.initial) && item.initial >= 1 && item.initial <= 10 && Number.isFinite(item.final) && item.final >= 1 && item.final <= 10);
    const up = comparisons.filter(item => item.delta > 0).sort((a,b) => b.delta-a.delta)[0];
    const down = comparisons.filter(item => item.delta < 0).sort((a,b) => a.delta-b.delta)[0];
    const card = (item, kind, label) => item
      ? '<article class="av-evolution-card is-'+kind+'"><span class="av-evolution-label">'+label+'</span><strong>'+esc(item.title)+'</strong><div class="av-evolution-scores"><span>First look <b>'+item.initial.toFixed(1)+'</b></span><i>→</i><span>Final <b>'+item.final.toFixed(1)+'</b></span><em>'+(item.delta>0?'+':'')+item.delta.toFixed(1)+'</em></div><small>First scored after episode '+item.episode+'</small></article>'
      : "";
    if (!up && !down && !showEmpty) return "";
    const content = up || down
      ? card(up,"up","BIGGEST GLOW-UP") + card(down,"down","BIGGEST LETDOWN")
      : '<p class="av-evolution-empty">Your first impressions are saved. Add a final rating later to reveal your biggest glow-up or letdown.</p>';
    return '<section class="av-profile-panel av-score-evolution" aria-label="First impression versus final score"><div class="av-profile-panel-head"><div><span class="av-panel-kicker">FIRST LOOK VS. FINAL TAKE</span><h2>Score evolution</h2></div></div><div class="av-evolution-grid">'+content+'</div></section>';
  };
  const originalSave = window.saveStorage;
  if (typeof originalSave === "function") {
    window.saveStorage = function(key, value) {
      const result = originalSave.apply(this, arguments);
      if (["animeverse-library","animeverse-ratings","animeverse-reviews","animeverse-first-impressions"].includes(key)) {
        window.dispatchEvent(new Event("animeverse:local-change"));
      }
      return result;
    };
  }

window.profileView = function() {
    const isPublicProfileRoute = location.pathname.split("/").filter(Boolean)[0] === "u";
    if (!isPublicProfileRoute && !window.AVSync?.state?.user) {
      return '<section class="av-profile-panel av-profile-guest"><span class="av-panel-kicker">YOUR ANIMEVERSE</span><h1>Your story deserves a profile.</h1><p>Sign in to build a collection that feels like you, rate your favorites, and compare your taste with friends.</p><div class="av-guest-feature-preview"><span>Personal anime &amp; manga library</span><span>Ratings, moods &amp; Taste DNA</span><span>Shareable profile and friend discovery</span></div><button class="button button-primary" type="button" data-auth-open>Sign in to get started</button><small>Your collection stays yours. You choose what to share.</small></section>';
    }
    const profile = window.AVSync?.profile || {};
    const name = profile.display_name || localStorage.getItem("animeverse-name") || "Anime fan";
    const username = profile.username || "";
    const usernameChangedAt = profile.username_changed_at ? new Date(profile.username_changed_at) : null;
    const usernameNextChange = usernameChangedAt && Number.isFinite(usernameChangedAt.getTime())
      ? new Date(usernameChangedAt.getTime() + 14 * 24 * 60 * 60 * 1000) : null;
    const usernameLocked = !!usernameNextChange && usernameNextChange.getTime() > Date.now();
    const usernameHint = usernameLocked
      ? "Username changes are available again on " + usernameNextChange.toLocaleDateString(undefined, { day:"numeric", month:"short", year:"numeric" }) + "."
      : "3–20 letters, numbers or underscores. You can change your username once every 14 days.";
    let library = [];
    try { library = JSON.parse(localStorage.getItem("animeverse-library") || "[]"); } catch { library = []; }
    const watching = library.filter(item => item.libraryStatus === "watching").length;
    const completed = library.filter(item => item.libraryStatus === "completed").length;
    const preferences = { ...defaultPreferences, ...(profile.preferences || {}) };
    const ratings = (() => { try { return JSON.parse(localStorage.getItem("animeverse-ratings") || "{}"); } catch { return {}; } })();
    const episodesWatched = library.reduce((sum, item) => sum + Number(item.episodesWatched || 0), 0);
    const watchedMinutes = library.reduce((sum, item) => {
      const match = String(item.duration || "").match(/(\d+)\s*min/i);
      return sum + (match ? Number(match[1]) * Number(item.episodesWatched || 0) : 0);
    }, 0);
    const hoursWatched = watchedMinutes ? watchedMinutes / 60 : 0;
    const ratedValues = library.map(item => Number(ratings[window.animeKey?.(item) || ""] || 0)).filter(value => value >= 1 && value <= 10);
    const averageRating = ratedValues.length ? ratedValues.reduce((sum, value) => sum + value, 0) / ratedValues.length : 0;
    const progressDays = new Set(library.flatMap(item => Array.isArray(item.progressDates) ? item.progressDates : []));
    const dayKey = date => date.toISOString().slice(0,10);
    const cursorDay = new Date(); cursorDay.setHours(0,0,0,0);
    if (!progressDays.has(dayKey(cursorDay))) cursorDay.setDate(cursorDay.getDate() - 1);
    let streak = 0;
    while (progressDays.has(dayKey(cursorDay)) && streak < 365) { streak += 1; cursorDay.setDate(cursorDay.getDate() - 1); }
    const rank = episodesWatched >= 100 ? "Binge Warrior" : episodesWatched >= 50 ? "Episode Hunter" : episodesWatched >= 10 ? "Story Seeker" : "Rising Otaku";
    const isPublic = profile.is_public !== false;
    let storedPins = [];
    try { storedPins = JSON.parse(localStorage.getItem("animeverse-top4") || "[]"); } catch { storedPins = []; }
    const rawTop4Keys = Array.isArray(preferences.top4) && preferences.top4.length ? preferences.top4 : storedPins;
    const top4Keys = rawTop4Keys.filter(key => library.some(item => window.animeKey?.(item) === key)).slice(0,4);
    const pinnedItems = top4Keys.map(key => library.find(item => window.animeKey?.(item) === key)).filter(Boolean);
    const genreWeights = {};
    library.forEach(item => {
      const genresForItem = Array.isArray(item.genres) ? item.genres.map(genre => typeof genre === "string" ? genre : genre.name).filter(Boolean) : [];
      const key = window.animeKey?.(item) || "";
      const rating = Number(ratings[key] || 0);
      const weight = rating ? Math.max(.25, rating / 10) : .6;
      genresForItem.forEach(genre => { genreWeights[genre] = (genreWeights[genre] || 0) + weight; });
    });
    const topTasteGenres = Object.entries(genreWeights).sort((a,b) => b[1]-a[1]).slice(0,5);
    const maxTasteWeight = Math.max(1, ...topTasteGenres.map(entry => entry[1]));
    const tasteDNA = topTasteGenres.length
      ? '<div class="av-taste-dna">' + topTasteGenres.map(([genre,weight]) => '<div class="av-dna-row"><span>' + esc(genre) + '</span><div><i style="width:' + Math.round(weight / maxTasteWeight * 100) + '%"></i></div></div>').join("") + '</div>'
      : '<p class="av-dna-empty">Add titles to your library to reveal your Taste DNA.</p>';
    const profileCompleteness = Math.round(([profile.display_name, profile.username, profile.bio, profile.avatar_url, (profile.favorite_genres || []).length].filter(Boolean).length / 5) * 100);
    const statsMarkup = '<div class="av-profile-deep-stats">' +
      '<button type="button" data-profile-stat="episodes"><strong>' + episodesWatched.toLocaleString() + '</strong><span>EPISODES</span></button>' +
      '<button type="button" data-profile-stat="hours"><strong>' + (hoursWatched ? hoursWatched.toFixed(1) + 'h' : '—') + '</strong><span>HOURS</span></button>' +
      '<button type="button" data-profile-stat="rating"><strong>' + (averageRating ? averageRating.toFixed(1) + '/10' : '—') + '</strong><span>AVG RATING</span></button>' +
      '<button type="button" data-profile-stat="streak"><strong>' + streak + '</strong><span>DAY STREAK</span></button></div>';
    const preset = avatarPresets.find(item => item.id === preferences.avatar_preset);
    const avatar = profile.avatar_url
      ? '<img src="' + esc(profile.avatar_url) + '" alt="' + esc(name) + ' avatar">'
      : preset ? '<span class="av-avatar-emoji" aria-label="' + esc(preset.label) + ' avatar">' + preset.svg + '</span>' : esc(name.charAt(0).toUpperCase() || "A");
    const selected = Array.isArray(profile.favorite_genres) ? profile.favorite_genres : [];
    const genreCount = new Set([...selected, ...library.flatMap(item => (Array.isArray(item.genres) ? item.genres : []).map(genre => typeof genre === "string" ? genre : genre?.name).filter(Boolean))]).size;
    const bio = profile.bio || "No bio yet. Tell the community what kind of stories you love.";
    const visibleLibrary = library.slice(0,8);
    const collection = '<div class="av-profile-collection-grid">' +
      visibleLibrary.map(item => {
        const key = window.animeKey?.(item) || "";
        const pinned = top4Keys.includes(key);
        return '<div class="av-profile-card-wrap">' + window.card(item) + '<button type="button" class="av-pin-toggle" data-pin-toggle="' + esc(key) + '" aria-pressed="' + pinned + '">' + (pinned ? 'Unpin from Top 4' : 'Pin to Top 4') + '</button></div>';
      }).join("") + '</div>';
    const top4Section = '<section class="av-profile-panel av-top4-panel"><div class="av-profile-panel-head"><div><span class="av-panel-kicker">YOUR SIGNATURE PICKS</span><h2>Pin your top 4</h2><p>Drag to reorder, or use the move buttons.</p></div></div><div class="av-top4-grid">' +
      (pinnedItems.length ? pinnedItems.map((item,index) => {
        const key = window.animeKey?.(item) || "";
        return '<div class="av-top4-item" draggable="true" data-pinned-key="' + esc(key) + '">' + window.card(item) + '<div class="av-top4-controls"><button type="button" data-pin-move="-1" data-pin-key="' + esc(key) + '" aria-label="Move title earlier" ' + (index === 0 ? 'disabled' : '') + '>←</button><button type="button" data-pin-move="1" data-pin-key="' + esc(key) + '" aria-label="Move title later" ' + (index === pinnedItems.length - 1 ? 'disabled' : '') + '>→</button><button type="button" data-pin-toggle="' + esc(key) + '">Unpin</button></div></div>';
      }).join("") : '<div class="av-top4-empty">Your four spotlight slots are waiting. Pin titles from your collection below.</div>') +
      '</div></section>';
    return '<div class="av-profile-page">' +
      '<section class="av-profile-hero">' +
        '<div class="av-profile-banner" data-banner-preset="' + esc(preferences.banner_preset || "crimson") + '"><div class="av-banner-orbit"></div><span class="av-banner-label">ANIMEVERSE COMMUNITY</span></div>' +
        '<div class="av-profile-identity">' +
          '<div class="av-profile-avatar av-profile-avatar-large">' + avatar + '</div>' +
          '<div class="av-profile-identity-copy"><div class="av-profile-name-row"><div><h1>' + esc(name) + '</h1><p class="av-profile-handle">' + (username ? '@' + esc(username) : 'Username not set') + '</p></div><span class="av-rank-badge">✦ ' + esc(rank) + '</span></div>' +
          '<p class="av-profile-bio">' + esc(bio) + '</p></div>' +
          '<div class="av-profile-sharing"><button type="button" class="av-share-profile" data-action="share-profile" ' + (!username || !isPublic ? 'disabled' : '') + '>' + (username ? 'Copy profile link · @' + esc(username) : 'Share profile') + '</button><button type="button" class="av-visibility-toggle" data-action="toggle-public-profile" aria-pressed="' + String(isPublic) + '">' + (isPublic ? 'Public profile' : 'Private profile') + '</button></div>' +
          '<button class="av-edit-jump" type="button" data-action="toggle-profile-editor" aria-controls="av-profile-editor" aria-expanded="false">Edit profile <span>↗</span></button>' +
        '</div>' +
        '<div class="av-profile-statbar"><div><strong>' + library.length + '</strong><span>COLLECTION</span></div><div><strong>' + watching + '</strong><span>WATCHING</span></div><div><strong>' + completed + '</strong><span>COMPLETED</span></div><div><strong>' + genreCount + '</strong><span>GENRES</span></div></div>' + 
        (profileCompleteness < 100 ? '<div class="av-profile-completeness"><div><span>PROFILE COMPLETENESS</span><strong>' + profileCompleteness + '%</strong></div><div class="av-profile-completeness-track"><i style="width:' + profileCompleteness + '%"></i></div></div>' : '') +
        statsMarkup + (username ? '<p class="av-profile-link-row">Public link: <code>/u/' + esc(username) + '</code></p>' : (window.AVSync?.state?.user ? '<p class="av-profile-link-row">Choose a username to create a shareable public link.</p>' : '')) +
      '</section>' +
      '<div class="av-profile-layout">' +
        '<main class="av-profile-main">' + top4Section +
          '<section class="av-profile-panel av-profile-collection"><div class="av-profile-panel-head"><div><span class="av-panel-kicker">YOUR ANIMEVERSE</span><h2>My collection</h2><p>Your personal shelf, all in one place.</p></div><button class="section-link" data-route="library">View all →</button></div>' + collection + '</section>' +
          '<section class="av-profile-editor av-profile-panel" id="av-profile-editor" hidden><div class="av-profile-panel-head"><div><span class="av-panel-kicker">PROFILE SETTINGS</span><h2>Edit profile</h2><p>Update the details people see.</p></div></div>' +
          '<form id="av-profile-form" class="av-profile-form"><div class="av-editor-tabs" data-glide-group role="tablist" aria-label="Profile editor sections"><button type="button" class="is-active" data-glide-pill data-editor-tab="basics" role="tab" aria-selected="true">Profile</button><button type="button" data-glide-pill data-editor-tab="taste" role="tab" aria-selected="false">Taste</button><button type="button" data-glide-pill data-editor-tab="look" role="tab" aria-selected="false">Banner &amp; Avatar</button></div><div class="av-editor-panel" data-editor-panel="basics"><label>Display name<input name="display_name" maxlength="32" required value="' + esc(name) + '"></label><label>Username<input name="username" maxlength="20"  value="' + esc(username) + '" placeholder="your_handle" required ' + (usernameLocked ? 'readonly aria-describedby="av-username-hint"' : '') + '><small class="av-field-hint" id="av-username-hint">' + esc(usernameHint) + '</small><small class="av-field-hint" id="av-username-availability" aria-live="polite"></small></label><label>About you<textarea name="bio" maxlength="240" rows="3" placeholder="Tell the community about your anime taste">' + esc(profile.bio || "") + '</textarea></label>' +
          '</div><div class="av-editor-panel" data-editor-panel="taste"><div class="av-editor-group"><h3>Favorite genres</h3><div class="av-profile-genres">' + genres.map(g => '<label><input type="checkbox" name="genre" value="' + g + '"' + (selected.includes(g) ? ' checked' : '') + '><span>' + g + '</span></label>').join("") + '</div></div>' +
          '<div class="av-preference-grid">' +
            '<div class="av-editor-group"><h3>What do you enjoy?</h3><div class="av-profile-genres">' + [{v:"anime",t:"Anime"},{v:"manga",t:"Manga"},{v:"both",t:"Both"}].map(x=>'<label><input type="radio" name="pref_format" value="'+x.v+'"'+(preferences.format===x.v?' checked':'')+'><span>'+x.t+'</span></label>').join("") + '</div></div>' +
            '<div class="av-editor-group"><h3>Preferred length</h3><div class="av-profile-genres">' + [{v:"short",t:"Short · 12–24 eps"},{v:"medium",t:"Medium"},{v:"long",t:"Long-running"}].map(x=>'<label><input type="radio" name="pref_length" value="'+x.v+'"'+(preferences.length===x.v?' checked':'')+'><span>'+x.t+'</span></label>').join("") + '</div></div>' +
            '<div class="av-editor-group"><h3>Audio preference</h3><div class="av-profile-genres">' + [{v:"sub",t:"Sub"},{v:"dub",t:"Dub"},{v:"either",t:"Either"}].map(x=>'<label><input type="radio" name="pref_audio" value="'+x.v+'"'+(preferences.audio===x.v?' checked':'')+'><span>'+x.t+'</span></label>').join("") + '</div></div>' +
            '<div class="av-editor-group"><h3>Vibes you love</h3><div class="av-profile-genres">' + ["Dark Fantasy","OP Protagonist","Plot Twists","Emotional","World Building","10/10 Endings","Mind Games","Romance"].map(v=>'<label><input type="checkbox" name="vibe" value="'+v+'"'+((preferences.vibes||[]).includes(v)?' checked':'')+'><span>'+v+'</span></label>').join("") + '</div></div>' +
          '</div>' +
          '</div><div class="av-editor-panel" data-editor-panel="look"><div class="av-editor-group"><h3>Profile banner</h3><div class="av-banner-presets"><label><input type="radio" name="banner_preset" data-banner-choice="crimson" value="crimson"' + ((preferences.banner_preset || "crimson") === "crimson" ? ' checked' : '') + '><span>Crimson</span></label><label><input type="radio" name="banner_preset" data-banner-choice="obsidian" value="obsidian"' + ((preferences.banner_preset || "crimson") === "obsidian" ? ' checked' : '') + '><span>Obsidian</span></label><label><input type="radio" name="banner_preset" data-banner-choice="sakura-dusk" value="sakura-dusk"' + ((preferences.banner_preset || "crimson") === "sakura-dusk" ? ' checked' : '') + '><span>Sakura Dusk</span></label><label><input type="radio" name="banner_preset" data-banner-choice="emerald" value="emerald"' + ((preferences.banner_preset || "crimson") === "emerald" ? ' checked' : '') + '><span>Emerald</span></label><label><input type="radio" name="banner_preset" data-banner-choice="midnight" value="midnight"' + ((preferences.banner_preset || "crimson") === "midnight" ? ' checked' : '') + '><span>Midnight</span></label><label><input type="radio" name="banner_preset" data-banner-choice="nebula" value="nebula"' + ((preferences.banner_preset || "crimson") === "nebula" ? ' checked' : '') + '><span>Nebula</span></label></div></div><div class="av-editor-group"><h3>Choose an avatar</h3><div class="av-avatar-presets">' + avatarPresets.map(item=>'<button type="button" class="av-avatar-preset'+(preferences.avatar_preset===item.id?' is-selected':'')+'" data-avatar-preset="'+item.id+'" aria-label="Choose '+esc(item.label)+' avatar" aria-pressed="'+(preferences.avatar_preset===item.id?'true':'false')+'"><span>'+item.svg+'</span></button>').join("") + '</div><div class="av-avatar-dropzone" tabindex="0" aria-label="Drop or paste a profile photo here"><label class="av-upload-label" for="av-avatar-file" data-progress-target="avatar">Upload your own photo</label><input class="av-avatar-file" id="av-avatar-file" type="file" accept="image/png,image/jpeg,image/webp"><small class="av-field-hint">JPG, PNG or WebP · up to 2 MB · drop or paste supported</small></div><button class="av-remove-avatar" type="button" data-action="remove-avatar" ' + (profile.avatar_url ? '' : 'hidden') + '>Remove photo</button></div></div>' +
          '<div class="av-profile-actions"><button class="button button-primary" type="submit">Save changes</button><button class="button button-secondary" type="button" data-action="toggle-profile-editor">Cancel</button></div><p class="av-profile-message" id="av-profile-message" aria-live="polite"></p></form></section>' +
        '</main>' +
        '<aside class="av-profile-sidebar"><section class="av-profile-panel av-taste-card"><span class="av-panel-kicker">YOUR TASTE</span><h3>Taste summary</h3><p id="av-taste-summary">' + esc(tasteSummary(preferences, selected)) + '</p><h4 class="av-dna-heading">TASTE DNA</h4>' + tasteDNA + '<div class="av-about-divider"></div><div class="av-about-row"><span>Favorite genres</span><strong>' + (selected.length ? selected.length : '—') + '</strong></div><div class="av-about-genres">' + (selected.length ? selected.slice(0,6).map(g => '<span>' + esc(g) + '</span>').join("") : '<span>Pick your genres</span>') + '</div><div class="av-taste-vibes">' + ((preferences.vibes || []).length ? preferences.vibes.slice(0,4).map(v => '<span>' + esc(v) + '</span>').join("") : '<span>Add your favorite vibes</span>') + '</div></section><section class="av-profile-panel av-profile-tip"><span class="av-tip-icon">✦</span><strong>Your space. Your taste.</strong><p>Your profile is your anime journey, one title at a time.</p></section></aside>' +
      '</div></div>';
  };

  const baseRender = window.render;
  if (typeof baseRender === "function") {
    window.render = function() {
      const result = baseRender.apply(this, arguments);
      const name = window.AVSync?.profile?.display_name || localStorage.getItem("animeverse-name") || "Anime fan";
      const avatar = document.querySelector("#top-avatar");
      const currentProfile = window.AVSync?.profile || {};
      const selectedAvatarPreset = avatarPresets.find(item => item.id === currentProfile.preferences?.avatar_preset);
      if (avatar) {
        if (currentProfile.avatar_url) avatar.innerHTML = '<img src="' + esc(currentProfile.avatar_url) + '" alt="' + esc(name) + ' avatar">';
        else if (selectedAvatarPreset) avatar.innerHTML = '<span class="top-avatar-preset" aria-label="' + esc(selectedAvatarPreset.label) + ' avatar">' + selectedAvatarPreset.svg + '</span>';
        else avatar.textContent = name.charAt(0).toUpperCase() || "A";
      }
      return result;
    };
  }


  let profileUsernameCheck = 0;
  document.addEventListener("input", event => {
    if (event.target.form?.id !== "av-profile-form" || event.target.name !== "username") return;
    const input = event.target;
    const status = input.closest("label")?.querySelector("#av-username-availability");
    if (!status || input.readOnly) return;
    const value = input.value.trim().toLowerCase();
    const checkId = ++profileUsernameCheck;
    if (value === String(window.AVSync?.profile?.username || "").toLowerCase()) {
      status.textContent = "This is your current username.";
      status.className = "av-field-hint";
      return;
    }
    if (!/^[a-z0-9_]{3,20}$/.test(value)) {
      status.textContent = "Use 3–20 letters, numbers, or underscores.";
      status.className = "av-field-hint is-error";
      return;
    }
    status.textContent = "Checking availability…";
    status.className = "av-field-hint";
    clearTimeout(window.__avProfileUsernameTimer);
    window.__avProfileUsernameTimer = setTimeout(async () => {
      try {
        const profileService = window.AVSync;
        if (typeof profileService?.isUsernameAvailable !== "function") {
          throw new Error("Profile service isn't ready. Please refresh the page and try again.");
        }
        const blocked = profileService.validateProfileText?.(value, "Username");
        if (blocked) throw new Error(blocked);
        const available = await profileService.isUsernameAvailable(value);
        if (checkId !== profileUsernameCheck) return;
        status.textContent = available ? "✓ Username is available" : "That username is already taken.";
        status.className = "av-field-hint " + (available ? "is-success" : "is-error");
      } catch (error) {
        if (checkId !== profileUsernameCheck) return;
        status.textContent = error.message || "Could not check availability. Try again.";
        status.className = "av-field-hint is-error";
      }
    }, 350);
  });

  document.addEventListener("submit", async event => {
    if (event.target.id !== "av-profile-form") return;
    event.preventDefault();
    const form = event.target, data = new FormData(form);
    const button = form.querySelector('button[type="submit"]');
    const message = form.querySelector("#av-profile-message");
    if (!window.AVSync) { message.textContent = "Profile service is unavailable. Refresh and try again."; return; }
    const displayName = String(data.get("display_name") || "").trim();
    const username = String(data.get("username") || "").trim().toLowerCase();
    const textError = window.AVSync.validateProfileText?.(displayName, "Display name") || window.AVSync.validateProfileText?.(username, "Username");
    if (textError) { message.textContent = textError; return; }
    button.disabled = true; button.textContent = "Saving…"; message.textContent = "";
    window.AVMotion?.start(button);
    try {
      await window.AVSync.updateProfile({
        display_name: data.get("display_name"),
        username: data.get("username"),
        bio: data.get("bio"),
        favorite_genres: data.getAll("genre"),
        preferences: { format:data.get("pref_format") || "both", length:data.get("pref_length") || "medium", audio:data.get("pref_audio") || "sub", vibes:data.getAll("vibe"), avatar_preset:window.AVSync.profile?.preferences?.avatar_preset || "", banner_preset:data.get("banner_preset") || window.AVSync.profile?.preferences?.banner_preset || "crimson", top4:top4Keys }
      });
      window.dispatchEvent(new Event("animeverse:profile-updated"));
      button.textContent = "Saved";
      window.AVMotion?.finish(button, true);
      window.setTimeout(() => { window.render?.(); window.toast?.("Profile updated!"); }, 500);
    } catch (error) {
      window.AVMotion?.finish(button, false);
      message.textContent = error.message || "Could not save your profile.";
      button.disabled = false; button.textContent = "Save profile";
    }
  });

  const persistTop4 = async keys => {
    localStorage.setItem("animeverse-top4", JSON.stringify(keys.slice(0,4)));
    const current = window.AVSync?.profile?.preferences || {};
    if (window.AVSync?.state?.user) await window.AVSync.updateProfile({ preferences:{ ...current, top4:keys.slice(0,4) } });
  };

  document.addEventListener("click", async event => {
    const tabButton = event.target.closest("[data-editor-tab]");
    if (tabButton) {
      const editor = tabButton.closest("#av-profile-editor");
      editor?.querySelectorAll("[data-editor-tab]").forEach(button => {
        const active = button === tabButton;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-selected", String(active));
      });
      editor?.querySelectorAll("[data-editor-panel]").forEach(panel => {
        panel.hidden = panel.dataset.editorPanel !== tabButton.dataset.editorTab;
      });
      return;
    }
    const pinToggle = event.target.closest("[data-pin-toggle]");
    if (pinToggle) {
      const key = pinToggle.dataset.pinToggle;
      const current = Array.isArray(window.AVSync?.profile?.preferences?.top4) ? [...window.AVSync.profile.preferences.top4] : (() => { try { return JSON.parse(localStorage.getItem("animeverse-top4") || "[]"); } catch { return []; } })();
      const next = current.includes(key) ? current.filter(item => item !== key) : current.length < 4 ? [...current, key] : null;
      if (!next) { window.toast?.("Your Top 4 is full. Unpin one title first."); return; }
      try { await persistTop4(next); window.render?.(); } catch (error) { window.toast?.(error.message || "Could not update your Top 4."); }
      return;
    }
    const pinMove = event.target.closest("[data-pin-move]");
    if (pinMove) {
      const current = Array.isArray(window.AVSync?.profile?.preferences?.top4) ? [...window.AVSync.profile.preferences.top4] : (() => { try { return JSON.parse(localStorage.getItem("animeverse-top4") || "[]"); } catch { return []; } })();
      const index = current.indexOf(pinMove.dataset.pinKey);
      const targetIndex = index + Number(pinMove.dataset.pinMove);
      if (index >= 0 && targetIndex >= 0 && targetIndex < current.length) {
        [current[index], current[targetIndex]] = [current[targetIndex], current[index]];
        try { await persistTop4(current); window.render?.(); } catch (error) { window.toast?.(error.message || "Could not reorder your Top 4."); }
      }
      return;
    }
    const bannerButton = event.target.closest("[data-banner-choice]");
    if (bannerButton) {
      const current = window.AVSync?.profile?.preferences || {};
      try { await window.AVSync.updateProfile({ preferences:{ ...current, banner_preset:bannerButton.dataset.bannerChoice } }); window.render?.(); }
      catch (error) { window.toast?.(error.message || "Could not update your banner."); }
      return;
    }
    if (event.target.closest("[data-action='toggle-public-profile']")) {
      const current = window.AVSync?.profile;
      if (!current || !window.AVSync?.state?.user) { window.toast?.("Sign in to change profile visibility."); return; }
      try { await window.AVSync.updateProfile({ is_public:current.is_public === false }); window.render?.(); window.toast?.(current.is_public === false ? "Your profile is public." : "Your profile is private."); }
      catch (error) { window.toast?.(error.message || "Could not update profile visibility."); }
      return;
    }
    if (event.target.closest("[data-action='share-profile']")) {
      const username = window.AVSync?.profile?.username;
      if (!username) { window.toast?.("Choose a username before sharing your profile."); return; }
      const link = location.origin + "/u/" + encodeURIComponent(username);
      try { await navigator.clipboard.writeText(link); window.toast?.("Profile link copied."); }
      catch { window.prompt("Copy your ANIMEVERSE profile link:", link); }
      return;
    }
    const statButton = event.target.closest("[data-profile-stat]");
    if (statButton) {
      const messages = { episodes:"Episodes watched from your saved titles.", hours:"Hours are calculated only where episode duration is available.", rating:"Average of your ratings for titles in your library.", streak:"Consecutive days with episode progress recorded on this device." };
      window.toast?.(messages[statButton.dataset.profileStat] || "Your profile stat.");
      return;
    }
    const editorToggle = event.target.closest("[data-action='toggle-profile-editor']");
    if (editorToggle) {
      const editor = document.querySelector("#av-profile-editor");
      if (editor) {
        const closing = !editor.hidden;
        if (closing && profileFormIsDirty(editor.querySelector("#av-profile-form")) && !window.confirm("You have unsaved profile changes. Close without saving?")) return;
        editor.hidden = closing;
        if (!closing) {
          const form = editor.querySelector("#av-profile-form");
          if (form) form.dataset.editorSnapshot = profileFormSnapshot(form);
          editor.querySelector('[data-glide-pill data-editor-tab="basics"]')?.click();
        }
        document.querySelectorAll("[data-action='toggle-profile-editor']").forEach(button => {
          button.setAttribute("aria-expanded", String(!editor.hidden));
          if (button.classList.contains("av-edit-jump")) button.innerHTML = editor.hidden ? "Edit profile <span>↗</span>" : "Close editor <span>×</span>";
        });
        if (!editor.hidden) editor.scrollIntoView({behavior:"smooth",block:"start"});
      }
      return;
    }
    if (event.target.closest("[data-action='remove-avatar']")) {
      const button = event.target.closest("[data-action='remove-avatar']");
      button.disabled = true;
      try { await window.AVSync.removeAvatar(); window.render?.(); window.toast?.("Profile photo removed."); }
      catch (error) { window.toast?.(error.message || "Could not remove your photo."); button.disabled = false; }
      return;
    }
    const presetButton = event.target.closest("[data-avatar-preset]");
    if (!presetButton || !presetButton.closest("#av-profile-form") || !window.AVSync) return;
    const current = window.AVSync.profile?.preferences || {};
    const message = document.querySelector("#av-profile-message");
    presetButton.disabled = true;
    try {
      await window.AVSync.updateProfile({ avatar_url:null, preferences:{ ...current, avatar_preset:presetButton.dataset.avatarPreset } });
      window.render?.();
    } catch (error) {
      if (message) message.textContent = error.message || "Could not update avatar.";
      presetButton.disabled = false;
    }
  });

  document.addEventListener("dragstart", event => {
    const item = event.target.closest("[data-pinned-key]");
    if (item && event.dataTransfer) event.dataTransfer.setData("text/plain", item.dataset.pinnedKey);
  });
  document.addEventListener("dragover", event => {
    if (event.target.closest("[data-pinned-key]")) event.preventDefault();
  });
  document.addEventListener("drop", async event => {
    const target = event.target.closest("[data-pinned-key]");
    if (!target || !event.dataTransfer) return;
    event.preventDefault();
    const draggedKey = event.dataTransfer.getData("text/plain");
    const targetKey = target.dataset.pinnedKey;
    const current = Array.isArray(window.AVSync?.profile?.preferences?.top4) ? [...window.AVSync.profile.preferences.top4] : (() => { try { return JSON.parse(localStorage.getItem("animeverse-top4") || "[]"); } catch { return []; } })();
    const from = current.indexOf(draggedKey), to = current.indexOf(targetKey);
    if (from < 0 || to < 0 || from === to) return;
    current.splice(to, 0, current.splice(from, 1)[0]);
    try { await persistTop4(current); window.render?.(); } catch (error) { window.toast?.(error.message || "Could not reorder your Top 4."); }
  });

  const profileFormSnapshot = form => {
    if (!form) return "";
    return JSON.stringify(Array.from(new FormData(form).entries()).map(([key,value]) => [key, value instanceof File ? value.name : value]));
  };
  const profileFormIsDirty = form => !!form && profileFormSnapshot(form) !== (form.dataset.editorSnapshot || profileFormSnapshot(form));
  const updateProfileLivePreview = () => {
    const form = document.querySelector("#av-profile-form");
    if (!form) return;
    const name = form.elements.display_name?.value?.trim() || "Anime fan";
    const username = form.elements.username?.value?.trim();
    const nameNode = document.querySelector("#av-editor-preview-name");
    const handleNode = document.querySelector("#av-editor-preview-handle");
    if (nameNode) nameNode.textContent = name;
    if (handleNode) handleNode.textContent = username ? "@" + username : "Username not set";
  };
  document.addEventListener("input", event => {
    if (event.target.closest("#av-profile-form")) updateProfileLivePreview();
  });
  const updateTastePreview = () => {
    const form = document.querySelector("#av-profile-form");
    const summary = document.querySelector("#av-taste-summary");
    if (!form || !summary) return;
    const prefs = {
      format: form.querySelector('[name="pref_format"]:checked')?.value || "both",
      length: form.querySelector('[name="pref_length"]:checked')?.value || "medium",
      audio: form.querySelector('[name="pref_audio"]:checked')?.value || "sub",
      vibes: [...form.querySelectorAll('[name="vibe"]:checked')].map(input => input.value)
    };
    const genres = [...form.querySelectorAll('[name="genre"]:checked')].map(input => input.value);
    summary.textContent = tasteSummary(prefs, genres);
  };
  document.addEventListener("change", event => {
    if (event.target.closest("#av-profile-form")) updateTastePreview();
  });
  document.addEventListener("input", event => {
    if (event.target.closest("#av-profile-form")) updateTastePreview();
  });

  document.addEventListener("change", async event => {
    if (event.target.id !== "av-avatar-file") return;
    const file = event.target.files?.[0];
    if (!file || !window.AVSync) return;
    const message = document.querySelector("#av-profile-message");
    const uploadButton = document.querySelector("[data-progress-target=avatar]");
    window.AVMotion?.start(uploadButton);
    if (message) message.textContent = "Preparing your photo…";
    try {
      const cropped = await window.AVAvatarStudio.open(file);
      if (!cropped) { if (message) message.textContent = "Photo selection cancelled."; return; }
      if (message) message.textContent = "Uploading avatar…";
      await window.AVSync.uploadAvatar(cropped);
      window.AVMotion?.finish(uploadButton, true);
      if (message) message.textContent = "Avatar updated.";
      await new Promise(resolve => window.setTimeout(resolve, 320));
      window.render?.();
    } catch (error) {
      window.AVMotion?.finish(uploadButton, false);
      if (message) message.textContent = error.message || "Avatar upload failed.";
    }
  });

  document.addEventListener("error", event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || image.dataset.avatarFallback === "true") return;
    const host = image.closest("#top-avatar,.av-profile-avatar,.av-avatar-preview,.av-friend-avatar,.av-chat-avatar");
    if (!host) return;
    image.dataset.avatarFallback = "true";
    const imageName = String(image.alt || "").replace(/\\s+avatar$/i, "").trim();
    const hostName = String(host.getAttribute("aria-label") || "").trim();
    const isOwnAvatar = Boolean(image.closest("#top-avatar,.av-profile-avatar,.av-avatar-preview"));
    const name = imageName || hostName || (isOwnAvatar ? window.AVSync?.profile?.display_name : "") || "Anime fan";
    const fallback = document.createElement("span");
    fallback.className = "av-avatar-monogram";
    fallback.textContent = String(name).trim().charAt(0).toUpperCase() || "A";
    image.replaceWith(fallback);
  }, true);

  window.addEventListener("animeverse:cloud-ready", () => {
    if (document.querySelector("#current-section")?.textContent === "PROFILE") window.render?.();
  });
  window.AVProfileAvatar = () => {
    const profile = window.AVSync?.profile || {};
    const name = profile.display_name || localStorage.getItem("animeverse-name") || "Anime fan";
    const topAvatar = document.querySelector("#top-avatar");
    if (!topAvatar) return;
    if (profile.avatar_url) {
      topAvatar.innerHTML = '<img src="' + esc(profile.avatar_url) + '" alt="">';
      return;
    }
    const preset = avatarPresets.find(item => item.id === profile["preferences"]?.avatar_preset);
    if (preset) topAvatar.innerHTML = '<span class="top-avatar-preset" aria-label="' + esc(preset.label) + ' avatar">' + preset.svg + '</span>';
    else topAvatar.textContent = name.charAt(0).toUpperCase() || "A";
  };
  window.addEventListener("animeverse:profile", () => {
    const name = window.AVSync?.profile?.display_name || "Anime fan";
    const topName = document.querySelector("#top-name");
    if (topName) topName.textContent = name;
    window.AVProfileAvatar();
  });

  const publicPathParts = location.pathname.split("/").filter(Boolean);
  if (publicPathParts[0] === "u" && publicPathParts[1]) {
    const requestedUsername = decodeURIComponent(publicPathParts[1]);
    let publicData = null;
    let publicLoading = true;
    const publicProfileView = () => {
      if (publicLoading) return '<div class="av-public-profile-state">Loading profile…</div>';
      if (!publicData?.profile) return '<div class="av-public-profile-state"><h1>Profile unavailable</h1><p>This profile is private or does not exist.</p><a href="/">Back to ANIMEVERSE</a></div>';
      const profile = publicData.profile;
      const library = Array.isArray(publicData.library) ? publicData.library : [];
      const ratings = Array.isArray(publicData.ratings) ? publicData.ratings : [];
      const scoreEvolution = window.renderScoreEvolution?.(publicData.first_impressions || [], ratings, false) || "";
      const pins = [];
      const byKey = new Map(library.map(item => [item.media_type + ':' + item.media_id, item]));
      const pinned = pins.map(key => byKey.get(key)).filter(Boolean);
      const episodes = library.filter(item => String(item.media_type || item.type || "").toLowerCase() === "anime").reduce((sum,item) => sum + Number(item.progress || 0), 0);
      const scores = ratings.map(item => Number(item.score)).filter(score => score >= 1 && score <= 10);
      const average = scores.length ? (scores.reduce((sum,score) => sum + score,0) / scores.length).toFixed(1) : '—';
      const rank = episodes >= 100 ? 'Binge Warrior' : episodes >= 50 ? 'Episode Hunter' : episodes >= 10 ? 'Story Seeker' : 'Rising Otaku';
      const imageFor = item => item.cover_url || item.metadata?.images?.webp?.large_image_url || item.metadata?.images?.jpg?.large_image_url || '';
      const titleFor = item => item.title || item.metadata?.title_english || item.metadata?.title || 'Untitled';
      const cardFor = item => {
        const image = imageFor(item);
        return '<article class="av-public-title-card">' + (image ? '<img loading="lazy" src="' + esc(image) + '" alt="' + esc(titleFor(item)) + ' cover">' : '<div class="av-public-title-fallback">A</div>') + '<strong>' + esc(titleFor(item)) + '</strong><span>' + esc(item.status || 'In library') + '</span></article>';
      };
      const publicPrefs = profile.preferences && typeof profile.preferences === "object" ? profile.preferences : {};
      const publicAvatarPreset = avatarPresets.find(item => item.id === publicPrefs.avatar_preset);
      const avatar = profile.avatar_url ? '<img src="' + esc(profile.avatar_url) + '" alt="' + esc(profile.display_name) + ' avatar">' : publicAvatarPreset ? '<span class="av-avatar-emoji" aria-label="' + esc(publicAvatarPreset.label) + ' avatar">' + publicAvatarPreset.svg + '</span>' : esc((profile.display_name || 'A').charAt(0).toUpperCase());
      const publicBanner = ["crimson","midnight","nebula","obsidian","sakura-dusk","emerald"].includes(publicPrefs.banner_preset) ? publicPrefs.banner_preset : "crimson";
      const genres = Array.isArray(profile.favorite_genres) ? profile.favorite_genres : [];
      return '<div class="av-public-profile"><section class="av-profile-hero"><div class="av-profile-banner" data-banner-preset="' + esc(publicBanner) + '"><span class="av-banner-label">ANIMEVERSE COMMUNITY</span></div><div class="av-profile-identity"><div class="av-profile-avatar av-profile-avatar-large">' + avatar + '</div><div class="av-profile-identity-copy"><div class="av-profile-name-row"><div><h1>' + esc(profile.display_name || profile.username) + '</h1><p class="av-profile-handle">@' + esc(profile.username) + '</p></div><span class="av-rank-badge">✦ ' + rank + '</span></div><p class="av-profile-bio">' + esc(profile.bio || 'An ANIMEVERSE member.') + '</p></div><button type="button" class="av-share-profile" data-action="share-public-profile">Share profile</button></div><div class="av-profile-statbar"><div><strong>' + library.length + '</strong><span>COLLECTION</span></div><div><strong>' + episodes + '</strong><span>EPISODES</span></div><div><strong>' + average + '</strong><span>AVG RATING</span></div><div><strong>' + genres.length + '</strong><span>GENRES</span></div></div></section><section class="av-profile-panel av-top4-panel"><div class="av-profile-panel-head"><div><span class="av-panel-kicker">SIGNATURE PICKS</span><h2>Top 4</h2></div></div><div class="av-top4-grid">' + (pinned.length ? pinned.map(cardFor).join('') : '<p class="av-top4-empty">No pinned titles yet.</p>') + '</div></section><section class="av-profile-panel"><div class="av-profile-panel-head"><div><span class="av-panel-kicker">COLLECTION</span><h2>Anime & manga</h2></div></div><div class="av-public-library-grid">' + library.slice(0,24).map(cardFor).join('') + '</div></section>' + scoreEvolution + '<section class="av-profile-panel"><span class="av-panel-kicker">FAVORITE GENRES</span><div class="av-about-genres">' + genres.map(genre => '<span>' + esc(genre) + '</span>').join('') + '</div></section></div>';
    };
    window.profileView = publicProfileView;
    if (typeof state !== "undefined") state.route = "profile";
    const loadPublicProfile = async () => {
      if (!window.AVSync?.client) return;
      try {
        const { data, error } = await window.AVSync.client.rpc("get_public_profile_by_username", { p_username: requestedUsername });
        if (error) throw error;
        publicData = data;
        if (data?.profile && data.profile.is_public !== false) {
          const { data: prefsRow } = await window.AVSync.client.from("profiles").select("preferences").eq("username", requestedUsername).eq("is_public", true).maybeSingle();
          if (prefsRow?.preferences) publicData.profile.preferences = { avatar_preset:prefsRow.preferences.avatar_preset, banner_preset:prefsRow.preferences.banner_preset };
        }
      } catch (error) {
        console.warn("Public profile could not be loaded:", error.message);
        publicData = null;
      }
      publicLoading = false;
      window.render?.();
    };
    document.addEventListener("click", async event => {
      if (!event.target.closest("[data-action='share-public-profile']")) return;
      const link = location.origin + "/u/" + encodeURIComponent(requestedUsername);
      try { await navigator.clipboard.writeText(link); window.toast?.("Profile link copied."); }
      catch { window.prompt("Copy this profile link:", link); }
    });
    window.addEventListener("animeverse:cloud-ready", loadPublicProfile);
    loadPublicProfile();
    window.render?.();
  }
})();