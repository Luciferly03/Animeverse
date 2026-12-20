# ANIMEVERSE security setup

## Database migrations

Run these migrations in order in the Supabase SQL Editor:

1. `supabase/migrations/202612200005_profile_security_hardening.sql`
   - Rejects reserved usernames case-insensitively, including direct profile updates.
   - Allows the special `lucifer.ly` username only for its designated account.
   - Restricts `avatar_url` to the current user's own `avatars/{user-id}/` Storage folder.
2. `supabase/migrations/202612200006_public_profiles.sql`
   - Adds the public/private profile switch.
   - Restricts direct profile reads to public profiles or the owner.
   - Exposes only the intended public profile projection through a read-only RPC.

These migrations add columns, policies and functions; they do not delete existing profile, library or rating rows.

## Sign-up and sign-in rate limits

Sign-up/sign-in throttling is enforced by Supabase Auth at the authentication service, not by a Postgres trigger. A database migration cannot reliably rate-limit direct requests to the Supabase Auth endpoints.

In the Supabase Dashboard:

1. Open **Authentication → Rate Limits**.
2. Review the sign-up/sign-in request limit per IP and keep the platform limit enabled. Tune it after observing real traffic; overly strict IP limits can block people sharing a home, school or mobile network.
3. Open **Authentication → Attack Protection** and enable CAPTCHA protection if configured for the project.
4. Never put a service-role key in browser code or commit it to this repository.

The app continues to use the public anon key for browser authentication. Server-side secrets belong only in Supabase/Cloudflare secret settings.


## Profile privacy and least-privilege migration

Run `supabase/migrations/202612200008_profile_privacy_and_least_privilege.sql` after the earlier profile migrations.

This is an important privacy hardening step:
- Direct reads from `public.profiles` are now limited to the signed-in owner. Anonymous/public profile pages must use the explicit `get_public_profile_by_username(text)` RPC projection, which returns only approved public fields and respects the public/private setting.
- Username availability uses a boolean-only RPC instead of querying another account's profile row.
- Private library, rating, review, and profile-detail tables have only the CRUD grants the app needs; row ownership is still enforced by RLS.
- A case-insensitive unique index prevents usernames that differ only by letter case. The migration stops with an actionable error if existing rows already collide; it does not rename or delete accounts.

The browser code was updated to call the username availability RPC. Deploy the updated site after applying the migration. If the migration has not been applied yet, username availability checks may report an RPC error; do not work around it by restoring public table reads.

## Database policy tests

The pgTAP checks in `supabase/tests/profile_privacy.test.sql` verify the key grants and RLS configuration. With the Supabase CLI linked to the project, run:

```sh
supabase test db
```

Run this against a staging project or a local Supabase database before production whenever possible. The tests roll back their transaction and do not alter user data.


## Cloudflare response hardening

Cloudflare Workers Static Assets applies the repository's `_headers` rules to the app and legal pages:
- Content Security Policy with same-origin scripts and the single required Supabase JS CDN origin; no inline or eval-based JavaScript.
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, HSTS, a strict referrer policy, and a restrictive Permissions Policy.
- The CSP only permits the Tenrai and Supabase API origins for connections and YouTube origins for embedded trailers.
- HTML is not stored in the browser cache; versioned JS/CSS assets are cached immutably, while the service worker and manifest are revalidated.

The legacy legal page and app use inline CSS and a few dynamic style properties, so `style-src 'unsafe-inline'` remains temporarily. This does not permit inline JavaScript. Keep `script-src` free of `unsafe-inline` and `unsafe-eval`; move remaining inline styles into static CSS before tightening style policy further.

The canonical-origin redirect is now a same-origin external script so it does not require an inline-script CSP exception. The deployment workflow verifies headers on the Worker endpoint. The custom hostname is managed outside the configured Worker DNS zone; the smoke workflow reports whether that alias also receives the policy, and tests the Worker endpoint directly.

## Production checklist

Before opening registration widely:
- Keep Supabase email confirmation enabled and configure a trusted SMTP sender.
- Keep Supabase Auth rate limits enabled; enable CAPTCHA/Turnstile protection in Supabase Auth if configured for the project.
- Review password policy and enable leaked-password protection where available.
- Require MFA for project/organization administrators and protect the Cloudflare and Supabase dashboards with MFA.
- Review Supabase RLS and Storage policies whenever a table, RPC, bucket, or public profile field is added.
- Never expose `service_role` or secret API keys in browser JavaScript. The browser's publishable key is expected to be public and is safe only with the RLS/grant model documented above.
- The `avatars` bucket is public-read by design so profile pictures can be shown. Upload, update, and delete operations remain owner-folder scoped; do not put private documents in this bucket.
