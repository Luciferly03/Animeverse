-- ANIMEVERSE: MAL-style anime/manga library entry fields.
-- Keeps the existing library_items table and rows; adds normalized columns
-- used by the editor and sync.js. Existing human-readable statuses are migrated.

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

-- Normalize legacy values before enforcing the API's canonical status values.
alter table public.library_items drop constraint if exists library_items_status_check;
update public.library_items
set status = case lower(status)
  when 'plan to watch' then 'plan_to_watch'
  when 'plan to read' then 'plan_to_read'
  when 'on hold' then 'on_hold'
  else lower(status)
end;

alter table public.library_items
  alter column status set default 'plan_to_watch',
  add constraint library_items_status_check
    check (status in ('watching','reading','completed','on_hold','dropped','plan_to_watch','plan_to_read'));

alter table public.library_items
  add constraint library_items_score_check
    check (score is null or (score >= 1 and score <= 10)),
  add constraint library_items_progress_fields_nonnegative_check
    check (
      (episodes_watched is null or episodes_watched >= 0) and
      (total_episodes is null or total_episodes >= 0) and
      (season_number is null or season_number >= 1) and
      (chapters_read is null or chapters_read >= 0) and
      (total_chapters is null or total_chapters >= 0) and
      (volumes_read is null or volumes_read >= 0) and
      (total_volumes is null or total_volumes >= 0) and
      progress >= 0
    ),
  add constraint library_items_date_order_check
    check (start_date is null or end_date is null or end_date >= start_date);

-- Backfill the new normalized columns from legacy progress and metadata where
-- possible. The application will keep the JSON metadata as a compatibility copy.
update public.library_items
set
  cover_image = coalesce(cover_image, cover_url),
  episodes_watched = case when media_type = 'anime' then coalesce(episodes_watched, progress) else null end,
  chapters_read = case when media_type = 'manga' then coalesce(chapters_read, progress) else null end
where cover_image is null
   or (media_type = 'anime' and episodes_watched is null)
   or (media_type = 'manga' and chapters_read is null);

create index if not exists library_items_user_status_updated_idx
  on public.library_items(user_id, status, updated_at desc);

comment on column public.library_items.score is 'Personal MAL-scale score from 1 to 10; null means Unrated.';
comment on column public.library_items.season_number is 'Optional anime season or part number.';
comment on column public.library_items.chapters_read is 'Manga chapter progress.';
comment on column public.library_items.volumes_read is 'Manga volume progress.';
