-- ANIMEVERSE production schema preflight (READ ONLY).
-- Run in Supabase SQL Editor and share the result grids. This script makes no changes.

-- 1) Relevant columns, including legacy columns and the unknown user_titles shape.
select table_name, ordinal_position, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'profiles','profile_private_details','library_items','ratings','reviews','user_titles',
    'friend_requests','friendships','direct_conversations','direct_messages',
    'chat_user_blocks','chat_message_reports','direct_message_reactions'
  )
order by table_name, ordinal_position;

-- 2) RLS enabled state.
select n.nspname as schema_name, c.relname as table_name, c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as force_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'profiles','profile_private_details','library_items','ratings','reviews','user_titles',
    'friend_requests','friendships','direct_conversations','direct_messages',
    'chat_user_blocks','chat_message_reports','direct_message_reactions'
  )
order by c.relname;

-- 3) Every policy on the relevant tables. In particular, check for SELECT or ALL policies on profiles.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'profiles','profile_private_details','library_items','ratings','reviews','user_titles',
    'friend_requests','friendships','direct_conversations','direct_messages',
    'chat_user_blocks','chat_message_reports','direct_message_reactions'
  )
order by tablename, policyname;

-- 4) Table privileges held by anon/authenticated/service_role.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'profiles','profile_private_details','library_items','ratings','reviews','user_titles',
    'friend_requests','friendships','direct_conversations','direct_messages',
    'chat_user_blocks','chat_message_reports','direct_message_reactions'
  )
  and grantee in ('anon','authenticated','service_role')
order by table_name, grantee, privilege_type;

-- 5) Foreign keys and delete actions. confdeltype='c' means ON DELETE CASCADE.
select conrelid::regclass as child_table, conname as constraint_name,
       confrelid::regclass as referenced_table, confdeltype as delete_action,
       pg_get_constraintdef(oid) as definition
from pg_constraint
where contype = 'f'
  and connamespace = 'public'::regnamespace
  and (confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
       or conrelid::regclass::text in (
         'public.profiles','public.profile_private_details','public.library_items',
         'public.friend_requests','public.friendships','public.direct_conversations',
         'public.direct_messages','public.chat_user_blocks','public.chat_message_reports'
       ))
order by child_table::text, constraint_name;

-- 6) SECURITY DEFINER functions, their fixed search_path config, and definitions.
-- Review the definitions for auth.uid() checks and server-derived sender/reporter/blocker IDs.
select p.oid::regprocedure as function_signature,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       pg_get_functiondef(p.oid) as function_definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef
  and (
    p.proname like 'animeverse_%'
    or p.proname in ('get_public_profile_by_username','is_animeverse_username_available',
                     'complete_onboarding','handle_new_user','validate_animeverse_profile_text')
  )
order by p.proname, p.oid::regprocedure::text;

-- 7) Data-preservation counts. Values are never selected or printed.
do $$
declare
  v_count bigint;
  v_sql text;
begin
  if to_regclass('public.profiles') is not null then
    execute 'select count(*) from public.profiles' into v_count;
    raise notice 'profiles rows: %', v_count;
  end if;
  if to_regclass('public.profile_private_details') is not null then
    execute 'select count(*) from public.profile_private_details' into v_count;
    raise notice 'profile_private_details rows: %', v_count;
  else
    raise notice 'profile_private_details table: absent';
  end if;
  if to_regclass('public.library_items') is not null then
    execute 'select count(*) from public.library_items' into v_count;
    raise notice 'library_items rows: %', v_count;
  end if;
  if to_regclass('public.ratings') is not null then
    execute 'select count(*) from public.ratings' into v_count;
    raise notice 'ratings rows: %', v_count;
  end if;
  if to_regclass('public.reviews') is not null then
    execute 'select count(*) from public.reviews' into v_count;
    raise notice 'reviews rows: %', v_count;
  end if;

  if to_regclass('public.user_titles') is not null then
    execute 'select count(*) from public.user_titles' into v_count;
    raise notice 'user_titles rows: %', v_count;
  else
    raise notice 'user_titles table: absent';
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profiles' and column_name='dob') then
    execute 'select count(*) from public.profiles where dob is not null' into v_count;
    raise notice 'profiles.dob non-null rows: %', v_count;
  else
    raise notice 'profiles.dob: absent';
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profile_private_details' and column_name='dob') then
    execute 'select count(*) from public.profile_private_details where dob is not null' into v_count;
    raise notice 'profile_private_details.dob non-null rows: %', v_count;
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profiles' and column_name='favourite_genres') then
    execute 'select count(*) from public.profiles where favourite_genres is not null and cardinality(favourite_genres)>0' into v_count;
    raise notice 'profiles.favourite_genres populated rows: %', v_count;
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='library_items' and column_name='cover_image') then
    execute 'select count(*) from public.library_items where cover_image is not null' into v_count;
    raise notice 'library_items.cover_image populated rows: %', v_count;
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='library_items' and column_name='episodes_watched') then
    execute 'select count(*) from public.library_items where episodes_watched is not null' into v_count;
    raise notice 'library_items.episodes_watched populated rows: %', v_count;
  end if;
end $$;

-- 8) Supabase migration history (if the standard history table exists).
select table_schema, table_name
from information_schema.tables
where table_schema in ('supabase_migrations','supabase_internal')
  and table_name in ('schema_migrations','migrations')
order by table_schema, table_name;
