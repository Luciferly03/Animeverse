// Keep authentication sessions on the canonical production origin.
(() => {
  const canonicalOrigin = "https://animeverse.aclclouds.online";
  const alternateHosts = new Set([
    "animeverse.animeeverse.workers.dev",
    "animeverse-beryl.vercel.app",
  ]);
  if (alternateHosts.has(window.location.hostname)) {
    window.location.replace(
      canonicalOrigin + window.location.pathname + window.location.search + window.location.hash
    );
  }
})();
