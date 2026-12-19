-- Route complete_onboarding DOB writes into the owner-only private table.
-- This preserves the existing function's validation and exception handling by
-- replacing only the confirmed INSERT statement in its current definition.
-- It deliberately does NOT drop public.profiles.dob; that is a separate,
-- post-verification migration.

create table if not exists public.profile_private_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dob date,
  updated_at timestamptz not null default now()
);

alter table public.profile_private_details enable row level security;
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

-- Backfill first; never overwrite a DOB already saved privately.
insert into public.profile_private_details as existing (user_id, dob)
select id, dob
from public.profiles
where dob is not null
on conflict (user_id) do update
  set dob = coalesce(existing.dob, excluded.dob),
      updated_at = now();

-- Replace only the known DOB-bearing INSERT. All other function logic,
-- including validation, SECURITY DEFINER settings and exception handling,
-- remains exactly as currently deployed.
do $migration$
declare
  function_definition text;
  old_insert text := $old$
insert into public.profiles
  (id, username, display_name, dob, avatar_url, favourite_genres)
values
  (uid, uname, btrim(p_display_name), p_dob, avatar, coalesce(p_genres, '{}'));
$old$;
  new_insert text := $new$
insert into public.profiles
  (id, username, display_name, avatar_url, favourite_genres)
values
  (uid, uname, btrim(p_display_name), avatar, coalesce(p_genres, '{}'));

insert into public.profile_private_details (user_id, dob)
values (uid, p_dob)
on conflict (user_id) do update
  set dob = excluded.dob,
      updated_at = now();
$new$;
begin
  function_definition := pg_get_functiondef(
    'public.complete_onboarding(text,text,date,text,text[])'::regprocedure
  );

  if position(new_insert in function_definition) > 0 then
    raise notice 'complete_onboarding already writes DOB to profile_private_details; no function change needed.';
    return;
  end if;

  if position(old_insert in function_definition) = 0 then
    raise exception
      'Expected complete_onboarding DOB INSERT was not found exactly. No function change was applied; inspect the live definition and update this migration.';
  end if;

  function_definition := replace(function_definition, old_insert, new_insert);
  execute function_definition;
end;
$migration$;

-- Post-migration verification: the function definition must no longer insert
-- DOB into public.profiles and must reference the private table.
do $verify$
declare
  function_definition text := pg_get_functiondef(
    'public.complete_onboarding(text,text,date,text,text[])'::regprocedure
  );
begin
  if position('profile_private_details' in function_definition) = 0
     or position('display_name, dob, avatar_url' in function_definition) > 0 then
    raise exception 'complete_onboarding DOB routing verification failed.';
  end if;
end;
$verify$;
