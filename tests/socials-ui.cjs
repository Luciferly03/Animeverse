const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless:true });
  const page = await browser.newPage({ viewport:{ width:390,height:844 } });
  await page.goto("http://127.0.0.1:4173/");
  await page.evaluate(() => {
    window.__friends = [{id:"friend-1",username:"friend",display_name:"Friend",avatar_url:null}];
    window.__incoming = [{id:"request-1",username:"incoming",display_name:"Incoming Fan",avatar_url:null}];
    window.__outgoing = [];
    window.__friendCalls = [];
    window.AVSync = {
      state:{user:{id:"user-1"}}, profile:{username:"tester"},
      client:{
        channel:topic=>({on(){return this;},subscribe(callback){callback?.("SUBSCRIBED");return this;},track:async()=>({error:null}),presenceState:()=>({})}),
        removeChannel:async()=>"ok"
      },
      getFriendCenter:async()=>({friends:window.__friends,incoming:window.__incoming,outgoing:window.__outgoing}),
      searchUsers:async query=>[{id:"new-1",username:"animefan",display_name:"Anime Fan",avatar_url:null}],
      sendFriendRequest:async username=>{window.__friendCalls.push(["send",username]);window.__outgoing.push({id:"out-1",username,display_name:"Anime Fan"});},
      respondFriendRequest:async(id,accept)=>{window.__friendCalls.push(["respond",id,accept]);window.__incoming=window.__incoming.filter(row=>row.id!==id);if(accept)window.__friends.push({id:"friend-2",username:"incoming",display_name:"Incoming Fan"});},
      removeFriend:async id=>{window.__friends=window.__friends.filter(row=>row.id!==id);}
    };
    window.AVApp={
      getRoute:()=>"friends",
      toast:message=>{window.__lastToast=message;},
      render:()=>{document.querySelector("#page-content").innerHTML=window.AVFriends?.view()||"";}
    };
  });
  await page.addScriptTag({path:path.join(__dirname,"..","friends.js")});
  await page.evaluate(()=>window.AVFriends.refresh());
  assert.equal(await page.locator("#av-online-count").textContent(),"0","online count starts at zero when presence is confirmed empty");
  assert.equal(await page.locator(".av-friend-status").textContent(),"OFFLINE","offline is shown only after a successful presence sync");
  await page.locator("#av-social-search-input").fill("animefan");
  await page.locator('[data-social-add="animefan"]').waitFor();
  await page.locator('[data-social-add="animefan"]').click();
  await page.waitForFunction(()=>window.__friendCalls.some(call=>call[0]==="send"));
  assert.equal(await page.locator("[data-friend-tab=\"outgoing\"]").count(),1,"sent invitation tab is available");
  await page.locator('[data-friend-tab="outgoing"]').click();
  await page.getByText("Waiting for response").waitFor();
  await page.locator('[data-friend-tab="incoming"]').click();
  await page.locator('[data-friend-accept="request-1"]').click();
  await page.waitForFunction(()=>window.__friendCalls.some(call=>call[0]==="respond"&&call[2]===true));
  await page.locator('[data-friend-tab="friends"]').click();
  await page.getByText("Incoming Fan").waitFor();
  await page.locator("[data-referral-qr-open]").click();
  await page.locator(".av-referral-qr-modal").waitFor();
  assert.match(await page.locator(".av-referral-qr-dialog h2").textContent(),/Scan to join/,"personal invite QR opens on demand");
  await page.locator("[data-referral-qr-close]").click();
  await page.locator(".av-referral-qr-modal").waitFor({state:"detached"});
  console.log("PASS: Socials discovery, friend requests, online count, confirmed offline state and invite QR.");
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
