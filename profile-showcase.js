(() => {
  "use strict";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; } };
  const original = window.profileView;
  if (typeof original !== "function") return;

  function showcase() {
    const html = original.apply(this, arguments);
    if (location.pathname.split("/").filter(Boolean)[0] === "u") return html;
    const profile = window.AVSync?.profile || {};
    const library = read("animeverse-library", []);
    const ratings = read("animeverse-ratings", {});
    const completed = library.filter(item => String(item.libraryStatus || "").toLowerCase() === "completed").length;
    const rated = Object.values(ratings).filter(score => Number(score) >= 1 && Number(score) <= 10).length;
    const genres = new Set(library.flatMap(item => (Array.isArray(item.genres) ? item.genres : []).map(g => typeof g === "string" ? g : g?.name).filter(Boolean)));
    const progress = new Set(library.flatMap(item => Array.isArray(item.progressDates) ? item.progressDates : []).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)));
    const bio = String(profile.bio || "").trim();
    const completenessFields = [!!profile.display_name, !!profile.username, !!profile.avatar_url || !!profile.preferences?.avatar_preset, !!bio, (profile.favorite_genres || []).length > 0, !!profile.preferences?.banner_preset];
    const completeness = Math.round(completenessFields.filter(Boolean).length / completenessFields.length * 100);
    const badges = [
      { icon:"✦", title:"Collector", detail:"Save 10 titles", earned:library.length >= 10, progress:Math.min(library.length,10)+"/10" },
      { icon:"★", title:"Critic", detail:"Rate 5 titles", earned:rated >= 5, progress:Math.min(rated,5)+"/5" },
      { icon:"✓", title:"Finisher", detail:"Complete 5 titles", earned:completed >= 5, progress:Math.min(completed,5)+"/5" },
      { icon:"⌘", title:"Genre explorer", detail:"Explore 5 genres", earned:genres.size >= 5, progress:Math.min(genres.size,5)+"/5" },
      { icon:"↗", title:"On a roll", detail:"Build a 7-day activity streak", earned:streak(progress) >= 7, progress:Math.min(streak(progress),7)+"/7" }
    ];
    const earned = badges.filter(b => b.earned).length;
    const now = new Date(); now.setHours(0,0,0,0);
    const days = Array.from({length:84}, (_,i) => {
      const d = new Date(now); d.setDate(now.getDate() - (83-i));
      const key = d.toISOString().slice(0,10);
      return {key, active:progress.has(key)};
    });
    const activity = days.map(day => '<span class="av-activity-day'+(day.active?' is-active':'')+'" title="'+day.key+(day.active?' · Progress recorded':' · No progress recorded')+'" aria-label="'+day.key+(day.active?' activity':' no activity')+'"></span>').join("");
    const watching = library.filter(item => ["watching","reading"].includes(String(item.libraryStatus || "").toLowerCase())).length;
    const section = '<section class="av-profile-panel av-profile-showcase" aria-label="Profile highlights">' +
      '<div class="av-showcase-top"><div><span class="av-panel-kicker">YOUR JOURNEY, AT A GLANCE</span><h2>Profile highlights</h2><p>Little milestones that make your anime journey yours.</p></div><span class="av-level-chip">LEVEL '+(1+Math.floor((library.length+completed*2+earned*3)/10))+'</span></div>' +
      '<div class="av-showcase-grid">' +
        '<div class="av-profile-completion"><div class="av-completion-head"><strong>Profile strength</strong><b>'+completeness+'%</b></div><div class="av-completion-track" role="progressbar" aria-label="Profile completeness" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+completeness+'"><i style="width:'+completeness+'%"></i></div><small>'+(completeness===100?'Looking sharp. Your profile is complete.':'Add a photo, bio, genres or banner to make your profile stand out.')+'</small></div>' +
        '<div class="av-profile-mini-stats"><div><strong>'+watching+'</strong><span>IN PROGRESS</span></div><div><strong>'+earned+'/'+badges.length+'</strong><span>BADGES EARNED</span></div><div><strong>'+progress.size+'</strong><span>ACTIVE DAYS</span></div></div>' +
      '</div>' +
      '<div class="av-showcase-divider"></div><div class="av-showcase-section-head"><div><h3>Achievements</h3><p>Earn badges as your collection grows.</p></div><span>'+earned+' unlocked</span></div>' +
      '<div class="av-achievement-grid">'+badges.map(b=>'<div class="av-achievement'+(b.earned?' is-earned':'')+'" title="'+esc(b.detail)+'"><span class="av-achievement-icon">'+b.icon+'</span><div><strong>'+b.title+'</strong><small>'+b.detail+'</small></div><b>'+(b.earned?'UNLOCKED':b.progress)+'</b></div>').join("")+'</div>' +
      '<div class="av-showcase-divider"></div><div class="av-showcase-section-head"><div><h3>Activity rhythm</h3><p>Last 12 weeks · based on saved progress dates</p></div><span>'+progress.size+' days</span></div>' +
      '<div class="av-activity-wrap"><div class="av-activity-grid" role="img" aria-label="Activity calendar for the last 12 weeks">'+activity+'</div><div class="av-activity-legend"><span>Less</span><i></i><i></i><i></i><i></i><span>More</span></div></div>' +
      '</section>';
    const heroEnd = html.indexOf("</section>");
    return heroEnd < 0 ? html : html.slice(0, heroEnd + 10) + section + html.slice(heroEnd + 10);
  }
  function streak(days) {
    let date = new Date(); date.setHours(0,0,0,0);
    const key = d => d.toISOString().slice(0,10);
    if (!days.has(key(date))) date.setDate(date.getDate()-1);
    let count = 0;
    while (days.has(key(date)) && count < 365) { count++; date.setDate(date.getDate()-1); }
    return count;
  }
  window.profileView = showcase;
})();