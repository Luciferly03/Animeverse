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
  gate.style.visibility = "hidden";
  window.setTimeout(() => { if (gate.isConnected) gate.style.visibility = "visible"; }, 3150);

  function showMessage(value, isError = false) {
    const el = gate.querySelector("#auth-message");
    if (!el) return;
    el.textContent = value || "";
    el.hidden = !value;
    el.classList.toggle("is-error", isError);
  }
  function render(message = "") {
    const signup = mode === "signup", reset = mode === "reset", update = mode === "update";
    const title = signup ? "Create your account" : reset ? "Reset your password" : update ? "Choose a new password" : "Enter ANIMEVERSE";
    const subtitle = signup ? "Your anime universe starts here." : reset ? "We’ll send you a secure password reset link." : update ? "Choose a strong new password." : "Sign in and step into a universe built around your taste.";
    gate.innerHTML = '<main class="auth-screen"><section class="auth-art"><a class="auth-brand" href="#"><span class="brand-mark"><img src="assets/animeverse-mark.svg" alt="" /></span><span>ANIME<span>VERSE</span></span></a><div class="auth-art-copy"><span class="eyebrow"><span class="eyebrow-dot"></span> DISCOVER. TRACK. CONNECT.</span><h1>Your next<br><em>obsession</em><br>starts here.</h1><p>Find stories that stay with you. Build your collection. Meet people who get it.</p></div><span class="auth-art-foot">A UNIVERSE BUILT AROUND YOUR TASTE</span></section><section class="auth-panel"><div class="auth-form-wrap"><div class="auth-mobile-brand"><span class="brand-mark"><img src="assets/animeverse-mark.svg" alt="" /></span><span>ANIME<span>VERSE</span></span></div><div class="auth-kicker">YOUR PLACE IN THE VERSE</div><h2>' + title + '</h2><p class="auth-subtitle">' + subtitle + '</p>' +
      
      '<form id="auth-form" class="auth-form">' +
      (signup ? '<label>Display name<input name="displayName" type="text" maxlength="32" autocomplete="nickname" placeholder="What should we call you?" required></label>' : '') +
      (!update ? '<label>Email address<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label>' : '') +
      (!reset ? '<label>' + (update ? 'New password' : 'Password') + '<input name="password" type="password" minlength="8" autocomplete="' + ((signup || update) ? 'new-password' : 'current-password') + '" placeholder="At least 8 characters" required></label>' : '') +
      '<button class="auth-submit" type="submit">' + (reset ? 'Send reset link' : update ? 'Update password' : signup ? 'Create account' : 'Sign in') + '<span>→</span></button></form>' + ((!reset && !update) ? '<div class="auth-divider"><span>OR CONTINUE WITH</span></div>' + "<div class=\"auth-socials\"><button class=\"auth-social\" type=\"button\" data-provider=\"google\"><svg class=\"provider-logo google-logo\" viewBox=\"0 0 48 48\" aria-hidden=\"true\"><path fill=\"#4285F4\" d=\"M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.9c-.58 2.96-2.26 5.48-4.73 7.18l7.64 5.92c4.46-4.13 7.17-10.2 7.17-17.57Z\"/><path fill=\"#34A853\" d=\"M24 48c6.48 0 11.93-2.13 15.9-5.78l-7.64-5.92c-2.12 1.42-4.84 2.2-8.26 2.2-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z\"/><path fill=\"#FBBC05\" d=\"M10.54 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.2A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.98-6.19Z\"/><path fill=\"#EA4335\" d=\"M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z\"/></svg> Continue with Google</button><button class=\"auth-social\" type=\"button\" data-provider=\"discord\"><svg class=\"provider-logo discord-logo\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M19.73 5.14A18.3 18.3 0 0 0 15.2 3.75a.07.07 0 0 0-.08.04c-.2.36-.43.84-.59 1.22a16.8 16.8 0 0 0-5.06 0c-.16-.39-.4-.86-.6-1.22a.08.08 0 0 0-.08-.04 18.2 18.2 0 0 0-4.53 1.39.07.07 0 0 0-.03.03C1.35 9.43.56 13.58.96 17.68c0 .02.01.04.03.05a18.4 18.4 0 0 0 5.55 2.8.08.08 0 0 0 .09-.03c.43-.59.81-1.21 1.14-1.87a.08.08 0 0 0-.04-.11 12.1 12.1 0 0 1-1.73-.83.08.08 0 0 1-.01-.13l.35-.28a.08.08 0 0 1 .08-.01c3.63 1.66 7.56 1.66 11.15 0a.08.08 0 0 1 .08.01l.35.28a.08.08 0 0 1-.01.13c-.55.32-1.13.6-1.73.83a.08.08 0 0 0-.04.11c.33.66.71 1.28 1.14 1.87a.08.08 0 0 0 .09.03 18.3 18.3 0 0 0 5.55-2.8.08.08 0 0 0 .03-.05c.48-4.74-.8-8.85-3.38-12.51a.06.06 0 0 0-.03-.03ZM8.02 14.9c-1.09 0-1.99-1-1.99-2.23 0-1.23.88-2.23 1.99-2.23 1.12 0 2.01 1.01 1.99 2.23 0 1.23-.88 2.23-1.99 2.23Zm7.96 0c-1.09 0-1.99-1-1.99-2.23 0-1.23.88-2.23 1.99-2.23 1.12 0 2.01 1.01 1.99 2.23 0 1.23-.87 2.23-1.99 2.23Z\"/></svg> Continue with Discord</button></div>" : '') + '<p id="auth-message" class="auth-message" role="status" aria-live="polite" hidden></p>' +
      (mode === 'login' ? '<div class="auth-links"><button type="button" data-mode="reset">Forgot password?</button><span>New to Animeverse? <button type="button" data-mode="signup">Create account</button></span></div>' : mode === 'signup' ? '<div class="auth-links"><span>Already have an account? <button type="button" data-mode="login">Sign in</button></span></div>' : '<div class="auth-links"><button type="button" data-mode="login">← Back to sign in</button></div>') +
      '<p class="auth-terms">By continuing, you agree to use ANIMEVERSE respectfully. Keep your account secure and never share your password.</p></div></section></main>';
    if (message) showMessage(message);
  }
  function enterApp() {
    document.body.classList.remove("auth-required");
    gate.remove();
    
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
  document.addEventListener("click", (event) => {
    if (event.target.closest("#skip-intro")) gate.style.visibility = "visible";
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