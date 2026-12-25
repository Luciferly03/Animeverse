create table if not exists public.first_impressions (
  user_id uuid not null references auth.users(id) on delete cascade,
  media_type text not null default 'anime' check (media_type = 'anime'),
  media_id text not null check (media_id ~ '^[A-Za-z0-9_.-]{1,64}$'),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  cover_url text check (cover_url is null or char_length(cover_url) <= 2048),
  score smallint not null check (score between 1 and 10),
  episode_number smallint not null check (episode_number between 1 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, media_type, media_id)
);

alter table public.first_impressions enable row level security;
revoke all on table public.first_impressions from anon, public;
grant select, insert, update, delete on table public.first_impressions to authenticated;
drop policy if exists "Users manage their own first impressions" on public.first_impressions;
create policy "Users manage their own first impressions"
  on public.first_impressions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

comment on table public.first_impressions is
  'Private per-user first-watch impressions for anime, recorded after episodes 1–3. Public profiles expose only these scores through the visibility-checked profile RPC.';

create or replace function public.get_public_profile_by_username(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_me uuid := (select auth.uid());
  v_profile public.profiles%rowtype;
begin
  select p.*
    into v_profile
  from public.profiles p
  where lower(p.username) = lower(btrim(coalesce(p_username, '')))
  limit 1;

  if not found then return null; end if;

  if v_profile.is_public is not true
     and (
       v_me is null
       or (
         v_profile.id <> v_me
         and not exists (
           select 1
           from public.friendships f
           where f.user_low = least(v_me, v_profile.id)
             and f.user_high = greatest(v_me, v_profile.id)
         )
       )
     ) then
    return null;
  end if;

  return jsonb_build_object(
    'profile', jsonb_build_object(
      'id', v_profile.id,
      'username', v_profile.username,
      'display_name', v_profile.display_name,
      'avatar_url', v_profile.avatar_url,
      'bio', v_profile.bio,
      'favorite_genres', v_profile.favorite_genres,
      'created_at', v_profile.created_at
    ),
    'library', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', li.media_type,
        'media_id', li.media_id,
        'title', li.title,
        'cover_url', coalesce(li.cover_url, li.cover_image),
        'metadata', jsonb_build_object('images', li.metadata->'images'),
        'status', li.status,
        'progress', li.progress,
        'total_episodes', li.total_episodes,
        'score', li.score,
        'season_number', li.season_number,
        'chapters_read', li.chapters_read,
        'total_chapters', li.total_chapters,
        'volumes_read', li.volumes_read,
        'total_volumes', li.total_volumes,
        'start_date', li.start_date,
        'end_date', li.end_date,
        'updated_at', li.updated_at
      ) order by li.updated_at desc)
      from public.library_items li
      where li.user_id = v_profile.id
    ), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', r.media_type,
        'media_id', r.media_id,
        'score', r.score
      ))
      from public.ratings r
      where r.user_id = v_profile.id
    ), '[]'::jsonb),
    'first_impressions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', fi.media_type,
        'media_id', fi.media_id,
        'title', fi.title,
        'cover_url', fi.cover_url,
        'score', fi.score,
        'episode_number', fi.episode_number,
        'created_at', fi.created_at,
        'updated_at', fi.updated_at
      ) order by fi.updated_at desc)
      from public.first_impressions fi
      where fi.user_id = v_profile.id
    ), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', recent.media_type,
        'media_id', recent.media_id,
        'score', recent.score,
        'body', recent.body,
        'created_at', recent.created_at
      ) order by recent.created_at desc)
      from (
        select rv.media_type, rv.media_id, rv.score, rv.body, rv.created_at
        from public.reviews rv
        where rv.user_id = v_profile.id
        order by rv.created_at desc
        limit 100
      ) recent
    ), '[]'::jsonb)
  );
end;
$function$;

revoke all on function public.get_public_profile_by_username(text) from public;
grant execute on function public.get_public_profile_by_username(text) to anon, authenticated;
