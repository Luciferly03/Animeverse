# ANIMEVERSE — Gemini review handoff

Review the current source at https://github.com/Luciferly03/Animeverse/tree/main and the live app at https://animeverse.aclclouds.online/.

## Review rules
- Treat the repository's current `main` branch as the source of truth. Check the latest commit before relying on any older uploaded archive.
- Separate source-code findings from behavior verified in a real browser. Do not claim a feature works merely because a button or module exists.
- The production site may challenge automated browser fetches. Do not recommend disabling Cloudflare protections globally. If live access is blocked, review the source and clearly label live behavior as unverified.
- Do not expose secrets. Supabase publishable keys are intended for browser use; never request or print service-role keys, OAuth secrets, access tokens, or user data.
- Do not recommend production database changes without identifying the exact migration and its impact.

## Current architecture
- Vanilla JavaScript/CSS frontend, Supabase Auth/database/realtime, Cloudflare Pages/Worker deployment.
- The app catalogs and tracks anime/manga; it does not host copyrighted episodes or manga scans.
- Main modules include `app.js`, `auth.js`, `sync.js`, `profile.js`, `profile-showcase.js`, `friends.js`, and `chat.js`.
- Automated checks live under `tests/` and `.github/workflows/`.

## Recent implemented work to verify against source
- Guest discovery and homepage previews.
- Friend-only direct messaging, unread indicators, blocking/reporting, and collection sharing.
- Public/private profile showcases and friend collection views.
- Anime/manga library tracking, ratings, progress, dates, and export.
- Mobile navigation/composer adjustments and responsive regression assertions.
- Service worker: network-first navigation and JS/CSS revalidation with offline fallback; cache-first static media.

## Known verification limits
- Automated CI/browser tests are not equivalent to testing on a physical Android/iOS device.
- Cloudflare preview deployment success does not prove the custom production hostname is reachable to every crawler.
- Any database migration not explicitly confirmed as applied in production must be marked pending.
- Test authentication, live Supabase permissions, provider availability, and external crawler access separately.

## Requested output
Provide an evidence-based product/UX/security/QA review. For every finding, include file and line references where possible, severity, reproducible impact, and a proposed fix. Clearly mark each item as:
1. Verified in source,
2. Verified in automated browser tests,
3. Verified on a real device, or
4. Not verified / blocked.
