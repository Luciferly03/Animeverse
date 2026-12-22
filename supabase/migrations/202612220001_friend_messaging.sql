-- ANIMEVERSE private friend messaging v1.
-- Apply after the friends system and profile visibility migrations.
-- Direct messages are available only between accepted friends. No public/anonymous access.

create table if not exists public.direct_conversations (
  id uuid primary key default gen_random_uuid(),
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  user_low_last_read_at timestamptz not null default now(),
  user_high_last_read_at timestamptz not null default now(),
  constraint direct_conversations_ordered_pair check (user_low < user_high),
  constraint direct_conversations_unique_pair unique (user_low, user_high)
);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists direct_messages_conversation_created_idx
  on public.direct_messages(conversation_id, created_at desc);
create index if not exists direct_messages_sender_created_idx
  on public.direct_messages(sender_id, created_at desc);

create table if not exists public.chat_user_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint chat_user_blocks_no_self check (blocker_id <> blocked_id)
);

create table if not exists public.chat_message_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.direct_messages(id) on delete cascade,
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('harassment','hate','spam','sexual_content','threats','other')),
  details text not null default '' check (char_length(details) <= 1000),
  created_at timestamptz not null default now(),
  unique (reporter_id, message_id)
);

-- A block must also prevent a new friend request from being created later.
create or replace function public.animeverse_reject_blocked_friend_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $func$
begin
  if exists (
    select 1 from public.chat_user_blocks b
    where (b.blocker_id = new.sender_id and b.blocked_id = new.recipient_id)
       or (b.blocker_id = new.recipient_id and b.blocked_id = new.sender_id)
  ) then
    raise exception 'You cannot send a friend request to this member.';
  end if;
  return new;
end;
$func$;
revoke all on function public.animeverse_reject_blocked_friend_request() from public, anon, authenticated;
drop trigger if exists animeverse_reject_blocked_friend_request on public.friend_requests;
create trigger animeverse_reject_blocked_friend_request
before insert on public.friend_requests
for each row execute function public.animeverse_reject_blocked_friend_request();

alter table public.direct_conversations enable row level security;
alter table public.direct_messages enable row level security;
alter table public.chat_user_blocks enable row level security;
alter table public.chat_message_reports enable row level security;

revoke all on table public.direct_conversations, public.direct_messages,
  public.chat_user_blocks, public.chat_message_reports from public, anon, authenticated;
grant select on table public.direct_conversations, public.direct_messages to authenticated;

-- SECURITY DEFINER helper keeps the RLS policies from needing direct read
-- access to the private friendships and block tables.
create or replace function public.animeverse_chat_can_access_pair(p_low uuid, p_high uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $func$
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
$func$;
revoke all on function public.animeverse_chat_can_access_pair(uuid,uuid) from public, anon, authenticated;
grant execute on function public.animeverse_chat_can_access_pair(uuid,uuid) to authenticated;

drop policy if exists "Chat participants can read active conversations" on public.direct_conversations;
create policy "Chat participants can read active conversations"
on public.direct_conversations for select to authenticated
using (public.animeverse_chat_can_access_pair(user_low, user_high));

drop policy if exists "Friends can read conversation messages" on public.direct_messages;
create policy "Friends can read conversation messages"
on public.direct_messages for select to authenticated
using (
  exists (
    select 1 from public.direct_conversations c
    where c.id = direct_messages.conversation_id
      and public.animeverse_chat_can_access_pair(c.user_low, c.user_high)
  )
);

create or replace function public.animeverse_chat_inbox()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $func$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Sign in to view messages.'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'friend_id', p.id,
      'username', p.username,
      'display_name', p.display_name,
      'avatar_url', p.avatar_url,
      'conversation_id', c.id,
      'last_message', last_msg.body,
      'last_message_at', c.last_message_at,
      'unread_count', case
        when c.id is null then 0
        when c.user_low = v_me then (
          select count(*) from public.direct_messages m
          where m.conversation_id = c.id and m.sender_id <> v_me
            and m.created_at > c.user_low_last_read_at
        )
        else (
          select count(*) from public.direct_messages m
          where m.conversation_id = c.id and m.sender_id <> v_me
            and m.created_at > c.user_high_last_read_at
        )
      end
    ) order by c.last_message_at desc nulls last, lower(p.username))
    from public.friendships f
    join public.profiles p on p.id = case when f.user_low = v_me then f.user_high else f.user_low end
    left join public.direct_conversations c
      on c.user_low = least(v_me, p.id) and c.user_high = greatest(v_me, p.id)
    left join lateral (
      select m.body from public.direct_messages m
      where m.conversation_id = c.id order by m.created_at desc limit 1
    ) last_msg on true
    where (f.user_low = v_me or f.user_high = v_me)
      and not exists (
        select 1 from public.chat_user_blocks b
        where (b.blocker_id = v_me and b.blocked_id = p.id)
           or (b.blocker_id = p.id and b.blocked_id = v_me)
      )
  ), '[]'::jsonb);
end;
$func$;

create or replace function public.animeverse_chat_get_or_create(p_friend_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $func$
declare
  v_me uuid := (select auth.uid());
  v_low uuid;
  v_high uuid;
  v_id uuid;
begin
  if v_me is null then raise exception 'Sign in to message friends.'; end if;
  if p_friend_id is null or p_friend_id = v_me then raise exception 'Choose a valid friend.'; end if;
  v_low := least(v_me, p_friend_id);
  v_high := greatest(v_me, p_friend_id);
  if not exists (select 1 from public.friendships f where f.user_low = v_low and f.user_high = v_high) then
    raise exception 'You can only message accepted friends.';
  end if;
  if exists (select 1 from public.chat_user_blocks b
    where (b.blocker_id = v_me and b.blocked_id = p_friend_id)
       or (b.blocker_id = p_friend_id and b.blocked_id = v_me)) then
    raise exception 'Messaging is unavailable for this connection.';
  end if;
  insert into public.direct_conversations(user_low, user_high)
  values (v_low, v_high)
  on conflict (user_low, user_high) do update set user_low = excluded.user_low
  returning id into v_id;
  return v_id;
end;
$func$;

create or replace function public.animeverse_chat_messages(p_conversation_id uuid, p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $func$
declare
  v_me uuid := (select auth.uid());
  v_low uuid;
  v_high uuid;
begin
  if v_me is null then raise exception 'Sign in to view messages.'; end if;
  select c.user_low, c.user_high into v_low, v_high
  from public.direct_conversations c where c.id = p_conversation_id;
  if v_low is null or v_me not in (v_low, v_high) then raise exception 'Conversation not found.'; end if;
  if not exists (select 1 from public.friendships f where f.user_low = v_low and f.user_high = v_high)
     or exists (select 1 from public.chat_user_blocks b
       where (b.blocker_id = v_low and b.blocked_id = v_high)
          or (b.blocker_id = v_high and b.blocked_id = v_low)) then
    raise exception 'This conversation is no longer available.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', x.id, 'sender_id', x.sender_id, 'body', x.body, 'created_at', x.created_at) order by x.created_at)
    from (
      select m.id, m.sender_id, m.body, m.created_at
      from public.direct_messages m
      where m.conversation_id = p_conversation_id
      order by m.created_at desc
      limit greatest(1, least(coalesce(p_limit, 50), 100))
    ) x
  ), '[]'::jsonb);
end;
$func$;

create or replace function public.animeverse_chat_send(p_conversation_id uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $func$
declare
  v_me uuid := (select auth.uid());
  v_low uuid;
  v_high uuid;
  v_body text := btrim(coalesce(p_body, ''));
  v_message public.direct_messages%rowtype;
begin
  if v_me is null then raise exception 'Sign in to send messages.'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then
    raise exception 'Messages must contain 1–2000 characters.';
  end if;
  select c.user_low, c.user_high into v_low, v_high
  from public.direct_conversations c where c.id = p_conversation_id;
  if v_low is null or v_me not in (v_low, v_high) then raise exception 'Conversation not found.'; end if;
  if not exists (select 1 from public.friendships f where f.user_low = v_low and f.user_high = v_high)
     or exists (select 1 from public.chat_user_blocks b
       where (b.blocker_id = v_low and b.blocked_id = v_high)
          or (b.blocker_id = v_high and b.blocked_id = v_low)) then
    raise exception 'You can only message an unblocked friend.';
  end if;
  if (select count(*) from public.direct_messages m
      where m.sender_id = v_me and m.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'You are sending messages too quickly. Please wait a moment.';
  end if;
  insert into public.direct_messages(conversation_id, sender_id, body)
  values (p_conversation_id, v_me, v_body)
  returning * into v_message;
  update public.direct_conversations
    set last_message_at = v_message.created_at,
        user_low_last_read_at = case when v_me = v_low then v_message.created_at else user_low_last_read_at end,
        user_high_last_read_at = case when v_me = v_high then v_message.created_at else user_high_last_read_at end
    where id = p_conversation_id;
  return jsonb_build_object('id', v_message.id, 'sender_id', v_message.sender_id,
    'body', v_message.body, 'created_at', v_message.created_at);
end;
$func$;

create or replace function public.animeverse_chat_mark_read(p_conversation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $func$
declare
  v_me uuid := (select auth.uid());
  v_low uuid;
  v_high uuid;
begin
  if v_me is null then raise exception 'Sign in to update messages.'; end if;
  select c.user_low, c.user_high into v_low, v_high
  from public.direct_conversations c where c.id = p_conversation_id;
  if v_low is null or v_me not in (v_low, v_high) then raise exception 'Conversation not found.'; end if;
  if not exists (select 1 from public.friendships f where f.user_low = v_low and f.user_high = v_high)
     or exists (select 1 from public.chat_user_blocks b
       where (b.blocker_id = v_low and b.blocked_id = v_high)
          or (b.blocker_id = v_high and b.blocked_id = v_low)) then
    raise exception 'This conversation is no longer available.';
  end if;
  update public.direct_conversations
    set user_low_last_read_at = case when v_me = v_low then now() else user_low_last_read_at end,
        user_high_last_read_at = case when v_me = v_high then now() else user_high_last_read_at end
    where id = p_conversation_id;
  return true;
end;
$func$;

create or replace function public.animeverse_chat_block_user(p_friend_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $func$
declare v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Sign in to block members.'; end if;
  if p_friend_id is null or p_friend_id = v_me then raise exception 'Choose a valid member.'; end if;
  insert into public.chat_user_blocks(blocker_id, blocked_id)
  values (v_me, p_friend_id) on conflict do nothing;
  delete from public.friendships
    where user_low = least(v_me, p_friend_id) and user_high = greatest(v_me, p_friend_id);
  update public.friend_requests set status = 'cancelled', responded_at = now()
    where status = 'pending'
      and ((sender_id = v_me and recipient_id = p_friend_id)
        or (sender_id = p_friend_id and recipient_id = v_me));
  return true;
end;
$func$;

create or replace function public.animeverse_chat_blocked_users()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $func$
declare v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Sign in to manage blocked members.'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id',p.id,'username',p.username,'display_name',p.display_name,'avatar_url',p.avatar_url) order by lower(p.username))
    from public.chat_user_blocks b
    join public.profiles p on p.id=b.blocked_id
    where b.blocker_id=v_me
  ), '[]'::jsonb);
end;
$func$;

create or replace function public.animeverse_chat_unblock_user(p_blocked_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $func$
declare v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Sign in to manage blocked members.'; end if;
  if p_blocked_id is null or p_blocked_id=v_me then raise exception 'Choose a valid member.'; end if;
  delete from public.chat_user_blocks where blocker_id=v_me and blocked_id=p_blocked_id;
  return found;
end;
$func$;

create or replace function public.animeverse_chat_report_message(p_message_id uuid, p_reason text, p_details text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $func$
declare
  v_me uuid := (select auth.uid());
  v_sender uuid;
  v_conversation uuid;
  v_report uuid;
begin
  if v_me is null then raise exception 'Sign in to report messages.'; end if;
  if p_reason is null or p_reason not in ('harassment','hate','spam','sexual_content','threats','other') then
    raise exception 'Choose a valid report reason.';
  end if;
  select m.sender_id, m.conversation_id into v_sender, v_conversation
    from public.direct_messages m where m.id = p_message_id;
  if v_sender is null or v_sender = v_me then raise exception 'Message not found.'; end if;
  if not exists (select 1 from public.direct_conversations c
    where c.id = v_conversation and v_me in (c.user_low,c.user_high))
    or not exists (select 1 from public.friendships f
      join public.direct_conversations c on c.user_low=f.user_low and c.user_high=f.user_high
      where c.id=v_conversation) then
    raise exception 'You cannot report this message.';
  end if;
  insert into public.chat_message_reports(reporter_id,message_id,reported_user_id,reason,details)
  values (v_me,p_message_id,v_sender,p_reason,left(coalesce(p_details,''),1000))
  on conflict (reporter_id,message_id) do update
    set reason=excluded.reason, details=excluded.details
  returning id into v_report;
  return v_report;
end;
$func$;

revoke all on function public.animeverse_chat_inbox() from public, anon, authenticated;
revoke all on function public.animeverse_chat_get_or_create(uuid) from public, anon, authenticated;
revoke all on function public.animeverse_chat_messages(uuid,integer) from public, anon, authenticated;
revoke all on function public.animeverse_chat_send(uuid,text) from public, anon, authenticated;
revoke all on function public.animeverse_chat_mark_read(uuid) from public, anon, authenticated;
revoke all on function public.animeverse_chat_block_user(uuid) from public, anon, authenticated;
revoke all on function public.animeverse_chat_blocked_users() from public, anon, authenticated;
revoke all on function public.animeverse_chat_unblock_user(uuid) from public, anon, authenticated;
revoke all on function public.animeverse_chat_report_message(uuid,text,text) from public, anon, authenticated;
grant execute on function public.animeverse_chat_inbox() to authenticated;
grant execute on function public.animeverse_chat_get_or_create(uuid) to authenticated;
grant execute on function public.animeverse_chat_messages(uuid,integer) to authenticated;
grant execute on function public.animeverse_chat_send(uuid,text) to authenticated;
grant execute on function public.animeverse_chat_mark_read(uuid) to authenticated;
grant execute on function public.animeverse_chat_block_user(uuid) to authenticated;
grant execute on function public.animeverse_chat_blocked_users() to authenticated;
grant execute on function public.animeverse_chat_unblock_user(uuid) to authenticated;
grant execute on function public.animeverse_chat_report_message(uuid,text,text) to authenticated;

-- Enable Postgres Changes for live chat refresh without exposing message rows to non-members.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages'
  ) then
    alter publication supabase_realtime add table public.direct_messages;
  end if;
end $$;

notify pgrst, 'reload schema';
