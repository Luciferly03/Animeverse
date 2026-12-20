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
set search_path = public, pg_temp
as $$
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

-- The public profile RPC is the only anonymous read path. Keep its explicit
-- projection and visibility check; never grant anon SELECT on profiles.
revoke all on function public.get_public_profile_by_username(text) from PUBLIC;
grant execute on function public.get_public_profile_by_username(text) to anon, authenticated;
