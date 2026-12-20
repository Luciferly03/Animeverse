# Animeverse

Animeverse is a discovery-first anime and manga companion — not a streaming service.

## Development plan

1. Establish a responsive visual system and app shell without adding an unnecessary framework or dependencies.
2. Build the first-visit cinematic intro and the Home, Discover, Anime & Manga, Recommendations, My Library, Community, Leaderboards, Profile, and Settings experiences.
3. Use Tenrai's public API for catalog search, details, artwork, characters, and recommendations; cache API responses per browser session, serialize requests, and respect rate-limit responses.
4. Add combined anime/manga discovery filters, search suggestions/history, title and character profiles, locally stored ratings/reviews, and transparent watch-provider availability.
5. Persist library picks and lightweight preferences in the browser, and verify desktop/mobile layouts and the primary interactions.

This repository starts as a static project with no existing application, AI integration, authentication, or database. Recommendations use catalog data and user-selected genres locally; a real AI service and shared accounts require a later backend integration. Tenrai is an unofficial MyAnimeList API: catalog fields may be missing. When offline, only a small title/ID index is shown; ratings, genres, cast, artwork, provider logos, regional availability, and subscription/free classifications are never filled with made-up values. Where Watch links appear only when the catalog supplies a valid HTTPS provider URL; otherwise the interface says availability could not be verified. User ratings, reviews, and favorites are private to the current browser.

## Run locally

Open `index.html` directly, or serve this directory with `python3 -m http.server 8000` and visit `http://localhost:8000`. Live catalog data and artwork require an internet connection to Tenrai.


## Supabase accounts and cloud sync

The app uses Supabase Auth for email/password, Google, and Discord sign-in. Authenticated accounts can complete a profile, choose a username and favourite genres, upload a JPG/PNG/WebP avatar (2 MB maximum), and sync their library, ratings, and reviews between devices.

### Database setup

Before cloud profiles and sync can work, run the SQL migration in the Supabase dashboard:

1. Open the ANIMEVERSE Supabase project.
2. Open **SQL Editor** and create a new query.
3. Copy and run `supabase/migrations/202612190001_animeverse_accounts_sync.sql`.
4. Confirm the `profiles`, `library_items`, `ratings`, and `reviews` tables exist and that the `avatars` storage bucket was created.
5. Run the later profile migrations in `docs/security-setup.md` in order, including `202612200008_profile_privacy_and_least_privilege.sql` and `202612200009_mal_library_entry_fields.sql`, before relying on public profiles or the MAL library editor.

The migrations enable row-level security and limit private data to its owner. Public profile pages use a restricted RPC projection rather than direct table reads. Do not put a Supabase service-role key in the browser or repository.

The migration is versioned in this repository; it is not automatically executed by Vercel. Existing browser data is merged into the account after the schema is installed and the user signs in.


## Regional streaming availability

