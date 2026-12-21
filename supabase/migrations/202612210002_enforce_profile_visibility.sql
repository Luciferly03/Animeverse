-- ANIMEVERSE security fix: enforce profile visibility at the database RPC boundary.
-- This migration deliberately does NOT rewrite profiles.is_public. Earlier
-- community migrations forced existing rows public; preserve the values that
-- users have set since then and never silently change them here.

-- Private accounts should not appear in broad member discovery. A user who
-- already knows a private member's username can still send a friend request.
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
  if v_me is null then
    raise exception 'Sign in to discover people.';
  end if;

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
        and p.is_public is true
        and p.username is not null
        and lower(p.username) like '%' || v_query || '%'
      order by rank, lower(p.username)
      limit 24
    ) x
  ), '[]'::jsonb);
end;
$$;

-- Public profile endpoint: only the owner or a signed-in viewer of a public
-- profile may receive its community projection. Private profile data is never
-- returned by this endpoint, regardless of frontend routing or UI state.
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
  v_is_public boolean;
  v_profile jsonb;
begin
  if v_me is null then
    raise exception 'Sign in to view community profiles.';
  end if;

  select p.id, p.is_public
    into v_id, v_is_public
  from public.profiles p
  where lower(p.username) = lower(btrim(coalesce(p_username, '')))
  limit 1;

  if v_id is null or (v_id <> v_me and v_is_public is not true) then
    raise exception 'Profile not found.';
  end if;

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
    'is_public', p.is_public
  ) into v_profile
  from public.profiles p
  where p.id = v_id;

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
      from public.library_items li
      where li.user_id = v_id
    ), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', r.media_type,
        'media_id', r.media_id,
        'score', r.score
      ))
      from public.ratings r
      where r.user_id = v_id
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
        where rv.user_id = v_id
        order by rv.created_at desc
        limit 100
      ) recent
    ), '[]'::jsonb)
  );
end;
$$;

-- Friend profile endpoint: keep private collections available to accepted
-- friends, while refusing access to non-friends. The owner can view their own
-- profile through this endpoint too. Do not alias this to the public endpoint.
create or replace function public.animeverse_get_friend_profile(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_friend uuid;
  v_profile jsonb;
begin
  if v_me is null then
    raise exception 'Sign in to view friend profiles.';
  end if;

  select p.id into v_friend
  from public.profiles p
  where lower(p.username) = lower(btrim(coalesce(p_username, '')))
  limit 1;

  if v_friend is null then
    raise exception 'Profile not found.';
  end if;

  if v_friend <> v_me and not exists (
    select 1
    from public.friendships f
    where f.user_low = least(v_me, v_friend)
      and f.user_high = greatest(v_me, v_friend)
  ) then
    raise exception 'You need to be friends to view this collection.';
  end if;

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
    'is_public', p.is_public
  ) into v_profile
  from public.profiles p
  where p.id = v_friend;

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
      from public.library_items li
      where li.user_id = v_friend
    ), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', r.media_type,
        'media_id', r.media_id,
        'score', r.score
      ))
      from public.ratings r
      where r.user_id = v_friend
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
        where rv.user_id = v_friend
        order by rv.created_at desc
        limit 100
      ) recent
    ), '[]'::jsonb)
  );
end;
$$;

-- Explicit least-privilege grants. All three RPCs require a signed-in member.
revoke all on function public.animeverse_search_users(text) from public, anon, authenticated;
revoke all on function public.get_public_profile_by_username(text) from public, anon, authenticated;
revoke all on function public.animeverse_get_friend_profile(text) from public, anon, authenticated;

grant execute on function public.animeverse_search_users(text) to authenticated;
grant execute on function public.get_public_profile_by_username(text) to authenticated;
grant execute on function public.animeverse_get_friend_profile(text) to authenticated;

notify pgrst, 'reload schema';

-- Manual regression checks after applying this migration:
-- 1. As a non-friend, get_public_profile_by_username(private_username) must
--    raise "Profile not found" and animeverse_get_friend_profile must reject.
-- 2. As an accepted friend, animeverse_get_friend_profile(private_username)
--    must return the profile and collection.
-- 3. As a viewer, get_public_profile_by_username(public_username) must work.
-- 4. As the owner, both endpoints must return the owner's own projection.
-- 5. Anonymous calls must fail; neither endpoint returns email or DOB.
