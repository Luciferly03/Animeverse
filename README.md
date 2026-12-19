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
