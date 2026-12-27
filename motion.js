(() => {
  "use strict";

  const reducedMotion = () => document.documentElement.dataset.motion === "reduce" || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function startButton(button) {
    if (!button) return;
    button.classList.remove("av-button-success");
    button.classList.add("av-button-progress");
    button.setAttribute("aria-busy", "true");
  }

  function finishButton(button, success = true) {
    if (!button) return;
    button.classList.remove("av-button-progress");
    button.removeAttribute("aria-busy");
    if (!success || reducedMotion()) return;
    button.classList.add("av-button-success");
    window.setTimeout(() => button.classList.remove("av-button-success"), 1100);
  }

  window.AVMotion = { start: startButton, finish: finishButton };

  // Hold-to-confirm: pointer users must complete the sweep; keyboard users retain
  // the existing confirmation dialog as an accessible alternative.
  let activeHold = null;
  function cancelHold() {
    if (!activeHold) return;
    window.clearTimeout(activeHold.timer);
    activeHold.button.classList.remove("is-holding");
    activeHold.button.style.removeProperty("--av-hold-progress");
    activeHold = null;
  }

  document.addEventListener("pointerdown", event => {
    const button = event.target.closest?.("[data-hold-delete]");
    if (!button || button.disabled || event.button !== 0) return;
    cancelHold();
    const rect = button.getBoundingClientRect();
    const timer = window.setTimeout(() => {
      if (!activeHold || activeHold.button !== button) return;
      button.dataset.holdConfirmed = "1";
      button.dataset.holdSuppressUntil = String(Date.now() + 650);
      button.classList.remove("is-holding");
      button.click();
      window.queueMicrotask(() => {
        if (button.isConnected) delete button.dataset.holdConfirmed;
      });
      activeHold = null;
    }, 760);
    activeHold = { button, pointerId: event.pointerId, timer, rect };
    button.classList.add("is-holding");
    try { button.setPointerCapture(event.pointerId); } catch {}
  }, true);

  document.addEventListener("pointermove", event => {
    if (!activeHold || event.pointerId !== activeHold.pointerId) return;
    const rect = activeHold.rect;
    if (event.clientX < rect.left - 8 || event.clientX > rect.right + 8 || event.clientY < rect.top - 8 || event.clientY > rect.bottom + 8) cancelHold();
  }, true);
  document.addEventListener("pointerup", event => {
    if (activeHold && event.pointerId === activeHold.pointerId) cancelHold();
  }, true);
  document.addEventListener("pointercancel", cancelHold, true);
  window.addEventListener("blur", cancelHold);

  document.addEventListener("click", event => {
    const button = event.target.closest?.("[data-hold-delete]");
    if (!button) return;
    if (button.dataset.holdConfirmed === "1") return;
    if (event.detail === 0) return;
    const suppressUntil = Number(button.dataset.holdSuppressUntil || 0);
    if (event.isTrusted && Date.now() < suppressUntil) {
      delete button.dataset.holdSuppressUntil;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  // Mobile search unrolls from a compact icon and collapses on Escape/outside blur.
  document.addEventListener("click", event => {
    const open = event.target.closest?.("[data-action='mobile-search-toggle']");
    if (open) {
      const form = document.querySelector("#search-form");
      const input = document.querySelector("#search-input");
      if (!form || !input) return;
      form.classList.add("is-expanded");
      open.setAttribute("aria-expanded", "true");
      input.focus({ preventScroll: true });
      return;
    }
    const form = document.querySelector("#search-form");
    if (form?.classList.contains("is-expanded") && !event.target.closest("#search-form") && !event.target.closest("[data-action='mobile-search-toggle']")) {
      const input = form.querySelector("#search-input");
      collapseSearch();
    }
  });

  function collapseSearch() {
    const form = document.querySelector("#search-form");
    const toggle = document.querySelector(".mobile-search-toggle");
    if (!form) return;
    form.classList.remove("is-expanded");
    toggle?.setAttribute("aria-expanded", "false");
    document.querySelector("#search-suggestions")?.classList.remove("open");
  }
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      const form = document.querySelector("#search-form");
      const toggle = document.querySelector(".mobile-search-toggle");
      if (window.matchMedia?.("(max-width: 680px)")?.matches && form) {
        form.classList.add("is-expanded");
        toggle?.setAttribute("aria-expanded", "true");
      }
      window.setTimeout(() => document.querySelector("#search-input")?.focus({ preventScroll: true }), 0);
    }
    if (event.key === "Escape" && document.querySelector("#search-form.is-expanded")) {
      collapseSearch();
      document.querySelector(".mobile-search-toggle")?.focus({ preventScroll: true });
    }
  });
  document.querySelector("#search-form")?.addEventListener("submit", () => window.setTimeout(collapseSearch, 0));
  document.querySelector("#search-form")?.addEventListener("focusout", event => {
    if (event.relatedTarget && event.currentTarget.contains(event.relatedTarget)) return;
    if (!event.currentTarget.querySelector("#search-input")?.value.trim()) window.setTimeout(collapseSearch, 80);
  });

  // Anchor popovers and modal menus to the button that opened them.
  document.addEventListener("click", event => {
    const trigger = event.target.closest?.("[data-chat-actions-toggle],[data-chat-share-open],[data-edit-library],[data-action='detail-save']");
    if (!trigger) return;
    window.requestAnimationFrame(() => {
      const menu = trigger.closest(".av-chat-message-actions")?.querySelector(".av-chat-message-action-list")
        || document.querySelector(".av-chat-share-picker")
        || document.querySelector("#modal-root .av-library-editor");
      if (!menu) return;
      const triggerRect = trigger.getBoundingClientRect();
      const menuRect = menu.getBoundingClientRect();
      if (!menuRect.width || !menuRect.height) return;
      menu.style.setProperty("--menu-origin-x", clamp(triggerRect.left + triggerRect.width / 2 - menuRect.left, 0, menuRect.width) + "px");
      menu.style.setProperty("--menu-origin-y", clamp(triggerRect.top + triggerRect.height / 2 - menuRect.top, 0, menuRect.height) + "px");
    });
  }, true);

  // A shared sliding pill is used when a recommendation filter has one active choice.
  function updateGlideGroups() {
    const measurements = [];
    document.querySelectorAll("[data-glide-group]").forEach(group => {
      const active = group.querySelectorAll("[data-glide-pill][aria-pressed='true']");
      if (active.length !== 1) {
        measurements.push({ group, inactive: true });
        return;
      }
      const groupRect = group.getBoundingClientRect();
      const activeRect = active[0].getBoundingClientRect();
      measurements.push({
        group,
        x: activeRect.left - groupRect.left,
        y: activeRect.top - groupRect.top,
        width: activeRect.width,
        height: activeRect.height
      });
    });
    measurements.forEach(item => {
      if (item.inactive) {
        item.group.classList.remove("has-glide-active");
        return;
      }
      item.group.style.setProperty("--glide-x", item.x + "px");
      item.group.style.setProperty("--glide-y", item.y + "px");
      item.group.style.setProperty("--glide-width", item.width + "px");
      item.group.style.setProperty("--glide-height", item.height + "px");
      item.group.classList.add("has-glide-active");
    });
  }
  document.addEventListener("click", event => {
    if (event.target.closest?.("[data-glide-pill]")) window.setTimeout(updateGlideGroups, 0);
  });
  window.addEventListener("resize", updateGlideGroups);
  window.setTimeout(updateGlideGroups, 0);

  // Fade loaded content in only when a real skeleton was replaced.
  const page = document.querySelector("#page-content");
  if (page && "MutationObserver" in window) {
    const observer = new MutationObserver(records => {
      updateGlideGroups();
      const removedSkeleton = records.some(record => Array.from(record.removedNodes).some(node =>
        node.nodeType === 1 && (node.matches?.(".skeleton,.rank-row-skeleton,.card-row-skeleton") || node.querySelector?.(".skeleton,.rank-row-skeleton,.card-row-skeleton"))
      ));
      if (!removedSkeleton || page.querySelector(".skeleton,.rank-row-skeleton,.card-row-skeleton")) return;
      page.classList.remove("av-content-handoff");
      window.requestAnimationFrame(() => page.classList.add("av-content-handoff"));
      window.setTimeout(() => page.classList.remove("av-content-handoff"), 430);
    });
    observer.observe(page, { childList: true, subtree: true });
  }

  // Lightweight route transition; reduced-motion users get an immediate swap.
  function routeEnter() {
    if (reducedMotion()) return;
    const content = document.querySelector("#page-content");
    if (!content) return;
    content.classList.remove("av-route-enter");
    window.requestAnimationFrame(() => content.classList.add("av-route-enter"));
    window.setTimeout(() => content.classList.remove("av-route-enter"), 320);
  }
  window.addEventListener("animeverse:route", routeEnter);
  window.addEventListener("popstate", routeEnter);

  // Desktop-only pointer tilt: cache geometry on enter, update only transforms on move.
  if (window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches && !reducedMotion()) {
    const tiltRects = new WeakMap();
    document.addEventListener("pointerover", event => {
      const card = event.target.closest?.(".title-cover,.detail-poster");
      if (!card || card.contains(event.relatedTarget)) return;
      tiltRects.set(card, card.getBoundingClientRect());
      card.classList.add("av-tilt-active");
    });
    document.addEventListener("pointermove", event => {
      const card = event.target.closest?.(".title-cover,.detail-poster");
      const rect = card && tiltRects.get(card);
      if (!rect) return;
      const x = (event.clientX - rect.left) / Math.max(1, rect.width) - .5;
      const y = (event.clientY - rect.top) / Math.max(1, rect.height) - .5;
      card.style.setProperty("--av-tilt-x", (-y * 3.2).toFixed(2) + "deg");
      card.style.setProperty("--av-tilt-y", (x * 4.2).toFixed(2) + "deg");
    });
    document.addEventListener("pointerout", event => {
      const card = event.target.closest?.(".title-cover,.detail-poster");
      if (!card || card.contains(event.relatedTarget)) return;
      card.classList.remove("av-tilt-active");
      card.style.removeProperty("--av-tilt-x");
      card.style.removeProperty("--av-tilt-y");
      tiltRects.delete(card);
    });
  }

  // Small rubber-band resistance at the top/bottom edge of mobile sheets.
  if (!reducedMotion() && "ontouchstart" in window) {
    let pull = null;
    const sheetSelector = ".av-chat-window,.detail-modal,.av-library-editor,.av-delete-dialog";
    document.addEventListener("touchstart", event => {
      const sheet = event.target.closest?.(sheetSelector);
      if (!sheet || event.touches.length !== 1) return;
      const touch = event.touches[0];
      pull = { sheet, y: touch.clientY, x: touch.clientX, scrollMax: sheet.scrollHeight - sheet.clientHeight };
    }, { passive: true });
    document.addEventListener("touchmove", event => {
      if (!pull || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dy = touch.clientY - pull.y;
      const dx = touch.clientX - pull.x;
      if (Math.abs(dx) > Math.abs(dy) || Math.abs(dy) < 4) return;
      const atTop = pull.sheet.scrollTop <= 0 && dy > 0;
      const atBottom = pull.sheet.scrollTop >= pull.scrollMax - 1 && dy < 0;
      if (!atTop && !atBottom) return;
      pull.sheet.classList.add("av-elastic-pull","is-pulling");
      pull.sheet.style.transform = "translate3d(0," + clamp(dy * .14,-24,24) + "px,0)";
    }, { passive: true });
    const resetPull = () => {
      if (!pull) return;
      const sheet = pull.sheet;
      sheet.classList.remove("is-pulling");
      sheet.style.transform = "";
      window.setTimeout(() => sheet.classList.remove("av-elastic-pull"), 380);
      pull = null;
    };
    document.addEventListener("touchend", resetPull, { passive: true });
    document.addEventListener("touchcancel", resetPull, { passive: true });
  }
})();