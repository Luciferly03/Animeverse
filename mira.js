(() => {
  const API = "https://api.tenrai.org/v1";
  const moods = {
    comfort: { label: "Something comforting", words: ["friendship","healing","kindness","daily life","warm","family","peace","gentle"], genres: ["Slice of Life","Comedy"] },
    mind: { label: "Make me think", words: ["mystery","psychological","mind game","strategy","intelligence","conspiracy","investigation"], genres: ["Mystery","Thriller"] },
    cry: { label: "I want an emotional story", words: ["emotional","loss","grief","farewell","memories","heart","regret","love"], genres: ["Drama","Romance"] },
    hype: { label: "Give me an adrenaline rush", words: ["battle","tournament","rival","fight","survival","adventure","war"], genres: ["Action","Adventure"] },
    wonder: { label: "Take me to another world", words: ["magic","fantasy","journey","world","myth","adventure","supernatural"], genres: ["Fantasy","Adventure"] },
    laugh: { label: "Make me laugh", words: ["comedy","humor","school","friends","funny","parody"], genres: ["Comedy"] },
    dark: { label: "Something dark and intense", words: ["dark","revenge","murder","fear","horror","death","crime","violence"], genres: ["Thriller","Horror","Mystery"] },
  };
  const $ = (selector, root = document) => root.querySelector(selector);
  const escape = value => String(value || "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const library = () => { try { return JSON.parse(localStorage.getItem("animeverse-library") || "[]"); } catch { return []; } };
  const title = item => item.title_english || item.title || "Untitled";
  const image = item => item.images?.webp?.large_image_url || item.images?.jpg?.large_image_url || item.images?.webp?.image_url || "";
  const genreNames = item => (item.genres || []).map(g => typeof g === "string" ? g : g.name || "");
  let opened = false, busy = false, greeted = false, lastMood = null;
  let chat = [];

  const style = document.createElement("style");
  style.textContent = `
  .mira-launcher{position:fixed;right:22px;bottom:24px;z-index:80;display:flex;align-items:center;gap:10px;padding:8px 13px 8px 8px;border:1px solid rgba(255,105,119,.32);border-radius:999px;color:#fff;background:rgba(20,16,23,.94);box-shadow:0 12px 38px #0008;cursor:pointer;backdrop-filter:blur(14px);transition:transform .2s,border-color .2s}
  .mira-launcher:hover{transform:translateY(-3px);border-color:#ff6875}.mira-launcher-label{font-size:12px;font-weight:700}.mira-launcher-label small{display:block;margin-top:2px;color:#aaa2b0;font-size:9px;font-weight:500}
  .mira-avatar{position:relative;display:grid;place-items:center;width:43px;height:43px;flex:0 0 43px;border:1px solid #ff687566;border-radius:50%;background:radial-gradient(circle at 50% 75%,#3b1823,#17121b 70%);box-shadow:0 0 22px #ff47572b;overflow:hidden}
  .mira-avatar:before{content:"";position:absolute;top:5px;width:29px;height:31px;border-radius:48% 48% 44% 44%;background:#17131d;box-shadow:-6px 0 0 -1px #17131d,6px 0 0 -1px #17131d}
  .mira-face{position:relative;z-index:1;margin-top:7px;width:22px;height:22px;border-radius:45% 45% 48% 48%;background:#f0c7c3}
  .mira-face:before{content:"";position:absolute;left:4px;top:9px;width:4px;height:5px;border-radius:50%;background:#b52e49;box-shadow:10px 0 #b52e49}
  .mira-face:after{content:"";position:absolute;left:9px;top:16px;width:4px;height:2px;border-bottom:1px solid #a65a69;border-radius:50%}
  .mira-bow{position:absolute;z-index:2;top:4px;right:6px;width:10px;height:8px;background:#ff5365;clip-path:polygon(0 0,50% 30%,100% 0,80% 100%,50% 65%,20% 100%)}
  .mira-panel{position:fixed;right:22px;bottom:82px;z-index:81;display:none;flex-direction:column;width:min(375px,calc(100vw - 28px));height:min(570px,calc(100dvh - 115px));overflow:hidden;border:1px solid #ffffff1b;border-radius:18px;background:#111017;box-shadow:0 25px 90px #000b;animation:mira-in .2s ease}
  .mira-panel.is-open{display:flex}@keyframes mira-in{from{opacity:0;transform:translateY(9px) scale(.98)}to{opacity:1;transform:none}}
  .mira-head{display:flex;align-items:center;gap:10px;padding:14px 15px;border-bottom:1px solid #ffffff12;background:radial-gradient(ellipse at 0 0,#ff47571c,transparent 65%),#15131b}
  .mira-head .mira-avatar{width:39px;height:39px;flex-basis:39px}.mira-head-copy{flex:1}.mira-head-copy strong{display:block;font-size:13px}.mira-head-copy span{display:block;margin-top:3px;color:#9b95a3;font-size:10px}.mira-status{display:inline-block;width:6px;height:6px;margin-right:5px;border-radius:50%;background:#7bd8a8}
  .mira-close{width:30px;height:30px;border:0;border-radius:8px;color:#aaa2b0;background:#ffffff0a;font-size:19px;cursor:pointer}
  .mira-messages{flex:1;overflow:auto;padding:15px;display:flex;flex-direction:column;gap:12px;scroll-behavior:smooth}
  .mira-message{max-width:88%;padding:11px 12px;border:1px solid #ffffff10;border-radius:13px;color:#e9e5ed;background:#1a1821;font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
  .mira-message.user{align-self:flex-end;border-color:#ff475733;background:#38202a}.mira-message.assistant{align-self:flex-start}.mira-message strong{color:#ff9aa3}
  .mira-quick{display:flex;gap:7px;flex-wrap:wrap;padding:0 13px 11px}.mira-chip{padding:8px 10px;border:1px solid #ffffff18;border-radius:999px;color:#d8d2df;background:#ffffff08;font-size:10px;cursor:pointer}.mira-chip:hover{border-color:#ff6875;color:#fff}
  .mira-form{display:flex;gap:8px;padding:11px 12px;border-top:1px solid #ffffff12;background:#15131b}.mira-form input{min-width:0;flex:1;padding:11px 12px;border:1px solid #ffffff16;border-radius:10px;outline:none;color:#fff;background:#0e0d13;font-size:12px}.mira-form input:focus{border-color:#ff6875}.mira-send{width:39px;border:0;border-radius:10px;color:#fff;background:#e94356;font-size:17px;cursor:pointer}.mira-send:disabled{opacity:.5}
  .mira-results{display:grid;gap:8px;margin-top:8px}.mira-result{display:flex;gap:9px;align-items:center;padding:7px;border:1px solid #ffffff12;border-radius:10px;background:#ffffff06;cursor:pointer;text-align:left;color:#fff}.mira-result img{width:43px;height:58px;object-fit:cover;border-radius:6px;background:#292431}.mira-result span{min-width:0}.mira-result strong{display:block;font-size:11px}.mira-result small{display:block;margin-top:4px;color:#aaa2b0;font-size:9px}
  .mira-note{padding:8px 14px;color:#77717e;font-size:9px;line-height:1.4;text-align:center}
  @media(max-width:600px){.mira-launcher{right:13px;bottom:83px}.mira-panel{right:10px;bottom:137px;width:calc(100vw - 20px);height:min(550px,calc(100dvh - 160px))}}
  @media(prefers-reduced-motion:reduce){.mira-panel{animation:none}.mira-launcher{transition:none}}
  `;
  document.head.appendChild(style);

  const launcher = document.querySelector("#mira-launcher") || document.createElement("button");
  launcher.className = "mira-launcher";
  launcher.type = "button";
  launcher.setAttribute("aria-label","Chat with Mira, your ANIMEVERSE companion");
  launcher.innerHTML = '<span class="mira-avatar"><i class="mira-face"></i><i class="mira-bow"></i></span><span class="mira-launcher-label">Mira <small>Your anime companion ✦</small></span>';
  const panel = document.createElement("section");
  panel.className = "mira-panel";
  panel.setAttribute("aria-label","Mira assistant");
  panel.innerHTML = '<header class="mira-head"><span class="mira-avatar"><i class="mira-face"></i><i class="mira-bow"></i></span><div class="mira-head-copy"><strong>Mira ✦</strong><span><i class="mira-status"></i>Here in your universe</span></div><button class="mira-close" type="button" aria-label="Close Mira">×</button></header><div class="mira-messages" aria-live="polite"></div><div class="mira-quick"><button class="mira-chip" data-mood="comfort">I need comfort</button><button class="mira-chip" data-mood="mind">Mind games</button><button class="mira-chip" data-mood="hype">Give me a rush</button><button class="mira-chip" data-mood="dark">Something dark</button><button class="mira-chip" data-mood="cry">Make me feel</button></div><form class="mira-form"><input name="message" maxlength="240" placeholder="Tell me what you're in the mood for…" autocomplete="off" aria-label="Message Mira"><button class="mira-send" type="submit" aria-label="Send message">➤</button></form><div class="mira-note">Mira preview · Recommendations use the ANIMEVERSE catalog. AI conversation is coming next.</div>';
  if (!launcher.isConnected) document.body.append(launcher);
  document.body.append(panel);

  const messages = $(".mira-messages", panel);
  function say(text, who = "assistant", extra = "") {
    const bubble = document.createElement("div");
    bubble.className = "mira-message " + who;
    bubble.textContent = text;
    messages.appendChild(bubble);
    if (extra) { const slot = document.createElement("div"); slot.className = "mira-results"; slot.innerHTML = extra; messages.appendChild(slot); }
    messages.scrollTop = messages.scrollHeight;
  }
  function welcome() {
    if (greeted) return;
    greeted = true;
    const name = localStorage.getItem("animeverse-name") || "friend";
    const route = location.hash.replace("#","").split("/")[0] || "home";
    const context = route === "library" ? "I see we're in your library. I can help you find your next story or revisit an unfinished one." : route === "discover" ? "Exploring, are we? Tell me the feeling you're looking for and I'll hunt down a story." : "I'm Mira! Your tiny guide around ANIMEVERSE. Tell me how you feel, or what kind of story your heart wants today.";
    say("Hiii, " + name + "! ✨ " + context);
  }
  function toggle(force) {
    opened = typeof force === "boolean" ? force : !opened;
    panel.classList.toggle("is-open",opened);
    launcher.setAttribute("aria-expanded",String(opened));
    if (opened) { welcome(); $(".mira-form input",panel).focus(); }
  }
  launcher.addEventListener("click",()=>toggle());
  $(".mira-close",panel).addEventListener("click",()=>toggle(false));
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&opened)toggle(false);});

  function cardMarkup(item, reason) {
    const poster = image(item);
    const id = item.mal_id || item.id;
    const type = ["Manga","Manhwa","Manhua","Light Novel","Novel","One-shot"].includes(item.type) ? "manga" : "anime";
    return '<button class="mira-result" type="button" data-open-type="'+type+'" data-open-id="'+escape(id)+'">'+(poster?'<img src="'+escape(poster)+'" alt="">':'<span class="mira-result-placeholder">✦</span>')+'<span><strong>'+escape(title(item))+'</strong><small>'+escape(reason || genreNames(item).slice(0,2).join(" · ") || item.type || "A story to discover")+'</small></span></button>';
  }
  async function recommend(key) {
    if (busy) return;
    const mood = moods[key];
    if (!mood) return;
    lastMood = key; busy = true;
    say(mood.label,"user");
    say("Ooh, I think I know the feeling. Give me a moment to look through the catalog…");
    $(".mira-send",panel).disabled = true;
    try {
      const [animeRes,mangaRes] = await Promise.all([
        fetch(API+"/top/anime?filter=bypopularity&limit=25").then(r=>{if(!r.ok)throw Error("catalog");return r.json();}),
        fetch(API+"/top/manga?filter=bypopularity&limit=18").then(r=>{if(!r.ok)throw Error("catalog");return r.json();})
      ]);
      const candidates = [...(animeRes.data||[]),...(mangaRes.data||[]).map(x=>({...x,type:x.type||"Manga"}))];
      const saved = new Set(library().map(x=>String(x.mal_id||x.id)));
      const scored = candidates.filter(x=>!saved.has(String(x.mal_id||x.id))).map(item=>{
        const text = (title(item)+" "+(item.synopsis||"")+" "+genreNames(item).join(" ")).toLowerCase();
        const hits = mood.words.filter(word=>text.includes(word)).length;
        const genreHits = genreNames(item).filter(g=>mood.genres.includes(g)).length;
        return {item,score:hits*2+genreHits+(Number(item.score)||0)/10};
      }).sort((a,b)=>b.score-a.score).slice(0,3);
      if (!scored.length) { say("My catalog connection is having a little nap. Try again in a moment?"); return; }
      say("Here are a few possibilities. These are mood-based matches from catalog descriptions, not a perfect reading of your taste yet. Which one catches your eye?","assistant",scored.map(x=>cardMarkup(x.item,mood.label)).join(""));
    } catch (error) {
      say("Ah, I couldn't reach the anime catalog just now. Your library is safe — let's try again when the connection returns.");
    } finally { busy=false; $(".mira-send",panel).disabled=false; }
  }
  function reply(message) {
    const text = message.toLowerCase();
    if (/library|unfinished|continue|watching/.test(text)) {
      const entries = library();
      const watching = entries.filter(x=>x.libraryStatus==="watching");
      if (!watching.length) { say("Your library doesn't show anything marked as currently watching yet. Add a title and update its progress, then I'll help you keep track!"); return; }
      say("I found these in your currently-watching shelf. Want to pick up where you left off?","assistant",watching.slice(0,3).map(x=>cardMarkup(x,"Progress: "+(x.episodesWatched||0)+" episodes")).join(""));
      return;
    }
    if (/recommend|suggest|something to watch|what should/.test(text)) { say("Tell me the feeling you're after. Cozy? Heartbreaking? Clever? Chaotic?"); return; }
    if (/hello|hi|hey|hii/.test(text)) { say("Hiiii! ✨ What kind of story are we searching for today?"); return; }
    if (/who are you|your name/.test(text)) { say("I'm Mira! Your little ANIMEVERSE guide. I help you explore, track stories and find your next obsession. ✦"); return; }
    if (/discover|where.*(find|search)|how.*work/.test(text)) { say("You can explore titles in Discover, save anything you like to My Library, and visit Recommendations for more ideas. I'll stay right here if you need a hand!"); return; }
    if (/death note|attack on titan|frieren|one piece|naruto|demon slayer/.test(text)) { say("Ooh, a reference title! I can use it as a taste clue. Tell me what you loved most: the mind games, characters, world, emotional weight, or twists?"); return; }
    say("I'm still learning how to chat naturally, but I can already help with mood-based anime and manga picks, your library, and finding your way around ANIMEVERSE. Try one of the mood buttons above! ✨");
  }
  panel.addEventListener("click",event=>{
    const moodButton=event.target.closest("[data-mood]");
    if(moodButton){recommend(moodButton.dataset.mood);return;}
    const result=event.target.closest("[data-open-id]");
    if(result){
      const id=result.dataset.openId, type=result.dataset.openType;
      toggle(false);
      location.hash="#title/"+type+"/"+encodeURIComponent(id);
    }
  });
  $(".mira-form",panel).addEventListener("submit",event=>{
    event.preventDefault();
    const input=$(".mira-form input",panel), value=input.value.trim();
    if(!value)return;
    input.value="";say(value,"user");reply(value);
  });
  window.addEventListener("hashchange",()=>{
    if(!opened)return;
    const route=location.hash.replace("#","").split("/")[0];
    if(route==="library") say("We're in your library now. I can check what's marked as watching or help you find something new.");
    else if(route==="discover") say("Welcome to Discover! Want me to narrow the universe down by mood?");
  });
  window.Mira = { open:()=>toggle(true), close:()=>toggle(false), recommend };
})();