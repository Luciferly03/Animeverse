(() => {
  const SUPABASE_URL = "https://nytgvprcjydzargtyxau.supabase.co";
  const SUPABASE_KEY = "sb_publishable_t-ddZ7p3PXS2yFEfvrKBxw_7eBFGHNp";
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  let mode = location.hash.includes("type=recovery") ? "update" : "login";
  let busy = false;
  const redirect = () => location.origin + location.pathname;
  document.body.classList.add("auth-required");
  const gate = document.createElement("div");
  gate.id = "auth-gate";
  document.body.append(gate);

  function showMessage(value, isError = false) {
    const el = gate.querySelector("#auth-message");
    if (!el) return;
    el.textContent = value || "";
    el.hidden = !value;
    el.classList.toggle("is-error", isError);
  }
  function render(message = "") {
    const signup = mode === "signup", reset = mode === "reset", update = mode === "update";
    const title = signup ? "Create your account" : reset ? "Reset your password" : update ? "Choose a new password" : "Welcome back";
    const subtitle = signup ? "Your anime universe starts here." : reset ? "We’ll send you a secure password reset link." : update ? "Choose a strong new password." : "Sign in to continue into ANIMEVERSE.";
    gate.innerHTML = '<main class="auth-screen"><section class="auth-art"><a class="auth-brand" href="#"><span class="brand-mark"><span>A</span></span><span>ANIME<span>VERSE</span></span></a><div class="auth-art-copy"><span class="eyebrow"><span class="eyebrow-dot"></span> DISCOVER. TRACK. CONNECT.</span><h1>Your next<br><em>obsession</em><br>starts here.</h1><p>Find stories that stay with you. Build your collection. Meet people who get it.</p></div><span class="auth-art-foot">A UNIVERSE BUILT AROUND YOUR TASTE</span></section><section class="auth-panel"><div class="auth-form-wrap"><div class="auth-mobile-brand"><span class="brand-mark"><span>A</span></span><span>ANIME<span>VERSE</span></span></div><div class="auth-kicker">YOUR PLACE IN THE VERSE</div><h2>' + title + '</h2><p class="auth-subtitle">' + subtitle + '</p>' +
      ((!reset && !update) ? '<div class="auth-socials"><button class="auth-social" type="button" data-provider="google"><b class="google-g">G</b> Continue with Google</button><button class="auth-social" type="button" data-provider="discord"><b class="discord-g">◈</b> Continue with Discord</button></div><div class="auth-divider"><span>OR CONTINUE WITH EMAIL</span></div>' : '') +
      '<form id="auth-form" class="auth-form">' +
      (signup ? '<label>Display name<input name="displayName" type="text" maxlength="32" autocomplete="nickname" placeholder="What should we call you?" required></label>' : '') +
      (!update ? '<label>Email address<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label>' : '') +
      (!reset ? '<label>' + (update ? 'New password' : 'Password') + '<input name="password" type="password" minlength="8" autocomplete="' + ((signup || update) ? 'new-password' : 'current-password') + '" placeholder="At least 8 characters" required></label>' : '') +
      '<button class="auth-submit" type="submit">' + (reset ? 'Send reset link' : update ? 'Update password' : signup ? 'Create account' : 'Sign in') + '<span>→</span></button></form><p id="auth-message" class="auth-message" role="status" aria-live="polite" hidden></p>' +
      (mode === 'login' ? '<div class="auth-links"><button type="button" data-mode="reset">Forgot password?</button><span>New to Animeverse? <button type="button" data-mode="signup">Create account</button></span></div>' : mode === 'signup' ? '<div class="auth-links"><span>Already have an account? <button type="button" data-mode="login">Sign in</button></span></div>' : '<div class="auth-links"><button type="button" data-mode="login">← Back to sign in</button></div>') +
      '<p class="auth-terms">By continuing, you agree to use ANIMEVERSE respectfully. Keep your account secure and never share your password.</p></div></section></main>';
    if (message) showMessage(message);
  }
  function enterApp() {
    document.body.classList.remove("auth-required");
    gate.remove();
    document.querySelector("#intro")?.classList.add("hidden");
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
    const displayName = String(data.get("displayName") || "").trim();
    busy = true;
    const button = form.querySelector("button[type=submit]");
    button.disabled = true; button.textContent = "Please wait…"; showMessage("");
    try {
      let result;
      if (mode === "signup") {
        result = await client.auth.signUp({ email, password, options: { data: { display_name: displayName }, emailRedirectTo: redirect() } });
        if (!result.error && !result.data.session) { showMessage("Account created. Check your email to confirm your address, then sign in."); return; }
      } else if (mode === "login") result = await client.auth.signInWithPassword({ email, password });
      else if (mode === "reset") {
        result = await client.auth.resetPasswordForEmail(email, { redirectTo: redirect() });
        if (result.error) throw result.error;
        showMessage("If an account exists for that email, a password reset link is on its way.");
        return;
      } else if (mode === "update") {
        result = await client.auth.updateUser({ password });
        if (result.error) throw result.error;
        mode = "login"; render("Password updated. Sign in with your new password."); return;
      }
      if (result?.error) throw result.error;
    } catch (error) { showMessage(error.message || "We couldn’t complete that request. Try again.", true); }
    finally {
      busy = false;
      const submitButton = gate.querySelector(".auth-submit");
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = (mode === "reset" ? "Send reset link" : mode === "update" ? "Update password" : mode === "signup" ? "Create account" : "Sign in") + "<span>→</span>";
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
      const result = await client.auth.signInWithOAuth({ provider: providerButton.dataset.provider, options: { redirectTo: redirect() } });
      if (result.error) { busy = false; showMessage(result.error.message, true); }
    }
  });
  gate.addEventListener("submit", (event) => {
    if (event.target.id === "auth-form") { event.preventDefault(); submit(event.target); }
  });
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-auth-signout]")) client?.auth.signOut();
  });
  render();
  if (!client) { showMessage("Could not load Supabase Auth. Check your connection and refresh.", true); return; }
  client.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") { mode = "update"; render(); return; }
    if (session?.user) enterApp();
    else {
      document.body.classList.add("auth-required");
      if (!document.body.contains(gate)) document.body.append(gate);
      render();
    }
  });
  client.auth.getSession().then(({ data, error }) => {
    if (error) showMessage("Could not verify your session. Please refresh.", true);
    else if (data.session?.user) enterApp();
  });
})();