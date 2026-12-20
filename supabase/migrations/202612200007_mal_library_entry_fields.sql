-- ANIMEVERSE: store the complete MAL-style library entry as first-class columns.
-- Run in Supabase SQL Editor before relying on cloud sync for the expanded entry fields.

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

alter table public.library_items
  drop constraint if exists library_items_status_check;

update public.library_items
set status = case status
  when 'plan to watch' then 'plan_to_watch'
  when 'plan to read' then 'plan_to_read'
  when 'on hold' then 'on_hold'
  else status
end;

alter table public.library_items
  add constraint library_items_status_check
  check (status in ('watching','reading','completed','on_hold','dropped','plan_to_watch','plan_to_read'));

alter table public.library_items
  drop constraint if exists library_items_score_check;
alter table public.library_items
  add constraint library_items_score_check
  check (score is null or (score >= 1 and score <= 10));

alter table public.library_items
  drop constraint if exists library_items_progress_nonnegative_check;
alter table public.library_items
  add constraint library_items_progress_nonnegative_check
  check (
    (episodes_watched is null or episodes_watched >= 0) and
    (season_number is null or season_number >= 1) and
    (chapters_read is null or chapters_read >= 0) and
    (total_chapters is null or total_chapters >= 0) and
    (volumes_read is null or volumes_read >= 0) and
    (total_volumes is null or total_volumes >= 0)
  );

update public.library_items
set cover_image = coalesce(cover_image, cover_url),
    episodes_watched = case when media_type = 'anime' then coalesce(episodes_watched, progress) else null end,
    chapters_read = case when media_type = 'manga' then coalesce(chapters_read, progress) else null end;

update public.library_items li
set score = r.score
from public.ratings r
where r.user_id = li.user_id
  and r.media_type = li.media_type
  and r.media_id = li.media_id
  and li.score is null;
