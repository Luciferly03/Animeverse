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
