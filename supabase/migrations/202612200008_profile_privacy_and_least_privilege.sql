-- ANIMEVERSE: close direct public-table profile reads and minimize client grants.
-- Public profiles remain available through the explicit, read-only projection RPC.
-- Existing profile/library/rating/review rows are preserved.

-- A direct SELECT on profiles exposed every column on a public row, including
-- legacy columns retained for compatibility. Only owners may query the table;
-- public profile pages use get_public_profile_by_username(text), which returns
-- an explicit allow-list of fields and honors is_public.
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
drop policy if exists "Public profiles and owners can view profiles" on public.profiles;
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

revoke all on table public.profiles from PUBLIC, anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

-- Personal data tables are private to their owner through RLS. Do not leave
-- broad inherited table privileges such as TRUNCATE or REFERENCES available.
revoke all on table public.library_items, public.ratings, public.reviews
  from PUBLIC, anon, authenticated;
grant select, insert, update, delete
  on table public.library_items, public.ratings, public.reviews
  to authenticated;

revoke all on table public.profile_private_details from PUBLIC, anon, authenticated;
grant select, insert, update on table public.profile_private_details to authenticated;

-- Enforce case-insensitive username uniqueness. Stop with a clear error rather
-- than silently changing or deleting existing usernames if a collision exists.
do $$
begin
  if exists (
    select lower(username)
    from public.profiles
    where username is not null
    group by lower(username)
    having count(*) > 1
  ) then
    raise exception 'ANIMEVERSE security migration: duplicate usernames differ only by letter case. Resolve those usernames, then rerun this migration.';
  end if;
end;
$$;

create unique index if not exists profiles_username_case_insensitive_uidx
  on public.profiles (lower(username))
  where username is not null;

-- Username availability needs to work after direct profile-table reads become
-- owner-only. Return only a boolean; never expose another account's profile ID.
create or replace function public.is_animeverse_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $
  select
    (select auth.uid()) is not null
    and p_username is not null
    and btrim(p_username) ~ '^[a-zA-Z0-9_.]{3,20}$'
    and not exists (
      select 1
      from public.profiles p
      where lower(p.username) = lower(btrim(p_username))
        and p.id <> (select auth.uid())
    );
$$;

revoke all on function public.is_animeverse_username_available(text) from PUBLIC, anon, authenticated;
grant execute on function public.is_animeverse_username_available(text) to authenticated;

-- Recreate the public projection with an empty search_path. All table
-- references are schema-qualified; only this allow-listed projection is public.
create or replace function public.get_public_profile_by_username(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $
  select jsonb_build_object(
    'profile', jsonb_build_object(
      'username', p.username,
      'display_name', p.display_name,
      'bio', p.bio,
      'avatar_url', p.avatar_url,
      'favorite_genres', p.favorite_genres,
      'preferences', p.preferences,
      'is_public', p.is_public
    ),
    'library', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', li.media_type,
        'media_id', li.media_id,
        'title', li.title,
        'cover_url', li.cover_url,
        'status', li.status,
        'progress', li.progress,
        'total_episodes', li.total_episodes,
        'metadata', li.metadata
      ) order by li.updated_at desc)
      from public.library_items li
      where li.user_id = p.id
    ), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', r.media_type,
        'media_id', r.media_id,
        'score', r.score
      ))
      from public.ratings r
      where r.user_id = p.id
    ), '[]'::jsonb)
  )
  from public.profiles p
  where lower(p.username) = lower(trim(p_username))
    and p.is_public = true
  limit 1;
$;

revoke all on function public.get_public_profile_by_username(text) from PUBLIC, anon, authenticated;
grant execute on function public.get_public_profile_by_username(text) to anon, authenticated;

