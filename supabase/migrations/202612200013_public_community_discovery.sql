-- ANIMEVERSE public community discovery.
-- All member profiles and their public-facing anime activity are visible to signed-in users.
-- Authentication credentials and email addresses are never included in these RPC responses.

alter table public.profiles alter column is_public set default true;
update public.profiles
set is_public = true
where is_public is distinct from true;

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
    select jsonb_agg(
      jsonb_build_object(
        'username', matches.username,
        'display_name', matches.display_name,
        'avatar_url', matches.avatar_url
      )
      order by matches.rank, lower(matches.username)
    )
    from (
      select
        p.username,
        p.display_name,
        p.avatar_url,
        case
          when lower(p.username) = v_query then 0
          when lower(p.username) like v_query || '%' then 1
          else 2
        end as rank
      from public.profiles p
      where p.id <> v_me
        and lower(p.username) like '%' || v_query || '%'
      order by rank, lower(p.username)
      limit 12
    ) matches
  ), '[]'::jsonb);
end;
$$;

create or replace function public.animeverse_get_friend_profile(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_profile jsonb;
  v_profile_id uuid;
begin
  if v_me is null then
    raise exception 'Sign in to view community profiles.';
  end if;

  select p.id into v_profile_id
  from public.profiles p
  where lower(p.username) = lower(btrim(coalesce(p_username, '')))
  limit 1;

  if v_profile_id is null then
    raise exception 'Profile not found.';
  end if;

  select jsonb_build_object(
    'username', p.username,
    'display_name', p.display_name,
    'bio', p.bio,
    'avatar_url', p.avatar_url,
    'favorite_genres', p.favorite_genres
  )
  into v_profile
  from public.profiles p
  where p.id = v_profile_id;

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
        'chapters_read', li.chapters_read,
        'total_chapters', li.total_chapters,
        'volumes_read', li.volumes_read,
        'total_volumes', li.total_volumes,
        'metadata', li.metadata
      ) order by li.updated_at desc)
      from public.library_items li
      where li.user_id = v_profile_id
    ), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', r.media_type,
        'media_id', r.media_id,
        'score', r.score
      ))
      from public.ratings r
      where r.user_id = v_profile_id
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
        where rv.user_id = v_profile_id
        order by rv.created_at desc
        limit 100
      ) recent
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.animeverse_search_users(text) from public, anon, authenticated;
revoke all on function public.animeverse_get_friend_profile(text) from public, anon, authenticated;
grant execute on function public.animeverse_search_users(text) to authenticated;
grant execute on function public.animeverse_get_friend_profile(text) to authenticated;

notify pgrst, 'reload schema';
