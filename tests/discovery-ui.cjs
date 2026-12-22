const assert = require("node:assert/strict");
const fs = require("node:fs");
const app = fs.readFileSync("app.js", "utf8");
const chat = fs.readFileSync("chat.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("styles.css", "utf8");
const pagesBuild = fs.readFileSync("scripts/build-pages.sh", "utf8");
const serviceWorker = fs.readFileSync("sw.js", "utf8");

assert.match(app, /function shuffleItems\\(items\\)/, "home picks are shuffled per visit");
assert.match(app, /state\\.homePicks = shuffleItems/, "home visit picks are refreshed after catalog load");
assert.match(app, /data-home-shuffle/, "home has a one-tap surprise-me control");
assert.match(app, /topMangaRated/, "manga leaderboard loads a dedicated top-rated source");
assert.match(app, /const visibleProviders = providerList/, "all streaming service logos are visible by default");
assert.match(app, /featuredIndex: Math\\.floor\\(Math\\.random\\(\\) \\* 18\\)/, "featured title starts at a random catalog position");
for (const service of ["Crunchyroll", "Netflix", "Prime Video", "Disney+", "YouTube", "Apple TV", "Hulu", "Max", "Tubi", "Paramount+"]) {
  assert.ok(app.includes('name:"' + service + '"'), "watch provider list includes " + service);
}
assert.ok(app.includes("profile: () => window.profileView?.() || profileView()"), "profile route uses the full profile module");
assert.match(app, /data-leaderboard-type="manga"/, "leaderboard has a manga category");
assert.match(chat, /data-chat-emoji/, "chat supports quick emoji insertion");
assert.match(chat, /data-chat-copy/, "chat supports copying a message");
assert.match(chat, /data-chat-unread/, "chat updates unread badges");
const moreStart = html.indexOf('id="mobile-more-menu"');
const navStart = html.indexOf('class="mobile-nav"');
const overflowMenu = html.slice(moreStart, navStart);
const mobileNav = html.slice(navStart);
assert.ok(!overflowMenu.includes('data-route="friends"'), "Socials is not duplicated in the overflow menu");
assert.ok(mobileNav.includes('data-route="friends"'), "Socials remains in the bottom navigation");
assert.ok(app.includes('["community", "leaderboards", "settings"]'), "Socials does not activate the overflow-menu button");
assert.ok(pagesBuild.includes("profile-showcase.js") && pagesBuild.includes("profile-showcase.css") && pagesBuild.includes("chat.js"), "Cloudflare Pages artifact includes profile showcase and chat runtime files");
assert.ok(serviceWorker.includes("/profile-showcase.js?v=20261222-profile-showcase-v1") && serviceWorker.includes("/profile-showcase.css?v=20261222-profile-showcase-v1"), "offline shell caches profile showcase assets");
assert.match(serviceWorker, /request\\.destination === "script" \\|\\| request\\.destination === "style"/, "JS and CSS use online-first revalidation");
assert.match(serviceWorker, /return \\(await caches\\.match\\(request\\)\\) \\|\\| Response\\.error\\(\\)/, "JS/CSS retain cached offline fallback");
assert.match(serviceWorker, /const CACHE_NAME = "animeverse-shell-v42"/, "service-worker cache version advances to activate the new strategy");
assert.match(css, /\\.leaderboard-summary/, "leaderboard has responsive summary styling");
assert.match(css, /\\.mobile-chat-unread/, "mobile unread badge is styled");
console.log("ANIMEVERSE discovery, profile, chat, mobile UI and cache strategy checks passed.");
