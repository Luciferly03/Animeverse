/**
 * ANIMEVERSE — Phase 1 Editorial Copy & Surface Polish
 * Upgrades repetitive LLM-style route headings/subcopy, fixes the signed-out
 * Library CTA, prevents signed-out Taste DNA signal leaks, and replaces the
 * Settings install badge with the official brand mark.
 */
(function () {
  "use strict";

  const HEADING_MAP = new Map([
    ["Find a story to love.", "Discover"],
    ["Find your next anime.", "Anime Catalog"],
    ["Find your next manga.", "Manga Catalog"],
    ["Your next favorite, found.", "For You"],
    ["Your collection starts with you.", "Your Library"],
    ["Every story has its place.", "Track every episode and chapter"],
    ["The highest-rated stories.", "Top Rated"],
    ["Make your fandom social.", "Socials"],
    ["Find your corner of the fandom.", "Socials"],
    ["Your story deserves a profile.", "Your Profile"],
    ["Make it feel like yours.", "Settings"],
  ]);

  const COPY_MAP = new Map([
    [
      "Current-season stories, not all-time classics.",
      "Most-watched anime airing this season.",
    ],
    [
      "Choose how ANIMEVERSE looks, moves and keeps your data.",
      "Customize theme, motion, catalog filters, and local backups.",
    ],
    [
      "See what fans rate highest, then find your next favorite.",
      "Highest-scoring anime and manga across the catalog.",
    ],
    [
      "Keep anime and manga progress together, from the first episode to the final chapter.",
      "Track anime episodes and manga chapters together in one synced shelf.",
    ],
    [
      "Find friends, swap watchlists and talk through every twist.",
      "Find friends by username, compare shelves, and message one-on-one.",
    ],
  ]);

  let applying = false;

  function applyPhase1Polish(root) {
    if (applying || !root) return;
    applying = true;
    try {
      // 1. Replace repetitive LLM headings with crisp editorial titles
      const headings = root.querySelectorAll("h1, h2");
      for (const el of headings) {
        const text = (el.textContent || "").trim();
        if (HEADING_MAP.has(text)) {
          el.textContent = HEADING_MAP.get(text);
        }
      }

      // 2. Replace generic subtitle copy
      const paragraphs = root.querySelectorAll(
        ".section-heading p, .page-intro p, .settings-hero-copy p, .av-library-guest-intro p, .av-social-guest-primary p"
      );
      for (const p of paragraphs) {
        const text = (p.textContent || "").trim();
        if (COPY_MAP.has(text)) {
          p.textContent = COPY_MAP.get(text);
        }
      }

      // 3. Fix signed-out /library CTA ("Open your library" while already on /library)
      const libCta = root.querySelector(".av-library-guest-intro button[data-auth-open]");
      if (libCta && (libCta.textContent || "").trim() === "Open your library") {
        libCta.textContent = "Sign in to start tracking";
      }

      const libGuestIntro = root.querySelector(".av-profile-guest > .av-library-guest-intro");
      if (libGuestIntro && !root.querySelector(".av-library-guest-hero")) {
        const hero = document.createElement("div");
        hero.className = "av-library-guest-hero";
        libGuestIntro.parentNode.insertBefore(hero, libGuestIntro);
        hero.appendChild(libGuestIntro);
        const importCard = document.createElement("aside");
        importCard.className = "av-library-import-card";
        importCard.setAttribute("aria-label", "Import from MyAnimeList");
        importCard.innerHTML =
          '<span class="av-preview-label">MIGRATE IN SECONDS</span>' +
          '<h2>Bring your list from MyAnimeList</h2>' +
          '<p>Preview an exported MAL XML watchlist now and merge your anime and manga progress without starting over.</p>' +
          '<button type="button" class="button button-secondary" data-action="import-mal-xml">Import MAL XML</button>' +
          '<small>Supports anime &amp; manga XML exports · Stays private until you sign in.</small>';
        hero.appendChild(importCard);
      }

      // 4. Upgrade Settings Install App badge to official brand mark
      const installArt = root.querySelector(".settings-install-art");
      if (installArt && !installArt.dataset.avBrandMark) {
        installArt.dataset.avBrandMark = "1";
        installArt.innerHTML = '<img src="/assets/animeverse-mark.svg" alt="" width="26" height="26">';
      }

      // 5. Prevent signed-out Taste DNA from showing stale local signals
      const isSignedOutGuest = Boolean(
        window.AVSync && window.AVSync.state && !window.AVSync.state.user
      );
      if (isSignedOutGuest) {
        const dnaCount = root.querySelector(".taste-dna-count");
        const dnaChips = root.querySelector(".taste-dna-chips");
        if (dnaCount && dnaCount.textContent !== "0 SIGNALS") {
          dnaCount.textContent = "0 SIGNALS";
        }
        if (dnaChips && dnaChips.querySelector(".taste-dna-chip")) {
          dnaChips.innerHTML =
            '<span class="taste-dna-empty">Sign in and rate or finish a few shows to build your Taste DNA.</span>';
        }
      }
    } finally {
      applying = false;
    }
  }

  function init() {
    const root = document.querySelector("#page-content");
    if (!root) return;
    applyPhase1Polish(root);
    const observer = new MutationObserver(() => applyPhase1Polish(root));
    observer.observe(root, { childList: true, subtree: true });
    window.addEventListener("animeverse:auth-resolved", () => applyPhase1Polish(root));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
