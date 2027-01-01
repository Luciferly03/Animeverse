const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.setContent("<!doctype html><html><head><style>.av-chat-confirm-backdrop{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}.av-chat-confirm{width:240px;min-height:160px}</style></head><body><main id=\"page-content\"></main></body></html>");
  await page.evaluate(() => {
    window.__friends = [{ id:"friend-1", username:"friend", display_name:"Friend", avatar_url:null }];
    window.__removedFriends = [];
    window.AVSync = {
      state: { user: { id:"user-1" } },
      profile: { username:"tester", preferences:{} },
      updateProfile: async changes => { window.AVSync.profile.preferences = { ...window.AVSync.profile.preferences, ...changes.preferences }; return window.AVSync.profile; },
      getFriendCenter: async () => ({ friends:window.__friends, incoming:[], outgoing:[] }),
      removeFriend: async id => {
        window.__removedFriends.push(id);
        window.__friends = window.__friends.filter(person => person.id !== id);
        return true;
      }
    };
    window.AVApp = {
      getRoute: () => "friends",
      toast: message => { window.__lastToast = message; },
      render: () => { document.querySelector("#page-content").innerHTML = window.AVFriends?.view() || ""; }
    };
  });
  await page.addScriptTag({ path: path.join(__dirname, "..", "friends.js") });
  await page.evaluate(() => window.AVFriends.refresh());
  assert.equal(await page.locator(".av-social-slim-header h1").textContent(), "Socials", "signed-in Socials uses the slim header");
  assert.equal(await page.locator(".av-referral-panel").count(), 0, "the separate invite panel is removed");
  await page.locator("[data-referral-qr-open]").click();
  await page.locator(".av-referral-qr-dialog").waitFor();
  assert.ok((await page.locator("#av-referral-link").inputValue()).endsWith("/?ref=tester"), "invite sheet includes the personal link");
  assert.equal(await page.locator(".av-referral-qr-large").count(), 1, "invite sheet combines the QR code and link");
  await page.locator("[data-referral-qr-close]").click();
  await page.locator(".av-referral-qr-modal").waitFor({ state:"detached" });
  await page.locator("[data-presence-toggle]").click();
  await page.waitForFunction(() => document.querySelector("[data-presence-toggle]")?.getAttribute("aria-pressed") === "false");
  assert.equal(await page.locator("[data-presence-toggle]").getAttribute("aria-pressed"), "false", "activity visibility can be disabled");
  assert.equal(await page.evaluate(() => window.AVSync.profile.preferences.show_activity), false, "activity visibility preference persists through AVSync");
  await page.locator("[data-presence-toggle]").click();
  await page.waitForFunction(() => document.querySelector("[data-presence-toggle]")?.getAttribute("aria-pressed") === "true");
  assert.equal(await page.locator("[data-presence-toggle]").getAttribute("aria-pressed"), "true", "activity visibility can be re-enabled");
  const openRemove = async () => {
    await page.locator(".av-friend-more summary").click();
    await page.locator('[data-friend-remove="friend-1"]').click();
    await page.locator('[data-friend-remove-backdrop]').waitFor();
  };
  await openRemove();
  await page.locator("[data-friend-remove-cancel]").click();
  await page.locator("[data-friend-remove-backdrop]").waitFor({ state:"detached" });
  assert.equal(await page.locator('[data-friend-remove="friend-1"]').count(), 1, "Cancel leaves the friend connected");

  await openRemove();
  await page.locator("[data-friend-remove-backdrop]").click({ position:{ x:8, y:8 } });
  await page.locator("[data-friend-remove-backdrop]").waitFor({ state:"detached" });
  assert.equal(await page.locator('[data-friend-remove="friend-1"]').count(), 1, "outside click closes the modal without removing the friend");

  await openRemove();
  await page.locator("[data-friend-remove-confirm]").click();
  await page.waitForFunction(() => window.__removedFriends.includes("friend-1"));
  await page.locator('[data-friend-remove-backdrop]').waitFor({ state:"detached" });
  assert.equal(await page.locator('[data-friend-remove="friend-1"]').count(), 0, "Confirm calls removeFriend and removes the friend card");
  assert.deepEqual(await page.evaluate(() => window.__removedFriends), ["friend-1"]);
  console.log("Friend removal modal: PASS (Cancel, outside click, Confirm).");
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
