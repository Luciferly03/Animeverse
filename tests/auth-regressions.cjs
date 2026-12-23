const assert = require("node:assert/strict");
const fs = require("node:fs");

const auth = fs.readFileSync("auth.js", "utf8");
const edge = fs.readFileSync("supabase/functions/account-actions/index.ts", "utf8");

// Password and user metadata must be updated by one Auth API request.
assert.match(auth, /updateUser\(\{ password, data: \{ password_setup_required: false \} \}\)/);
assert.doesNotMatch(auth, /updateUser\(\{\s*password\s*\}\)/);

// Supabase INITIAL_SESSION is the sole initial-session source; lifecycle
// dispatches are idempotent across INITIAL_SESSION/SIGNED_IN notifications.
assert.equal((auth.match(/client\.auth\.onAuthStateChange\(/g) || []).length, 1);
assert.doesNotMatch(auth, /client\.auth\.getSession\s*\(/);
assert.match(auth, /if \(lastLifecycleState === nextState\) return;/);
assert.match(auth, /if \(lastLifecycleState === "guest"\) return;/);

// Only new-password flows get the eight-character browser constraint.
assert.match(auth, /type="password" ' \+ \(\(update \|\| setPassword\) \? 'minlength="8" '/);
assert.match(auth, /name="passwordConfirm" type="password" minlength="8"/);

// Reopening the auth gate returns to login except during recovery/setup.
assert.match(auth, /function showAuthGate\(\) \{\s*if \(mode !== "update" && mode !== "set-password"\) mode = "login";/);

// Small cleanup/regression checks.
assert.match(auth, /Your next favorite story is waiting\./);
assert.doesNotMatch(auth, /favourite/);
assert.doesNotMatch(auth, /data\.get\("displayName"\)/);

// The unused username/password Edge Function branch is removed completely;
// this function retains only the authenticated delete-account operation.
assert.doesNotMatch(edge, /username-login/);
assert.doesNotMatch(edge, /SUPABASE_ANON_KEY/);
assert.match(edge, /if \(action === "delete-account"\)/);

console.log("PASS: ANIMEVERSE authentication regression checks.");
