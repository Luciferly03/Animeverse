-- ANIMEVERSE persistent direct-message reactions and sender-owned deletion.
-- Apply after 202612220001_friend_messaging.sql.
begin;

create table if not exists public.direct_message_reactions (
  message_id uuid not null references public.direct_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('🔥','❤️','😂','👀')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

alter table public.direct_message_reactions enable row level security;
revoke all on table public.direct_message_reactions from public, anon, authenticated;
grant select on table public.direct_message_reactions to authenticated;

drop policy if exists "Chat participants can read message reactions" on public.direct_message_reactions;
create policy "Chat participants can read message reactions"
on public.direct_message_reactions for select to authenticated
using (
  exists (
    select 1
    from public.direct_messages m
    join public.direct_conversations c on c.id = m.conversation_id
    where m.id = direct_message_reactions.message_id
      and public.animeverse_chat_can_access_pair(c.user_low, c.user_high)
  )
);

create or replace function public.animeverse_chat_react_message(p_message_id uuid, p_emoji text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $func$
declare
  v_me uuid := (select auth.uid());
  v_low uuid;
  v_high uuid;
  v_existing boolean;
begin
  if v_me is null then raise exception 'Sign in to react to messages.'; end if;
  if p_emoji is null or p_emoji not in ('🔥','❤️','😂','👀') then
    raise exception 'Choose a supported reaction.';
  end if;
  select c.user_low, c.user_high into v_low, v_high
  from public.direct_messages m
  join public.direct_conversations c on c.id = m.conversation_id
  where m.id = p_message_id;
  if v_low is null or not public.animeverse_chat_can_access_pair(v_low, v_high) then
    raise exception 'Message not found.';
  end if;
  select exists(
    select 1 from public.direct_message_reactions r
    where r.message_id = p_message_id and r.user_id = v_me and r.emoji = p_emoji
  ) into v_existing;
  if v_existing then
    delete from public.direct_message_reactions
    where message_id = p_message_id and user_id = v_me and emoji = p_emoji;
  else
    insert into public.direct_message_reactions(message_id, user_id, emoji)
    values (p_message_id, v_me, p_emoji)
    on conflict do nothing;
  end if;
  return true;
end;
$func$;

create or replace function public.animeverse_chat_delete_message(p_message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $func$
declare
  v_me uuid := (select auth.uid());
  v_sender uuid;
  v_low uuid;
  v_high uuid;
begin
  if v_me is null then raise exception 'Sign in to delete messages.'; end if;
  select m.sender_id, c.user_low, c.user_high
    into v_sender, v_low, v_high
  from public.direct_messages m
  join public.direct_conversations c on c.id = m.conversation_id
  where m.id = p_message_id;
  if v_sender is null then raise exception 'Message not found.'; end if;
  if v_sender <> v_me then raise exception 'You can only delete your own messages.'; end if;
  if not public.animeverse_chat_can_access_pair(v_low, v_high) then
    raise exception 'This conversation is no longer available.';
  end if;
  delete from public.direct_messages where id = p_message_id and sender_id = v_me;
  return found;
end;
$func$;

revoke all on function public.animeverse_chat_react_message(uuid,text) from public, anon, authenticated;
revoke all on function public.animeverse_chat_delete_message(uuid) from public, anon, authenticated;
grant execute on function public.animeverse_chat_react_message(uuid,text) to authenticated;
grant execute on function public.animeverse_chat_delete_message(uuid) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'direct_message_reactions'
  ) then
    alter publication supabase_realtime add table public.direct_message_reactions;
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
