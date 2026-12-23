-- ANIMEVERSE production profile-privacy hardening.
-- REVIEW ONLY: this file is outside supabase/migrations and is NOT auto-applied.
-- It is based on the live production schema inspected on 2026-12-23.
-- No DOB column or table is dropped in this phase.
--
-- Access contract:
--   * Public profile: safe profile projection + public collection for everyone,
--     including anon.
--   * Private profile: owner and accepted friends only.
--   * Direct profiles table reads: authenticated owner only.
--   * Pending friend requests do not reveal private-profile identity fields.
--
-- Data preservation:
--   * Back up all profile genre values before merging the legacy column.
--   * Merge favorite_genres + favourite_genres, preserving order and unique values.
--   * Replace all known database writers before dropping favourite_genres.
--
-- Run only after reviewing this exact file. The transaction is atomic.

begin;

-- Fail fast rather than waiting behind a long-running profile query.
set local lock_timeout = '5s';

-- Serialize profile writes for the short genre backup/merge/schema change.
lock table public.profiles in access exclusive mode;

-- 1) Preserve both genre columns before any mutation.
create table if not exists public._migration_backup_profiles_genres_20261223 (
  profile_id uuid primary key,
  username text not null,
  favourite_genres text[] not null,
  favorite_genres text[] not null,
  archived_at timestamptz not null default now()
);

revoke all on table public._migration_backup_profiles_genres_20261223
  from public, anon, authenticated;
alter table public._migration_backup_profiles_genres_20261223 enable row level security;

insert into public._migration_backup_profiles_genres_20261223
  (profile_id, username, favourite_genres, favorite_genres)
select id, username, favourite_genres, favorite_genres
from public.profiles
on conflict (profile_id) do nothing;

-- Merge canonical values first, then append any legacy-only values.
-- Duplicate genres are retained once; original order is preserved.
update public.profiles p
set favorite_genres = coalesce((
  select array_agg(merged.genre order by merged.first_position)
  from (
    select source.genre, min(source.position) as first_position
    from (
      select g.genre, g.position
      from unnest(coalesce(p.favorite_genres, '{}'::text[]))
        with ordinality as g(genre, position)
      union all
      select g.genre, g.position + 1000000
      from unnest(coalesce(p.favourite_genres, '{}'::text[]))
        with ordinality as g(genre, position)
    ) source
    group by source.genre
  ) merged
), '{}'::text[])
where p.favorite_genres is distinct from p.favourite_genres
   or cardinality(p.favorite_genres) <> cardinality(
     array(select distinct g from unnest(p.favorite_genres) as g)
   );

do $genre_check$
begin
  if exists (
    select 1 from public.profiles
    where favorite_genres is null
  ) then
    raise exception 'Genre merge failed: canonical favorite_genres contains NULL.';
  end if;
end;
$genre_check$;

-- 2) Replace all known database writers to use canonical favorite_genres.
create or replace function public.complete_onboarding(
  p_username text,
  p_display_name text,
  p_dob date,
  p_avatar_url text default null,
  p_genres text[] default '{}'::text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  uid uuid := (select auth.uid());
  uname text := lower(btrim(coalesce(p_username, '')));
  avatar text := nullif(btrim(coalesce(p_avatar_url, '')), '');
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.profiles where id = uid) then
    raise exception 'already_onboarded';
  end if;
  if uname !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'username_invalid';
  end if;
  if not public.username_available(uname) then
    raise exception 'username_taken';
  end if;
  if p_display_name is null
     or char_length(btrim(p_display_name)) not between 1 and 32 then
    raise exception 'display_name_invalid';
  end if;
  if p_dob is null or p_dob > current_date
     or p_dob < date '1900-01-01' then
    raise exception 'dob_invalid';
  end if;
  if p_dob > (current_date - interval '13 years')::date then
    raise exception 'too_young';
  end if;
  if avatar is not null and avatar not like
    'https://nytgvprcjydzargtyxau.supabase.co/storage/v1/object/public/avatars/'
    || uid::text || '/%' then
    raise exception 'avatar_invalid';
  end if;

  insert into public.profiles
    (id, username, display_name, avatar_url, favorite_genres)
  values
    (uid, uname, btrim(p_display_name), avatar, coalesce(p_genres, '{}'));

  insert into public.profile_private_details (user_id, dob)
  values (uid, p_dob)
  on conflict (user_id) do update
    set dob = excluded.dob, updated_at = now();
exception
  when unique_violation then raise exception 'username_taken';
end;
$function$;

create or replace function public.update_profile(
  p_display_name text default null,
  p_avatar_url text default null,
  p_genres text[] default null,
  p_clear_avatar boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  uid uuid := (select auth.uid());
  avatar text := nullif(btrim(coalesce(p_avatar_url, '')), '');
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_display_name is not null
     and char_length(btrim(p_display_name)) not between 1 and 32 then
    raise exception 'display_name_invalid';
  end if;
  if avatar is not null and avatar not like
    'https://nytgvprcjydzargtyxau.supabase.co/storage/v1/object/public/avatars/'
    || uid::text || '/%' then
    raise exception 'avatar_invalid';
  end if;

  update public.profiles
  set display_name = coalesce(btrim(p_display_name), display_name),
      avatar_url = case when p_clear_avatar then null
                        else coalesce(avatar, avatar_url) end,
      favorite_genres = coalesce(p_genres, favorite_genres)
  where id = uid;
end;
$function$;

-- Ensure no remaining database function references the legacy column.
do $legacy_writer_check$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosrc ilike '%favourite_genres%'
  ) then
    raise exception 'A public function still references favourite_genres; refusing to drop it.';
  end if;
end;
$legacy_writer_check$;

alter table public.profiles drop column favourite_genres;

-- 3) Remove EVERY existing profiles policy, including the PUBLIC-role policy
-- "Profiles are viewable by everyone", then restore owner-only direct access.
do $drop_profile_policies$
declare policy_row record;
begin
  for policy_row in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'profiles'
  loop
    execute format('drop policy %I on public.profiles', policy_row.policyname);
  end loop;
end;
$drop_profile_policies$;

alter table public.profiles enable row level security;
revoke all on table public.profiles from public, anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

create policy "Profiles owner can select own row"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Profiles owner can insert own row"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Profiles owner can update own row"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 4) Public-profile RPC: explicitly allow public profiles to everyone,
-- but private profiles only to their owner or an accepted friend.
-- Return a strict allowlist; never return DOB, email, preferences, or metadata.
create or replace function public.get_public_profile_by_username(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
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

revoke all on function public.get_public_profile_by_username(text)
  from public, anon, authenticated;
grant execute on function public.get_public_profile_by_username(text)
  to anon, authenticated;

-- Legacy friend-profile RPC remains authenticated-only and delegates to the
-- same visibility-enforcing function.
create or replace function public.animeverse_get_friend_profile(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select public.get_public_profile_by_username(p_username);
$function$;

revoke all on function public.animeverse_get_friend_profile(text)
  from public, anon, authenticated;
grant execute on function public.animeverse_get_friend_profile(text)
  to authenticated;

-- 5) Search returns public members only. A private member can still receive a
-- request by exact username, but their profile fields are not disclosed.
create or replace function public.animeverse_search_users(p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_me uuid := (select auth.uid());
  v_query text := lower(btrim(coalesce(p_query, '')));
begin
  if v_me is null then
    raise exception 'Sign in to discover people.';
  end if;

  if length(v_query) < 2 or length(v_query) > 20
     or v_query !~ '^[a-z0-9_.]+$' then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', x.id,
      'username', x.username,
      'display_name', x.display_name,
      'avatar_url', x.avatar_url
    ) order by x.rank, lower(x.username))
    from (
      select p.id, p.username, p.display_name, p.avatar_url,
        case
          when lower(p.username) = v_query then 0
          when lower(p.username) like v_query || '%' then 1
          else 2
        end as rank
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
$function$;

revoke all on function public.animeverse_search_users(text)
  from public, anon, authenticated;
grant execute on function public.animeverse_search_users(text)
  to authenticated;

-- 6) Pending requests must not expose a private profile. Accepted friends
-- remain visible in the friends list.
create or replace function public.animeverse_friend_center()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'Please sign in first.';
  end if;

  return jsonb_build_object(
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'username', p.username,
        'display_name', p.display_name,
        'avatar_url', p.avatar_url
      ))
      from public.friendships f
      join public.profiles p
        on p.id = case when f.user_low = v_me then f.user_high else f.user_low end
      where f.user_low = v_me or f.user_high = v_me
    ), '[]'::jsonb),
    'incoming', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'username', case when p.is_public then p.username else null end,
        'display_name', case when p.is_public then p.display_name else 'Private ANIMEVERSE member' end,
        'avatar_url', case when p.is_public then p.avatar_url else null end,
        'created_at', r.created_at
      ))
      from public.friend_requests r
      join public.profiles p on p.id = r.sender_id
      where r.recipient_id = v_me and r.status = 'pending'
    ), '[]'::jsonb),
    'outgoing', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'username', case when p.is_public then p.username else null end,
        'display_name', case when p.is_public then p.display_name else 'Private ANIMEVERSE member' end,
        'avatar_url', case when p.is_public then p.avatar_url else null end,
        'created_at', r.created_at
      ))
      from public.friend_requests r
      join public.profiles p on p.id = r.recipient_id
      where r.sender_id = v_me and r.status = 'pending'
    ), '[]'::jsonb)
  );
end;
$function$;

revoke all on function public.animeverse_friend_center()
  from public, anon, authenticated;
grant execute on function public.animeverse_friend_center()
  to authenticated;

-- A blocked private account is represented generically in the block list.
create or replace function public.animeverse_chat_blocked_users()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'Sign in to manage blocked members.';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'username', case when p.is_public then p.username else null end,
      'display_name', case when p.is_public then p.display_name else 'Private ANIMEVERSE member' end,
      'avatar_url', case when p.is_public then p.avatar_url else null end
    ) order by lower(coalesce(p.username, '')))
    from public.chat_user_blocks b
    join public.profiles p on p.id = b.blocked_id
    where b.blocker_id = v_me
  ), '[]'::jsonb);
end;
$function$;

revoke all on function public.animeverse_chat_blocked_users()
  from public, anon, authenticated;
grant execute on function public.animeverse_chat_blocked_users()
  to authenticated;

-- 7) Harden the trigger function's execution grants and both function paths.
-- Trigger execution continues to work; clients cannot invoke this trigger
-- function as an RPC.
alter function public.validate_animeverse_profile_text()
  set search_path = '';

revoke all on function public.validate_animeverse_profile_text()
  from public, anon, authenticated;

alter function public.animeverse_profile_text_is_blocked(text)
  set search_path = pg_catalog, public, pg_temp;

-- 8) Assertions: abort the whole migration if a required invariant is false.
do $verify$
declare
  v_owner uuid;
  v_friend uuid;
  v_other uuid;
  v_username text;
  v_result jsonb;
  v_original_visibility boolean;
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and 'public'::name = any(roles)
  ) then
    raise exception 'A PUBLIC-role profiles policy still exists.';
  end if;

  if (select count(*) from pg_policies
      where schemaname = 'public' and tablename = 'profiles') <> 3 then
    raise exception 'Expected exactly three owner-only profiles policies.';
  end if;

  if has_table_privilege('anon', 'public.profiles', 'SELECT') then
    raise exception 'anon still has direct SELECT privilege on profiles.';
  end if;

  if has_function_privilege(
    'anon', 'public.validate_animeverse_profile_text()', 'EXECUTE'
  ) then
    raise exception 'anon can still execute the profile-validation trigger function.';
  end if;

  if not has_function_privilege(
    'anon', 'public.get_public_profile_by_username(text)', 'EXECUTE'
  ) then
    raise exception 'anon cannot read explicitly public profiles through the safe RPC.';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'favourite_genres'
  ) then
    raise exception 'Legacy favourite_genres column still exists.';
  end if;

  if exists (
    select 1 from public.profiles
    where favorite_genres is null
  ) then
    raise exception 'Canonical favorite_genres contains NULL.';
  end if;

  -- Exercise anonymous, unrelated-user, owner, and accepted-friend visibility
  -- against one temporarily private profile. Restore its original visibility.
  select f.user_low, f.user_high
    into v_owner, v_friend
  from public.friendships f
  limit 1;

  if v_owner is null or v_friend is null then
    raise exception 'Cannot verify private-friend access: no accepted friendship exists.';
  end if;

  select p.username, p.is_public
    into v_username, v_original_visibility
  from public.profiles p
  where p.id = v_owner;

  select p.id into v_other
  from public.profiles p
  where p.id <> v_owner
    and not exists (
      select 1 from public.friendships f
      where f.user_low = least(v_owner, p.id)
        and f.user_high = greatest(v_owner, p.id)
    )
  limit 1;

  if v_other is null then
    raise exception 'Cannot verify unrelated-user denial: no unrelated profile exists.';
  end if;

  update public.profiles set is_public = false where id = v_owner;

  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  v_result := public.get_public_profile_by_username(v_username);
  if v_result is not null then
    raise exception 'Anonymous user can read a private profile.';
  end if;

  perform set_config('request.jwt.claim.sub', v_other::text, true);
  v_result := public.get_public_profile_by_username(v_username);
  if v_result is not null then
    raise exception 'Unrelated authenticated user can read a private profile.';
  end if;

  perform set_config('request.jwt.claim.sub', v_owner::text, true);
  v_result := public.get_public_profile_by_username(v_username);
  if v_result is null then
    raise exception 'Profile owner cannot read their private profile.';
  end if;

  if (v_result -> 'profile') ?| array['dob','email','preferences'] then
    raise exception 'Safe profile RPC returned a forbidden profile field.';
  end if;

  perform set_config('request.jwt.claim.sub', v_friend::text, true);
  v_result := public.get_public_profile_by_username(v_username);
  if v_result is null then
    raise exception 'Accepted friend cannot read a private profile.';
  end if;

  update public.profiles
  set is_public = v_original_visibility
  where id = v_owner;
end;
$verify$;

notify pgrst, 'reload schema';

commit;
