-- ANIMEVERSE privacy hardening: private DOB, function grants, and avatar policy cleanup.
-- Safe to re-run. This intentionally does NOT drop public.profiles.dob yet.
-- Drop the legacy DOB column only after the app and any database RPC dependencies
-- have been verified against the private table.

create table if not exists public.profile_private_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dob date,
  updated_at timestamptz not null default now()
);

alter table public.profile_private_details enable row level security;

-- Remove inherited/default access before granting the minimum required permissions.
revoke all on table public.profile_private_details from PUBLIC, anon, authenticated;
grant select, insert, update on table public.profile_private_details to authenticated;

drop policy if exists "Users read their private profile details" on public.profile_private_details;
create policy "Users read their private profile details"
  on public.profile_private_details for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert their private profile details" on public.profile_private_details;
create policy "Users insert their private profile details"
  on public.profile_private_details for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update their private profile details" on public.profile_private_details;
create policy "Users update their private profile details"
  on public.profile_private_details for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Preserve existing DOBs before any later removal of the legacy public column.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'dob'
  ) then
    execute $backfill$
      insert into public.profile_private_details as existing (user_id, dob)
      select id, dob
      from public.profiles
      where dob is not null
      on conflict (user_id) do update
        set dob = coalesce(existing.dob, excluded.dob),
            updated_at = now()
    $backfill$;
  end if;
end;
$$;

-- Trigger/event-trigger functions do not need client EXECUTE privileges.
revoke execute on function public.handle_new_user() from PUBLIC;
revoke execute on function public.rls_auto_enable() from PUBLIC;

-- Public avatar URLs continue to work because the bucket itself is public.
-- These policies only remove public object-list access and duplicate mutation policies.
drop policy if exists "Avatar images are public" on storage.objects;
drop policy if exists "avatars_insert_own" on storage.objects;
drop policy if exists "avatars_update_own" on storage.objects;
drop policy if exists "avatars_delete_own" on storage.objects;

-- Keep the canonical owner-scoped policies if they exist; create them only if absent.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Users upload their own avatar'
  ) then
    create policy "Users upload their own avatar"
      on storage.objects for insert to authenticated
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Users update their own avatar'
  ) then
    create policy "Users update their own avatar"
      on storage.objects for update to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Users delete their own avatar'
  ) then
    create policy "Users delete their own avatar"
      on storage.objects for delete to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end;
$$;
