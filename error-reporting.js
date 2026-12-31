/* Lightweight global error hook. No network requests unless Sentry is configured. */
(() => {
  "use strict";

  function reportAppError(error, context = "manual") {
    const normalized = error instanceof Error
      ? error
      : new Error(typeof error === "string" ? error : "An unexpected application error occurred.");

    const detail = {
      name: String(normalized.name || "Error").slice(0, 80),
      message: String(normalized.message || "Unknown error").slice(0, 240),
      context: String(context).slice(0, 80),
      timestamp: new Date().toISOString(),
    };

    window.dispatchEvent(new CustomEvent("animeverse:error", { detail }));

    if (window.Sentry && typeof window.Sentry.captureException === "function") {
      window.Sentry.captureException(normalized, {
        tags: { app: "animeverse", source: detail.context },
      });
      return;
    }

    console.error("[ANIMEVERSE]", detail.context, normalized);
  }

  window.reportAppError = reportAppError;

  window.addEventListener("error", (event) => {
    reportAppError(event.error || event.message || "Uncaught browser error", "window.error");
  });

  window.addEventListener("unhandledrejection", (event) => {
    reportAppError(event.reason || "Unhandled promise rejection", "unhandledrejection");
  });
})();
