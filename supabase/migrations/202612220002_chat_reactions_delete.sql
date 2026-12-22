-- ANIMEVERSE direct message reactions and sender-owned deletion.
-- Apply after 202612220001_friend_messaging.sql.

create table if not exists public.direct_message_reactions (
  message_id uuid not null references public.direct_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('🔥','❤️','😂','👀')),
  created_at timestamptz not null default now(),
  primary key (message_id,user_id)
);

alter table public.direct_message_reactions enable row level security;
revoke all on table public.direct_message_reactions from public,anon,authenticated;
grant select on table public.direct_message_reactions to authenticated;

drop policy if exists "Chat members can read message reactions" on public.direct_message_reactions;
create policy "Chat members can read message reactions"
on public.direct_message_reactions for select to authenticated
using (
  exists (
    select 1
    from public.direct_messages m
    join public.direct_conversations c on c.id=m.conversation_id
    where m.id=direct_message_reactions.message_id
      and public.animeverse_chat_can_access_pair(c.user_low,c.user_high)
  )
);

create or replace function public.animeverse_chat_react_message(p_message_id uuid,p_emoji text)
returns boolean
language plpgsql security definer set search_path=''
as $$
declare v_me uuid := (select auth.uid()); v_low uuid; v_high uuid;
begin
  if v_me is null then raise exception 'Sign in to react to messages.'; end if;
  if p_emoji not in ('🔥','❤️','😂','👀') then raise exception 'Choose a valid reaction.'; end if;
  select c.user_low,c.user_high into v_low,v_high
  from public.direct_messages m
  join public.direct_conversations c on c.id=m.conversation_id
  where m.id=p_message_id;
  if v_low is null or v_me not in (v_low,v_high)
    or not public.animeverse_chat_can_access_pair(v_low,v_high) then
    raise exception 'Message not found.';
  end if;
  insert into public.direct_message_reactions(message_id,user_id,emoji)
  values(p_message_id,v_me,p_emoji)
  on conflict(message_id,user_id) do update set emoji=excluded.emoji,created_at=now();
  return true;
end;
$$;

create or replace function public.animeverse_chat_delete_message(p_message_id uuid)
returns boolean
language plpgsql security definer set search_path=''
as $$
declare v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Sign in to delete messages.'; end if;
  delete from public.direct_messages
  where id=p_message_id and sender_id=v_me;
  if not found then raise exception 'You can only delete your own messages.'; end if;
  return true;
end;
$$;

revoke all on function public.animeverse_chat_react_message(uuid,text) from public,anon,authenticated;
revoke all on function public.animeverse_chat_delete_message(uuid) from public,anon,authenticated;
grant execute on function public.animeverse_chat_react_message(uuid,text) to authenticated;
grant execute on function public.animeverse_chat_delete_message(uuid) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public'
      and tablename='direct_message_reactions'
  ) then
    alter publication supabase_realtime add table public.direct_message_reactions;
  end if;
end $$;

notify pgrst,'reload schema';
