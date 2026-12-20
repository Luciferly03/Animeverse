-- ANIMEVERSE: one consistent public-community read API.
-- Every signed-in member can discover profiles and read public anime activity.
-- Email, DOB, auth metadata, and credentials are intentionally excluded.

-- Older installations may not have applied the optional visibility migration.
alter table public.profiles
  add column if not exists is_public boolean not null default true;

update public.profiles set is_public = true where is_public is distinct from true;
alter table public.profiles alter column is_public set default true;

create or replace function public.animeverse_search_users(p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_query text := lower(btrim(coalesce(p_query, '')));
begin
  if v_me is null then raise exception 'Sign in to discover people.'; end if;
  if length(v_query) < 2 or length(v_query) > 20 or v_query !~ '^[a-z0-9_.]+$' then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'username', x.username,
      'display_name', x.display_name,
      'avatar_url', x.avatar_url
    ) order by x.rank, lower(x.username))
    from (
      select p.username, p.display_name, p.avatar_url,
        case when lower(p.username) = v_query then 0
             when lower(p.username) like v_query || '%' then 1 else 2 end as rank
      from public.profiles p
      where p.id <> v_me
        and p.username is not null
        and lower(p.username) like '%' || v_query || '%'
      order by rank, lower(p.username)
      limit 24
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_public_profile_by_username(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_id uuid;
  v_profile jsonb;
begin
  if v_me is null then raise exception 'Sign in to view community profiles.'; end if;

  select p.id into v_id
  from public.profiles p
  where lower(p.username) = lower(btrim(coalesce(p_username, '')))
  limit 1;

  if v_id is null then raise exception 'Profile not found.'; end if;

  select jsonb_build_object(
    'username', p.username,
    'display_name', p.display_name,
    'bio', p.bio,
    'avatar_url', p.avatar_url,
    'favorite_genres', p.favorite_genres,
    'preferences', jsonb_build_object(
      'top4', coalesce(p.preferences->'top4', '[]'::jsonb),
      'banner_preset', coalesce(p.preferences->'banner_preset', '"crimson"'::jsonb)
    ),
    'is_public', true
  ) into v_profile
  from public.profiles p where p.id = v_id;

  return jsonb_build_object(
    'profile', v_profile,
    'library', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', li.media_type,
        'media_id', li.media_id,
        'title', li.title,
        'cover_url', coalesce(li.cover_image, li.cover_url),
        'status', li.status,
        'progress', li.progress,
        'total_episodes', li.total_episodes,
        'score', li.score,
        'episodes_watched', li.episodes_watched,
        'season_number', li.season_number,
        'chapters_read', li.chapters_read,
        'total_chapters', li.total_chapters,
        'volumes_read', li.volumes_read,
        'total_volumes', li.total_volumes,
        'start_date', li.start_date,
        'end_date', li.end_date,
        'updated_at', li.updated_at,
        'metadata', li.metadata
      ) order by li.updated_at desc)
      from public.library_items li where li.user_id = v_id
    ), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', r.media_type, 'media_id', r.media_id, 'score', r.score
      ))
      from public.ratings r where r.user_id = v_id
    ), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', recent.media_type, 'media_id', recent.media_id,
        'score', recent.score, 'body', recent.body, 'created_at', recent.created_at
      ) order by recent.created_at desc)
      from (
        select rv.media_type, rv.media_id, rv.score, rv.body, rv.created_at
        from public.reviews rv
        where rv.user_id = v_id
        order by rv.created_at desc
        limit 100
      ) recent
    ), '[]'::jsonb)
  );
end;
$$;

-- The Socials page and standalone /u/<username> profile use the same payload.
create or replace function public.animeverse_get_friend_profile(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.get_public_profile_by_username(p_username);
$$;

revoke all on function public.animeverse_search_users(text) from public, anon, authenticated;
revoke all on function public.get_public_profile_by_username(text) from public, anon, authenticated;
revoke all on function public.animeverse_get_friend_profile(text) from public, anon, authenticated;
grant execute on function public.animeverse_search_users(text) to authenticated;
grant execute on function public.get_public_profile_by_username(text) to authenticated;
grant execute on function public.animeverse_get_friend_profile(text) to authenticated;

notify pgrst, 'reload schema';
