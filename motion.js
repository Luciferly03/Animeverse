(() => {
  "use strict";
  const reduced = () => document.documentElement.dataset.motion === "reduce"
    || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const animate = (node, frames, options = {}) => {
    if (!node || reduced() || typeof node.animate !== "function") return null;
    return node.animate(frames, { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)", ...options });
  };
  const setPressed = (node, pressed) => {
    if (!node) return;
    node.classList.toggle("av-motion-pressed", pressed);
  };

  // 1. Toggle squash: a tiny press/release spring, without changing toggle state.
  document.addEventListener("pointerdown", event => {
    const target = event.target.closest(".toggle,[role='switch'],.auth-mode-switch button,.leaderboard-switch button,.library-tabs button");
    if (target && !target.disabled) setPressed(target, true);
  }, true);
  ["pointerup","pointercancel","lostpointercapture"].forEach(type => document.addEventListener(type, event => {
    const target = event.target?.closest?.(".av-motion-pressed");
    if (target) {
      setPressed(target, false);
      animate(target, [{ transform:"scaleX(1.045) scaleY(.94)" },{ transform:"scale(1)" }], { duration:260, easing:"cubic-bezier(.18,1.35,.35,1)" });
    }
  }, true));

  // 2. Hold-to-confirm: only controls explicitly marked data-hold-confirm are gated.
  let holdTimer = 0;
  let holdButton = null;
  let holdReady = false;
  const clearHold = () => {
    window.clearTimeout(holdTimer);
    if (holdButton) {
      holdButton.classList.remove("av-hold-active","av-hold-ready");
      holdButton.style.removeProperty("--av-hold-progress");
    }
    holdButton = null;
    holdReady = false;
  };
  document.addEventListener("pointerdown", event => {
    const button = event.target.closest("[data-hold-confirm]");
    if (!button || button.disabled || event.button !== 0) return;
    clearHold();
    holdButton = button;
    button.classList.add("av-hold-active");
    button.style.setProperty("--av-hold-progress","0%");
    const started = performance.now();
    const tick = () => {
      if (!holdButton) return;
      const progress = Math.min(100, ((performance.now() - started) / 720) * 100);
      button.style.setProperty("--av-hold-progress", progress + "%");
      if (progress >= 100) {
        holdReady = true;
        button.classList.remove("av-hold-active");
        button.classList.add("av-hold-ready");
      } else holdTimer = window.setTimeout(tick, 24);
    };
    holdTimer = window.setTimeout(tick, 24);
  }, true);
  document.addEventListener("pointerup", () => {
    if (holdButton && !holdReady) clearHold();
  }, true);
  document.addEventListener("pointercancel", clearHold, true);
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-hold-confirm]");
    if (!button) return;
    if (event.detail === 0) {
      if (!window.confirm(button.dataset.holdLabel || "Are you sure you want to continue?")) {
        event.preventDefault(); event.stopImmediatePropagation(); return;
      }
      return;
    }
    if (!holdReady || button !== holdButton) {
      event.preventDefault(); event.stopImmediatePropagation();
      button.setAttribute("aria-label", (button.dataset.holdLabel || "Hold to confirm") + " — hold for a moment");
      button.classList.add("av-hold-hint");
      window.setTimeout(() => button.classList.remove("av-hold-hint"), 900);
      return;
    }
    button.dataset.holdConfirmed = "true";
    clearHold();
    window.setTimeout(() => { delete button.dataset.holdConfirmed; }, 0);
  }, true);

  // 3. Gliding segmented-control indicator. Position/size are measured only on
  // activation and resize, never on every animation frame.
  const glideGroups = ".auth-mode-switch,.leaderboard-switch,.library-tabs,.av-editor-tabs,.av-status-chips,.recommendation-tabs,.recommendation-filter-tabs,[data-glide-tabs]";
  const updateGlide = group => {
    if (!group || !group.isConnected) return;
    const active = group.querySelector(".active,[aria-pressed='true'],[aria-selected='true']");
    if (!active) return;
    let pill = group.querySelector(":scope > .av-glide-pill");
    if (!pill) {
      pill = document.createElement("span");
      pill.className = "av-glide-pill";
      pill.setAttribute("aria-hidden","true");
      group.prepend(pill);
    }
    const left = active.offsetLeft;
    const width = active.offsetWidth;
    pill.style.width = width + "px";
    pill.style.transform = "translateX(" + left + "px)";
  };
  const refreshGlides = root => {
    (root.matches?.(glideGroups) ? [root] : []).concat([...root.querySelectorAll?.(glideGroups) || []]).forEach(updateGlide);
  };
  document.addEventListener("click", event => {
    const group = event.target.closest(glideGroups);
    if (group) requestAnimationFrame(() => updateGlide(group));
  });
  window.addEventListener("resize", () => document.querySelectorAll(glideGroups).forEach(updateGlide), { passive:true });

  // 4. Trigger-origin menus. Components opt in with data-menu-trigger and
  // matching data-menu-id; menus stay keyboard dismissible.
  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-menu-trigger]");
    if (trigger) {
      const menu = document.querySelector('[data-menu-id="' + CSS.escape(trigger.dataset.menuTrigger) + '"]');
      if (!menu) return;
      const open = !menu.classList.contains("av-menu-open");
      document.querySelectorAll(".av-menu-open").forEach(node => node.classList.remove("av-menu-open"));
      menu.classList.toggle("av-menu-open", open);
      trigger.setAttribute("aria-expanded", String(open));
      if (open) {
        const rect = trigger.getBoundingClientRect();
        menu.style.transformOrigin = Math.max(0, Math.min(100, rect.width / 2)) + "px 0";
      }
      return;
    }
    if (!event.target.closest("[data-menu-id]")) {
      document.querySelectorAll(".av-menu-open").forEach(node => node.classList.remove("av-menu-open"));
      document.querySelectorAll("[data-menu-trigger][aria-expanded='true']").forEach(node => node.setAttribute("aria-expanded","false"));
    }
  });

  // 5. Skeleton handoff + lightweight page enter. Nodes are animated once only.
  const entered = new WeakSet();
  const enterContent = root => {
    if (!(root instanceof Element)) return;
    const candidates = [];
    if (root.matches(".anime-card,.rank-row,.title-hero,.detail-section,.av-list-card")) candidates.push(root);
    candidates.push(...root.querySelectorAll(".anime-card,.rank-row,.title-hero,.detail-section,.av-list-card"));
    candidates.forEach(node => {
      if (entered.has(node)) return;
      entered.add(node);
      node.classList.add("av-motion-enter");
      node.addEventListener("animationend", () => node.classList.remove("av-motion-enter"), { once:true });
    });
  };
  const page = document.querySelector("#page-content");
  if (page) {
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) enterContent(node);
      refreshGlides(page);
    });
    observer.observe(page, { childList:true, subtree:true });
    enterContent(page);
  }
  const modalObserver = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) if (node instanceof Element) enterContent(node);
  });
  const modalRoot = document.querySelector("#modal-root");
  if (modalRoot) modalObserver.observe(modalRoot, { childList:true, subtree:true });

  // 6. Button-to-progress API. Async features call start/finish around their
  // existing promise; this deliberately does not intercept auth or deletion.
  const originalLabels = new WeakMap();
  const progress = {
    start(button, label = "Working…") {
      if (!button) return;
      originalLabels.set(button, button.innerHTML);
      button.disabled = true;
      button.classList.add("av-button-progress");
      button.setAttribute("aria-busy","true");
      button.innerHTML = '<span class="av-button-progress-track"><i></i></span><span>' + label.replace(/[<>]/g,"") + '</span>';
    },
    finish(button, success = true, label = "Saved") {
      if (!button) return;
      button.classList.remove("av-button-progress");
      button.classList.toggle("av-button-success", success);
      button.removeAttribute("aria-busy");
      button.innerHTML = success ? '<span class="av-button-check" aria-hidden="true">✓</span><span>' + label + '</span>' : (originalLabels.get(button) || button.innerHTML);
      if (!success) button.disabled = false;
      if (success) window.setTimeout(() => {
        if (!button.isConnected) return;
        button.innerHTML = originalLabels.get(button) || button.innerHTML;
        button.classList.remove("av-button-success");
        button.disabled = false;
      }, 1100);
    },
    async run(button, promise, label) {
      this.start(button, label);
      try { const value = await promise; this.finish(button, true); return value; }
      catch (error) { this.finish(button, false); throw error; }
    }
  };
  window.AVMotion = Object.assign(window.AVMotion || {}, progress, {
    openMenu(trigger, menu) {
      if (!trigger || !menu) return;
      const rect = trigger.getBoundingClientRect();
      menu.style.transformOrigin = Math.max(0, rect.width / 2) + "px 0";
      menu.classList.add("av-menu-open");
    }
  });

  // 7. Mobile search unrolls from the compact search affordance.
  const search = document.querySelector(".global-search");
  const searchInput = document.querySelector("#search-input");
  if (search && searchInput) {
    searchInput.addEventListener("focus", () => search.classList.add("av-search-open"));
    searchInput.addEventListener("blur", () => {
      if (!searchInput.value.trim()) search.classList.remove("av-search-open");
    });
    searchInput.addEventListener("keydown", event => {
      if (event.key === "Escape" && !searchInput.value) search.classList.remove("av-search-open");
    });
  }

  // 8. Desktop poster tilt is transform-only; pointer coordinates are coalesced
  // into one animation frame to avoid layout thrashing.
  const canTilt = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
  if (canTilt && !reduced()) {
    let tiltFrame = 0;
    let tiltNode = null;
    document.addEventListener("pointermove", event => {
      const card = event.target.closest(".title-cover,.home-hero .hero-image,.poster-wrap");
      if (!card) return;
      tiltNode = card;
      if (tiltFrame) return;
      tiltFrame = requestAnimationFrame(() => {
        tiltFrame = 0;
        const rect = tiltNode.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - .5;
        const y = (event.clientY - rect.top) / rect.height - .5;
        tiltNode.style.setProperty("--av-tilt-x", (-y * 3.5).toFixed(2) + "deg");
        tiltNode.style.setProperty("--av-tilt-y", (x * 4.5).toFixed(2) + "deg");
        tiltNode.classList.add("av-tilt-active");
      });
    }, { passive:true });
    document.addEventListener("pointerout", event => {
      const card = event.target.closest?.(".title-cover,.home-hero .hero-image,.poster-wrap");
      if (!card || card.contains(event.relatedTarget)) return;
      card.classList.remove("av-tilt-active");
      card.style.removeProperty("--av-tilt-x");
      card.style.removeProperty("--av-tilt-y");
    }, { passive:true });
  }

  // 9. Native scroll containers keep contained overscroll; opt-in sheets get a
  // damped pull-down on touch without affecting normal page scrolling.
  document.addEventListener("touchstart", event => {
    const sheet = event.target.closest("[data-elastic-sheet],.av-onboarding-dialog,.av-delete-dialog,.av-library-editor");
    if (!sheet || event.touches.length !== 1) return;
    sheet.dataset.avTouchY = String(event.touches[0].clientY);
    sheet.dataset.avTouching = "true";
  }, { passive:true });
  document.addEventListener("touchmove", event => {
    const sheet = event.target.closest("[data-elastic-sheet],.av-onboarding-dialog,.av-delete-dialog,.av-library-editor");
    if (!sheet || sheet.dataset.avTouching !== "true" || event.touches.length !== 1 || sheet.scrollTop > 0) return;
    const start = Number(sheet.dataset.avTouchY);
    const delta = event.touches[0].clientY - start;
    if (delta > 0) sheet.style.setProperty("--av-elastic-y", Math.min(42, delta * .22) + "px");
  }, { passive:true });
  ["touchend","touchcancel"].forEach(type => document.addEventListener(type, event => {
    const sheet = event.target.closest?.("[data-elastic-sheet],.av-onboarding-dialog,.av-delete-dialog,.av-library-editor");
    if (!sheet) return;
    sheet.dataset.avTouching = "false";
    sheet.style.setProperty("--av-elastic-y","0px");
  }, { passive:true }));

  // 10. Favorite/like hearts get a short spring and liquid fill when toggled on.
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-action*='favorite'],[data-action*='like'],.favorite-button,.heart-button,[data-favorite-toggle]");
    if (!button) return;
    requestAnimationFrame(() => {
      const liveButton = button.dataset.key
        ? document.querySelector('[data-action="' + CSS.escape(button.dataset.action || "favorite") + '"][data-key="' + CSS.escape(button.dataset.key) + '"]')
        : button;
      const target = liveButton || button;
      const active = target.classList.contains("is-saved") || target.getAttribute("aria-pressed") === "true" || target.dataset.favoriteToggle === "true";
      if (!active) return;
      target.classList.remove("av-heart-pop");
      void target.offsetWidth;
      target.classList.add("av-heart-pop");
      window.setTimeout(() => target.classList.remove("av-heart-pop"), 520);
    });
  });

  // Reusable page transition helper for route owners that already control navigation.
  window.AVMotion.transition = callback => {
    const content = document.querySelector("#page-content");
    if (!content || reduced()) { callback?.(); return; }
    content.classList.add("av-route-leave");
    window.setTimeout(() => {
      callback?.();
      content.classList.remove("av-route-leave");
      content.classList.add("av-route-enter");
      window.setTimeout(() => content.classList.remove("av-route-enter"), 240);
    }, 70);
  };
  refreshGlides(document);
})();
