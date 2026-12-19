(() => {
  const SUPABASE_URL = "https://nytgvprcjydzargtyxau.supabase.co";
  const SUPABASE_KEY = "sb_publishable_t-ddZ7p3PXS2yFEfvrKBxw_7eBFGHNp";
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  window.animeverseSupabase = client;
  let mode = location.hash.includes("type=recovery") ? "update" : "login";
  let busy = false;
  const redirect = () => location.origin + location.pathname;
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
  const GOOGLE_CLIENT_ID = "536499053717-gqvf9htcjd1t0pcaki74t9kd2dqbth54.apps.googleusercontent.com";
  let googleScriptPromise = null;
  let googleNonce = null;
  let googleSetupSequence = 0;

  function loadGoogleIdentity() {
    if (window.google?.accounts?.id) return Promise.resolve();
    if (googleScriptPromise) return googleScriptPromise;
    googleScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => window.google?.accounts?.id ? resolve() : reject(new Error("Google Sign-In could not initialize."));
      script.onerror = () => reject(new Error("Could not load Google Sign-In. Check your connection and try again."));
      document.head.appendChild(script);
    }).catch((error) => {
      googleScriptPromise = null;
      throw error;
    });
    return googleScriptPromise;
  }

  async function createGoogleNonce() {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const nonce = btoa(String.fromCharCode(...bytes));
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
    const hashedNonce = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    return { nonce, hashedNonce };
  }

  async function setupGoogleButton() {
    const sequence = ++googleSetupSequence;
    const host = gate.querySelector("#google-signin-button");
    if (!host) return;
    host.textContent = "Loading Google sign-in…";
    try {
      await loadGoogleIdentity();
      const { nonce, hashedNonce } = await createGoogleNonce();
      if (sequence !== googleSetupSequence || !host.isConnected) return;
      googleNonce = nonce;
      host.replaceChildren();
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredential,
        nonce: hashedNonce,
        ux_mode: "popup",
        auto_select: false,
        cancel_on_tap_outside: true
      });
      window.google.accounts.id.renderButton(host, {
        type: "standard",
        theme: "filled_black",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        logo_alignment: "left",
        width: Math.min(360, Math.max(200, Math.floor(host.getBoundingClientRect().width || 360)))
      });
    } catch (error) {
      if (sequence === googleSetupSequence && host.isConnected) {
        host.textContent = "Google sign-in unavailable";
        showMessage(error.message || "Could not load Google sign-in. Please refresh and try again.", true);
      }
    }
  }

  async function handleGoogleCredential(response) {
    if (!client || busy || !response?.credential || !googleNonce) {
      if (!response?.credential) showMessage("Google did not return a sign-in credential. Please try again.", true);
      return;
    }
    const nonce = googleNonce;
    googleNonce = null;
    busy = true;
    const host = gate.querySelector("#google-signin-button");
    if (host) { host.style.opacity = ".55"; host.style.pointerEvents = "none"; }
    showMessage("Signing in with Google…");
    try {
      const { error } = await client.auth.signInWithIdToken({
        provider: "google",
        token: response.credential,
        nonce
      });
      if (error) throw error;
    } catch (error) {
      showMessage(error.message || "Google sign-in failed. Please try again.", true);
    } finally {
      busy = false;
      if (host?.isConnected) {
        host.style.opacity = "";
        host.style.pointerEvents = "";
        setupGoogleButton();
      }
    }
  }

  function render(message = "") {
    const signup = mode === "signup", reset = mode === "reset", update = mode === "update";
    const setPassword = mode === "set-password";
    const title = signup ? "Create your account" : reset ? "Reset your password" : update || setPassword ? "Create your password" : "Welcome to ANIMEVERSE";
    const subtitle = signup ? "Start with your email. We’ll verify it before you create a password." : reset ? "We’ll send you a secure password reset link." : setPassword ? "Your email is verified. Now secure your ANIMEVERSE account." : update ? "Choose a strong new password." : "Your next favourite story is waiting.";
    const googleIcon = '<svg class="oauth-icon google-icon" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4.1 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 18Z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2Z"/></svg>';
    const discordIcon = '<svg class="oauth-icon discord-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.7 5.2a18.2 18.2 0 0 0-4.5-1.4.1.1 0 0 0-.1.1c-.2.4-.5.9-.6 1.3a16.5 16.5 0 0 0-5 0c-.2-.4-.4-.9-.6-1.3a.1.1 0 0 0-.1-.1 18.2 18.2 0 0 0-4.5 1.4.1.1 0 0 0 0 0C1.4 9 0.7 13.1 1.1 17.2a.1.1 0 0 0 0 .1 18.4 18.4 0 0 0 5.5 2.8.1.1 0 0 0 .1 0c.4-.6.8-1.2 1.1-1.9a.1.1 0 0 0 0-.1 12 12 0 0 1-1.7-.8.1.1 0 0 1 0-.2l.3-.3a.1.1 0 0 1 .1 0c3.6 1.7 7.5 1.7 11.1 0a.1.1 0 0 1 .1 0l.3.3a.1.1 0 0 1 0 .2 12 12 0 0 1-1.7.8.1.1 0 0 0 0 .1c.3.7.7 1.3 1.1 1.9a.1.1 0 0 0 .1 0 18.3 18.3 0 0 0 5.5-2.8.1.1 0 0 0 0-.1c.5-4.7-.8-8.8-3.4-12.5a.1.1 0 0 0-.1 0ZM8 14.9c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2Zm8 0c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2Z"/></svg>';
    gate.innerHTML = '<main class="auth-screen auth-screen-clean"><div class="auth-clean-shell">' +
      '<a class="auth-clean-brand" href="#" aria-label="ANIMEVERSE home"><span class="brand-mark"><img src="assets/animeverse-mark.svg" alt="" /></span><span class="auth-clean-wordmark">ANIME<span>VERSE</span></span></a>' +
      '<section class="auth-clean-card" aria-labelledby="auth-title">' +
      '<div class="auth-clean-heading"><div class="auth-kicker">YOUR UNIVERSE STARTS HERE</div><h1 id="auth-title">' + title + '</h1><p>' + subtitle + '</p></div>' +
      ((!reset && !update && !setPassword) ? '<div class="auth-mode-switch" role="group" aria-label="Account access"><button type="button" data-mode="login" class="' + (!signup ? 'active' : '') + '">Sign in</button><button type="button" data-mode="signup" class="' + (signup ? 'active' : '') + '">Create account</button></div>' : '') +
      '<form id="auth-form" class="auth-form auth-form-clean">' +
      (!update && !setPassword ? '<label>Email address<input name="email" type="email" autocomplete="email" placeholder="name@example.com" required></label>' : '') +
      ((!signup && !reset) ? '<label>Password<input name="password" type="password" minlength="8" autocomplete="' + ((update || setPassword) ? 'new-password' : 'current-password') + '" placeholder="' + (update || setPassword ? 'At least 8 characters' : 'Enter your password') + '" required></label>' : '') +
      ((update || setPassword) ? '<label>Confirm password<input name="passwordConfirm" type="password" minlength="8" autocomplete="new-password" placeholder="Re-enter your password" required></label>' : '') +
      (mode === 'login' ? '<div class="auth-forgot-row"><button type="button" data-mode="reset">Forgot password?</button></div>' : '') +
      '<button class="auth-submit auth-submit-clean" type="submit">' + (reset ? 'Send reset link' : update || setPassword ? 'Save password' : signup ? 'Verify email' : 'Sign in') + '<span>→</span></button></form>' +
      ((!reset && !update && !setPassword) ? '<div class="auth-divider auth-divider-clean"><span>OR CONTINUE WITH</span></div><div class="oauth-stack"><div id="google-signin-button" class="google-signin-host" aria-label="Continue with Google"></div><button class="oauth-button" type="button" data-provider="discord">' + discordIcon + '<span>Continue with Discord</span></button></div>' : '') +
      '<p id="auth-message" class="auth-message" role="status" aria-live="polite" hidden></p>' +
      '<p class="auth-terms auth-terms-clean">By continuing, you agree to ANIMEVERSE’s terms and acknowledge its privacy policy.</p></section>' +
      '<footer class="auth-clean-footer"><span>© ANIMEVERSE</span><span>DISCOVER. TRACK. CONNECT.</span></footer></div></main>';
    setupGoogleButton();
    if (message) showMessage(message);
  }
  function enterApp() {
    document.querySelector("#intro")?.classList.add("hidden");
    document.body.classList.remove("auth-required");
    gate.remove();
    window.dispatchEvent(new Event("animeverse:authenticated"));
    const actions = document.querySelector(".topbar-actions");
    if (actions && !document.querySelector("[data-auth-signout]")) {
      const out = document.createElement("button");
      out.type = "button"; out.className = "auth-signout"; out.dataset.authSignout = "true"; out.textContent = "Sign out";
      actions.append(out);
    }
  }
  async function submit(form) {
    if (!client || busy) { showMessage("Authentication is unavailable. Refresh and try again.", true); return; }
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim().toLowerCase();
    const password = String(data.get("password") || "");
    const passwordConfirm = String(data.get("passwordConfirm") || "");
    const displayName = String(data.get("displayName") || "").trim();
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
        result = await client.auth.updateUser({ password });
        if (result.error) throw result.error;
        if (mode === "set-password") {
          const user = (await client.auth.getUser()).data.user;
          const metadata = { ...(user?.user_metadata || {}), password_setup_required: false };
          const cleared = await client.auth.updateUser({ data: metadata });
          if (cleared.error) throw cleared.error;
          enterApp();
          return;
        }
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
    if (event.target.closest("[data-auth-signout]")) {
      client?.auth.signOut().then(() => window.dispatchEvent(new Event("animeverse:signed-out")));
    }
  });
  render();
  if (!client) {
    revealGateAfterIntro();
    showMessage("Could not load Supabase Auth. Check your connection and refresh.", true);
    return;
  }
  client.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") { mode = "update"; render(); revealGateAfterIntro(); return; }
    if (session?.user) {
      if (session.user.user_metadata?.password_setup_required) { mode = "set-password"; render(); gate.style.visibility = "visible"; }
      else enterApp();
    }
    else {
      document.body.classList.add("auth-required");
      if (!document.body.contains(gate)) document.body.append(gate);
      render();
      revealGateAfterIntro();
    }
  });
  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      revealGateAfterIntro();
      showMessage("Could not verify your session. Please refresh.", true);
    } else if (data.session?.user) {
      if (data.session.user.user_metadata?.password_setup_required) { mode = "set-password"; render(); gate.style.visibility = "visible"; }
      else enterApp();
    } else {
      document.body.classList.add("auth-required");
      if (!document.body.contains(gate)) document.body.append(gate);
      render();
      revealGateAfterIntro();
    }
  });
})();