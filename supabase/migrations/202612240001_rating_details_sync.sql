-- Persist private rating breakdowns and mood tags across signed-in devices.
alter table public.ratings
  add column if not exists subscores jsonb not null default '{}'::jsonb,
  add column if not exists mood_tags text[] not null default '{}';

alter table public.ratings
  drop constraint if exists ratings_subscores_object_check,
  add constraint ratings_subscores_object_check
    check (jsonb_typeof(subscores) = 'object'),
  drop constraint if exists ratings_mood_tags_limit_check,
  add constraint ratings_mood_tags_limit_check
    check (cardinality(mood_tags) <= 8);

comment on column public.ratings.subscores is 'Private per-user rating dimensions such as story, animation, characters, and soundtrack.';
comment on column public.ratings.mood_tags is 'Private per-user mood tags selected for this rating.';
