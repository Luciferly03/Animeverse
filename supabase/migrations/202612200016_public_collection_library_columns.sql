-- ANIMEVERSE: ensure the public collection RPC's normalized library columns exist.
-- Safe to run on older projects; existing data and columns are preserved.

alter table public.library_items
  add column if not exists cover_image text,
  add column if not exists score numeric(3,1),
  add column if not exists episodes_watched integer,
  add column if not exists season_number integer,
  add column if not exists chapters_read integer,
  add column if not exists total_chapters integer,
  add column if not exists volumes_read integer,
  add column if not exists total_volumes integer,
  add column if not exists start_date date,
  add column if not exists end_date date;

update public.library_items
set cover_image = coalesce(cover_image, cover_url),
    episodes_watched = case
      when media_type = 'anime' then coalesce(episodes_watched, progress)
      else episodes_watched
    end,
    chapters_read = case
      when media_type = 'manga' then coalesce(chapters_read, progress)
      else chapters_read
    end;

notify pgrst, 'reload schema';
