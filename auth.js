(() => {
  const SUPABASE_URL = "https://nytgvprcjydzargtyxau.supabase.co";
  const SUPABASE_KEY = "sb_publishable_t-ddZ7p3PXS2yFEfvrKBxw_7eBFGHNp";
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: "pkce" } });
  window.animeverseSupabase = client;
  let mode = "login";
  let pendingAuthContext = "";
  let pendingSignupEmail = "";
  let otpResendSeconds = 0;
  let otpResendInterval = null;
  let busy = false;
  const LAST_AUTH_METHOD_KEY = "animeverse-last-auth-method";
  const PENDING_AUTH_METHOD_KEY = "animeverse-pending-auth-method";
  function getLastAuthMethod() { try { const value = localStorage.getItem(LAST_AUTH_METHOD_KEY); return ["google","discord","email"].includes(value) ? value : ""; } catch { return ""; } }
  function rememberAuthMethod(method) { if (!["google","discord","email"].includes(method)) return; try { localStorage.setItem(LAST_AUTH_METHOD_KEY, method); localStorage.removeItem(PENDING_AUTH_METHOD_KEY); } catch {} }
  function consumePendingAuthMethod() { try { const method = localStorage.getItem(PENDING_AUTH_METHOD_KEY); if (["google","discord"].includes(method)) rememberAuthMethod(method); } catch {} }
  let signOutPending = false;
  let authInitializing = true;
  let recoveryLinkDetected = false;
  let recoveryReady = false;
  let recoverySessionOwned = false;
  let recoveryDismissed = false;
  const CANONICAL_ORIGIN = "https://www.animeverse.aclclouds.online";
  const initialUrl = new URL(location.href);
  const initialHash = new URLSearchParams(initialUrl.hash.replace(/^#/, ""));
  recoveryLinkDetected = initialHash.get("type") === "recovery" || initialUrl.searchParams.get("av_auth") === "recovery";
  const redirect = (flow = "") => {
    const url = new URL(location.pathname || "/", CANONICAL_ORIGIN);
    if (flow) url.searchParams.set("av_auth", flow);
    return url.toString();
  };
  function clearRecoveryUrl() {
    const url = new URL(location.href);
    ["code", "av_auth", "error", "error_code", "error_description"].forEach(key => url.searchParams.delete(key));
    url.hash = "";
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  function showRecoveryExpired(message = "Reset link expired — request a new one.") {
    recoveryReady = false;
    mode = "recovery-expired";
    clearRecoveryUrl();
    showAuthGate();
    showMessage(message, true);
  }
  function dismissRecovery() {
    recoveryDismissed = true;
    recoveryLinkDetected = false;
    recoveryReady = false;
    mode = "login";
    clearRecoveryUrl();
    if (recoverySessionOwned) {
      recoverySessionOwned = false;
      Promise.resolve(client?.auth.signOut({ scope: "local" })).catch(() => {});
    }
    enterGuestMode();
  }
  document.body.classList.add("auth-required");
  const gate = document.createElement("div");
  gate.id = "auth-gate";
  document.body.append(gate);
  gate.style.visibility = "hidden";

  function startOtpResendCountdown() {
    if (otpResendInterval) clearInterval(otpResendInterval);
    otpResendSeconds = 60;
    const update = () => {
      const button = gate.querySelector("[data-resend-code]");
      if (button) { button.disabled = otpResendSeconds > 0 || busy; button.textContent = otpResendSeconds > 0 ? "Resend code in " + otpResendSeconds + "s" : "Resend code"; }
      if (otpResendSeconds <= 0 && otpResendInterval) { clearInterval(otpResendInterval); otpResendInterval = null; }
    };
    update();
    otpResendInterval = setInterval(() => { otpResendSeconds = Math.max(0, otpResendSeconds - 1); update(); }, 1000);
  }
  function showMessage(value, isError = false) {
    const el = gate.querySelector("#auth-message");
    if (!el) return;
    el.textContent = value || "";
    el.hidden = !value;
    el.classList.toggle("is-error", isError);
  }
  function showSignupRecoveryMessage(value = "You already have an account with this email. Sign in or reset your password to continue.") {
    const el = gate.querySelector("#auth-message");
    if (!el) return;
    el.textContent = value;
    el.hidden = false;
    el.classList.add("is-error");
    const actions = document.createElement("div");
    actions.className = "auth-message-actions";
    [["login","Sign in"],["reset","Reset password"],["resend","Resend verification code"]].forEach(([next,label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.signupRecoveryMode = next;
      button.textContent = label;
      actions.append(button);
    });
    el.append(actions);
  }

  function render(message = "") {
    const signup = mode === "signup", otp = mode === "otp", reset = mode === "reset" || mode === "recovery-expired", update = mode === "update";
    const setPassword = mode === "set-password";
    const lastUsedMethod = getLastAuthMethod();
    const title = otp ? "Check your inbox" : signup ? "Create your account" : reset ? "Reset your password" : update || setPassword ? "Create your password" : "Welcome to ANIMEVERSE";
    const subtitle = otp ? "Enter the verification code we sent to your email address." : signup ? "Choose your password now. We’ll verify your email before you enter ANIMEVERSE." : mode === "recovery-expired" ? "This link is expired or incomplete. Enter your email below to request a fresh reset link." : reset ? "We’ll send you a secure password reset link." : setPassword ? "Your email is verified. Now secure your ANIMEVERSE account." : update ? "Choose a strong new password." : "Your next favorite story is waiting.";
    const googleIcon = '<svg class="oauth-icon google-icon" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4.1 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4V15H5.9a20 20 0 0 0 0 18Z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.9 15l6.9 5.3c1.6-4.7 6-8.2 11.2-8.2Z"/></svg>';
    const discordIcon = '<svg class="oauth-icon discord-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.7 5.2a18.2 18.2 0 0 0-4.5-1.4.1.1 0 0 0-.1.1c-.2.4-.5.9-.6 1.3a16.5 16.5 0 0 0-5 0c-.2-.4-.4-.9-.6-1.3a.1.1 0 0 0-.1-.1 18.2 18.2 0 0 0-4.5 1.4.1.1 0 0 0 0 0C1.4 9 0.7 13.1 1.1 17.2a.1.1 0 0 0 0 .1 18.4 18.4 0 0 0 5.5 2.8.1.1 0 0 0 .1 0c.4-.6.8-1.2 1.1-1.9a.1.1 0 0 0 0-.1 12 12 0 0 1-1.7-.8.1.1 0 0 1 0-.2l.3-.3a.1.1 0 0 1 .1 0c3.6 1.7 7.5 1.7 11.1 0a.1.1 0 0 1 .1 0l.3.3a.1.1 0 0 1 0 .2 12 12 0 0 1-1.7.8.1.1 0 0 0 0 .1c.3.7.7 1.3 1.1 1.9a.1.1 0 0 0 .1 0 18.3 18.3 0 0 0 5.5-2.8.1.1 0 0 0 0-.1c.5-4.7-.8-8.8-3.4-12.5a.1.1 0 0 0-.1 0ZM8 14.9c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2Zm8 0c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2Z"/></svg>';
    gate.innerHTML = '<main class="auth-screen auth-screen-clean"><div class="auth-clean-shell">' +
      '<aside class="auth-visual-panel" aria-label="ANIMEVERSE introduction"><a class="auth-clean-brand" href="/" aria-label="ANIMEVERSE home"><span class="brand-mark"><img src="/assets/animeverse-mark.svg" alt="" /></span><span class="auth-clean-wordmark">ANIME<span>VERSE</span></span></a><div class="auth-art-copy"><span class="auth-art-kicker">YOUR NEXT CHAPTER STARTS HERE</span><h2>Find your<br><em>next obsession.</em></h2><p>Discover stories worth staying up for. Track every chapter. Find your people.</p></div><div class="auth-art-scene" aria-hidden="true"><i class="auth-art-orbit auth-art-orbit-one"></i><i class="auth-art-orbit auth-art-orbit-two"></i><i class="auth-art-slice"></i><span class="auth-art-index">ANIMEVERSE / 001</span></div><div class="auth-art-footer"><span>DISCOVER. TRACK. CONNECT.</span><span>THE UNIVERSE IS YOURS.</span></div></aside>' +
      '<a class="auth-mobile-brand" href="/" aria-label="ANIMEVERSE home"><span class="brand-mark"><img src="/assets/animeverse-mark.svg" alt="" /></span><span class="auth-clean-wordmark">ANIME<span>VERSE</span></span></a>' +
      '<section class="auth-clean-card" aria-labelledby="auth-title"><button class="auth-close-button" type="button" data-auth-close aria-label="Close sign in and continue as guest">×</button>' +
      '<div class="auth-clean-heading"><div class="auth-kicker">YOUR UNIVERSE STARTS HERE</div><h1 id="auth-title">' + title + '</h1><p>' + subtitle + '</p></div>' +
      ((!reset && !update && !setPassword && !otp) ? '<div class="auth-mode-switch ' + (signup ? 'is-signup' : '') + '" role="group" aria-label="Account access"><button type="button" data-mode="login" class="' + (!signup ? 'active' : '') + '">Sign in</button><button type="button" data-mode="signup" class="' + (signup ? 'active' : '') + '">Create account</button></div>' : '') +
      ((!reset && !update && !setPassword && !otp) ? '<div class="oauth-stack"><button class="oauth-button" type="button" data-provider="google">' + googleIcon + '<span>Continue with Google</span>' + (lastUsedMethod === "google" ? '<small class="auth-last-used">Last used</small>' : '') + '</button><button class="oauth-button" type="button" data-provider="discord">' + discordIcon + '<span>Continue with Discord</span>' + (lastUsedMethod === "discord" ? '<small class="auth-last-used">Last used</small>' : '') + '</button></div><div class="auth-divider auth-divider-clean"><span>OR CONTINUE WITH EMAIL</span></div>' : '') +
      '<form id="auth-form" class="auth-form auth-form-clean">' +
      (!update && !setPassword && !otp ? '<label><span class="auth-label-line">Email address' + (lastUsedMethod === "email" && !signup ? '<small class="auth-last-used">Last used</small>' : '') + '</span><input name="email" type="email" autocomplete="email" placeholder="name@example.com" required></label>' : '') +
      (otp ? '<label for="auth-otp-token">Email verification code<input id="auth-otp-token" class="auth-otp-token" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" autocapitalize="off" spellcheck="false" maxlength="10" pattern="[0-9]{6,10}" placeholder="Enter your code" aria-label="Email verification code, 6 to 10 digits" required></label><p class="auth-otp-help">Enter the full code from your email (6–10 digits). Didn’t get it? Check your Spam/Junk folder.</p><button type="button" class="auth-resend-code" data-resend-code disabled>Resend code in 60s</button><button type="button" class="auth-change-email" data-mode="signup">Use a different email</button>' : '') +
      ((!reset && !otp) ? '<label><span class="auth-label-line">Password</span><div class="auth-password-wrap"><input id="auth-password" name="password" type="password" ' + ((signup || update || setPassword) ? 'minlength="8" ' : '') + 'autocomplete="' + ((signup || update || setPassword) ? 'new-password' : 'current-password') + '" placeholder="' + ((signup || update || setPassword) ? 'At least 8 characters' : 'Enter your password') + '" required><button type="button" class="auth-password-toggle" data-auth-password-toggle="auth-password" aria-label="Show password" aria-pressed="false"><svg class="auth-eye-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg><svg class="auth-eye-off-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 1 2.8 2.8"></path><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.5 10.5 0 0 0 3-.4"></path></svg></button></div></label>' : '') +
      ((signup || update || setPassword) ? '<div class="auth-password-strength" aria-live="polite"><div class="auth-strength-top"><span>Password strength</span><strong data-strength-label>Not started</strong></div><div class="auth-strength-meter" aria-hidden="true"><i></i><i></i><i></i></div><ul class="auth-password-requirements"><li data-rule="length">At least 8 characters</li><li data-rule="upper">One uppercase letter</li><li data-rule="lower">One lowercase letter</li><li data-rule="number">One number</li></ul></div><label><span class="auth-label-line">Confirm password</span><div class="auth-password-wrap"><input id="auth-password-confirm" name="passwordConfirm" type="password" minlength="8" autocomplete="new-password" placeholder="Re-enter your password" required><button type="button" class="auth-password-toggle" data-auth-password-toggle="auth-password-confirm" aria-label="Show password" aria-pressed="false"><svg class="auth-eye-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg><svg class="auth-eye-off-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"></path><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.5 10.5 0 0 0 3-.4"></path></svg></button></div></label>' : '') +
      (mode === 'login' ? '<div class="auth-forgot-row"><button type="button" data-mode="reset">Forgot password?</button></div>' : reset ? '<div class="auth-forgot-row"><button type="button" data-mode="login">← Back to sign in</button></div>' : '') +
      '<button class="auth-submit auth-submit-clean" type="submit">' + (otp ? 'Verify code' : reset ? 'Send reset link' : update || setPassword ? 'Save password' : signup ? 'Create account' : 'Sign in') + '<span>→</span></button></form>' +

      '<div id="auth-message" class="auth-message" role="status" aria-live="polite" hidden></div>' +
      '<p class="auth-terms auth-terms-clean">By continuing, you agree to ANIMEVERSE’s <a href="/legal.html#terms" target="_blank" rel="noopener noreferrer">Terms</a> and acknowledge its <a href="/legal.html#privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</p><button class="auth-guest-link" type="button" data-auth-guest>Continue exploring as guest</button></section>' +
      '<footer class="auth-clean-footer"><span>© ANIMEVERSE</span><span>DISCOVER. TRACK. CONNECT.</span></footer></div></main>';
    if (message) showMessage(message);
    refreshAuthFormState();
    if (otp) setTimeout(() => gate.querySelector("[data-otp-digit=\"0\"]")?.focus(), 0);
  }
  function refreshAuthFormState() {
    const form = gate.querySelector("#auth-form"), submitButton = form?.querySelector(".auth-submit");
    if (!form || !submitButton) return;
    const data = new FormData(form), email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const confirm = String(data.get("passwordConfirm") || "");
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const rules = { length:password.length >= 8, upper:/[A-Z]/.test(password), lower:/[a-z]/.test(password), number:/[0-9]/.test(password) };
    const strength = Object.values(rules).filter(Boolean).length, panel = gate.querySelector(".auth-password-strength");
    if (panel) {
      panel.dataset.strength = String(strength);
      const label = panel.querySelector("[data-strength-label]");
      if (label) label.textContent = !password ? "Not started" : strength <= 1 ? "Weak" : strength <= 3 ? "Getting there" : "Strong";
      panel.querySelectorAll("[data-rule]").forEach(item => item.classList.toggle("is-met", !!rules[item.dataset.rule]));
      panel.querySelectorAll(".auth-strength-meter i").forEach((bar,index) => bar.classList.toggle("is-filled", index < Math.min(3,Math.ceil(strength*3/4))));
    }
    let valid = false;
    if (mode === "login") valid = emailValid && !!password;
    else if (mode === "signup") valid = emailValid && Object.values(rules).every(Boolean) && password === confirm;
    else if (mode === "reset" || mode === "recovery-expired") valid = emailValid;
    else if (mode === "otp") valid = /^\d{6,10}$/.test(String(data.get("otp") || ""));
    else if (mode === "update" || mode === "set-password") valid = Object.values(rules).every(Boolean) && password === confirm;
    submitButton.disabled = busy || !valid;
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
    if (mode !== "update" && mode !== "set-password" && mode !== "recovery-expired") mode = "login";
    document.body.classList.add("auth-required");
    if (!document.body.contains(gate)) document.body.append(gate);
    render();
    gate.style.visibility = "visible";
    if (pendingAuthContext) { showMessage(pendingAuthContext); pendingAuthContext = ""; }
  }
  window.addEventListener("animeverse:auth-context", event => {
    const message = String(event.detail?.message || "").trim().slice(0,180);
    if (!message) return;
    if (gate.isConnected && gate.style.visibility === "visible") showMessage(message);
    else pendingAuthContext = message;
  });

  async function submit(form) {
    if (!client || busy) { showMessage("Authentication is unavailable. Refresh and try again.", true); return; }
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim().toLowerCase();
    const password = String(data.get("password") || "");
    const passwordConfirm = String(data.get("passwordConfirm") || "");
    busy = true;
    const button = form.querySelector("button[type=submit]");
    button.disabled = true; button.textContent = "Please wait…"; showMessage("");
    const motionStarted = mode === "otp";
    if (motionStarted) window.AVMotion?.start(button);
    let motionFailed = false;
    try {
      let result;
      if (mode === "signup") {
        const rules = { length:password.length >= 8, upper:/[A-Z]/.test(password), lower:/[a-z]/.test(password), number:/[0-9]/.test(password) };
        if (!email) throw new Error("Enter your email address.");
        if (!Object.values(rules).every(Boolean)) throw new Error("Use at least 8 characters with uppercase, lowercase, and a number.");
        if (password !== passwordConfirm) throw new Error("The passwords do not match. Please re-enter them.");
        result = await client.auth.signUp({ email, password });
        if (result.error) throw result.error;
        if (result.data.session) { await client.auth.signOut({ scope:"local" }); throw new Error("Email confirmation is disabled in Supabase. Enable email confirmations to use OTP signup."); }
        if (Array.isArray(result.data.user?.identities) && result.data.user.identities.length === 0) {
          showSignupRecoveryMessage();
          return;
        }
        pendingSignupEmail = email;
        mode = "otp";
        startOtpResendCountdown();
        render();
        showMessage("Your verification code is on its way. Enter it here to finish creating your account.");
        return;
      } else if (mode === "otp") {
        const token = String(data.get("otp") || "").replace(/\D/g, "");
        if (!pendingSignupEmail || token.length < 6 || token.length > 10) throw new Error("Enter the complete 6–10 digit code from your email.");
        result = await client.auth.verifyOtp({ email:pendingSignupEmail, token, type:"signup" });
        if (result.error) throw result.error;
        window.AVMotion?.finish(button, true);
        pendingSignupEmail = "";
        enterApp();
        return;
      } else if (mode === "login") result = await client.auth.signInWithPassword({ email, password });
      else if (mode === "reset" || mode === "recovery-expired") {
        result = await client.auth.resetPasswordForEmail(email, { redirectTo: redirect("recovery") });
        if (result.error) throw result.error;
        showMessage("If an account exists for that email, a password reset link is on its way.");
        return;
      } else if (mode === "update" || mode === "set-password") {
        if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) throw new Error("Use at least 8 characters with uppercase, lowercase, and a number.");
        if (password !== passwordConfirm) throw new Error("The passwords do not match. Please re-enter them.");
        if (mode === "update") {
          const { data: sessionData, error: sessionError } = await client.auth.getSession();
          if (sessionError) throw sessionError;
          if (!recoveryReady || !sessionData.session) throw new Error("Reset link expired — request a new one.");
        }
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
        if (mode === "update") {
          recoveryReady = false;
          recoveryLinkDetected = false;
          recoverySessionOwned = false;
          clearRecoveryUrl();
          await client.auth.signOut({ scope: "local" });
          mode = "login";
          showAuthGate();
          showMessage("Password updated. Sign in with your new password.");
          return;
        }
        mode = "login"; render("Password updated. Sign in with your new password."); return;
      }
      if (result?.error) throw result.error;
      if (mode === "login") rememberAuthMethod("email");
    } catch (error) { motionFailed = true; if (mode === "signup" && /already registered|already exists|user exists|email already/i.test(error.message || "")) showSignupRecoveryMessage(); else showMessage(error.message || "We couldn’t complete that request. Try again.", true); }
    finally {
      busy = false;
      const resendButton = gate.querySelector("[data-resend-code]");
      if (resendButton) resendButton.disabled = otpResendSeconds > 0 || busy;
      const submitButton = gate.querySelector(".auth-submit");
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = (mode === "otp" ? "Verify code" : mode === "reset" || mode === "recovery-expired" ? "Send reset link" : mode === "update" || mode === "set-password" ? "Save password" : mode === "signup" ? "Create account" : "Sign in") + "<span>→</span>";
      }
      refreshAuthFormState();
      if (motionStarted) window.AVMotion?.finish(button, !motionFailed);
    }
  }
  gate.addEventListener("click", async (event) => {
    const passwordToggle = event.target.closest("[data-auth-password-toggle]");
    if (passwordToggle) {
      const input = gate.querySelector("#" + passwordToggle.dataset.authPasswordToggle);
      if (input) { const reveal = input.type === "password"; input.type = reveal ? "text" : "password"; passwordToggle.setAttribute("aria-label", reveal ? "Hide password" : "Show password"); passwordToggle.setAttribute("aria-pressed", String(reveal)); }
      return;
    }
    const recoveryAction = event.target.closest("[data-signup-recovery-mode]");
    if (recoveryAction) {
      const email = gate.querySelector('input[name="email"]')?.value || "";
      const nextMode = recoveryAction.dataset.signupRecoveryMode;
      if (nextMode === "resend") {
        if (!email || busy) return;
        busy = true;
        recoveryAction.disabled = true;
        try {
          const { error } = await client.auth.resend({ type:"signup", email });
          if (error) throw error;
          pendingSignupEmail = email;
          mode = "otp";
          render();
          startOtpResendCountdown();
          showMessage("If a signup is awaiting verification, a fresh code is on its way.");
        } catch {
          showSignupRecoveryMessage("We couldn’t resend a signup code. Try signing in or resetting your password.");
        } finally {
          busy = false;
          refreshAuthFormState();
        }
        return;
      }
      mode = nextMode;
      render();
      const emailInput = gate.querySelector('input[name="email"]');
      if (emailInput) emailInput.value = email;
      refreshAuthFormState();
      emailInput?.focus();
      return;
    }
    const modeButton = event.target.closest("[data-mode]");
    if (modeButton) { mode = modeButton.dataset.mode; render(); return; }
    const providerButton = event.target.closest("[data-provider]");
    if (providerButton) {
      if (!client || busy) return;
      const provider = providerButton.dataset.provider;
      try { localStorage.setItem(PENDING_AUTH_METHOD_KEY, provider); } catch {}
      busy = true; showMessage("Connecting to " + provider + "…");
      providerButton.disabled = true;
      try {
        const result = await client.auth.signInWithOAuth({ provider, options: { redirectTo: redirect(), ...(provider === "google" ? { queryParams: { prompt: "select_account" } } : {}) } });
        if (result.error) throw result.error;
      } catch (error) {
        try { localStorage.removeItem(PENDING_AUTH_METHOD_KEY); } catch {}
        busy = false;
        providerButton.disabled = false;
        showMessage(error.message || "Could not connect to this provider. Please try again.", true);
      }
    }
  });
  gate.addEventListener("click", async event => {
    if (event.target.closest("[data-resend-code]")) {
      if (!pendingSignupEmail || busy) return;
      const button = event.target.closest("[data-resend-code]");
      button.disabled = true;
      try {
        const { error } = await client.auth.resend({ type:"signup", email:pendingSignupEmail });
        if (error) throw error;
        startOtpResendCountdown();
        showMessage("A fresh verification code has been sent.");
      } catch (error) { showMessage(error.message || "Could not resend the code. Try again.", true); }
      finally { button.disabled = otpResendSeconds > 0 || busy; }
    }
  });
  gate.addEventListener("input", event => {
    const input = event.target.closest("#auth-otp-token");
    if (input) input.value = input.value.replace(/\D/g, "").slice(0, 10);
    refreshAuthFormState();
  });
  gate.addEventListener("paste", event => {
    const input = event.target.closest("#auth-otp-token");
    if (!input) return;
    const pasted = (event.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, 10);
    if (!pasted) return;
    event.preventDefault();
    input.value = pasted;
    input.dispatchEvent(new Event("input", { bubbles: true }));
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
      showAuthGate();
    }
    if (event.target.closest("[data-auth-close]") || event.target.closest("[data-auth-guest]")) {
      event.preventDefault();
      if (recoveryLinkDetected || mode === "update" || mode === "recovery-expired") dismissRecovery();
      else enterGuestMode();
    }
    if (event.target.closest("[data-auth-signout]")) {
      event.preventDefault();
      showSignOutConfirm();
    }
  });
  render();
  if (!client) {
    revealGateAfterIntro();
    showMessage("Could not load Supabase Auth. Check your connection and refresh.", true);
    return;
  }
  client.auth.onAuthStateChange((event, session) => {
    if (session?.user && event === "SIGNED_IN") consumePendingAuthMethod();
    if (authInitializing || recoveryDismissed) return;
    if (event === "PASSWORD_RECOVERY") {
      if (!session) { showRecoveryExpired(); return; }
      recoveryLinkDetected = true;
      recoveryReady = true;
      recoverySessionOwned = true;
      mode = "update";
      showAuthGate();
      revealGateAfterIntro();
      return;
    }
    if (mode === "recovery-expired") return;
    if (session?.user) {
      if (mode === "otp") return;
      if (mode === "update" && recoveryReady) return;
      if (session.user.user_metadata?.password_setup_required) { mode = "set-password"; render(); gate.style.visibility = "visible"; }
      else enterApp();
    } else if (mode === "update" || recoveryLinkDetected) {
      showRecoveryExpired();
    } else {
      enterGuestMode();
    }
  });

  async function initializeAuth() {
    try {
      const url = new URL(location.href);
      const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
      const recoveryCode = url.searchParams.get("av_auth") === "recovery" ? url.searchParams.get("code") : null;
      const authCode = url.searchParams.get("code");
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      let exchangedSession = null;
      if (url.searchParams.get("av_auth") === "recovery") recoveryLinkDetected = true;
      if (url.searchParams.has("error") && recoveryLinkDetected) {
        throw new Error(url.searchParams.get("error_description") || "Reset link expired — request a new one.");
      }
      if (authCode) {
        const { data, error } = await client.auth.exchangeCodeForSession(authCode);
        if (error) throw error;
        if (!data.session) throw new Error(recoveryLinkDetected ? "Reset link expired — request a new one." : "This sign-in link is invalid or expired. Please try again.");
        exchangedSession = data.session;
        if (recoveryCode) {
          recoverySessionOwned = true;
          recoveryReady = true;
        }
      } else if (hash.get("type") === "recovery" && accessToken && refreshToken) {
        recoveryLinkDetected = true;
        const { data, error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        if (error) throw error;
        if (!data.session) throw new Error("Reset link expired — request a new one.");
        exchangedSession = data.session;
        recoverySessionOwned = true;
        recoveryReady = true;
      } else if (recoveryLinkDetected) {
        throw new Error("Reset link expired — request a new one.");
      }

      if (recoveryLinkDetected) {
        if (!recoveryReady) throw new Error("Reset link expired — request a new one.");
        mode = "update";
        clearRecoveryUrl();
        showAuthGate();
        revealGateAfterIntro();
        return;
      }

      const sessionResult = exchangedSession
        ? { data: { session: exchangedSession }, error: null }
        : await client.auth.getSession();
      if (sessionResult.error) throw sessionResult.error;
      if (sessionResult.data.session?.user) {
        consumePendingAuthMethod();
        if (sessionResult.data.session.user.user_metadata?.password_setup_required) {
          mode = "set-password";
          render();
          gate.style.visibility = "visible";
        } else enterApp();
      } else enterGuestMode();
    } catch (error) {
      if (recoveryLinkDetected) showRecoveryExpired("Reset link expired — request a new one. " + (error?.message && !/expired/i.test(error.message) ? error.message : ""));
      else {
        showAuthGate();
        showMessage(error?.message || "Could not restore your session. Refresh and try again.", true);
      }
    } finally {
      authInitializing = false;
    }
  }

  function showSignOutConfirm() {
    if (signOutPending || document.querySelector("#auth-signout-confirm")) return;
    const dialog = document.createElement("div");
    dialog.id = "auth-signout-confirm";
    dialog.className = "auth-signout-backdrop";
    dialog.innerHTML = '<section class="auth-signout-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-signout-title"><button type="button" class="auth-signout-close" data-signout-cancel aria-label="Cancel">×</button><p class="auth-signout-kicker">ACCOUNT</p><h2 id="auth-signout-title">Sign out of ANIMEVERSE?</h2><p>Your account stays safe. Choose whether to keep this device’s saved library and preferences.</p><div class="auth-signout-actions"><button type="button" class="button button-secondary" data-signout-keep>Sign out &amp; keep data</button><button type="button" class="button button-danger" data-signout-clear>Sign out &amp; clear data</button><button type="button" class="button button-secondary" data-signout-cancel>Cancel</button></div></section>';
    document.body.append(dialog);
    dialog.addEventListener("click", async event => {
      if (event.target === dialog || event.target.closest("[data-signout-cancel]")) { if (!signOutPending) dialog.remove(); return; }
      const action = event.target.closest("[data-signout-keep],[data-signout-clear]");
      if (!action || signOutPending) return;
      signOutPending = true;
      dialog.querySelectorAll("button").forEach(button => { button.disabled = true; });
      action.textContent = "Signing out…";
      try {
        const { error } = await client.auth.signOut({ scope: "local" });
        if (error) throw error;
        if (action.hasAttribute("data-signout-clear")) ["animeverse-library","animeverse-ratings","animeverse-rating-details","animeverse-reviews","animeverse-cloud-owner","animeverse-synced-review-fingerprints"].forEach(key => localStorage.removeItem(key));
        dialog.remove();
        window.dispatchEvent(new Event("animeverse:signed-out"));
        window.AVApp?.toast("Signed out successfully.");
      } catch (error) {
        const message = dialog.querySelector(".auth-signout-error") || document.createElement("p");
        message.className = "auth-signout-error";
        message.textContent = error?.message || "Could not sign out. Please try again.";
        dialog.querySelector(".auth-signout-dialog")?.append(message);
      } finally {
        signOutPending = false;
        dialog.querySelectorAll("button").forEach(button => { button.disabled = false; });
      }
    });
  }

  void initializeAuth();

})();