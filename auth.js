(() => {
  const SUPABASE_URL = "https://nytgvprcjydzargtyxau.supabase.co";
  const SUPABASE_KEY = "sb_publishable_t-ddZ7p3PXS2yFEfvrKBxw_7eBFGHNp";
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  window.animeverseSupabase = client;
  let mode = location.hash.includes("type=recovery") ? "update" : "login";
  let busy = false;
  let recoveryDismissed = false;
  let signOutBusy = false;
  const CANONICAL_ORIGIN = "https://www.animeverse.aclclouds.online";
  const redirect = () => CANONICAL_ORIGIN + "/";
  const LOCAL_ACCOUNT_KEYS = ["animeverse-library","animeverse-ratings","animeverse-rating-details","animeverse-first-impressions","animeverse-reviews","animeverse-cloud-owner","animeverse-synced-review-fingerprints"];
  document.body.classList.add("auth-required");
  const gate = document.createElement("div");
  gate.id = "auth-gate";
  document.body.append(gate);
  gate.style.visibility = "hidden";

  function showMessage(value, isError = false) {
    const el = gate.querySelector("#auth-message");
    if (!el) return;
    el.textContent = value || "";
    el.hidden = !value;
    el.classList.toggle("is-error", isError);
  }

  function render(message = "") {
    const signup = mode === "signup", reset = mode === "reset", update = mode === "update";
    const setPassword = mode === "set-password";
    const title = signup ? "Create your account" : reset ? "Reset your password" : update || setPassword ? "Create your password" : "Welcome to ANIMEVERSE";
    const subtitle = signup ? "Start with your email. We’ll verify it before you create a password." : reset ? "We’ll send you a secure password reset link." : setPassword ? "Your email is verified. Now secure your ANIMEVERSE account." : update ? "Choose a strong new password." : "Your next favorite story is waiting.";
    const googleIcon = '<svg class="oauth-icon google-icon" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4.1 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 18Z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2Z"/></svg>';
    const discordIcon = '<svg class="oauth-icon discord-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.7 5.2a18.2 18.2 0 0 0-4.5-1.4.1.1 0 0 0-.1.1c-.2.4-.5.9-.6 1.3a16.5 16.5 0 0 0-5 0c-.2-.4-.4-.9-.6-1.3a.1.1 0 0 0-.1-.1 18.2 18.2 0 0 0-4.5 1.4.1.1 0 0 0 0 0C1.4 9 0.7 13.1 1.1 17.2a.1.1 0 0 0 0 .1 18.4 18.4 0 0 0 5.5 2.8.1.1 0 0 0 .1 0c.4-.6.8-1.2 1.1-1.9a.1.1 0 0 0 0-.1 12 12 0 0 1-1.7-.8.1.1 0 0 1 0-.2l.3-.3a.1.1 0 0 1 .1 0c3.6 1.7 7.5 1.7 11.1 0a.1.1 0 0 1 .1 0l.3.3a.1.1 0 0 1 0 .2 12 12 0 0 1-1.7.8.1.1 0 0 0 0 .1c.3.7.7 1.3 1.1 1.9a.1.1 0 0 0 .1 0 18.3 18.3 0 0 0 5.5-2.8.1.1 0 0 0 0-.1c.5-4.7-.8-8.8-3.4-12.5a.1.1 0 0 0-.1 0ZM8 14.9c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2Zm8 0c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2Z"/></svg>';
    gate.innerHTML = '<main class="auth-screen auth-screen-clean"><div class="auth-clean-shell">' +
      '<a class="auth-clean-brand" href="#" aria-label="ANIMEVERSE home"><span class="brand-mark"><img src="assets/animeverse-mark.svg" alt="" /></span><span class="auth-clean-wordmark">ANIME<span>VERSE</span></span></a>' +
      '<section class="auth-clean-card" aria-labelledby="auth-title"><button class="auth-close-button" type="button" data-auth-close aria-label="Close sign in and continue as guest">×</button>' +
      '<div class="auth-clean-heading"><div class="auth-kicker">YOUR UNIVERSE STARTS HERE</div><h1 id="auth-title">' + title + '</h1><p>' + subtitle + '</p></div>' +
      ((!reset && !update && !setPassword) ? '<div class="auth-mode-switch" role="group" aria-label="Account access"><button type="button" data-mode="login" class="' + (!signup ? 'active' : '') + '">Sign in</button><button type="button" data-mode="signup" class="' + (signup ? 'active' : '') + '">Create account</button></div>' : '') +
      '<form id="auth-form" class="auth-form auth-form-clean">' +
      (!update && !setPassword ? '<label>Email address<input name="email" type="email" autocomplete="email" placeholder="name@example.com" required></label>' : '') +
      ((!signup && !reset) ? '<label>Password<input name="password" type="password" ' + ((update || setPassword) ? 'minlength="8" ' : '') + 'autocomplete="' + ((update || setPassword) ? 'new-password' : 'current-password') + '" placeholder="' + (update || setPassword ? 'At least 8 characters' : 'Enter your password') + '" required></label>' : '') +
      ((update || setPassword) ? '<label>Confirm password<input name="passwordConfirm" type="password" minlength="8" autocomplete="new-password" placeholder="Re-enter your password" required></label>' : '') +
      (mode === 'login' ? '<div class="auth-forgot-row"><button type="button" data-mode="reset">Forgot password?</button></div>' : '') +
      '<button class="auth-submit auth-submit-clean" type="submit">' + (reset ? 'Send reset link' : update || setPassword ? 'Save password' : signup ? 'Verify email' : 'Sign in') + '<span>→</span></button></form>' +
      ((!reset && !update && !setPassword) ? '<div class="auth-divider auth-divider-clean"><span>OR CONTINUE WITH</span></div><div class="oauth-stack"><button class="oauth-button" type="button" data-provider="google">' + googleIcon + '<span>Continue with Google</span></button><button class="oauth-button" type="button" data-provider="discord">' + discordIcon + '<span>Continue with Discord</span></button></div>' : '') +
      '<p id="auth-message" class="auth-message" role="status" aria-live="polite" hidden></p>' +
      '<p class="auth-terms auth-terms-clean">By continuing, you agree to ANIMEVERSE’s <a href="/legal.html#terms" target="_blank" rel="noopener noreferrer">Terms</a> and acknowledge its <a href="/legal.html#privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</p><button class="auth-guest-link" type="button" data-auth-guest>Continue exploring as guest</button></section>' +
      '<footer class="auth-clean-footer"><span>© ANIMEVERSE</span><span>DISCOVER. TRACK. CONNECT.</span></footer></div></main>';
    if (message) showMessage(message);
  }
  function dismissPasswordFlow() {
    recoveryDismissed = true;
    mode = "login";
    try { history.replaceState(history.state, "", location.pathname + location.search); } catch {}
    void client?.auth.signOut({ scope: "local" }).catch(error => console.warn("Could not clear the temporary recovery session:", error));
    enterGuestMode();
  }

  function showSignOutDialog() {
    if (document.querySelector("#av-signout-dialog") || signOutBusy) return;
    const root = document.createElement("div");
    root.id = "av-signout-dialog";
    root.className = "av-signout-backdrop";
    root.innerHTML = '<section class="av-signout-dialog" role="dialog" aria-modal="true" aria-labelledby="av-signout-title"><button type="button" class="av-signout-close" data-signout-cancel aria-label="Close">×</button><span class="av-signout-kicker">ACCOUNT SECURITY</span><h2 id="av-signout-title">Sign out of ANIMEVERSE?</h2><p>Your cloud account and saved data stay safe. You can sign back in anytime.</p><label class="av-signout-clear"><input type="checkbox" id="av-signout-clear-local"><span><strong>Clear local data on this device</strong><small>Remove this device’s cached library, ratings and reviews after signing out.</small></span></label><div class="av-signout-actions"><button type="button" class="button button-secondary" data-signout-cancel>Cancel</button><button type="button" class="button button-danger" data-signout-confirm>Sign out</button></div></section>';
    document.body.append(root);
    root.querySelector("[data-signout-confirm]")?.focus();
  }

  async function performSignOut() {
    if (signOutBusy || !client) return;
    signOutBusy = true;
    const root = document.querySelector("#av-signout-dialog");
    const confirm = root?.querySelector("[data-signout-confirm]");
    const cancel = root?.querySelector("[data-signout-cancel]");
    const clearLocal = !!root?.querySelector("#av-signout-clear-local")?.checked;
    if (confirm) { confirm.disabled = true; confirm.textContent = "Signing out…"; }
    if (cancel) cancel.disabled = true;
    try {
      const { error } = await client.auth.signOut();
      if (error) throw error;
      if (clearLocal) LOCAL_ACCOUNT_KEYS.forEach(key => localStorage.removeItem(key));
      root?.remove();
      window.dispatchEvent(new Event("animeverse:signed-out"));
      window.AVApp?.toast("Signed out.");
    } catch (error) {
      signOutBusy = false;
      if (confirm) { confirm.disabled = false; confirm.textContent = "Sign out"; }
      if (cancel) cancel.disabled = false;
      window.AVApp?.toast(error?.message || "Could not sign out. Please try again.");
      return;
    }
    signOutBusy = false;
  }

  function setAccessMode(eventName) {
    document.querySelector("#intro")?.classList.add("hidden");
    document.body.classList.remove("auth-required");
    gate.remove();
    window.dispatchEvent(new Event(eventName));
  }
  const enterApp = () => setAccessMode("animeverse:authenticated");
  const enterGuestMode = () => setAccessMode("animeverse:guest");
  function showAuthGate() {
    if (mode !== "update" && mode !== "set-password") mode = "login";
    document.body.classList.add("auth-required");
    if (!document.body.contains(gate)) document.body.append(gate);
    render();
    gate.style.visibility = "visible";
  }
  async function submit(form) {
    if (!client || busy) { showMessage("Authentication is unavailable. Refresh and try again.", true); return; }
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim().toLowerCase();
    const password = String(data.get("password") || "");
    const passwordConfirm = String(data.get("passwordConfirm") || "");
    busy = true;
    const button = form.querySelector("button[type=submit]");
    button.disabled = true; button.textContent = "Please wait…"; showMessage("");
    try {
      let result;
      if (mode === "signup") {
        if (!email) throw new Error("Enter your email address.");
        const temporaryPassword = "Av9K" + Array.from(crypto.getRandomValues(new Uint8Array(28)), b => b.toString(16).padStart(2, "0")).join("");
        result = await client.auth.signUp({ email, password: temporaryPassword, options: { data: { password_setup_required: true }, emailRedirectTo: redirect() } });
        if (result.error) throw result.error;
        if (Array.isArray(result.data.user?.identities) && result.data.user.identities.length === 0) {
          showMessage("We couldn’t start a new signup with that address. If you already have an ANIMEVERSE account, choose Sign in or Forgot password.");
          return;
        }
        showMessage("Verification email sent. Open the link in your inbox; then you’ll create your password.");
        return;
      } else if (mode === "login") result = await client.auth.signInWithPassword({ email, password });
      else if (mode === "reset") {
        result = await client.auth.resetPasswordForEmail(email, { redirectTo: redirect() });
        if (result.error) throw result.error;
        showMessage("If an account exists for that email, a password reset link is on its way.");
        return;
      } else if (mode === "update" || mode === "set-password") {
        if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) throw new Error("Use at least 8 characters with uppercase, lowercase, and a number.");
        if (password !== passwordConfirm) throw new Error("The passwords do not match. Please re-enter them.");
        if (mode === "set-password") {
          const { data: currentUser, error: userError } = await client.auth.getUser();
          if (userError) throw userError;
          const metadata = { ...(currentUser.user?.user_metadata || {}), password_setup_required: false };
          result = await client.auth.updateUser({ password, data: metadata });
        } else {
          result = await client.auth.updateUser({ password });
        }
        if (result.error) throw result.error;
        if (mode === "set-password") { enterApp(); return; }
        mode = "login"; render("Password updated. Sign in with your new password."); return;
      }
      if (result?.error) throw result.error;
    } catch (error) { showMessage(error.message || "We couldn’t complete that request. Try again.", true); }
    finally {
      busy = false;
      const submitButton = gate.querySelector(".auth-submit");
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = (mode === "reset" ? "Send reset link" : mode === "update" || mode === "set-password" ? "Save password" : mode === "signup" ? "Verify email" : "Sign in") + "<span>→</span>";
      }
    }
  }
  gate.addEventListener("click", async (event) => {
    const modeButton = event.target.closest("[data-mode]");
    if (modeButton) { mode = modeButton.dataset.mode; render(); return; }
    const providerButton = event.target.closest("[data-provider]");
    if (providerButton) {
      if (!client || busy) return;
      busy = true; showMessage("Connecting to " + providerButton.dataset.provider + "…");
      providerButton.disabled = true;
      try {
        const result = await client.auth.signInWithOAuth({ provider: providerButton.dataset.provider, options: { redirectTo: redirect() } });
        if (result.error) throw result.error;
      } catch (error) {
        busy = false;
        providerButton.disabled = false;
        showMessage(error.message || "Could not connect to this provider. Please try again.", true);
      }
    }
  });
  gate.addEventListener("submit", (event) => {
    if (event.target.id === "auth-form") { event.preventDefault(); submit(event.target); }
  });
  const revealGateAfterIntro = () => {
    const intro = document.querySelector("#intro");
    if (intro && !intro.classList.contains("hidden")) {
      window.addEventListener("animeverse:intro-dismissed", () => {
        gate.style.visibility = "visible";
      }, { once: true });
    } else {
      gate.style.visibility = "visible";
    }
  };
  document.addEventListener("click", (event) => {
    if (event.target.closest("#skip-intro")) {
      const intro = document.querySelector("#intro");
      intro?.classList.add("hidden");
      intro?.setAttribute("aria-hidden", "true");
      window.dispatchEvent(new Event("animeverse:intro-dismissed"));
      gate.style.visibility = "visible";
    }
    if (event.target.closest("[data-auth-open]")) {
      event.preventDefault();
      recoveryDismissed = false;
      showAuthGate();
    }
    if (event.target.closest("[data-auth-close]") || event.target.closest("[data-auth-guest]")) {
      event.preventDefault();
      if (mode === "update" || mode === "set-password") dismissPasswordFlow();
      else enterGuestMode();
    }
    if (event.target.closest("[data-auth-signout]")) {
      event.preventDefault();
      showSignOutDialog();
      return;
    }
    if (event.target.closest("[data-signout-cancel]")) {
      document.querySelector("#av-signout-dialog")?.remove();
      return;
    }
    if (event.target.closest("[data-signout-confirm]")) {
      event.preventDefault();
      void performSignOut();
      return;
    }
    if (event.target.classList?.contains("av-signout-backdrop")) {
      document.querySelector("#av-signout-dialog")?.remove();
    }
  });
  render();
  if (!client) {
    revealGateAfterIntro();
    showMessage("Could not load Supabase Auth. Check your connection and refresh.", true);
    return;
  }
  client.auth.onAuthStateChange((event, session) => {
    if (recoveryDismissed) { enterGuestMode(); return; }
    if (event === "PASSWORD_RECOVERY") {
      mode = "update";
      render();
      revealGateAfterIntro();
      return;
    }
    if (session?.user) {
      // Keep the recovery form stable across TOKEN_REFRESHED / USER_UPDATED events.
      if (mode === "update") {
        if (!document.body.contains(gate)) document.body.append(gate);
        gate.style.visibility = "visible";
        return;
      }
      if (session.user.user_metadata?.password_setup_required) {
        if (mode !== "set-password") { mode = "set-password"; render(); }
        gate.style.visibility = "visible";
      } else enterApp();
    } else if (mode === "update" || mode === "set-password") {
      showAuthGate();
    } else enterGuestMode();
  });

})();