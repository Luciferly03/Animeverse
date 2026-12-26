(() => {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const state = { center:null, profile:null, profileLoading:false, profileError:"", loading:false, error:"", busy:false, search:"", results:[], searching:false, referralOpen:false, tab:"friends", profileFilter:"all", confirmRemove:null };
  const sync = () => window.AVSync;
  const avatar = person => person?.avatar_url
    ? '<img src="' + esc(person.avatar_url) + '" alt="" loading="lazy">'
    : '<span>' + esc(String(person?.display_name || person?.username || "?").trim().charAt(0).toUpperCase()) + '</span>';
  const empty = (title,copy) => '<div class="av-friends-empty"><span>✦</span><strong>' + esc(title) + '</strong><p>' + esc(copy) + '</p></div>';
  const count = value => Array.isArray(value) ? value.length : 0;
  const presence = { own:null, channels:new Map(), online:new Set(), known:new Set(), timers:new Map() };
  const presenceFor = id => presence.online.has(String(id)) ? "online" : "offline";
  function paintPresence() {
    document.querySelectorAll(".av-friend-status[data-presence-id]").forEach(node => {
      const id = node.dataset.presenceId, known = presence.known.has(id), online = presence.online.has(id);
      node.classList.toggle("is-online", known && online);
      node.classList.toggle("is-offline", known && !online);
      node.classList.toggle("is-checking", !known);
      node.textContent = !known ? "CHECKING" : online ? "ONLINE" : "OFFLINE";
      node.setAttribute("aria-label", !known ? "Checking online status" : online ? "Online" : "Offline");
    });
    const onlineCount = document.querySelector("#av-online-count");
    if (onlineCount) onlineCount.textContent = String([...presence.online].filter(id => presence.known.has(id)).length);
  }
  function ensureOwnPresence() {
    const api = sync(), client = api?.client, user = api?.state?.user;
    if (!client || !user?.id || presence.own) return;
    const channel = client.channel("animeverse-presence:" + user.id, { config:{ presence:{ key:user.id } } });
    presence.own = channel;
    channel.subscribe(async status => {
      if (status !== "SUBSCRIBED") return;
      const profile = api.profile || {};
      const { error } = await channel.track({ user_id:user.id, username:String(profile.username || user.user_metadata?.username || "").slice(0,20), online:true });
      if (error) console.warn("ANIMEVERSE presence publish:", error.message);
    });
  }
  function watchFriendPresence(friends) {
    const api = sync(), client = api?.client, user = api?.state?.user;
    if (!client || !user?.id) return;
    ensureOwnPresence();
    const wanted = new Set((Array.isArray(friends) ? friends : []).map(person => String(person.id || "")).filter(id => id && id !== user.id));
    for (const [id, channel] of presence.channels) {
      if (wanted.has(id)) continue;
      client.removeChannel(channel); presence.channels.delete(id); presence.online.delete(id); presence.known.delete(id);
      clearTimeout(presence.timers.get(id)); presence.timers.delete(id);
    }
    wanted.forEach(id => {
      if (presence.channels.has(id)) return;
      const channel = client.channel("animeverse-presence:" + id, { config:{ presence:{ key:user.id } } });
      const timer=setTimeout(()=>{if(!presence.known.has(id)){presence.known.add(id);presence.online.delete(id);paintPresence();}},2500);
      presence.timers.set(id,timer);
      presence.channels.set(id, channel);
      const update = () => {
        const snapshot = channel.presenceState() || {};
        presence.known.add(id);
        clearTimeout(presence.timers.get(id)); presence.timers.delete(id);
        if (Object.keys(snapshot).length) presence.online.add(id); else presence.online.delete(id);
        paintPresence();
      };
      channel.on("presence", { event:"sync" }, update);
      channel.on("presence", { event:"join" }, update);
      channel.on("presence", { event:"leave" }, update);
      channel.subscribe(status => {
        if (status === "SUBSCRIBED") update();
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          clearTimeout(presence.timers.get(id)); presence.timers.delete(id);
          presence.known.add(id); presence.online.delete(id); paintPresence();
        }
      });
    });
    paintPresence();
  }
  function clearPresence() {
    const client = sync()?.client;
    if (client) {
      if (presence.own) client.removeChannel(presence.own);
      presence.channels.forEach(channel => client.removeChannel(channel));
    }
    presence.own = null; presence.channels.clear(); presence.online.clear(); presence.known.clear();
    presence.timers.forEach(timer=>clearTimeout(timer)); presence.timers.clear();
  }

  function searchResultsView(center) {
    return state.results.map(person => {
      const username = String(person.username || "").toLowerCase();
      const isFriend = (center.friends || []).some(item => String(item.username || "").toLowerCase() === username);
      const isPending = (center.outgoing || []).some(item => String(item.username || "").toLowerCase() === username);
      const requestedYou = (center.incoming || []).some(item => String(item.username || "").toLowerCase() === username);
      const label = isFriend ? "Connected" : isPending ? "Request sent" : requestedYou ? "Respond" : "Add friend";
      const stateLabel = isFriend ? "IN YOUR CIRCLE" : isPending ? "AWAITING REPLY" : requestedYou ? "REQUEST RECEIVED" : "PUBLIC MEMBER";
      const stateClass = isFriend || isPending || requestedYou ? "button-secondary" : "button-primary";
      const addAction = isFriend || isPending ? 'disabled' : requestedYou ? 'data-social-incoming="1"' : 'data-social-add="' + esc(person.username) + '"';
      return '<article class="av-social-user"><div class="av-friend-avatar">' + avatar(person) + '</div><div class="av-friend-copy"><strong>' + esc(person.display_name || person.username) + '</strong><span>@' + esc(person.username) + '</span></div><span class="av-social-user-state">' + stateLabel + '</span><div class="av-social-user-actions"><button type="button" class="button button-secondary" data-social-profile="' + esc(person.username) + '">View collection</button><button type="button" class="button ' + stateClass + '" ' + addAction + '>' + label + '</button></div></article>';
    }).join("");
  }

  function view() {
    if (!sync()?.state?.user) return '<section class="av-friends-page av-friends-guest"><header class="av-friends-hero"><div class="av-social-hero-copy"><span class="av-friends-kicker">THE ANIMEVERSE COMMUNITY</span><h1>Your people.<br><em>Your universe.</em></h1><p>Find fans who share your taste, build watchlists together, and keep every great story in the conversation.</p><div class="av-social-hero-meta"><span><i></i> YOUR COMMUNITY SPACE</span><span class="av-made-to-connect"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.1 7.9L22 12l-7.9 2.1L12 22l-2.1-7.9L2 12l7.9-2.1z"/></svg> MADE TO CONNECT</span></div></div><div class="av-friends-orbit" aria-hidden="true"><span>✦</span><i></i><b></b><small>AV / SOCIAL</small></div></header><section class="av-guest-social-preview"><div class="av-friends-section-head"><div><span class="av-friends-kicker">A BETTER WAY TO CONNECT</span><h2>Your anime circle starts here.</h2><p>Sign in to unlock the social side of your universe.</p></div></div><div class="av-guest-social-features"><article><span class="av-feature-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.1 7.9L22 12l-7.9 2.1L12 22l-2.1-7.9L2 12l7.9-2.1z"/></svg></span><strong>Friends’ Taste Match</strong><p>Discover how closely your anime taste aligns.</p></article><article><span class="av-feature-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18l-7-4-7 4z"/><path d="M8 8h8M8 12h8"/></svg></span><strong>Shared Watchlists</strong><p>Keep track of the stories your circle loves.</p></article><article><span class="av-feature-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></svg></span><strong>Direct Chat</strong><p>Talk titles, recommendations and reactions.</p></article></div><div class="av-friends-empty-actions"><button type="button" class="button button-primary" data-auth-open>Sign in or create account</button><button type="button" class="button button-secondary" data-route="discover">Explore anime first</button></div></section></section>';
    if (state.profileLoading) return '<section class="av-friends-page"><div class="av-friends-empty"><span class="av-search-spinner"></span><strong>Opening collection…</strong><p>Loading this member’s anime, manga, ratings and reviews.</p></div></section>';
    if (state.profileError) return '<section class="av-friends-page"><button type="button" class="av-friends-back" data-friend-back>← Back to Socials</button>' + empty("Could not open this collection", state.profileError) + '<button type="button" class="button button-primary" data-profile-retry>Try again</button></section>';
    if (state.profile) return profileView(state.profile);
    const center = state.center || { friends:[], incoming:[], outgoing:[] };
    if (state.loading && !state.center) return '<section class="av-friends-page av-friends-loading" aria-label="Loading friends"><div class="av-friends-section-head"><div><span class="av-friends-kicker">YOUR PEOPLE</span><h2>Gathering your circle…</h2><p>Getting your friends and invitations ready.</p></div></div><div class="av-friends-skeleton-grid">' + Array.from({length:4},()=>'<article class="av-friend-card av-friend-skeleton"><span></span><i></i><i></i><b></b></article>').join("") + '</div></section>';
    const incoming = center.incoming || [], outgoing = center.outgoing || [], friends = center.friends || [];
    // Referral identity always comes from the currently authenticated account's profile.
    const referralUsername = String(sync()?.profile?.username || sync()?.state?.user?.user_metadata?.username || "").trim().toLowerCase();
    const referralUrl = referralUsername ? location.origin + "/?ref=" + encodeURIComponent(referralUsername) : "";
    return '<div class="av-friends-page">' +
      '<header class="av-friends-hero"><div class="av-social-hero-copy"><span class="av-friends-kicker">THE ANIMEVERSE COMMUNITY</span><h1>Your people.<br><em>Your universe.</em></h1><p>Build your anime circle, trade recommendations, and explore the collections behind every rating.</p><div class="av-social-hero-meta"><span><i></i> YOUR COMMUNITY SPACE</span><span>✦ MADE TO CONNECT</span></div></div><div class="av-friends-orbit"><span>✦</span><i></i><b></b><small>AV / SOCIAL</small></div></header>' +
      '<section class="av-chat-launch-strip"><div><span class="av-friends-kicker">PRIVATE FRIEND MESSAGES</span><strong>Keep the conversation going.</strong><small>Chat privately with people in your circle.</small></div><button type="button" class="button button-primary" data-chat-center>Open messages ↗</button></section>' +
      '<section class="av-social-overview"><div class="av-social-overview-card"><span class="av-social-overview-icon">♧</span><div><strong>' + count(friends) + '</strong><span>YOUR CIRCLE</span><small class="av-social-online-count" aria-live="polite"><i></i><b id="av-online-count">0</b> ONLINE NOW</small></div></div><div class="av-social-overview-card"><span class="av-social-overview-icon">✉</span><div><strong>' + count(incoming) + '</strong><span>TO RESPOND</span></div></div><div class="av-social-overview-card"><span class="av-social-overview-icon">↗</span><div><strong>' + count(outgoing) + '</strong><span>REQUESTS SENT</span></div></div><div class="av-social-overview-note"><span>✦</span><div><strong>Anime is better together.</strong><small>Find fans who love the same stories you do.</small></div></div></section>' +
      '' +
      '<section class="av-social-discover"><div class="av-friends-section-head"><div><span class="av-friends-kicker">FIND YOUR PEOPLE</span><h2>Find your people</h2><p>Search by username to find and connect with anime fans.</p></div></div><label class="av-social-search"><span>⌕</span><input id="av-social-search-input" type="search" maxlength="20" placeholder="Search by username…" value="' + esc(state.search) + '" autocomplete="off"><button type="button" class="av-social-search-clear" data-social-clear aria-label="Clear search" hidden>×</button></label><div id="av-social-search-results" class="av-social-search-results">' + (state.searching ? '<p class="av-social-search-state">Searching…</p>' : state.results.length ? searchResultsView(center) : '<p class="av-social-search-state">Start typing a username to discover people.</p>') + '</div></section>' +
      '<section class="av-referral-panel"><div class="av-referral-copy"><span class="av-friends-kicker">BRING YOUR CREW</span><h2>Your personal invite link</h2><p>Every account gets its own invite link. Share it with friends so they can find ANIMEVERSE and your profile.</p><div class="av-referral-link-row"><input id="av-referral-link" readonly value="' + esc(referralUrl) + '" placeholder="Your invite link is being prepared"><button type="button" class="button button-primary" data-referral-copy ' + (referralUrl ? "" : "disabled") + '>Copy link</button><button type="button" class="button button-secondary" data-referral-share ' + (referralUrl ? "" : "disabled") + '>Share</button><button type="button" class="button button-secondary av-referral-message" data-referral-message ' + (referralUrl ? "" : "disabled") + '>Copy invite message</button></div></div><div class="av-referral-qr"><span>YOUR PERSONAL QR</span><button type="button" class="av-referral-qr-trigger" data-referral-qr-open ' + (referralUrl ? "" : "disabled") + '><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zm4 4h3v3h-3zm0-4h3"/></svg><span>Show my QR</span><b>↗</b></button></div></section>' +
      '<div class="av-friends-stats av-friends-tabs"><button type="button" data-friend-tab="friends" class="' + (state.tab === "friends" ? "active" : "") + '">Friends</button><button type="button" data-friend-tab="incoming" class="' + (state.tab === "incoming" ? "active" : "") + '">Invitations</button><button type="button" data-friend-tab="outgoing" class="' + (state.tab === "outgoing" ? "active" : "") + '">Sent</button><button type="button" class="button button-secondary" data-friend-refresh ' + (state.loading ? "disabled" : "") + '>↻ Refresh</button></div>' +
      (state.tab === "incoming" ? (incoming.length ? '<section class="av-friends-section"><div class="av-friends-section-head"><div><span class="av-friends-kicker">WAITING FOR YOU</span><h2>Friend invitations</h2></div><span class="av-friends-count">' + incoming.length + '</span></div><div class="av-friend-list">' + incoming.map(person => '<article class="av-friend-row"><div class="av-friend-avatar">' + avatar(person) + '</div><div class="av-friend-copy"><strong>' + esc(person.display_name || person.username) + '</strong><span>@' + esc(person.username) + '</span></div><div class="av-friend-actions"><button class="button button-primary" type="button" data-friend-accept="' + esc(person.id) + '">Accept</button><button class="button button-quiet" type="button" data-friend-decline="' + esc(person.id) + '">Decline</button></div></article>').join("") + '</div></section>' : empty("No incoming invitations","When someone sends you a friend request, it will appear here.")) : '') +
      (state.tab === "friends" ? '<section class="av-friends-section"><div class="av-friends-section-head"><div><span class="av-friends-kicker">YOUR PEOPLE</span><h2>Your friends</h2><p>Open a profile to browse their anime and manga collection.</p></div><span class="av-friends-count">' + friends.length + '</span></div>' +
      (friends.length ? '<div class="av-friends-grid">' + friends.map(person => '<article class="av-friend-card"><div class="av-friend-card-top"><div class="av-friend-avatar">' + avatar(person) + '</div><span class="av-friend-status is-checking" data-presence-id="' + esc(person.id) + '" aria-label="Checking online status">CHECKING</span></div><h3>' + esc(person.display_name || person.username) + '</h3><p>@' + esc(person.username) + '</p><div class="av-friend-card-actions"><button type="button" class="button button-primary" data-chat-open="' + esc(person.id) + '">Message</button><button type="button" class="button button-secondary" data-friend-profile="' + esc(person.username) + '">Taste Match ↗</button><details class="av-friend-more"><summary aria-label="More actions" title="More actions">•••</summary><button type="button" class="av-friend-remove" data-friend-remove="' + esc(person.id) + '">Remove friend</button></details></div></article>').join("") + '</div>' : empty("Your circle starts here","Search for a friend above and send your first invitation.") + '<button type="button" class="button button-secondary av-empty-find" data-friend-find>Find people ↑</button>') + '</section>' : '') +
      (state.tab === "outgoing" ? (outgoing.length ? '<section class="av-friends-section av-friends-outgoing"><div class="av-friends-section-head"><div><span class="av-friends-kicker">ON THEIR RADAR</span><h2>Sent invitations</h2></div><span class="av-friends-count">' + outgoing.length + '</span></div><div class="av-friend-list">' + outgoing.map(person => '<article class="av-friend-row"><div class="av-friend-avatar">' + avatar(person) + '</div><div class="av-friend-copy"><strong>' + esc(person.display_name || person.username) + '</strong><span>@' + esc(person.username) + '</span></div><span class="av-friend-pending">Waiting for response</span></article>').join("") + '</div></section>' : empty("No sent invitations","Friend requests you send will appear here.")) : '') +
      (state.confirmRemove ? '<div class="av-chat-confirm-backdrop" data-friend-remove-backdrop><section class="av-chat-confirm" role="alertdialog" aria-modal="true" aria-labelledby="av-friend-remove-title"><span class="av-chat-confirm-icon">!</span><h3 id="av-friend-remove-title">Remove this friend?</h3><p>They will no longer be able to view your friends-only collection.</p><div><button type="button" data-friend-remove-cancel>Cancel</button><button type="button" data-friend-remove-confirm>Remove friend</button></div></section></div>' : '') + '</div>';
  }

  function profileView(data) {
    const p = data.profile || {};
    const library = data.library || [];
    const ratings = new Map((data.ratings || []).map(row => [row.media_type + ":" + row.media_id, Number(row.score)]));
    const reviews = data.reviews || [];
    const filteredLibrary = state.profileFilter === "all" ? library : library.filter(item => String(item.media_type || "anime").toLowerCase() === state.profileFilter);
    const avg = library.map(item => Number(item.score ?? ratings.get(item.media_type + ":" + item.media_id) ?? 0)).filter(score => score > 0);
    const average = avg.length ? (avg.reduce((a,b)=>a+b,0)/avg.length).toFixed(1) : "—";
    const ownTaste = window.AVApp?.getTasteData?.() || window.AVSync?.getTasteData?.() || {};
    const ownLibrary = Array.isArray(ownTaste.library) ? ownTaste.library : (window.AVApp?.getLibraryItems?.() || []);
    const ownRatings = ownTaste.ratings && typeof ownTaste.ratings === "object" ? ownTaste.ratings : {};
    const normalizeType = value => /manga|manhwa|manhua|light novel|novel|one.?shot/i.test(String(value || "")) ? "manga" : "anime";
    const ownMap = new Map(ownLibrary.map(item => {
      const type = normalizeType(item.media_type || item.mediaType || item.type);
      const id = String(item.media_id ?? item.mal_id ?? item.id ?? "");
      return [type + ":" + id, { title:item.title || item.title_english || "Untitled", score:Number(item.score ?? item.libraryEntry?.score ?? ownRatings[type + ":" + id] ?? 0) }];
    }).filter(([key]) => !key.endsWith(":")));
    const friendMap = new Map(library.map(item => {
      const type = normalizeType(item.media_type);
      const id = String(item.media_id ?? "");
      const score = Number(item.score ?? ratings.get(type + ":" + id) ?? 0);
      return [type + ":" + id, { title:item.title || "Untitled", score }];
    }).filter(([key]) => !key.endsWith(":")));
    const shared = [...ownMap.entries()].filter(([key]) => friendMap.has(key)).map(([key, mine]) => ({ key, title:friendMap.get(key).title || mine.title, mine:mine.score, theirs:friendMap.get(key).score }));
    const unionSize = new Set([...ownMap.keys(), ...friendMap.keys()]).size;
    const overlap = unionSize ? shared.length / unionSize * 100 : 0;
    const ratedPairs = shared.filter(item => item.mine > 0 && item.theirs > 0);
    const ratingAgreement = ratedPairs.length ? 100 - ratedPairs.reduce((sum,item) => sum + Math.min(10,Math.abs(item.mine-item.theirs)),0) / ratedPairs.length * 10 : 50;
    const tasteScore = Math.round(overlap * .7 + ratingAgreement * .3);
    const sharedPreview = shared.slice(0,3).map(item => '<li><span>' + esc(item.title) + '</span><small>' + (item.mine ? 'You ' + item.mine.toFixed(1) : 'You unrated') + ' · ' + (item.theirs ? 'Them ' + item.theirs.toFixed(1) : 'Them unrated') + '</small></li>').join("");
    const tasteMatch = '<section class="av-taste-match"><div class="av-taste-match-head"><div><span class="av-friends-kicker">YOUR SHARED UNIVERSE</span><h2>Taste Match</h2><p>Based on titles in both public libraries and how similarly you rate them.</p></div><strong class="av-taste-match-score">' + (shared.length >= 3 ? tasteScore + '%' : '—') + '</strong></div>' +
      (shared.length >= 3 ? '<p class="av-taste-match-note">' + shared.length + ' shared titles · ' + ratedPairs.length + ' rated by both</p>' : '<p class="av-taste-match-note">You share ' + shared.length + ' title' + (shared.length === 1 ? '' : 's') + '. Add at least 3 shared titles to calculate a useful match.</p>') +
      (sharedPreview ? '<ul>' + sharedPreview + '</ul>' : '<p class="av-taste-match-note">Your shared titles will appear here when both libraries have synced.</p>') + '</section>';
    const list = filteredLibrary.length ? '<div class="av-friend-library-grid">' + filteredLibrary.map(item => {
      const key = item.media_type + ":" + item.media_id;
      const score = item.score ?? ratings.get(key);
      const cover = item.cover_url || item.metadata?.images?.webp?.large_image_url || item.metadata?.images?.jpg?.large_image_url || "";
      const mediaType = String(item.media_type || "anime").toLowerCase() === "manga" ? "manga" : "anime";
      return '<article class="av-friend-title-card" data-profile-media="' + mediaType + '">' + (cover ? '<img src="' + esc(cover) + '" alt="' + esc(item.title) + ' cover" loading="lazy">' : '<div class="av-friend-title-placeholder">✦</div>') +
        '<div class="av-friend-title-info"><strong>' + esc(item.title) + '</strong><span>' + esc(String(item.status || "In library").replaceAll("_"," ")) + '</span>' +
        (score ? '<b>★ ' + Number(score).toFixed(1) + '/10</b>' : '<b class="av-friend-unrated">Not rated</b>') +
        '<button type="button" data-friend-rate="' + esc(item.media_id) + '" data-friend-type="' + esc(item.media_type) + '">Open & rate ↗</button></div></article>';
    }).join("") + '<p class="av-friend-filter-empty" hidden></p></div>' : empty("No titles shared yet","No titles are synced to this member’s cloud library yet. Ask them to open ANIMEVERSE while signed in and let Library sync finish.");
    const reviewList = reviews.slice(0,8).map(review => { const title = library.find(item => String(item.media_id) === String(review.media_id) && item.media_type === review.media_type)?.title || (String(review.media_type || "anime").toUpperCase() + " · " + review.media_id); return '<article class="av-friend-review"><div><strong>' + esc(title) + '</strong><b>★ ' + Number(review.score).toFixed(1) + '</b></div><p>' + esc(review.body) + '</p></article>'; }).join("");
    return '<div class="av-friends-page av-friend-profile-page"><button type="button" class="av-friends-back" data-friend-back>← Back to Socials</button><header class="av-friend-profile-hero"><div class="av-friend-profile-avatar">' + avatar(p) + '</div><div><span class="av-friends-kicker">ANIMEVERSE MEMBER</span><h1>' + esc(p.display_name || p.username) + '</h1><p>@' + esc(p.username) + '</p><div class="av-friend-bio">' + esc(p.bio || "No bio added yet.") + '</div></div></header>' +
      '<div class="av-friend-profile-stats"><div><strong>' + library.length + '</strong><span>COLLECTION</span></div><div><strong>' + library.filter(item => item.media_type === "anime").length + '</strong><span>ANIME</span></div><div><strong>' + library.filter(item => item.media_type === "manga").length + '</strong><span>MANGA</span></div><div><strong>' + avg.length + '</strong><span>RATED</span></div><div><strong>' + average + '</strong><span>AVG. SCORE</span></div></div>' +
      tasteMatch +
      '<section class="av-friends-section"><div class="av-friends-section-head av-social-collection-head"><div><span class="av-friends-kicker">THEIR COLLECTION</span><h2>Explore their universe</h2><p>Browse their anime and manga list. Open a title to leave your own rating.</p></div><div class="av-social-filter" role="group" aria-label="Filter collection"><button type="button" data-profile-filter="all" aria-pressed="' + (state.profileFilter === "all" ? "true" : "false") + '" class="' + (state.profileFilter === "all" ? "active" : "") + '">All <span>' + library.length + '</span></button><button type="button" data-profile-filter="anime" aria-pressed="' + (state.profileFilter === "anime" ? "true" : "false") + '" class="' + (state.profileFilter === "anime" ? "active" : "") + '">Anime</button><button type="button" data-profile-filter="manga" aria-pressed="' + (state.profileFilter === "manga" ? "true" : "false") + '" class="' + (state.profileFilter === "manga" ? "active" : "") + '">Manga</button></div></div>' + list + '</section>' +
      (reviewList ? '<section class="av-friends-section"><div class="av-friends-section-head"><div><span class="av-friends-kicker">THEIR THOUGHTS</span><h2>Recent reviews</h2></div></div><div class="av-friend-reviews">' + reviewList + '</div></section>' : '') +
      '</div>';
  }

  async function refresh() {
    if (!sync()?.state?.user) return;
    state.loading = true; state.error = "";
    if (!state.center && (window.AVApp?.getRoute?.() === "friends" || location.hash === "#friends")) window.AVApp?.render();
    try { const api = sync(); const loadCenter = api?.getFriendCenter || api?.getFriendsCenter || api?.getFriends; if (typeof loadCenter === "function") state.center = await loadCenter.call(api); else if (typeof api?.client?.rpc === "function") { const {data,error}=await api.client.rpc("animeverse_friend_center",{}); if(error) throw error; state.center=data || {friends:[],incoming:[],outgoing:[]}; } else throw new Error("Friends service is unavailable. Refresh ANIMEVERSE and try again."); }
    catch(error) { state.error = error.message || "Could not load your friends."; }
    finally { state.loading = false; }
    watchFriendPresence(state.center?.friends || []);
    if (window.AVApp?.getRoute?.() === "friends" || location.hash === "#friends") window.AVApp.render();
    paintPresence();
  }

  async function openProfile(username) {
    const requested = String(username || "").trim().replace(/^@/, "");
    if (!requested) return;
    state.profile = null;
    state.profileError = "";
    state.profileLoading = true;
    state.lastProfileUsername = requested;
    window.AVApp?.render();
    try {
      const api = sync();
      if (!api?.state?.user) throw new Error("Please sign in again to view community collections.");
      // Use the same public-member RPC used by /u/<username> as the primary source.
      // This avoids depending on the older friends-only profile RPC.
      let data = null;
      const publicResult = await api.client.rpc("get_public_profile_by_username", { p_username: requested });
      if (publicResult.error) throw publicResult.error;
      data = publicResult.data;
      if (Array.isArray(data)) data = data[0] || null;
      if (typeof data === "string") {
        try { data = JSON.parse(data); } catch { /* keep the server response for validation below */ }
      }
      if (!data?.profile) {
        // Compatibility fallback for installations that still expose the legacy RPC.
        const legacy = await api.client.rpc("animeverse_get_friend_profile", { p_username: requested });
        if (legacy.error) throw legacy.error;
        data = legacy.data;
        if (Array.isArray(data)) data = data[0] || null;
      }
      if (!data?.profile) throw new Error("The profile RPC returned no profile. Check that the public community SQL completed successfully.");
      state.profile = data;
    } catch(error) {
      state.profileError = error?.message || "Could not load this member’s collection.";
      window.AVApp?.toast(state.profileError);
    } finally {
      state.profileLoading = false;
      // Always refresh the view; route aliases and hash state can differ on mobile.
      window.AVApp?.render();
    }
  }

  async function act(button, task, success) {
    if (state.busy) return;
    state.busy = true; button.disabled = true;
    try { await task(); state.error = ""; if (success) window.AVApp?.toast(success); }
    catch(error) { state.error = error.message || "That action could not be completed."; window.AVApp?.toast(state.error); }
    finally { state.busy = false; await refresh(); }
  }

  document.addEventListener("submit", async event => {
    if (event.target.id !== "av-friend-invite-form") return;
    event.preventDefault();
    const input = event.target.elements.username;
    const button = event.target.querySelector('button[type="submit"]');
    await act(button, async () => {
      await sync().sendFriendRequest(input.value.trim());
      input.value = "";
    }, "Friend invitation sent.");
  });
  let searchTimer = null;
  document.addEventListener("input", event => {
    if (event.target.id !== "av-social-search-input") return;
    state.search = event.target.value.trim();
    clearTimeout(searchTimer);
    const clear=document.querySelector("[data-social-clear]"); if(clear) clear.hidden=!state.search;
    if (state.search.length < 2) { state.results=[]; state.searching=false; const host=document.querySelector("#av-social-search-results"); if(host) host.innerHTML='<p class="av-social-search-state">'+(state.search ? "Type at least 2 characters to search." : "Start typing a username to discover people.")+'</p>'; return; }
    state.searching=true;
    const host=document.querySelector("#av-social-search-results"); if(host) host.innerHTML='<p class="av-social-search-state"><span class="av-search-spinner"></span> Searching ANIMEVERSE…</p>';
    const query=state.search;
    searchTimer=setTimeout(async()=>{
      try { state.results=await sync().searchUsers(query); }
      catch(error) { state.results=[]; if(host) host.innerHTML='<p class="av-social-search-state">'+esc(error.message || "Search unavailable. Please try again.")+'</p>'; state.searching=false; return; }
      if(query!==state.search) return;
      state.searching=false;
      const current=document.querySelector("#av-social-search-results");
      const center=state.center || {friends:[],incoming:[],outgoing:[]};
      const html = searchResultsView(center);
      if(current) current.innerHTML=html || '<p class="av-social-search-state">No anime fans found matching “'+esc(query)+'”.</p>';
    },260);
  });
  function applyProfileFilter(next, root = document) {
    const filter = String(next || "all").toLowerCase();
    if (!["all", "anime", "manga"].includes(filter)) return;
    state.profileFilter = filter;
    root.querySelectorAll("[data-profile-filter]").forEach(button => {
      const active = button.dataset.profileFilter === filter;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const cards = [...root.querySelectorAll(".av-friend-title-card[data-profile-media]")];
    let visible = 0;
    cards.forEach(card => {
      const show = filter === "all" || card.dataset.profileMedia === filter;
      card.hidden = !show;
      if (show) visible++;
    });
    const emptyState = root.querySelector(".av-friend-filter-empty");
    if (emptyState) {
      emptyState.hidden = visible > 0;
      emptyState.textContent = visible ? "" : filter === "anime"
        ? "No anime titles in this collection yet."
        : filter === "manga"
          ? "No manga titles in this collection yet."
          : "No titles shared yet.";
    }
  }

  document.addEventListener("click", event => {
    const clicked = event.target instanceof Element ? event.target : event.target?.parentElement;
    const filter = clicked?.closest("[data-profile-filter]");
    if (filter) {
      event.preventDefault();
      event.stopImmediatePropagation();
      applyProfileFilter(filter.dataset.profileFilter);
      return;
    }
    const target = clicked?.closest("[data-social-profile], [data-friend-profile]");
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    state.profile = null;
    state.profileError = "";
    state.profileFilter = "all";
    void openProfile(target.dataset.socialProfile || target.dataset.friendProfile || "");
  }, true);
  document.addEventListener("click", event => {
    const clicked = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (!clicked) return;
    const removeBackdrop = clicked.closest("[data-friend-remove-backdrop]");
    if (removeBackdrop && (clicked === removeBackdrop || clicked.closest("[data-friend-remove-cancel]"))) {
      state.confirmRemove = null;
      window.AVApp?.render();
      return;
    }
    const removeConfirm = clicked.closest("[data-friend-remove-confirm]");
    if (removeConfirm) {
      const friendId = state.confirmRemove;
      if (!friendId) return;
      state.confirmRemove = null;
      window.AVApp?.render();
      void act(removeConfirm, () => sync().removeFriend(friendId), "Friend removed.");
      return;
    }
    if(event.target.closest("[data-social-incoming]")){state.tab="incoming";window.AVApp?.render();return;}
    if(event.target.closest("[data-social-clear]")){state.search="";state.results=[];const input=document.querySelector("#av-social-search-input");if(input){input.value="";input.focus();}const clear=document.querySelector("[data-social-clear]");if(clear)clear.hidden=true;const host=document.querySelector("#av-social-search-results");if(host)host.innerHTML='<p class="av-social-search-state">Start typing a username to discover people.</p>';return;}
    const add = event.target.closest("[data-social-add]");
    if (add) { void act(add,()=>sync().sendFriendRequest(add.dataset.socialAdd),"Friend invitation sent."); return; }
    if (event.target.closest("[data-referral-copy]")) { const input=document.querySelector("#av-referral-link"); if(!input) return; input.select(); const value=input.value; if(navigator.clipboard?.writeText) navigator.clipboard.writeText(value).then(()=>window.AVApp?.toast("Invite link copied."),()=>window.AVApp?.toast("Select and copy your invite link.")); else window.AVApp?.toast("Select and copy your invite link."); return; }
    if (event.target.closest("[data-referral-message]")) { const url=document.querySelector("#av-referral-link")?.value || ""; if(!url) return; const message="Hey! I’m building my anime world on ANIMEVERSE — a place to track anime and manga, discover new favorites, and connect with other fans. Join me here: "+url; if(navigator.clipboard?.writeText) navigator.clipboard.writeText(message).then(()=>window.AVApp?.toast("Invite message copied — share it with your friends!"),()=>window.AVApp?.toast("Could not copy the invite message. Try Copy link instead.")); else window.AVApp?.toast("Clipboard is unavailable on this browser."); return; }
    if (event.target.closest("[data-referral-qr-open]")) { const url=document.querySelector("#av-referral-link")?.value || ""; if(!url) return; const qr="https://api.qrserver.com/v1/create-qr-code/?size=720x720&margin=20&format=png&data="+encodeURIComponent(url); const modal=document.createElement("div"); modal.className="av-referral-qr-modal"; modal.setAttribute("role","dialog"); modal.setAttribute("aria-modal","true"); modal.setAttribute("aria-label","Your personal ANIMEVERSE QR code"); modal.innerHTML='<div class="av-referral-qr-dialog"><button type="button" class="av-referral-qr-close" data-referral-qr-close aria-label="Close QR code">×</button><span class="av-friends-kicker">YOUR PERSONAL INVITE</span><h2>Scan to join ANIMEVERSE</h2><p>This QR code contains your personal invite link.</p><img class="av-referral-qr-large" src="'+qr+'" alt="Your personal ANIMEVERSE referral QR code"><div class="av-referral-qr-actions"><button type="button" class="button button-primary" data-referral-qr-download>Download QR</button><button type="button" class="button button-secondary" data-referral-qr-share>Share link</button></div></div>'; document.body.appendChild(modal); modal.addEventListener("click",e=>{if(e.target===modal||e.target.closest("[data-referral-qr-close]")) modal.remove(); if(e.target.closest("[data-referral-qr-download]")){const button=e.target.closest("[data-referral-qr-download]");button.disabled=true;button.textContent="Preparing…";fetch(qr).then(response=>{if(!response.ok)throw new Error("QR download failed");return response.blob();}).then(blob=>{const objectUrl=URL.createObjectURL(blob);const link=document.createElement("a");link.href=objectUrl;link.download="animeverse-invite-qr.png";document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(objectUrl);}).catch(()=>{window.open(qr,"_blank","noopener");window.AVApp?.toast("QR opened in a new tab. Save it from your browser.");}).finally(()=>{button.disabled=false;button.textContent="Download QR";});} if(e.target.closest("[data-referral-qr-share]")){if(navigator.share) navigator.share({title:"Join me on ANIMEVERSE",text:"Scan my invite QR or use my personal link:",url}).catch(()=>{}); else if(navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(()=>window.AVApp?.toast("Invite link copied."));}}); return; }
    if (event.target.closest("[data-referral-share]")) { const url=document.querySelector("#av-referral-link")?.value || ""; if(navigator.share) navigator.share({title:"Join me on ANIMEVERSE",text:"Let's connect and share our anime & manga lists!",url}).catch(()=>{}); else {navigator.clipboard?.writeText(url).then(()=>window.AVApp?.toast("Invite link copied."));} return; }

    const tab = event.target.closest("[data-friend-tab]");
    if (tab) { state.tab = tab.dataset.friendTab; window.AVApp?.render(); return; }
    if (event.target.closest("[data-friend-find]")) { document.querySelector("#av-social-search-input")?.focus(); document.querySelector("#av-social-search-input")?.scrollIntoView({behavior:"smooth",block:"center"}); return; }
    const target = event.target.closest("[data-friend-refresh],[data-friend-accept],[data-friend-decline],[data-friend-remove],[data-friend-profile],[data-friend-back],[data-friend-rate]");
    if (!target) return;
    if (target.hasAttribute("data-friend-refresh")) { void refresh(); return; }
    if (target.dataset.friendAccept) { void act(target,()=>sync().respondFriendRequest(target.dataset.friendAccept,true),"Friend added to your circle."); return; }
    if (target.dataset.friendDecline) { void act(target,()=>sync().respondFriendRequest(target.dataset.friendDecline,false),"Invitation declined."); return; }
    if (target.dataset.friendRemove) { state.confirmRemove=target.dataset.friendRemove; window.AVApp?.render(); return; }
    if (target.dataset.friendProfile) { state.profile = null; state.profileError = ""; state.profileFilter = "all"; void openProfile(target.dataset.friendProfile); return; }
    if (target.hasAttribute("data-friend-back")) { state.profile = null; state.profileError = ""; state.profileLoading = false; state.profileFilter = "all"; window.AVApp?.render(); return; }
    if (target.hasAttribute("data-profile-retry")) { void openProfile(state.lastProfileUsername); return; }
    if (target.dataset.friendRate && window.AVApp?.openTitle) {
      window.AVApp.openTitle(target.dataset.friendRate,target.dataset.friendType || "anime");
    }
  });
  window.AVFriends = { view, refresh, openProfile, getFriends:() => state.center?.friends || [], presenceFor };
  window.addEventListener("animeverse:route", event => {
    if (event.detail === "friends") { state.profile = null; void refresh(); }
  });
  window.addEventListener("animeverse:cloud-ready", () => { ensureOwnPresence(); if (location.hash === "#friends") void refresh(); });
  window.addEventListener("animeverse:signed-out", clearPresence);
  window.addEventListener("beforeunload", clearPresence);
  if (location.hash === "#friends") { window.AVApp?.render(); void refresh(); }
})();