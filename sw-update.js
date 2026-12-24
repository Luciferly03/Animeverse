(() => {
  if (!("serviceWorker" in navigator) || location.protocol !== "https:") return;

  const hadController = Boolean(navigator.serviceWorker.controller);
  let updateToastShown = false;

  function offerRefresh() {
    if (updateToastShown) return;
    const region = document.querySelector("#toast-region");
    if (!region) return;
    updateToastShown = true;

    const toast = document.createElement("div");
    toast.className = "toast sw-update-toast";
    toast.setAttribute("role", "status");

    const message = document.createElement("span");
    message.textContent = "A new ANIMEVERSE version is ready.";

    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "sw-update-refresh";
    refresh.textContent = "Refresh";
    refresh.addEventListener("click", () => location.reload());

    toast.append(message, refresh);
    region.replaceChildren(toast);
  }

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController) offerRefresh();
  });

  navigator.serviceWorker.ready.then(registration => {
    registration.update().catch(error => {
      console.warn("ANIMEVERSE update check failed:", error.message);
    });

    if (registration.waiting && navigator.serviceWorker.controller) {
      offerRefresh();
    }

    registration.addEventListener("updatefound", () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener("statechange", () => {
        if (installing.state === "installed" && navigator.serviceWorker.controller) {
          offerRefresh();
        }
      });
    });
  }).catch(error => {
    console.warn("ANIMEVERSE service worker is not ready:", error.message);
  });
})();
