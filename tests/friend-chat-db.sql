-- Run after the fixture and friend-messaging migration.
\set ON_ERROR_STOP on
set role authenticated;
do $$
declare
  v_conversation uuid;
  v_first_message jsonb;
  v_messages jsonb;
  v_delete_message jsonb;
  v_blocked boolean := false;
  v_rate_limited boolean := false;
  v_denied boolean := false;
  i integer;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
  v_conversation := public.animeverse_chat_get_or_create('00000000-0000-0000-0000-000000000002');
  v_first_message := public.animeverse_chat_send(v_conversation,'Hello Bob');
  if v_first_message->>'body' <> 'Hello Bob' then raise exception 'Message send returned unexpected content'; end if;
  v_delete_message := public.animeverse_chat_send(v_conversation,'Delete this own message');
  perform public.animeverse_chat_react_message((v_delete_message->>'id')::uuid,'🔥');
  if not public.animeverse_chat_delete_message((v_delete_message->>'id')::uuid) then
    raise exception 'Sender could not delete own message';
  end if;
  if exists(select 1 from public.direct_message_reactions where message_id=(v_delete_message->>'id')::uuid) then
    raise exception 'Message reactions did not cascade on delete';
  end if;

  for i in 1..19 loop
    perform public.animeverse_chat_send(v_conversation,'Rate test ' || i);
  end loop;
  begin
    perform public.animeverse_chat_send(v_conversation,'This should be rate limited');
  exception when others then
    if sqlerrm not like 'You are sending messages too quickly%' then raise; end if;
    v_rate_limited := true;
  end;
  if not v_rate_limited then raise exception '21st message was not rate limited'; end if;

  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
  v_messages := public.animeverse_chat_messages(v_conversation,100);
  if jsonb_array_length(v_messages) <> 20 then raise exception 'Friend did not receive expected message history'; end if;
  perform public.animeverse_chat_react_message((v_first_message->>'id')::uuid,'❤️');
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
  perform public.animeverse_chat_react_message((v_first_message->>'id')::uuid,'🔥');
  if (select count(*) from public.direct_message_reactions where message_id=(v_first_message->>'id')::uuid) <> 2 then
    raise exception 'Reactions were not shared between both chat participants';
  end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
  v_denied := false;
  begin
    perform public.animeverse_chat_delete_message((v_first_message->>'id')::uuid);
  exception when others then
    if sqlerrm not like 'You can only delete your own messages%' then raise; end if;
    v_denied := true;
  end;
  if not v_denied then raise exception 'A friend deleted another sender message'; end if;

  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
  begin
    perform public.animeverse_chat_messages(v_conversation,50);
  exception when others then
    if sqlerrm not like 'Conversation not found%' then raise; end if;
    v_denied := true;
  end;
  if not v_denied then raise exception 'Non-friend could read a conversation'; end if;
  if (select count(*) from public.direct_messages) <> 0 then
    raise exception 'RLS exposed messages to a non-participant';
  end if;

  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
  perform public.animeverse_chat_block_user('00000000-0000-0000-0000-000000000002');
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
  if (select count(*) from public.direct_messages) <> 0 then
    raise exception 'Blocked member could still read old messages';
  end if;
  if public.animeverse_chat_report_message((v_first_message->>'id')::uuid,'harassment','Test report') is null then
    raise exception 'Message report was not created';
  end if;

  perform public.animeverse_chat_react_message((v_first_message->>'id')::uuid,'🔥');
  if (select count(*) from public.direct_message_reactions where message_id=(v_first_message->>'id')::uuid) <> 1 then
    raise exception 'Sender reaction was not persisted';
  end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
  perform public.animeverse_chat_react_message((v_first_message->>'id')::uuid,'❤️');
  if (select count(*) from public.direct_message_reactions where message_id=(v_first_message->>'id')::uuid) <> 2 then
    raise exception 'Friend reaction was not persisted';
  end if;
  v_denied := false;
  begin
    perform public.animeverse_chat_delete_message((v_first_message->>'id')::uuid);
  exception when others then
    if sqlerrm not like 'You can only delete your own messages%' then raise; end if;
    v_denied := true;
  end;
  if not v_denied then raise exception 'A friend deleted another sender message'; end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
  if not public.animeverse_chat_delete_message((v_first_message->>'id')::uuid) then
    raise exception 'Sender could not delete own message';
  end if;
  if exists(select 1 from public.direct_message_reactions where message_id=(v_first_message->>'id')::uuid) then
    raise exception 'Message reactions did not cascade on delete';
  end if;

  v_denied := false;
  begin
    perform public.animeverse_chat_get_or_create('00000000-0000-0000-0000-000000000001');
  exception when others then
    v_denied := true;
  end;
  if not v_denied then raise exception 'Blocked users could reopen a conversation'; end if;
end;
$$;
reset role;

do $$
declare v_rejected boolean := false;
begin
  begin
    insert into public.friend_requests(sender_id,recipient_id)
    values ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001');
  exception when others then
    if sqlerrm not like 'You cannot send a friend request%' then raise; end if;
    v_rejected := true;
  end;
  if not v_rejected then raise exception 'Blocked friend request was not rejected'; end if;
end;
$$;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.animeverse_chat_unblock_user('00000000-0000-0000-0000-000000000002');
reset role;
do $$
begin
  if exists(select 1 from public.friendships
    where user_low='00000000-0000-0000-0000-000000000001'
      and user_high='00000000-0000-0000-0000-000000000002') then
    raise exception 'Unblocking unexpectedly restored the friendship';
  end if;
  insert into public.friend_requests(sender_id,recipient_id)
  values ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001');
end;
$$;

set role anon;
do $$
declare v_denied boolean := false;
begin
  begin
    perform public.animeverse_chat_inbox();
  exception when insufficient_privilege then
    v_denied := true;
  end;
  if not v_denied then raise exception 'Anonymous inbox access was not denied'; end if;
end;
$$;
reset role;
select 'PASS: database friend-chat authorization, history, rate limit, RLS, block, report, unblock, and anonymous denial' as result;
