// Keep authentication sessions on the canonical production origin.
(() => {
  if (/^\/(anime|manga)\/\d+(?:\/|$)/.test(location.pathname) || /^#title\/(anime|manga)\//.test(location.hash)) document.documentElement.classList.add("skip-intro-on-load");
  const canonicalOrigin = "https://www.animeverse.aclclouds.online";
  const redirectHosts = new Set([
    "animeverse.aclclouds.online",
    "animeverse.animeeverse.workers.dev",
    "animeverse-beryl.vercel.app",
  ]);
  const workerSmokeMode = new URL(window.location.href).searchParams.get("__worker_smoke") === "1";
  if (!workerSmokeMode && redirectHosts.has(window.location.hostname)) {
    window.location.replace(
      canonicalOrigin + window.location.pathname + window.location.search + window.location.hash
    );
  }
})();
