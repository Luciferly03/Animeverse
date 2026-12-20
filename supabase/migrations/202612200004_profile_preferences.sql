-- Persist profile recommendation preferences as structured JSON.
alter table public.profiles
  add column if not exists preferences jsonb not null
  default '{"format":"both","length":"medium","audio":"sub","vibes":[],"avatar_preset":""}'::jsonb;

comment on column public.profiles.preferences is
  'User-selected anime/manga format, preferred series length, audio preference, vibe tags and preset avatar.';
