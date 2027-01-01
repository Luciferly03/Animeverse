const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const chatSource = fs.readFileSync(path.join(__dirname, "..", "chat.js"), "utf8");
const styles = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
assert.match(chatSource, /event:"DELETE"/, "message DELETE events refresh the active conversation");
assert.match(chatSource, /state\.messages\.some\(message=>String\(message\.id\)===String\(deletedId\)\)/, "DELETE events match the old message primary key without requiring REPLICA IDENTITY FULL");
assert.doesNotMatch(chatSource, /\.on\("broadcast",\{event:"reaction"/, "unused reaction broadcast listener is removed");
assert.match(chatSource, /now-state\.typingLastSent>=800/, "typing broadcasts are throttled to 800ms");
assert.match(chatSource, /scrollHeight-previousThread\.scrollTop-previousThread\.clientHeight<120/, "chat polling preserves scroll when the reader is away from the bottom");
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent("<!doctype html><html><body></body></html>");
  await page.addStyleTag({ content: styles });
  await page.evaluate(() => {
    window.AVSync = {
      state: { user: { id: "user-1" } },
      client: {
        channel: () => ({ on() { return this; }, subscribe() { return this; } }),
        removeChannel: async () => "ok"
      }
    };
    window.AVApp = { toast: message => { window.__lastToast = message; } };
    window.__chatCalls = [];
    window.__chatFriend = {"friend_id":"friend-1","username":"friend","display_name":"Friend","avatar_url":null,"conversation_id":null,"last_message":"Hey","unread_count":2};
    window.AVFriends = { getFriends: () => [{id:"friend-1",username:"friend",display_name:"Friend"},{id:"friend-2",username:"goat",display_name:"Goat"}], presenceFor: () => "offline" };
    window.__chatMessages = [{"id":"message-1","sender_id":"friend-1","body":"<img src=x onerror=alert(1)> hello","created_at":"2026-12-22T08:55:30.169Z"}, ...Array.from({length:28},(_,i)=>({id:"older-"+i,sender_id:"friend-1",body:"Older message "+i+" — "+("reading history ".repeat(8)),created_at:new Date(Date.now()-i*60000).toISOString()}))];
    window.__chatPoll = null;
    window.setInterval = (callback, delay) => { if (delay === 12000) window.__chatPoll = callback; return 77; };
    window.clearInterval = () => {};
    window.AVSync.client.rpc = async (name, args = {}) => {
      window.__chatCalls.push({ name, args });
      let data;
      if (name === "animeverse_chat_inbox") data = [window.__chatFriend];
      else if (name === "animeverse_chat_get_or_create") data = args.p_friend_id === "friend-2" ? "conversation-2" : "conversation-1";
      else if (name === "animeverse_chat_messages") data = window.__chatMessages.slice();
      else if (name === "animeverse_chat_mark_read") data = true;
      else if (name === "animeverse_chat_send") {
        if (window.__failNextChatSend) { window.__failNextChatSend = false; return { data:null, error:{ message:"Temporary network failure" } }; }
        window.__chatSendCount = (window.__chatSendCount || 0) + 1;
        window.__chatMessages.push({ id: "message-" + (window.__chatSendCount + 1), sender_id: "user-1", body: args.p_body, created_at: new Date().toISOString() });
        data = window.__chatMessages[window.__chatMessages.length - 1];
      } else if (name === "animeverse_chat_report_message") data = "report-1";
      else if (name === "animeverse_chat_react_message") data = true;
      else if (name === "animeverse_chat_delete_message") { window.__chatMessages = window.__chatMessages.filter(message => message.id !== args.p_message_id); data = true; }
      else if (name === "animeverse_chat_block_user") data = true;
      else if (name === "animeverse_chat_blocked_users") data = [{ id: "friend-1", username: "friend", display_name: "Friend", avatar_url: null }];
      else if (name === "animeverse_chat_unblock_user") data = true;
      else throw new Error("Unexpected RPC: " + name);
      return { data, error: null };
    };
  });
  await page.addScriptTag({ path: path.join(__dirname, "..", "chat.js") });
  await page.evaluate(() => window.AVChat.openCenter());
  await page.locator('[data-chat-select="friend-1"]').waitFor();
  await page.locator('[data-chat-select="friend-2"]').waitFor();
  assert.equal(await page.locator(".av-chat-inbox-item").count(), 2, "Socials friends merge into inbox");
  assert.equal(await page.locator(".av-chat-unread").textContent(), "2", "inbox shows unread count");
  await page.locator('[data-chat-select="friend-1"]').click();
  await page.locator(".av-chat-thread-head").waitFor({ timeout: 5000 }).catch(async () => {
    const debug = await page.evaluate(() => ({
      calls: window.__chatCalls,
      error: document.querySelector(".av-chat-error")?.textContent || "",
      text: document.querySelector("#av-chat-root")?.innerText || ""
    }));
    throw new Error("Conversation did not open: " + JSON.stringify(debug));
  });
  const mobileLayout = await page.evaluate(() => {
    const backdrop=document.querySelector(".av-chat-backdrop"), win=document.querySelector(".av-chat-window"), composer=document.querySelector(".av-chat-compose");
    return { viewport:window.innerHeight, backdrop:backdrop?.getBoundingClientRect().height, window:win?.getBoundingClientRect().height, composerBottom:composer?.getBoundingClientRect().bottom, safeArea:getComputedStyle(composer).paddingBottom };
  });
  assert.ok(Math.abs(mobileLayout.window-mobileLayout.viewport)<=2, "mobile chat fills the 390×844 dynamic viewport");
  assert.ok(mobileLayout.composerBottom<=mobileLayout.viewport+2, "composer remains within the mobile viewport");
  assert.match(styles, /env\(safe-area-inset-bottom,0px\)/, "composer includes the iOS safe-area inset");
  await page.locator(".av-chat-message").first().waitFor();
  const thread = page.locator(".av-chat-thread");
  await thread.evaluate(node => { node.scrollTop = Math.min(120, node.scrollHeight - node.clientHeight); });
  const savedScrollTop = await thread.evaluate(node => node.scrollTop);
  const messagesBeforePoll = await page.evaluate(() => window.__chatCalls.filter(call => call.name === "animeverse_chat_messages").length);
  await page.evaluate(() => window.__chatPoll?.());
  await page.waitForFunction(before => window.__chatCalls.filter(call => call.name === "animeverse_chat_messages").length > before, messagesBeforePoll);
  await page.waitForTimeout(100);
  const restoredScrollTop = await thread.evaluate(node => node.scrollTop);
  assert.ok(Math.abs(restoredScrollTop - savedScrollTop) <= 2, "polling preserves the reader's scroll position away from the bottom");
  const draftField=page.locator("#av-chat-compose textarea");
  await draftField.fill("Draft must survive live refresh");
  await draftField.focus();
  await draftField.evaluate(node => { window.__composerNode = node; });
  await page.evaluate(() => window.__chatPoll?.());
  await page.waitForTimeout(100);
  assert.equal(await draftField.inputValue(), "Draft must survive live refresh", "incoming polling preserves the unsent draft");
  assert.equal(await draftField.evaluate(node => document.activeElement === node), true, "incoming polling does not steal composer focus");
  assert.equal(await draftField.evaluate(node => node === window.__composerNode), true, "live updates retain the same textarea DOM node");
  assert.ok(await page.locator(".av-chat-day-divider").count() > 0, "messages have Today/Yesterday date dividers");
  assert.ok(await page.locator(".av-chat-message.is-grouped").count() > 0, "consecutive messages from the same sender are visually grouped");
  assert.equal(await page.locator(".av-chat-message img").count(), 0, "message content is escaped, not rendered as HTML");
  assert.match(await page.locator(".av-chat-message p").first().textContent(), /<img/);
  await draftField.fill("This message should retry");
  await page.evaluate(() => { window.__failNextChatSend = true; });
  await page.locator("#av-chat-compose").evaluate(form => form.requestSubmit());
  await page.locator('[data-chat-retry]').waitFor();
  assert.ok(await page.locator(".av-chat-send-failed").isVisible(), "failed optimistic send remains visible with retry");
  await page.locator('[data-chat-retry]').click();
  await page.locator('[data-chat-message="message-2"]').waitFor();
  await page.locator(".av-chat-send-state").waitFor({ state:"detached" });
  assert.ok(await page.evaluate(() => window.__chatCalls.filter(call => call.name === "animeverse_chat_send").length >= 2), "retry resubmits the original message body");
  await draftField.fill("Hello from the browser test");
  await page.locator("#av-chat-compose").evaluate(form => form.requestSubmit());
  await page.getByText("Hello from the browser test").waitFor();
  assert.ok(await page.evaluate(() => window.__chatCalls.some(call => call.name === "animeverse_chat_send")), "send RPC called");
  await page.locator('[data-chat-message="message-2"] [data-chat-actions-toggle]').click();
  await page.locator('[data-chat-message="message-2"] [data-chat-react="🔥"]').click();
  await page.waitForFunction(() => window.__chatCalls.some(call => call.name === "animeverse_chat_react_message"));
  await page.locator('[data-chat-message="message-2"] [data-chat-actions-toggle]').click();
  await page.locator('[data-chat-message="message-2"] [data-chat-delete]').click();
  await page.locator('[data-chat-delete-confirm]').click();
  await page.waitForFunction(() => window.__chatCalls.some(call => call.name === "animeverse_chat_delete_message"));
  await page.locator('[data-chat-message="message-1"] [data-chat-actions-toggle]').click();
  await page.locator('[data-chat-report="message-1"]').click();
  await page.locator("[data-chat-report-form]").waitFor();
  await page.locator("[data-chat-report-cancel]").click();
  await page.locator("[data-chat-report-form]").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => window.__chatCalls.some(call => call.name === "animeverse_chat_report_message")), false, "Cancel closes report without submitting");
  await page.locator('[data-chat-message="message-1"] [data-chat-actions-toggle]').click();
  await page.locator('[data-chat-report="message-1"]').click();
  await page.locator("[data-chat-report-form]").waitFor();
  await page.locator('[data-chat-report-form] select[name="reason"]').selectOption("harassment");
  await page.locator('[data-chat-report-form] textarea[name="details"]').fill("Context");
  await page.locator("[data-chat-report-form]").evaluate(form => form.requestSubmit());
  await page.waitForFunction(() => window.__chatCalls.some(call => call.name === "animeverse_chat_report_message"));
  await page.locator('[data-chat-block="friend-1"]').click();
  await page.locator('[data-chat-block-confirm]').click();
  await page.waitForFunction(() => window.__chatCalls.some(call => call.name === "animeverse_chat_block_user"));
  await page.locator('[data-chat-unblock="friend-1"]').waitFor();
  await page.locator('[data-chat-unblock="friend-1"]').click();
  await page.waitForFunction(() => window.__chatCalls.some(call => call.name === "animeverse_chat_unblock_user"));
  await page.evaluate(() => window.AVChat.close());
  await page.evaluate(() => window.AVChat.open("friend-2"));
  await page.locator(".av-chat-thread-head").waitFor();
  assert.equal(await page.locator(".av-chat-thread-head strong").textContent(), "Goat", "selected Socials friend opens directly");
  console.log("PASS: friend sync, direct open, inbox, unread count, escaped messages, send, report, block, and unblock.");
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
