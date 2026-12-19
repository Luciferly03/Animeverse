(() => {
  const genres = ["Action","Adventure","Comedy","Drama","Fantasy","Mystery","Romance","Sci-Fi","Slice of Life","Sports","Supernatural","Thriller"];
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const originalSave = window.saveStorage;
  if (typeof originalSave === "function") {
    window.saveStorage = function(key, value) {
      const result = originalSave.apply(this, arguments);
      if (["animeverse-library","animeverse-ratings","animeverse-reviews"].includes(key)) {
        window.dispatchEvent(new Event("animeverse:local-change"));
      }
      return result;
    };
  }

  window.profileView = function() {
    const profile = window.AVSync?.profile || {};
    const name = profile.display_name || localStorage.getItem("animeverse-name") || "Anime fan";
    let library = []; try { library = JSON.parse(localStorage.getItem("animeverse-library") || "[]"); } catch { library = []; }
    const watching = library.filter(item => item.libraryStatus === "watching").length;
    const avatar = profile.avatar_url
      ? '<img src="' + esc(profile.avatar_url) + '" alt="' + esc(name) + ' avatar">'
      : esc(name.charAt(0).toUpperCase() || "A");
    const selected = profile.favorite_genres || [];
    return '<div class="page-intro"><div><div class="eyebrow"><span class="eyebrow-dot"></span> YOUR SPACE IN THE VERSE</div><h1>Your profile.</h1><p>Your anime identity, collection, and favourite genres.</p></div><span class="av-cloud-label">CLOUD PROFILE</span></div>' +
      '<div class="profile-cover"></div><div class="profile-summary av-profile-summary"><div class="profile-avatar av-profile-avatar">' + avatar + '</div><div><h2>' + esc(name) + '</h2><p>' + (profile.username ? '@' + esc(profile.username) : 'Choose a username to complete your profile') + '</p><p class="av-profile-bio">' + esc(profile.bio || "Finding good stories, one episode at a time.") + '</p></div></div>' +
      '<div class="profile-stats"><div class="profile-stat"><strong>' + library.length + '</strong><span>In your library</span></div><div class="profile-stat"><strong>' + watching + '</strong><span>Currently watching</span></div><div class="profile-stat"><strong>' + selected.length + '</strong><span>Favorite genres</span></div></div>' +
      '<section class="av-profile-editor"><div class="section-heading"><div><h2>Edit your profile</h2><p>Changes are saved to your ANIMEVERSE account.</p></div></div>' +
      '<form id="av-profile-form" class="av-profile-form"><label>Display name<input name="display_name" maxlength="32" required value="' + esc(name) + '"></label><label>Username<input name="username" maxlength="20" pattern="[a-zA-Z0-9_]{3,20}" value="' + esc(profile.username || "") + '" placeholder="your_handle" required></label><label>Bio<textarea name="bio" maxlength="240" rows="3" placeholder="Tell the universe about your taste">' + esc(profile.bio || "") + '</textarea></label>' +
      '<fieldset><legend>Favourite genres</legend><div class="av-profile-genres">' + genres.map(g => '<label><input type="checkbox" name="genre" value="' + g + '"' + (selected.includes(g) ? ' checked' : '') + '><span>' + g + '</span></label>').join("") + '</div></fieldset>' +
      '<div class="av-profile-actions"><label class="av-upload-label">Change avatar<input id="av-avatar-file" type="file" accept="image/png,image/jpeg,image/webp"></label><button class="button button-primary button-small" type="submit">Save profile</button></div><p class="av-profile-message" id="av-profile-message" aria-live="polite"></p></form></section>' +
      '<section class="section-block"><div class="section-heading"><div><h2>Your collection, at a glance</h2><p>Everything you’ve saved in one place.</p></div><button class="section-link" data-route="library">Open library →</button></div>' +
      (library.length ? '<div class="card-row">' + library.slice(0,6).map(item => window.card(item)).join("") + '</div>' : '<div class="inline-state">Your collection is waiting. <button data-route="discover">Explore anime</button></div>') + '</section>';
  };

  const baseRender = window.render;
  if (typeof baseRender === "function") {
    window.render = function() {
      const result = baseRender.apply(this, arguments);
      const name = window.AVSync?.profile?.display_name || localStorage.getItem("animeverse-name") || "Anime fan";
      const avatar = document.querySelector("#top-avatar");
      if (avatar) {
        if (window.AVSync?.profile?.avatar_url) avatar.innerHTML = '<img src="' + esc(window.AVSync.profile.avatar_url) + '" alt="">';
        else avatar.textContent = name.charAt(0).toUpperCase();
      }
      return result;
    };
  }

  document.addEventListener("submit", async event => {
    if (event.target.id !== "av-profile-form") return;
    event.preventDefault();
    const form = event.target, data = new FormData(form);
    const button = form.querySelector('button[type="submit"]');
    const message = form.querySelector("#av-profile-message");
    if (!window.AVSync) { message.textContent = "Profile service is unavailable. Refresh and try again."; return; }
    button.disabled = true; button.textContent = "Saving…"; message.textContent = "";
    try {
      await window.AVSync.updateProfile({
        display_name: data.get("display_name"),
        username: data.get("username"),
        bio: data.get("bio"),
        favorite_genres: data.getAll("genre")
      });
      message.textContent = "Profile saved to your account.";
      window.render?.();
      window.dispatchEvent(new Event("animeverse:profile-updated"));
    } catch (error) {
      message.textContent = error.message || "Could not save your profile.";
      button.disabled = false; button.textContent = "Save profile";
    }
  });

  document.addEventListener("change", async event => {
    if (event.target.id !== "av-avatar-file") return;
    const file = event.target.files?.[0];
    if (!file || !window.AVSync) return;
    const message = document.querySelector("#av-profile-message");
    if (message) message.textContent = "Uploading avatar…";
    try {
      await window.AVSync.uploadAvatar(file);
      if (message) message.textContent = "Avatar updated.";
      window.render?.();
    } catch (error) {
      if (message) message.textContent = error.message || "Avatar upload failed.";
    }
  });

  window.addEventListener("animeverse:cloud-ready", () => {
    if (document.querySelector("#current-section")?.textContent === "PROFILE") window.render?.();
  });
  window.addEventListener("animeverse:profile", () => {
    const name = window.AVSync?.profile?.display_name || "Anime fan";
    const topName = document.querySelector("#top-name");
    if (topName) topName.textContent = name;
    const topAvatar = document.querySelector("#top-avatar");
    if (topAvatar) {
      if (window.AVSync?.profile?.avatar_url) topAvatar.innerHTML = '<img src="' + esc(window.AVSync.profile.avatar_url) + '" alt="">';
      else topAvatar.textContent = name.charAt(0).toUpperCase();
    }
  });
})();