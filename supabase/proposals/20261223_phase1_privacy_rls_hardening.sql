-- ANIMEVERSE Phase 1: privacy/RLS hardening proposal.
-- REVIEW ONLY. This file is deliberately outside supabase/migrations and is NOT auto-applied.
-- No columns or tables are dropped in this phase. Run only after reviewing the exact SQL.

begin;

-- Profiles: remove every existing SELECT/ALL policy, including the historical
-- "Profiles are viewable by everyone" policy, then allow direct reads by owner only.
do $$
declare p record;
begin
  for p in
    select policyname
    from pg_policies
    where schemaname='public' and tablename='profiles'
  loop
    execute format('drop policy %I on public.profiles', p.policyname);
  end loop;
end $$;

alter table public.profiles enable row level security;
revoke all on table public.profiles from public, anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

create policy "Profiles owner can select own row"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Profiles owner can insert own row"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Profiles owner can update own row"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Private DOB/settings: owner-only table access.
alter table public.profile_private_details enable row level security;
revoke all on table public.profile_private_details from public, anon, authenticated;
grant select, insert, update on table public.profile_private_details to authenticated;

do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname='public' and tablename='profile_private_details'
  loop
    execute format('drop policy %I on public.profile_private_details', p.policyname);
  end loop;
end $$;

create policy "Private details owner select"
  on public.profile_private_details for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Private details owner insert"
  on public.profile_private_details for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Private details owner update"
  on public.profile_private_details for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Library, ratings and reviews are owner-private. Use scalar auth.uid() subqueries
-- so PostgreSQL can evaluate the JWT identity once per statement.
do $$
declare t text; p record;
begin
  foreach t in array array['library_items','ratings','reviews'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    for p in
      select policyname from pg_policies
      where schemaname='public' and tablename=t
    loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || ' owner manages own rows', t
    );
  end loop;
end $$;

-- Friend relationship tables are accessible only through authenticated,
-- SECURITY DEFINER RPCs. No client receives direct table privileges or policies.
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
revoke all on table public.friend_requests, public.friendships from public, anon, authenticated;

do $$
declare t text; p record;
begin
  foreach t in array array['friend_requests','friendships','chat_user_blocks','chat_message_reports'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('revoke all on table public.%I from public, anon, authenticated', t);
      for p in
        select policyname from pg_policies
        where schemaname='public' and tablename=t
      loop
        execute format('drop policy %I on public.%I', p.policyname, t);
      end loop;
    end if;
  end loop;
end $$;

-- Conversation/message rows are directly readable only by active accepted-friend
-- participants. All writes remain behind RPCs that derive actor IDs from auth.uid().
alter table public.direct_conversations enable row level security;
alter table public.direct_messages enable row level security;
revoke all on table public.direct_conversations, public.direct_messages from public, anon, authenticated;
grant select on table public.direct_conversations, public.direct_messages to authenticated;

do $$
declare t text; p record;
begin
  foreach t in array array['direct_conversations','direct_messages'] loop
    for p in
      select policyname from pg_policies
      where schemaname='public' and tablename=t
    loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
  end loop;
end $$;

create or replace function public.animeverse_chat_can_access_pair(p_low uuid, p_high uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select (select auth.uid()) is not null
    and (select auth.uid()) in (p_low, p_high)
    and exists (
      select 1 from public.friendships f
      where f.user_low = p_low and f.user_high = p_high
    )
    and not exists (
      select 1 from public.chat_user_blocks b
      where (b.blocker_id = p_low and b.blocked_id = p_high)
         or (b.blocker_id = p_high and b.blocked_id = p_low)
    );
$function$;

revoke all on function public.animeverse_chat_can_access_pair(uuid,uuid) from public, anon, authenticated;
grant execute on function public.animeverse_chat_can_access_pair(uuid,uuid) to authenticated;

create policy "Chat participants read active conversations"
  on public.direct_conversations for select to authenticated
  using (public.animeverse_chat_can_access_pair(user_low,user_high));

create policy "Chat participants read active messages"
  on public.direct_messages for select to authenticated
  using (
    exists (
      select 1 from public.direct_conversations c
      where c.id=direct_messages.conversation_id
        and public.animeverse_chat_can_access_pair(c.user_low,c.user_high)
    )
  );

-- Public profile RPC: expose only the approved profile allowlist. Do not expose
-- preferences, DOB, email, private settings, or arbitrary library metadata.
create or replace function public.get_public_profile_by_username(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'profile', jsonb_build_object(
      'id', p.id,
      'username', p.username,
      'display_name', p.display_name,
      'avatar_url', p.avatar_url,
      'bio', p.bio,
      'favorite_genres', p.favorite_genres,
      'created_at', p.created_at
    ),
    'library', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', li.media_type,
        'media_id', li.media_id,
        'title', li.title,
        'cover_url', li.cover_url,
        'status', li.status,
        'progress', li.progress,
        'total_episodes', li.total_episodes
      ) order by li.updated_at desc)
      from public.library_items li
      where li.user_id=p.id
    ), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', r.media_type,
        'media_id', r.media_id,
        'score', r.score
      ))
      from public.ratings r
      where r.user_id=p.id
    ), '[]'::jsonb)
  )
  from public.profiles p
  where lower(p.username)=lower(btrim(coalesce(p_username,'')))
    and p.is_public is true
  limit 1;
$function$;
revoke all on function public.get_public_profile_by_username(text) from public, anon, authenticated;
grant execute on function public.get_public_profile_by_username(text) to anon, authenticated;

-- Exact friend lookup: private profiles are visible only to an already accepted friend.
create or replace function public.animeverse_find_user(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare v_me uuid := (select auth.uid()); v_profile record;
begin
  if v_me is null then raise exception 'Sign in to find friends.'; end if;
  if p_username is null or btrim(p_username) !~ '^[a-zA-Z0-9_.]{3,20}$' then
    raise exception 'Enter a valid username (3–20 characters).';
  end if;
  select p.id,p.username,p.display_name,p.avatar_url,p.bio,p.favorite_genres,p.created_at
    into v_profile
  from public.profiles p
  where lower(p.username)=lower(btrim(p_username))
    and (
      p.is_public is true
      or exists (
        select 1 from public.friendships f
        where f.user_low=least(v_me,p.id) and f.user_high=greatest(v_me,p.id)
      )
    )
  limit 1;
  if not found then return null; end if;
  if v_profile.id=v_me then raise exception 'That is your own username.'; end if;
  return jsonb_build_object(
    'id',v_profile.id,'username',v_profile.username,'display_name',v_profile.display_name,
    'avatar_url',v_profile.avatar_url,'bio',v_profile.bio,
    'favorite_genres',v_profile.favorite_genres,'created_at',v_profile.created_at
  );
end;
$function$;
revoke all on function public.animeverse_find_user(text) from public, anon, authenticated;
grant execute on function public.animeverse_find_user(text) to authenticated;

-- Search results follow the same visibility rule and return safe fields only.
create or replace function public.animeverse_search_users(p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare v_me uuid := (select auth.uid()); v_query text := lower(btrim(coalesce(p_query,'')));
begin
  if v_me is null then raise exception 'Sign in to discover people.'; end if;
  if length(v_query)<2 or length(v_query)>20 or v_query !~ '^[a-z0-9_.]+$' then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',matches.id,'username',matches.username,'display_name',matches.display_name,
      'avatar_url',matches.avatar_url,'bio',matches.bio,
      'favorite_genres',matches.favorite_genres,'created_at',matches.created_at
    ) order by matches.rank,lower(matches.username))
    from (
      select p.id,p.username,p.display_name,p.avatar_url,p.bio,p.favorite_genres,p.created_at,
        case when lower(p.username)=v_query then 0
             when lower(p.username) like v_query || '%' then 1 else 2 end as rank
      from public.profiles p
      where p.id<>v_me
        and lower(p.username) like '%' || v_query || '%'
        and (
          p.is_public is true
          or exists (
            select 1 from public.friendships f
            where f.user_low=least(v_me,p.id) and f.user_high=greatest(v_me,p.id)
          )
        )
      order by rank,lower(p.username)
      limit 12
    ) matches
  ),'[]'::jsonb);
end;
$function$;
revoke all on function public.animeverse_search_users(text) from public, anon, authenticated;
grant execute on function public.animeverse_search_users(text) to authenticated;

 
-- Verify all client-callable SECURITY DEFINER RPCs use a fixed search_path and
-- derive the acting identity from auth.uid(). Public profile lookup is the
-- intentional anonymous exception and returns only the allowlisted projection.
do $rpc_verify$
declare f record; definition text;
begin
  for f in
    select p.oid, p.proname, p.proconfig, p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef
      and p.proname = any(array[
        'animeverse_find_user','animeverse_send_friend_request',
        'animeverse_respond_friend_request','animeverse_friend_center',
        'animeverse_remove_friend','animeverse_get_friend_profile',
        'animeverse_search_users','animeverse_chat_can_access_pair',
        'animeverse_chat_inbox','animeverse_chat_get_or_create',
        'animeverse_chat_messages','animeverse_chat_send',
        'animeverse_chat_mark_read','animeverse_chat_block_user',
        'animeverse_chat_blocked_users','animeverse_chat_unblock_user',
        'animeverse_chat_report_message','animeverse_chat_react_message',
        'animeverse_chat_delete_message','is_animeverse_username_available'
      ])
  loop
    if f.proconfig is null or not exists (
      select 1 from unnest(f.proconfig) setting where setting like 'search_path=%'
    ) then
      raise exception 'SECURITY DEFINER function % has no fixed search_path.', f.signature;
    end if;
    definition := pg_get_functiondef(f.oid);
    if position('auth.uid' in lower(definition)) = 0 then
      raise exception 'SECURITY DEFINER RPC % does not derive identity from auth.uid().', f.signature;
    end if;
  end loop;
end;
$rpc_verify$;

-- Verify required row ownership and deny any unexpected direct-write policies.
do $verify$
begin
  if exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='profiles'
      and cmd in ('SELECT','ALL')
      and policyname <> 'Profiles owner can select own row'
  ) then
    raise exception 'Unexpected direct profiles policy remains after owner-only policy recreation.';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename in ('friend_requests','friendships','chat_user_blocks','chat_message_reports')
  ) then
    raise exception 'A private relationship/report table still has a direct client policy.';
  end if;

  if has_table_privilege('anon','public.profiles','SELECT') then
    raise exception 'Anonymous direct SELECT on profiles is still granted.';
  end if;
end;
$verify$;

notify pgrst, 'reload schema';
commit;
