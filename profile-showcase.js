(() => {
  "use strict";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; } };
  const original = window.profileView;
  if (typeof original !== "function") return;

  function showcase() {
    const html = original.apply(this, arguments);
    if (location.pathname.split("/").filter(Boolean)[0] === "u") {
      const statValues = [...html.matchAll(/<div><strong>([^<]*)<\/strong><span>([^<]*)<\/span><\/div>/g)].slice(0,4).map(match => ({ value:match[1], label:match[2] }));
      const collection = Number(statValues.find(item => item.label === "COLLECTION")?.value || 0);
      const episodes = Number(statValues.find(item => item.label === "EPISODES")?.value || 0);
      const average = Number(statValues.find(item => item.label === "AVG RATING")?.value || 0);
      const genres = Number(statValues.find(item => item.label === "GENRES")?.value || 0);
      const badges = [
        {icon:"◆",title:"Collector",earned:collection>=10,progress:Math.min(collection,10)+"/10 titles"},
        {icon:"✓",title:"Story finisher",earned:episodes>=100,progress:Math.min(episodes,100)+"/100 episodes"},
        {icon:"★",title:"Community critic",earned:average>=8,progress:average?average.toFixed(1)+"/10 rating":"Not rated yet"},
        {icon:"⌘",title:"Genre explorer",earned:genres>=5,progress:Math.min(genres,5)+"/5 genres"}
      ];
      const earned=badges.filter(item=>item.earned).length;
      const publicSection='<section class="av-profile-panel av-profile-showcase av-public-showcase" aria-label="Community milestones"><div class="av-showcase-top"><div><span class="av-panel-kicker">THEIR ANIMEVERSE JOURNEY</span><h2>Community milestones</h2><p>Highlights from this member’s public collection.</p></div><span class="av-level-chip">'+earned+' / '+badges.length+' UNLOCKED</span></div><div class="av-profile-mini-stats"><div><strong>'+collection+'</strong><span>TITLES</span></div><div><strong>'+episodes+'</strong><span>EPISODES</span></div><div><strong>'+ (average?average.toFixed(1):"—") +'</strong><span>AVG RATING</span></div></div><div class="av-showcase-divider"></div><div class="av-achievement-grid">'+badges.map(item=>'<div class="av-achievement'+(item.earned?' is-earned':'')+'"><span class="av-achievement-icon">'+item.icon+'</span><div><strong>'+item.title+'</strong><small>'+item.progress+'</small></div><b>'+(item.earned?'UNLOCKED':'IN PROGRESS')+'</b></div>').join("")+'</div></section>';
      const heroEnd=html.indexOf("</section>");
      return heroEnd<0?html:html.slice(0,heroEnd+10)+publicSection+html.slice(heroEnd+10);
    }
    const profile = window.AVSync?.profile || {};
    const library = read("animeverse-library", []);
    const ratings = read("animeverse-ratings", {});
    const firstImpressions = read("animeverse-first-impressions", {});
    const scoreEvolution = window.renderScoreEvolution?.(firstImpressions, ratings, true) || "";
    const completed = library.filter(item => String(item.libraryStatus || "").toLowerCase() === "completed").length;
    const rated = library.filter(item => { const score = Number(ratings[window.animeKey?.(item) || ""] || 0); return score >= 1 && score <= 10; }).length;
    const genres = new Set([...(Array.isArray(profile.favorite_genres) ? profile.favorite_genres : []), ...library.flatMap(item => (Array.isArray(item.genres) ? item.genres : []).map(g => typeof g === "string" ? g : g?.name).filter(Boolean))]);
    const progress = new Set(library.flatMap(item => Array.isArray(item.progressDates) ? item.progressDates : []).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)));
    const bio = String(profile.bio || "").trim();
    const completenessFields = [!!profile.display_name, !!profile.username, !!profile.avatar_url || !!profile.preferences?.avatar_preset, !!bio, (profile.favorite_genres || []).length > 0, !!profile.preferences?.banner_preset];
    const completeness = Math.round(completenessFields.filter(Boolean).length / completenessFields.length * 100);
    const badges = [
      { icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v17H7.5A2.5 2.5 0 0 0 5 21.5zM5 4.5v14A2.5 2.5 0 0 1 7.5 16H20"/></svg>', title:"Collector", detail:"Save 10 titles", earned:library.length >= 10, progress:Math.min(library.length,10)+"/10" },
      { icon:"★", title:"Critic", detail:"Rate 5 titles", earned:rated >= 5, progress:Math.min(rated,5)+"/5" },
      { icon:"✓", title:"Finisher", detail:"Complete 5 titles", earned:completed >= 5, progress:Math.min(completed,5)+"/5" },
      { icon:"⌘", title:"Genre explorer", detail:"Explore 5 genres", earned:genres.size >= 5, progress:Math.min(genres.size,5)+"/5" },
      { icon:"↗", title:"On a roll", detail:"Build a 7-day activity streak", earned:streak(progress) >= 7, progress:Math.min(streak(progress),7)+"/7" },
      { icon:"✦", title:"Curator", detail:"Save 25 titles to your collection", earned:library.length >= 25, progress:Math.min(library.length,25)+"/25" }
    ];
    const earned = badges.filter(b => b.earned).length;
    const now = new Date(); now.setHours(0,0,0,0);
    const days = Array.from({length:84}, (_,i) => {
      const d = new Date(now); d.setDate(now.getDate() - (83-i));
      const key = localDayKey(d);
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
    return heroEnd < 0 ? html : html.slice(0, heroEnd + 10) + section + scoreEvolution + html.slice(heroEnd + 10);
  }
  function localDayKey(date) { return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-"); }
  function streak(days) {
    let date = new Date(); date.setHours(0,0,0,0);
    const key = localDayKey;
    if (!days.has(key(date))) date.setDate(date.getDate()-1);
    let count = 0;
    while (days.has(key(date)) && count < 365) { count++; date.setDate(date.getDate()-1); }
    return count;
  }
  window.profileView = showcase;
})();