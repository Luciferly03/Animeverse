const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const server = http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end("<!doctype html><html><head><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head><body><button data-auth-open>Sign in</button><button data-auth-signout>Sign out</button></body></html>");
});

async function installMock(page, initialSession = null) {
  await page.evaluate(session => {
    window.__mockSession = session;
    window.__authCalls = { setSession: 0, exchangeCodeForSession: 0, updateUser: 0, signOut: 0, reset: null, signUp: null, verifyOtp: null, resend: 0, oauth: null };
    window.__authCallback = null;
    window.confirm = () => { throw new Error("Native confirm must not be used"); };
    window.supabase = {
      createClient: () => ({
        auth: {
          onAuthStateChange(callback) {
            window.__authCallback = callback;
            return { data: { subscription: { unsubscribe() {} } } };
          },
          async getSession() { return { data: { session: window.__mockSession }, error: null }; },
          async setSession(tokens) {
            window.__authCalls.setSession++;
            if (!tokens.access_token || !tokens.refresh_token) return { data: { session: null }, error: new Error("Missing recovery tokens") };
            window.__mockSession = { access_token: tokens.access_token, refresh_token: tokens.refresh_token, user: { id: "recovery-user", user_metadata: {} } };
            return { data: { session: window.__mockSession }, error: null };
          },
          async exchangeCodeForSession(code) {
            window.__authCalls.exchangeCodeForSession++;
            if (code !== "valid-code") return { data: { session: null }, error: new Error("Invalid code") };
            window.__mockSession = { access_token: "code-access", refresh_token: "code-refresh", user: { id: "recovery-user", user_metadata: {} } };
            return { data: { session: window.__mockSession }, error: null };
          },
          async updateUser(payload) {
            window.__authCalls.updateUser++;
            if (!window.__mockSession) return { data: null, error: new Error("Auth session missing!") };
            window.__mockSession.user.passwordUpdated = payload.password;
            if (payload.data) window.__mockSession.user.user_metadata = { ...(window.__mockSession.user.user_metadata || {}), ...payload.data };
            return { data: { user: window.__mockSession.user }, error: null };
          },
          async getUser() { return { data: { user: window.__mockSession?.user || null }, error: null }; },
          async resetPasswordForEmail(email, options) {
            window.__authCalls.reset = { email, redirectTo: options.redirectTo };
            return { data: {}, error: null };
          },
          async signOut() {
            window.__authCalls.signOut++;
            window.__mockSession = null;
            window.__authCallback?.("SIGNED_OUT", null);
            return { error: null };
          },
          async signInWithPassword() { return { data: {}, error: null }; },
          async signInWithOAuth(args) { window.__authCalls.oauth = args; return { data: {}, error: null }; },
          async signUp({ email, password, options }) { window.__authCalls.signUp = { email, password, hasTemporaryPassword: !!password, options }; return { data: { user: { id: "signup-user", identities: window.__signupDuplicate ? [] : [{}], user_metadata: options?.data || {} } }, error: null }; },
          async verifyOtp({ email, token, type }) {
            window.__authCalls.verifyOtp = { email, token, type };
            if (token !== "61082434" || type !== "signup") return { data: { session: null }, error: new Error("Invalid code") };
            window.__mockSession = { access_token: "otp-access", refresh_token: "otp-refresh", user: { id: "signup-user", user_metadata: {} } };
            window.__authCallback?.("SIGNED_IN", window.__mockSession);
            return { data: { session: window.__mockSession, user: window.__mockSession.user }, error: null };
          },
          async resend({ type, email }) { window.__authCalls.resend++; return { data: { messageId: "resend-test", type, email }, error: null }; }
        }
      })
    };
    window.AVApp = { toast() {} };
  }, initialSession);
  await page.addStyleTag({ content: fs.readFileSync(path.join(root, "styles.css"), "utf8") });
  await page.addScriptTag({ path: path.join(root, "auth.js") });
}

async function newPage(browser, base, route = "/") {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  await page.goto(base + route);
  return page;
}

(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ headless: true });

  try {
    // Hash-token recovery must establish a session before Save password is enabled.
    const hashPage = await newPage(browser, base, "/#access_token=access&refresh_token=refresh&type=recovery");
    await installMock(hashPage);
    await hashPage.getByRole("heading", { name: "Create your password" }).waitFor();
    assert.equal(await hashPage.locator(".auth-submit").isEnabled(), false, "password update stays disabled until requirements and confirmation pass");
    const cardBox = await hashPage.locator(".auth-clean-card").boundingBox();
    assert.ok(cardBox.x >= 0 && cardBox.x + cardBox.width <= 320, "auth modal stays within a 320px viewport");
    await hashPage.locator('input[name="password"]').fill("StrongPass9");
    await hashPage.locator('input[name="passwordConfirm"]').fill("StrongPass9");
    assert.equal(await hashPage.locator(".auth-submit").isEnabled(), true, "valid password and confirmation enable submit");
    await hashPage.locator("#auth-form").evaluate(form => form.requestSubmit());
    await hashPage.getByRole("heading", { name: "Welcome to ANIMEVERSE" }).waitFor();
    assert.equal(await hashPage.evaluate(() => window.__authCalls.setSession), 1);
    assert.equal(await hashPage.evaluate(() => window.__authCalls.updateUser), 1);
    assert.equal(await hashPage.evaluate(() => window.__authCalls.signOut), 1);
    assert.match(await hashPage.locator("#auth-message").textContent(), /Password updated/);
    assert.doesNotMatch(await hashPage.locator("#auth-gate").textContent(), /Auth session missing!/);
    await hashPage.close();

    // PKCE recovery must explicitly exchange its code and retain the recovery mode.
    const codePage = await newPage(browser, base, "/?av_auth=recovery&code=valid-code");
    await installMock(codePage);
    await codePage.getByRole("heading", { name: "Create your password" }).waitFor();
    assert.equal(await codePage.evaluate(() => window.__authCalls.exchangeCodeForSession), 1);
    await codePage.locator('input[name="password"]').fill("StrongPass9");
    await codePage.locator('input[name="passwordConfirm"]').fill("StrongPass9");
    await codePage.locator("#auth-form").evaluate(form => form.requestSubmit());
    await codePage.getByText("Password updated. Sign in with your new password.").waitFor();
    await codePage.close();

    // An incomplete/expired link offers a new reset and never traps the user in modal jail.
    const expiredPage = await newPage(browser, base, "/#type=recovery");
    await installMock(expiredPage);
    await expiredPage.getByRole("heading", { name: "Reset your password" }).waitFor();
    assert.match(await expiredPage.locator("#auth-message").textContent(), /Reset link expired/);
    await expiredPage.locator('input[name="email"]').fill("fan@example.com");
    await expiredPage.locator("#auth-form").evaluate(form => form.requestSubmit());
    await expiredPage.waitForFunction(() => !!window.__authCalls.reset);
    const reset = await expiredPage.evaluate(() => window.__authCalls.reset);
    assert.equal(reset.redirectTo, "https://www.animeverse.aclclouds.online/?av_auth=recovery");
    await expiredPage.locator("[data-auth-close]").click();
    await expiredPage.waitForSelector("#auth-gate", { state: "detached" });
    await expiredPage.evaluate(() => window.__authCallback?.("PASSWORD_RECOVERY", { user: { id: "late" } }));
    assert.equal(await expiredPage.locator("#auth-gate").count(), 0, "close permanently dismisses recovery gate");
    await expiredPage.close();

    const guestPage = await newPage(browser, base, "/#type=recovery");
    await installMock(guestPage);
    await guestPage.getByRole("heading", { name: "Reset your password" }).waitFor();
    await guestPage.locator("[data-auth-guest]").click();
    await guestPage.waitForSelector("#auth-gate", { state: "detached" });
    await guestPage.evaluate(() => window.__authCallback?.("PASSWORD_RECOVERY", { user: { id: "late" } }));
    assert.equal(await guestPage.locator("#auth-gate").count(), 0, "guest action permanently dismisses recovery gate");
    await guestPage.close();

    // Password-first signup, OTP verification, and duplicate-email recovery.
    const signupPage = await newPage(browser, base);
    await signupPage.setViewportSize({ width: 360, height: 800 });
    await installMock(signupPage);
    await signupPage.getByRole("button", { name: "Sign in" }).click();
    await signupPage.getByRole("button", { name: "Create account" }).click();
    await signupPage.locator('input[name="email"]').fill("newfan@example.com");
    assert.equal(await signupPage.locator('input[name="username"]').count(), 0, "username is reserved for onboarding");
    assert.equal(await signupPage.locator(".auth-password-strength").count(), 1, "signup shows live password strength");
    const modeSwitch = await signupPage.locator(".auth-mode-switch").boundingBox();
    assert.ok(modeSwitch.height >= 52, "mobile auth mode switch retains a full-height touch target");
    assert.ok(await signupPage.getByRole("button", { name: "Create account", exact: true }).isVisible(), "Create account remains visible on narrow mobile");
    await signupPage.locator('input[name="password"]').fill("StrongPass9");
    await signupPage.locator('input[name="passwordConfirm"]').fill("StrongPass9");
    assert.equal(await signupPage.locator(".auth-submit").isEnabled(), true);
    await signupPage.locator("#auth-form").evaluate(form => form.requestSubmit());
    await signupPage.locator("#auth-otp-token").waitFor();
    assert.equal(await signupPage.locator("#auth-otp-token").getAttribute("maxlength"), "10");
    assert.match(await signupPage.locator(".auth-otp-help").textContent(), /Spam\/Junk/);
    const mobileCardBox = await signupPage.locator(".auth-clean-card").boundingBox();
    assert.ok(mobileCardBox.x >= 0 && mobileCardBox.x + mobileCardBox.width <= 360);
    await signupPage.locator("[data-resend-code]").evaluate(button => { button.disabled = false; button.click(); });
    assert.equal(await signupPage.evaluate(() => window.__authCalls.resend), 1);
    await signupPage.locator("#auth-otp-token").evaluate(input => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text", "61082434");
      input.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }));
    });
    await signupPage.locator("#auth-form").evaluate(form => form.requestSubmit());
    await signupPage.waitForSelector("#auth-gate", { state: "detached" });
    const signupCalls = await signupPage.evaluate(() => ({ signUp:window.__authCalls.signUp, verifyOtp:window.__authCalls.verifyOtp, updateUser:window.__authCalls.updateUser }));
    assert.equal(signupCalls.signUp.password, "StrongPass9", "signUp uses the chosen password, not a generated temporary password");
    assert.equal(signupCalls.signUp.options, undefined, "no username/password-setup metadata is sent");
    assert.deepEqual(signupCalls.verifyOtp, { email:"newfan@example.com", token:"61082434", type:"signup" });
    assert.equal(signupCalls.updateUser, 0, "OTP success does not require a second password setup");
    await signupPage.close();

    const duplicatePage = await newPage(browser, base);
    await installMock(duplicatePage);
    await duplicatePage.evaluate(() => { window.__signupDuplicate = true; });
    await duplicatePage.locator("[data-auth-open]").click();
    await duplicatePage.getByRole("button", { name: "Create account" }).click();
    await duplicatePage.locator('input[name="email"]').fill("existing@example.com");
    await duplicatePage.locator('input[name="password"]').fill("StrongPass9");
    await duplicatePage.locator('input[name="passwordConfirm"]').fill("StrongPass9");
    await duplicatePage.locator("#auth-form").evaluate(form => form.requestSubmit());
    await duplicatePage.getByText(/You already have an account with this email/).waitFor();
    assert.equal(await duplicatePage.locator("[data-signup-recovery-mode]").count(), 3, "duplicate signup offers sign in, reset and pending-signup recovery");
    await duplicatePage.getByRole("button", { name: "Resend verification code" }).click();
    await duplicatePage.locator("#auth-otp-token").waitFor();
    assert.equal(await duplicatePage.evaluate(() => window.__authCalls.resend), 1, "abandoned signup can request a fresh OTP");
    assert.match(await duplicatePage.locator("#auth-message").textContent(), /If a signup is awaiting verification/);
    await duplicatePage.close();

    const duplicateSignInPage = await newPage(browser, base);
    await installMock(duplicateSignInPage);
    await duplicateSignInPage.evaluate(() => { window.__signupDuplicate = true; });
    await duplicateSignInPage.locator("[data-auth-open]").click();
    await duplicateSignInPage.getByRole("button", { name: "Create account" }).click();
    await duplicateSignInPage.locator('input[name="email"]').fill("existing@example.com");
    await duplicateSignInPage.locator('input[name="password"]').fill("StrongPass9");
    await duplicateSignInPage.locator('input[name="passwordConfirm"]').fill("StrongPass9");
    await duplicateSignInPage.locator("#auth-form").evaluate(form => form.requestSubmit());
    await duplicateSignInPage.getByText(/You already have an account with this email/).waitFor();
    await duplicateSignInPage.getByRole("button", { name: "Sign in" }).last().click();
    assert.equal(await duplicateSignInPage.locator('input[name="email"]').inputValue(), "existing@example.com");
    await duplicateSignInPage.close();

    const visualPage = await newPage(browser, base);
    await installMock(visualPage);
    await visualPage.setViewportSize({ width: 1280, height: 900 });
    await visualPage.locator("[data-auth-open]").click();
    assert.equal(await visualPage.locator(".auth-visual-panel").count(), 1);
    const desktopPanel = await visualPage.locator(".auth-visual-panel").boundingBox();
    assert.ok(desktopPanel.width > 300, "desktop visual panel has real width");
    await visualPage.setViewportSize({ width: 360, height: 800 });
    await visualPage.close();

    // Sign-out is an in-app, single-fire confirmation and never invokes window.confirm.
    const signOutPage = await newPage(browser, base);
    await installMock(signOutPage, { access_token: "existing", refresh_token: "refresh", user: { id: "signed-in", user_metadata: {} } });
    await signOutPage.locator("[data-auth-signout]").click();
    await signOutPage.getByRole("dialog", { name: "Sign out of ANIMEVERSE?" }).waitFor();
    const signoutOrder = await signOutPage.locator(".auth-signout-actions button").allTextContents();
    assert.deepEqual(signoutOrder, ["Sign out & keep data", "Sign out & clear data", "Cancel"]);
    await signOutPage.locator("[data-signout-keep]").click();
    await signOutPage.waitForSelector("#auth-signout-confirm", { state: "detached" });
    assert.equal(await signOutPage.evaluate(() => window.__authCalls.signOut), 1);
    assert.equal(await signOutPage.locator("#auth-signout-confirm").count(), 0);
    await signOutPage.close();

    // OAuth-first order, Google account picker, and remembered email method.
    const oauthPage = await newPage(browser, base);
    await installMock(oauthPage);
    await oauthPage.waitForSelector("#auth-gate", { state: "detached" });
    await oauthPage.locator("[data-auth-open]").click();
    const oauthMarkup = await oauthPage.locator("#auth-gate").innerHTML();
    assert.ok(oauthMarkup.indexOf('class="oauth-stack"') < oauthMarkup.indexOf('id="auth-form"'), "OAuth buttons appear before email/password");
    await oauthPage.getByRole("button", { name: "Continue with Google" }).click();
    const googleArgs = await oauthPage.evaluate(() => window.__authCalls.oauth);
    assert.equal(googleArgs.options.queryParams.prompt, "select_account", "Google opens the account chooser");
    assert.equal(await oauthPage.evaluate(() => localStorage.getItem("animeverse-pending-auth-method")), "google");
    await oauthPage.close();

    const rememberedPage = await newPage(browser, base);
    await installMock(rememberedPage);
    await rememberedPage.waitForSelector("#auth-gate", { state: "detached" });
    await rememberedPage.locator("[data-auth-open]").click();
    await rememberedPage.locator('input[name="email"]').fill("fan@example.com");
    await rememberedPage.locator('input[name="password"]').fill("StrongPass9");
    await rememberedPage.locator("#auth-form").evaluate(form => form.requestSubmit());
    await rememberedPage.waitForFunction(() => localStorage.getItem("animeverse-last-auth-method") === "email");
    await rememberedPage.locator("[data-auth-guest]").click();
    await rememberedPage.waitForSelector("#auth-gate", { state: "detached" });
    await rememberedPage.locator("[data-auth-open]").click();
    await rememberedPage.getByText("Last used").waitFor();
    await rememberedPage.close();

    // Static guards for the two remaining mobile dialog surfaces and profile copy.
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    const recoveryTemplate = fs.readFileSync(path.join(root, "supabase/templates/recovery.html"), "utf8");
    const confirmationTemplate = fs.readFileSync(path.join(root, "supabase/templates/confirmation.html"), "utf8");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
    assert.match(css, /\.av-delete-dialog[\s\S]*?max-width:calc\(100vw - 24px\)/);
    assert.match(css, /\.av-onboarding-dialog[\s\S]*?max-height:calc\(100dvh - 24px\)/);
    assert.match(css, /\.av-delete-backdrop\{display:grid;place-items:center;padding:16px\}/);
    assert.match(css, /\.av-delete-dialog\{width:min\(100%,460px\);max-width:calc\(100vw - 32px\)/);
    assert.match(app, /<span>Favorite genres<\/span>/);
    assert.ok(recoveryTemplate.includes('href="{{ .ConfirmationURL }}"'), "recovery email uses Supabase ConfirmationURL");
    assert.ok(!recoveryTemplate.includes('href="{{ .SiteURL }}"'), "recovery email does not hardcode the SiteURL destination");
    assert.ok(confirmationTemplate.includes("{{ .Token }}"), "signup confirmation template displays the numeric OTP");
    assert.ok(!confirmationTemplate.includes("{{ .ConfirmationURL }}"), "signup confirmation template does not rely on a magic link");
    const auth = fs.readFileSync(path.join(root, "auth.js"), "utf8");
    const sync = fs.readFileSync(path.join(root, "sync.js"), "utf8");
    assert.ok(!auth.includes("temporaryPassword"), "no hidden temporary password");
    assert.ok(!/name="username"/.test(auth), "username remains in onboarding, not auth modal");
    assert.match(auth, /showSignupRecoveryMessage/);
    assert.match(css, /auth-visual-panel/);
    assert.match(css, /auth-mobile-brand/);
    assert.ok(sw.includes("animeverse-shell-v115"));
    assert.match(css, /\.auth-mode-switch\{min-height:52px;flex-shrink:0/);
    assert.match(css, /#auth-gate \.auth-visual-panel\{display:none\}/);
    assert.match(css, /\.settings-rail\{display:flex;flex-wrap:nowrap/);
    assert.match(css, /\.av-profile-form>\.av-editor-tabs\{align-self:start/);
    assert.match(css, /-webkit-box-shadow:0 0 0 1000px #121218 inset/);
    assert.match(auth, /You already have an account with this email/);
    assert.ok(auth.includes('verifyOtp({ email:pendingSignupEmail, token, type:"signup" })'));
    assert.match(auth, /Back to sign in/);
    assert.ok(auth.includes("Create account"), "signup uses explicit action label");
    assert.match(auth, /auth-otp-token/);
    assert.match(auth, /maxlength="10"/);
    assert.match(auth, /token.length < 6 || token.length > 10/);
    assert.ok(!auth.includes(".slice(0, 6)"), "OTP is never silently truncated to six digits");
    assert.ok(auth.includes('src="/assets/animeverse-mark.svg"'), "logo path works on nested routes");
    assert.match(auth, /startOtpResendCountdown/);
    assert.ok(confirmationTemplate.includes("white-space:nowrap"), "verification code never wraps in email");
    assert.ok(!confirmationTemplate.includes("six-digit code"), "email copy does not assume OTP length");
    const cacheName = sw.match(/^const CACHE_NAME = ["']([^"']+)["'];?$/m)?.[1];
    assert.ok(cacheName && cacheName.startsWith("animeverse-shell-"), "service worker declares the expected shell cache namespace");
    assert.ok(app.includes('"2904": "Code Geass: Lelouch of the Rebellion R2"'), "Code Geass titles use consistent English display names");
    assert.match(sync, /Date of birth <span class="av-required-tag">REQUIRED<\/span>/);
    assert.match(sync, /Pick your top anime/);
    assert.match(sync, /up to three favorites/);
    assert.match(sync, /av-anime-search/);
    assert.match(sync, /window\.AVFetchCatalog\(path\)/);
    assert.match(sync, /onboardingFallbackAnime/);
    assert.doesNotMatch(sync, /api\.jikan\.moe\/v4\/anime/);
    assert.match(sync, /av-anime-poster/);
    assert.match(sync, /av-file-input/);
    assert.match(sync, /data-avatar-preset/);
    assert.doesNotMatch(sync, /Skip picture and finish/);
        console.log("PASS: signup email OTP, password setup, recovery flows, onboarding guards, mobile auth bounds, and single-fire in-app sign-out.");
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exit(1); });
