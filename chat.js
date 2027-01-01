(() => {
  // Keep the conversation inbox fresh even when no thread is selected.
  const state = { open:false, inbox:[], blocked:[], blockedOpen:false, active:null, messages:[], loading:false, sending:false, error:"", channel:null, poll:null, search:"", confirmBlock:null, confirmDelete:null, confirmReport:null, typing:false, typingTimer:null, typingIdle:null, typingLastSent:0, seen:false, reactions:{}, forceScroll:false, loadedConversationId:null };
  const api = () => window.AVSync;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const root = () => document.getElementById("av-chat-root");
  const userId = () => api()?.state?.user?.id || "";
  const toast = message => window.AVApp?.toast?.(message);
  async function rpc(name,args={}) {
    const client = api()?.client;
    if (!api()?.state?.user || !client) throw new Error("Sign in to use messages.");
    const {data,error} = await client.rpc(name,args);
    if (error) throw error;
    return data;
  }
  function closeChannel() {
    if (state.channel && api()?.client) api().client.removeChannel(state.channel);
    state.channel = null;
    if (state.poll) clearInterval(state.poll);
    state.poll = null;
  }
  function fallbackFriends() {
    return (window.AVFriends?.getFriends?.() || []).map(person => ({
      friend_id:String(person.id || person.friend_id || ""), username:person.username || "",
      display_name:person.display_name || person.username || "Friend", avatar_url:person.avatar_url || null,
      conversation_id:null, last_message:"", last_message_at:null, unread_count:0
    })).filter(person => person.friend_id);
  }
  function mergedInbox(rows) {
    const byId = new Map((Array.isArray(rows) ? rows : []).map(item => [String(item.friend_id), item]));
    fallbackFriends().forEach(person => {
      const existing=byId.get(person.friend_id);
      byId.set(person.friend_id, existing ? {...person,...existing} : person);
    });
    return [...byId.values()].sort((a,b) => (new Date(b.last_message_at||0)-new Date(a.last_message_at||0)) || String(a.username).localeCompare(String(b.username)));
  }
  function relativeTime(value) {
    if(!value) return "";
    const seconds=Math.max(0,Math.floor((Date.now()-new Date(value).getTime())/1000));
    if(!Number.isFinite(seconds)) return "";
    if(seconds<60) return "now";
    if(seconds<3600) return Math.floor(seconds/60)+"m";
    if(seconds<86400) return Math.floor(seconds/3600)+"h";
    if(seconds<604800) return Math.floor(seconds/86400)+"d";
    return new Date(value).toLocaleDateString([],{month:"short",day:"numeric"});
  }
  function inboxPreview(value) {
    const body=String(value||"");
    if(!body.startsWith("🎴 ANIMEVERSE PICK |")) return body||"Start a conversation";
    const parts=body.split(" | ");
    const title=(parts[2]||"Shared title").trim();
    return "🎴 Shared "+title;
  }
  function messageBody(message) {
    const body=String(message.body||"");
    if(!body.startsWith("🎴 ANIMEVERSE PICK |")) return '<p>'+esc(body)+'</p>';
    const parts=body.split(" | ");
    const type=parts[1]==="manga"?"MANGA":"ANIME", title=parts[2]||"Shared title", progress=parts[3]||"In your collection";
    let href="#";
    try { const parsed=new URL(parts[4]||"",location.origin); if(parsed.origin===location.origin) href=parsed.href; } catch {}
    let cover="";try{const imageUrl=new URL(parts[5]||"");if(["https:","http:"].includes(imageUrl.protocol))cover='<img class="av-chat-rich-image" src="'+esc(imageUrl.href)+'" alt="" loading="lazy">';}catch{}
    return '<a class="av-chat-rich-card" href="'+esc(href)+'">'+(cover||'<span class="av-chat-rich-cover">✦</span>')+'<span class="av-chat-rich-copy"><small>'+type+' · ANIMEVERSE PICK</small><strong>'+esc(title)+'</strong><em>'+esc(progress)+'</em></span><span class="av-chat-rich-arrow">↗</span></a>';
  }
  function dayLabel(value) {
    const date=new Date(value), today=new Date(), yesterday=new Date();
    if(!Number.isFinite(date.getTime())) return "Earlier";
    today.setHours(0,0,0,0); yesterday.setDate(yesterday.getDate()-1); yesterday.setHours(0,0,0,0);
    const stamp=new Date(date); stamp.setHours(0,0,0,0);
    if(stamp.getTime()===today.getTime()) return "Today";
    if(stamp.getTime()===yesterday.getTime()) return "Yesterday";
    return date.toLocaleDateString([],{month:"long",day:"numeric",year:date.getFullYear()===today.getFullYear()?undefined:"numeric"});
  }
  function renderMessages() {
    if(state.loading&&!state.messages.length) return '<div class="av-chat-bubble-skeletons" aria-label="Loading messages"><i></i><i></i><i></i></div>';
    if(!state.messages.length) return '<div class="av-chat-empty"><span>✦</span><strong>Start your conversation</strong><p>Anime debates start here.</p><div class="av-chat-icebreakers"><button type="button" data-chat-icebreaker="👋 Hey! What are you watching right now?">👋 What are you watching?</button><button type="button" data-chat-icebreaker="🔥 Drop your Top 3 anime">🔥 Drop your Top 3 anime</button><button type="button" data-chat-icebreaker="⚔️ Ready for a debate?">⚔️ Ready for a debate?</button></div></div>';
    const me=userId(), latestMine=state.messages.filter(message=>message.sender_id===me).slice(-1)[0];
    let html="", previous=null, lastDay="";
    state.messages.forEach(message=>{
      const date=new Date(message.created_at), label=dayLabel(message.created_at);
      if(label!==lastDay){html+='<div class="av-chat-day-divider"><span>'+esc(label)+'</span></div>';lastDay=label;previous=null;}
      const grouped=!!(previous&&previous.sender_id===message.sender_id&&Math.abs(date-new Date(previous.created_at))<5*60*1000);
      const mine=message.sender_id===me, reaction=state.reactions[message.id]||"";
      const time=Number.isFinite(date.getTime())?date.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):"";
      html+='<article class="av-chat-message '+(mine?'is-mine ':'')+(grouped?'is-grouped':'')+'" data-chat-message="'+esc(message.id)+'">'+messageBody(message)+(reaction?'<small class="av-chat-reaction-preview">'+esc(reaction)+'</small>':'')+'<div class="av-chat-message-footer"><time>'+esc(time)+'</time><div class="av-chat-message-actions"><button type="button" class="av-chat-actions-toggle" data-chat-actions-toggle aria-label="Message actions" aria-haspopup="true" aria-expanded="false">•••</button><div class="av-chat-message-action-list"><button type="button" data-chat-react="🔥" data-chat-message-id="'+esc(message.id)+'" aria-label="React with fire">🔥</button><button type="button" data-chat-react="❤️" data-chat-message-id="'+esc(message.id)+'" aria-label="React with heart">❤️</button><button type="button" data-chat-react="😂" data-chat-message-id="'+esc(message.id)+'" aria-label="React with laughter">😂</button><button type="button" data-chat-react="👀" data-chat-message-id="'+esc(message.id)+'" aria-label="React with eyes">👀</button><button type="button" data-chat-copy="'+esc(message.id)+'">Copy</button>'+(mine?'<button type="button" data-chat-delete="'+esc(message.id)+'">Delete</button>':'<button type="button" data-chat-report="'+esc(message.id)+'">Report</button>')+'</div></div>'+(message._pending?'<small class="av-chat-send-state" role="status">Sending…</small>':message._failed?'<span class="av-chat-send-failed"><small>Not sent</small><button type="button" data-chat-retry="'+esc(message.id)+'">Retry</button></span>':(mine&&message.id===latestMine?.id?'<small class="av-chat-read-status">'+(state.seen?'Seen ✓✓':'Sent ✓')+'</small>':''))+'</div></article>';
      previous=message;
    });
    return html;
  }
  function render() {
    let host=root();
    if(!state.open){host?.remove();return;}
    if(!host){host=document.createElement("div");host.id="av-chat-root";document.body.appendChild(host);}
    const previousThread=host.querySelector(".av-chat-thread");
    const previousScrollTop=previousThread?.scrollTop ?? 0;
    const wasNearBottom=!previousThread || previousThread.scrollHeight-previousThread.scrollTop-previousThread.clientHeight<120;
    const me=userId(), inbox=state.inbox||[];
    const filteredInbox=inbox.filter(item=>!state.search||(String(item.display_name||"")+" "+String(item.username||"")).toLowerCase().includes(state.search.toLowerCase()));
    const active=state.active, activeFriend=active||null;
    const list=state.blockedOpen
      ? (state.blocked.length?state.blocked.map(person=>'<div class="av-chat-inbox-item av-chat-blocked-item"><span class="av-chat-avatar">'+(person.avatar_url?'<img src="'+esc(person.avatar_url)+'" alt="">':esc((person.display_name||person.username||"?").slice(0,1).toUpperCase()))+'</span><span class="av-chat-inbox-copy"><strong>'+esc(person.display_name||person.username)+'</strong><small>@'+esc(person.username)+'</small></span><button type="button" class="av-chat-unblock" data-chat-unblock="'+esc(person.id)+'">Unblock</button></div>').join(""):'<div class="av-chat-state">You have not blocked anyone.</div>')
      : filteredInbox.map(item=>{
        const selected=activeFriend?.friend_id===item.friend_id;
        const online=window.AVFriends?.presenceFor?.(item.friend_id)==="online";
        return '<button type="button" class="av-chat-inbox-item '+(selected?'is-active':'')+'" data-chat-select="'+esc(item.friend_id)+'"><span class="av-chat-avatar-wrap"><span class="av-chat-avatar">'+(item.avatar_url?'<img src="'+esc(item.avatar_url)+'" alt="">':esc((item.display_name||item.username||"?").slice(0,1).toUpperCase()))+'</span><i class="av-chat-presence-dot '+(online?'is-online':'is-offline')+'"></i></span><span class="av-chat-inbox-copy"><strong>'+esc(item.display_name||item.username)+'</strong><small>@'+esc(item.username)+'</small><em>'+esc(inboxPreview(item.last_message))+'</em></span><span class="av-chat-row-meta"><time>'+esc(relativeTime(item.last_message_at))+'</time>'+(Number(item.unread_count)>0?'<b class="av-chat-unread">'+(Number(item.unread_count)>99?'99+':Number(item.unread_count))+'</b>':'')+'</span><span class="av-chat-chevron">›</span></button>';
      }).join("")||'<div class="av-chat-state">No friends match that search.</div>';
    const messages=renderMessages();
    const thread=activeFriend
      ? '<section class="av-chat-thread-panel"><header class="av-chat-thread-head"><button type="button" class="av-chat-back" data-chat-back aria-label="Back to conversations">←</button><span class="av-chat-avatar">'+(activeFriend.avatar_url?'<img src="'+esc(activeFriend.avatar_url)+'" alt="">':esc((activeFriend.display_name||activeFriend.username||"?").slice(0,1).toUpperCase()))+'</span><div><strong>'+esc(activeFriend.display_name||activeFriend.username)+'</strong><small>@'+esc(activeFriend.username)+(window.AVFriends?.presenceFor?.(activeFriend.friend_id)==="online"?' · <i class="av-chat-online-label">online</i>':'')+'</small></div><button type="button" class="av-chat-collection" data-chat-view-collection="'+esc(activeFriend.username)+'">Collection</button><button type="button" class="av-chat-block" data-chat-block="'+esc(activeFriend.friend_id)+'">Block</button><button type="button" class="av-chat-thread-close" data-chat-close aria-label="Close messages">×</button></header><div class="av-chat-thread" aria-live="polite">'+messages+(state.typing?'<div class="av-chat-typing"><i></i><i></i><i></i><span>typing…</span></div>':'')+'</div><form class="av-chat-compose" id="av-chat-compose"><div class="av-chat-emoji-row" aria-label="Quick reactions"><button type="button" data-chat-emoji="🔥">🔥</button><button type="button" data-chat-emoji="😂">😂</button><button type="button" data-chat-emoji="❤️">❤️</button><button type="button" data-chat-emoji="👀">👀</button><button type="button" data-chat-emoji="✨">✨</button></div><div class="av-chat-compose-line"><button type="button" data-chat-share-open aria-label="Share from collection" title="Share anime or manga">＋</button><textarea name="body" maxlength="2000" rows="1" placeholder="Message '+esc(activeFriend.display_name||activeFriend.username)+'…" required></textarea><button type="submit" '+(state.sending?'disabled':'')+' aria-label="Send message">↑</button></div></form></section>'
      : '<section class="av-chat-thread-panel av-chat-no-thread"><div class="av-chat-empty"><span>✦</span><strong>Your conversations</strong><p>Choose a friend to start chatting.</p></div></section>';
    const confirm=state.confirmBlock?'<div class="av-chat-confirm-backdrop" data-chat-confirm-backdrop><section class="av-chat-confirm" role="alertdialog" aria-modal="true" aria-labelledby="av-chat-confirm-title"><span class="av-chat-confirm-icon">!</span><h3 id="av-chat-confirm-title">Block @'+esc(state.confirmBlock.username)+'?</h3><p>This will remove them from your friends list and stop private messages between you.</p><div><button type="button" data-chat-block-cancel>Cancel</button><button type="button" data-chat-block-confirm>Block Member</button></div></section></div>':'';
    const confirmDelete=state.confirmDelete?'<div class="av-chat-confirm-backdrop" data-chat-delete-backdrop><section class="av-chat-confirm" role="alertdialog" aria-modal="true" aria-labelledby="av-chat-delete-title"><span class="av-chat-confirm-icon">!</span><h3 id="av-chat-delete-title">Delete this message?</h3><p>This message will be removed from the conversation. This action cannot be undone.</p><div><button type="button" data-chat-delete-cancel>Cancel</button><button type="button" data-chat-delete-confirm>Delete message</button></div></section></div>':'';
    const confirmReport=state.confirmReport?'<div class="av-chat-confirm-backdrop" data-chat-report-backdrop><form class="av-chat-confirm av-chat-report-form" data-chat-report-form role="dialog" aria-modal="true" aria-labelledby="av-chat-report-title"><span class="av-chat-confirm-icon">!</span><h3 id="av-chat-report-title">Report this message</h3><p>Tell us what is wrong. Reports are reviewed to help keep the community safe.</p><label>Reason<select name="reason" required><option value="harassment">Harassment</option><option value="hate">Hate</option><option value="spam">Spam</option><option value="sexual_content">Sexual content</option><option value="threats">Threats</option><option value="other" selected>Other</option></select></label><label>Optional context<textarea name="details" maxlength="1000" rows="3" placeholder="Add context (avoid sensitive personal information)."></textarea></label><div><button type="button" data-chat-report-cancel>Cancel</button><button type="submit">Submit report</button></div></form></div>':'';
    const markup='<div class="av-chat-backdrop" data-chat-close><section class="av-chat-window '+(activeFriend?'has-active-thread':'')+'" role="dialog" aria-modal="true" aria-label="ANIMEVERSE messages"><header class="av-chat-main-head"><div><span class="av-friends-kicker">ANIMEVERSE DIRECT</span><h2>Messages</h2></div><button type="button" data-chat-close aria-label="Close messages">×</button></header><div class="av-chat-layout"><aside class="av-chat-inbox"><div class="av-chat-inbox-title">'+(state.blockedOpen?'BLOCKED MEMBERS':'YOUR FRIENDS')+' <span>'+(state.blockedOpen?state.blocked.length:inbox.length)+'</span><button type="button" data-chat-blocked-toggle>'+(state.blockedOpen?'Friends':'Blocked')+'</button></div>'+(state.blockedOpen?list:'<label class="av-chat-search"><span>⌕</span><input type="search" data-chat-search placeholder="Search friends…" value="'+esc(state.search)+'" autocomplete="off"></label><p class="av-chat-safety-note">Only accepted friends can message you.</p>'+(inbox.length?list:'<div class="av-chat-state">Your friends will appear here once Socials has loaded.</div>'))+'</aside>'+thread+'</div>'+(state.error?'<p class="av-chat-error">'+esc(state.error)+'</p>':'')+'</section></div>'+confirm+confirmDelete+confirmReport;
    const nextHost=document.createElement("div");
    nextHost.innerHTML=markup;
    const currentWindow=host.querySelector(".av-chat-window"), nextWindow=nextHost.querySelector(".av-chat-window");
    if(!currentWindow||!nextWindow){
      host.innerHTML=markup;
    } else {
      currentWindow.className=nextWindow.className;
      const currentInbox=currentWindow.querySelector(".av-chat-inbox"), nextInbox=nextWindow.querySelector(".av-chat-inbox");
      if(currentInbox&&nextInbox) currentInbox.innerHTML=nextInbox.innerHTML;
      const currentPanel=currentWindow.querySelector(".av-chat-thread-panel"), nextPanel=nextWindow.querySelector(".av-chat-thread-panel");
      if(currentPanel&&nextPanel&&currentPanel.classList.contains("av-chat-no-thread")===nextPanel.classList.contains("av-chat-no-thread")){
        currentPanel.className=nextPanel.className;
        const currentHead=currentPanel.querySelector(".av-chat-thread-head"), nextHead=nextPanel.querySelector(".av-chat-thread-head");
        if(currentHead&&nextHead) currentHead.replaceWith(nextHead);
        const currentThread=currentPanel.querySelector(".av-chat-thread"), nextThread=nextPanel.querySelector(".av-chat-thread");
        if(currentThread&&nextThread) currentThread.innerHTML=nextThread.innerHTML;
        const currentCompose=currentPanel.querySelector(".av-chat-compose"), nextCompose=nextPanel.querySelector(".av-chat-compose");
        if(currentCompose&&nextCompose){
          const currentSubmit=currentCompose.querySelector('button[type="submit"]'), nextSubmit=nextCompose.querySelector('button[type="submit"]');
          if(currentSubmit&&nextSubmit) currentSubmit.disabled=nextSubmit.disabled;
          const currentField=currentCompose.querySelector("textarea"), nextField=nextCompose.querySelector("textarea");
          if(currentField&&nextField) currentField.placeholder=nextField.placeholder;
        }
      } else if(currentPanel&&nextPanel) currentPanel.replaceWith(nextPanel);
      const currentError=currentWindow.querySelector(".av-chat-error"), nextError=nextWindow.querySelector(".av-chat-error");
      if(currentError&&nextError) currentError.textContent=nextError.textContent;
      else if(currentError) currentError.remove();
      else if(nextError) currentWindow.appendChild(nextError);
      host.querySelectorAll(".av-chat-confirm-backdrop").forEach(node=>node.remove());
      nextHost.querySelectorAll(".av-chat-confirm-backdrop").forEach(node=>host.appendChild(node));
    }
    const threadNode=host.querySelector(".av-chat-thread");
    if(threadNode){
      if(state.forceScroll || wasNearBottom){threadNode.scrollTop=threadNode.scrollHeight;state.forceScroll=false;}
      else threadNode.scrollTop=previousScrollTop;
    }
  }
  async function loadInbox() {
    try { const data=await rpc("animeverse_chat_inbox"); state.inbox=mergedInbox(Array.isArray(data)?data:[]); state.error=""; }
    catch(error) { state.inbox=mergedInbox([]); state.error=state.inbox.length ? "" : (error.message||"Could not load conversations."); }
    updateUnreadBadge();
    render();
  }
  function updateUnreadBadge() {
    const total = (state.inbox || []).reduce((sum,item) => sum + Math.max(0,Number(item.unread_count)||0),0);
    document.querySelectorAll("[data-chat-unread]").forEach(node => {
      node.textContent = total > 99 ? "99+" : String(total);
      node.hidden = total === 0;
      node.setAttribute("aria-label", total + " unread messages");
    });
  }
  async function loadBlocked() {
    try { const data=await rpc("animeverse_chat_blocked_users"); state.blocked=Array.isArray(data)?data:[]; }
    catch(error) { state.error=error.message||"Could not load blocked members."; }
    render();
  }
  async function loadMessages() {
    const conversationId=state.active?.conversation_id;
    if(!conversationId) return;
    state.loading=state.loadedConversationId!==conversationId; render();
    try {
      const data=await rpc("animeverse_chat_messages",{p_conversation_id:conversationId,p_limit:60});
      if(state.active?.conversation_id!==conversationId) return;
      const serverMessages=Array.isArray(data)?data:[];
      const pendingMessages=state.messages.filter(message=>message._failed || message._pending);
      state.messages=[...serverMessages,...pendingMessages.filter(pending=>pending._failed || !serverMessages.some(message=>message.sender_id===pending.sender_id&&message.body===pending.body&&Math.abs(new Date(message.created_at)-new Date(pending.created_at))<120000))].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
      state.reactions={};
      const ids=state.messages.filter(m=>!m._pending&&!m._failed).map(m=>m.id);
      if(ids.length){try{const {data:rows}=await api().client.from("direct_message_reactions").select("message_id,emoji").in("message_id",ids);(rows||[]).forEach(row=>{state.reactions[row.message_id]=(state.reactions[row.message_id]||"")+row.emoji;});}catch{}}
      await rpc("animeverse_chat_mark_read",{p_conversation_id:conversationId});
      try { const me=userId(); const {data:row}=await api().client.from("direct_conversations").select("user_low,user_high,user_low_last_read_at,user_high_last_read_at").eq("id",conversationId).maybeSingle(); const otherRead=row?(row.user_low===me?row.user_high_last_read_at:row.user_low_last_read_at):null; const latestMine=state.messages.filter(m=>m.sender_id===me).slice(-1)[0]; state.seen=!!(latestMine&&otherRead&&new Date(otherRead)>=new Date(latestMine.created_at)); } catch { state.seen=false; }
      const inboxItem=state.inbox.find(item=>item.friend_id===state.active?.friend_id);
      if(inboxItem) inboxItem.unread_count=0;
      updateUnreadBadge();
      state.error="";
    } catch(error) {
      if(state.active?.conversation_id===conversationId) state.error=error.message||"Could not load messages.";
    } finally {
      if(state.active?.conversation_id===conversationId) { state.loading=false; state.loadedConversationId=conversationId; render(); }
    }
  }
  function subscribe() {
    closeChannel();
    const client=api()?.client, conversationId=state.active?.conversation_id;
    if(client && conversationId) {
      state.channel=client.channel("animeverse-chat:"+conversationId)
        .on("postgres_changes",{event:"INSERT",schema:"public",table:"direct_messages",filter:"conversation_id=eq."+conversationId},()=>{ void loadMessages(); void loadInbox(); })
        .on("postgres_changes",{event:"DELETE",schema:"public",table:"direct_messages"},payload=>{ const deletedId=payload?.old?.id; if(!deletedId || !state.messages.some(message=>String(message.id)===String(deletedId)))return; void loadMessages(); void loadInbox(); })
        .on("postgres_changes",{event:"*",schema:"public",table:"direct_message_reactions"},()=>{void loadMessages();})
        .on("broadcast",{event:"typing"},({payload})=>{ if(payload?.user_id!==userId()){state.typing=!!payload?.typing;clearTimeout(state.typingTimer);if(state.typing)state.typingTimer=setTimeout(()=>{state.typing=false;render();},2200);render();} })
        .subscribe();
    }
    state.poll=setInterval(()=>{
      if(document.hidden || !state.open) return;
      if(state.active?.conversation_id) { void loadMessages(); void loadInbox(); }
      else void loadInbox();
    },12000);
  }
  async function open(friendId) {
    if(!api()?.state?.user) { toast("Sign in to message your friends."); return; }
    closeChannel(); state.open=true; state.error=""; state.blockedOpen=false; state.active=null; state.messages=[]; render();
    try {
      await loadInbox();
      const friend=state.inbox.find(item=>item.friend_id===friendId);
      if(!friend) throw new Error("You can only message people in your friends list.");
      const conversationId=friend.conversation_id || await rpc("animeverse_chat_get_or_create",{p_friend_id:friendId});
      state.active={...friend,conversation_id:conversationId};
      await loadMessages();
      subscribe();
    } catch(error) { state.error=error.message||"Could not open this conversation."; render(); }
  }
  async function openCenter() {
    if(!api()?.state?.user) { toast("Sign in to view messages."); return; }
    closeChannel(); state.open=true; state.blockedOpen=false; state.active=null; state.messages=[]; state.error="";
    render(); await loadInbox(); subscribe();
  }
  async function sendBody(body, existingId=null) {
    if(!body||!state.active?.conversation_id||state.sending) return;
    const field=root()?.querySelector("#av-chat-compose textarea");
    let message=existingId?state.messages.find(item=>String(item.id)===String(existingId)):null;
    if(!message){
      const id="pending-"+Date.now()+"-"+state.messages.length;
      message={id,sender_id:userId(),body,created_at:new Date().toISOString(),_pending:true};
      state.messages.push(message);
    } else { message._pending=true; message._failed=false; delete message.send_error; }
    state.sending=true; state.error=""; state.forceScroll=true;
    if(field&&!existingId) field.value="";
    render();
    try {
      const saved=await rpc("animeverse_chat_send",{p_conversation_id:state.active.conversation_id,p_body:body});
      if(saved&&typeof saved==="object"&&saved.id) state.messages=state.messages.map(item=>String(item.id)===String(message.id)?saved:item);
      else state.messages=state.messages.filter(item=>String(item.id)!==String(message.id));
      state.sending=false; state.forceScroll=true;
      await loadMessages(); await loadInbox();
    } catch(error) {
      state.sending=false; message._pending=false; message._failed=true; message.send_error=error.message||"Message could not be sent.";
      state.error=""; render();
    }
  }
  async function send(event) {
    event.preventDefault();
    const field=event.target.elements.body, body=String(field.value||"").trim();
    if(!body||!state.active?.conversation_id||state.sending) return;
    void sendBody(body);
  }
  document.addEventListener("input",event=>{
    if(event.target.matches("[data-chat-search]")) { const pos=event.target.selectionStart;state.search=event.target.value;render();const input=root()?.querySelector("[data-chat-search]");if(input){input.focus();input.setSelectionRange(pos,pos);}return; }
    if(event.target.matches("#av-chat-compose textarea")&&state.channel){const now=Date.now();if(now-state.typingLastSent>=800){state.typingLastSent=now;state.channel.send({type:"broadcast",event:"typing",payload:{user_id:userId(),typing:true}});}clearTimeout(state.typingIdle);state.typingIdle=setTimeout(()=>state.channel?.send({type:"broadcast",event:"typing",payload:{user_id:userId(),typing:false}}),900);}
  });
  document.addEventListener("click",async event=>{
    const target=event.target instanceof Element?event.target:event.target?.parentElement;
    if(!target) return;
    const openButton=target.closest("[data-chat-open]");
    if(openButton){event.preventDefault();void open(openButton.dataset.chatOpen);return;}
    if(target.closest("[data-chat-center]")){event.preventDefault();void openCenter();return;}
    if(target.closest("[data-chat-blocked-toggle]")){state.blockedOpen=!state.blockedOpen;if(state.blockedOpen)void loadBlocked();else render();return;}
    const unblock=target.closest("[data-chat-unblock]");
    if(unblock){try{await rpc("animeverse_chat_unblock_user",{p_blocked_id:unblock.dataset.chatUnblock});toast("Member unblocked. Send a new friend request if you want to reconnect.");await loadBlocked();}catch(error){toast(error.message||"Could not unblock this member.");}return;}
    if(target.matches("[data-chat-close]")){state.open=false;closeChannel();render();return;}
    const actionsToggle=target.closest("[data-chat-actions-toggle]");
    if(actionsToggle){const message=actionsToggle.closest(".av-chat-message");const open=message?.classList.toggle("is-actions-open")||false;actionsToggle.setAttribute("aria-expanded",String(open));return;}
    if(target.matches("[data-chat-confirm-backdrop]")||target.closest("[data-chat-block-cancel]")){state.confirmBlock=null;render();return;}
    if(target.matches("[data-chat-delete-backdrop]")||target.closest("[data-chat-delete-cancel]")){state.confirmDelete=null;render();return;}
    if(target.matches("[data-chat-report-backdrop]")||target.closest("[data-chat-report-cancel]")){state.confirmReport=null;render();return;}
    if(target.closest("[data-chat-delete-confirm]")){const messageId=state.confirmDelete;state.confirmDelete=null;if(!messageId)return;try{await rpc("animeverse_chat_delete_message",{p_message_id:messageId});toast("Message deleted.");await loadMessages();await loadInbox();}catch(error){toast(error.message||"Could not delete message. Apply the chat reactions migration first.");}return;}
    if(target.closest("[data-chat-block-confirm]")){const friend=state.confirmBlock; if(!friend)return;try{await rpc("animeverse_chat_block_user",{p_friend_id:friend.friend_id});state.confirmBlock=null;toast("Member blocked.");state.active=null;state.messages=[];closeChannel();await loadInbox();state.blockedOpen=true;await loadBlocked();window.AVApp?.render();}catch(error){state.confirmBlock=null;toast(error.message||"Could not block this member.");render();}return;}
    const retry=target.closest("[data-chat-retry]");
    if(retry){const message=state.messages.find(item=>String(item.id)===retry.dataset.chatRetry);if(message)void sendBody(message.body,message.id);return;}
    const ice=target.closest("[data-chat-icebreaker]");if(ice){const field=root()?.querySelector("#av-chat-compose textarea");if(field){field.value=ice.dataset.chatIcebreaker;field.focus();}return;}
    const react=target.closest("[data-chat-react]");if(react){try{await rpc("animeverse_chat_react_message",{p_message_id:react.dataset.chatMessageId,p_emoji:react.dataset.chatReact});await loadMessages();}catch(error){toast(error.message||"Could not add reaction. Apply the chat reactions migration first.");}return;}
    const emoji=target.closest("[data-chat-emoji]");
    if(target.closest("[data-chat-view-collection]")){const username=target.closest("[data-chat-view-collection]").dataset.chatViewCollection;state.open=false;closeChannel();render();window.AVFriends?.openProfile?.(username);return;}
    if(target.closest("[data-chat-share-open]")){
      const items=window.AVApp?.getLibraryItems?.()||[];
      const oldPicker=root()?.querySelector(".av-chat-share-picker");oldPicker?.remove();
      if(!items.length){toast("Your collection is empty. Add a title to your library first.");return;}
      const picker=document.createElement("section");picker.className="av-chat-share-picker";picker.setAttribute("role","dialog");picker.setAttribute("aria-label","Share from your collection");
      const top=document.createElement("div");top.className="av-chat-share-head";
      const heading=document.createElement("strong");heading.textContent="Share from your collection";top.appendChild(heading);
      const close=document.createElement("button");close.type="button";close.className="av-chat-share-close";close.setAttribute("aria-label","Close collection picker");close.textContent="×";close.addEventListener("click",()=>picker.remove());top.appendChild(close);picker.appendChild(top);
      const search=document.createElement("input");search.type="search";search.className="av-chat-share-search";search.placeholder="Search anime or manga…";search.setAttribute("aria-label","Search your collection");picker.appendChild(search);
      const list=document.createElement("div");list.className="av-chat-share-list";picker.appendChild(list);
      const renderItems=query=>{list.replaceChildren();const filtered=items.slice(0,80).filter(item=>String(item.title||"").toLowerCase().includes(query.toLowerCase()));filtered.forEach(item=>{const button=document.createElement("button");button.type="button";button.className="av-chat-share-item";const cover=document.createElement("span");cover.className="av-chat-share-cover";const imageUrl=(()=>{try{const url=new URL(item.image,location.origin);return /^https?:$/.test(url.protocol)?url.href:"";}catch{return "";}})();if(imageUrl){const image=document.createElement("img");image.src=imageUrl;image.alt="";image.loading="lazy";cover.appendChild(image);}else cover.textContent="✦";const copy=document.createElement("span");copy.className="av-chat-share-copy";const title=document.createElement("strong");title.textContent=item.title||"Untitled";const meta=document.createElement("small");meta.textContent=(item.type==="manga"?"MANGA":"ANIME")+" · "+(item.status||"In your library");copy.append(title,meta);button.append(cover,copy);button.addEventListener("click",()=>{const type=item.type==="manga"?"manga":"anime";const progress=item.total?item.progress+" / "+item.total+(type==="manga"?" chapters":" episodes"):"Progress not set";const url=location.origin+"/#title/"+type+"/"+encodeURIComponent(item.id);const details=[item.status||"In your library",item.score?("Score "+item.score):""].filter(Boolean).join(" · ");const body="🎴 ANIMEVERSE PICK | "+type+" | "+item.title+" | "+progress+(details?" · "+details:"")+" | "+url+" | "+imageUrl;picker.remove();void sendBody(body);});list.appendChild(button);});if(!filtered.length){const empty=document.createElement("p");empty.className="av-chat-share-empty";empty.textContent="No titles match that search.";list.appendChild(empty);}};
      search.addEventListener("input",()=>renderItems(search.value));renderItems("");
      root()?.querySelector(".av-chat-thread-panel")?.appendChild(picker);search.focus();return;
    }
    if(emoji){const field=root()?.querySelector("#av-chat-compose textarea");if(field){field.value=(field.value||"")+emoji.dataset.chatEmoji;field.focus();}return;}
    const del=target.closest("[data-chat-delete]");
    if(del){state.confirmDelete=del.dataset.chatDelete;render();return;}
    const copy=target.closest("[data-chat-copy]");
    if(copy){const message=state.messages.find(item=>String(item.id)===copy.dataset.chatCopy);if(message){try{await navigator.clipboard.writeText(message.body);toast("Message copied.");}catch{toast("Could not copy this message.");}}return;}
    const select=target.closest("[data-chat-select]");
    if(select){const friend=state.inbox.find(item=>item.friend_id===select.dataset.chatSelect);if(friend){state.blockedOpen=false;closeChannel();state.active=friend;state.messages=[];state.loadedConversationId=null;render();try{const id=friend.conversation_id||await rpc("animeverse_chat_get_or_create",{p_friend_id:friend.friend_id});state.active={...friend,conversation_id:id};await loadMessages();subscribe();}catch(error){state.error=error.message;render();}}return;}
    if(target.closest("[data-chat-back]")){state.active=null;state.messages=[];subscribe();render();return;}
    const block=target.closest("[data-chat-block]");
    if(block){state.confirmBlock={friend_id:block.dataset.chatBlock,username:state.active?.username||"member"};render();return;}
    const report=target.closest("[data-chat-report]");
    if(report){state.confirmReport=report.dataset.chatReport;render();return;}
  });
  document.addEventListener("submit",async event=>{if(event.target.id==="av-chat-compose"){void send(event);return;}if(event.target.matches("[data-chat-report-form]")){event.preventDefault();const form=event.target,messageId=state.confirmReport;const reason=form.elements.reason.value,details=String(form.elements.details.value||"").trim();if(!messageId)return;try{await rpc("animeverse_chat_report_message",{p_message_id:messageId,p_reason:reason,p_details:details});state.confirmReport=null;toast("Report submitted. Thank you for helping keep ANIMEVERSE safer.");render();}catch(error){toast(error.message||"Could not submit report.");}}});
  window.addEventListener("animeverse:signed-out",()=>{state.open=false;state.active=null;state.messages=[];state.inbox=[];state.blocked=[];state.blockedOpen=false;closeChannel();render();});
  window.addEventListener("beforeunload",closeChannel);
  window.AVChat={open,openCenter,refresh:loadInbox,close:()=>{state.open=false;closeChannel();render();}};
})();
