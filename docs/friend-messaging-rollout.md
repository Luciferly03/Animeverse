# ANIMEVERSE friend messaging v1 — rollout and verification

## Scope

- Private one-to-one messages between accepted friends only.
- No public DMs, group conversations, attachments, links previews, or message edits in v1.
- Message bodies are limited to 2,000 characters; the send RPC rate-limits each sender to 20 messages per minute.
- Blocking removes the friendship, prevents new friend requests in either direction, and prevents both members from opening or sending in that conversation. Members can later remove their own block; doing so does not automatically restore the friendship.
- Message reports are stored in `chat_message_reports` for review by an authorized operator.

## Database rollout

Apply `supabase/migrations/202612220001_friend_messaging.sql` in the Supabase SQL Editor only after the friends-system and profile-visibility migrations have been applied.

The migration creates private conversation/message tables, RLS policies, authenticated-only RPCs, a block list and message-report storage. It adds `direct_messages` to the `supabase_realtime` publication for live inserts. The browser cannot insert, update or delete message rows directly; sending and read-state changes go through guarded RPCs.

Do not expose the Supabase service-role key in the browser. Do not loosen the RLS policies to make chat work.

## Required staging checks

Use three test accounts: A and B are accepted friends; C is not friends with either.

1. A and B can open a conversation, send messages, receive live updates and see unread counts.
2. A cannot create a conversation with C, send to C, or read a conversation belonging to B and C.
3. Anonymous users cannot call the chat RPCs or read message rows.
4. A message over 2,000 characters and a 21st message in a rolling minute are rejected.
5. Blocking B from A removes the friendship, removes the conversation from the inbox, prevents new friend requests in either direction and prevents both accounts from reading or sending further messages. A can view the blocked list and unblock B; they must send a new friend request to reconnect.
6. A can report a message sent by B; duplicate reports by A update the existing report rather than creating duplicates.
7. A cannot report their own message or a message outside their conversation.
8. Removing a friendship immediately makes the old conversation unavailable.
9. Realtime delivery is tested with two separate browser sessions; polling remains a fallback.
10. Test narrow Android widths, keyboard behavior, reduced-motion preference, and signed-out state.

## Launch gate still required

This PR does not create a moderator dashboard, staff notification workflow, retention schedule, or user-facing privacy-policy language for private messages. Before public launch, configure an authorized report-review process, define retention/deletion behavior, document messaging in the Privacy Policy and Community Guidelines, and test abuse-handling procedures. A report row being stored is not the same as a report being reviewed.

The SQL migration is not applied to production by this PR. No live chat is available until the migration is applied and staging checks pass.
