-- ANIMEVERSE private friend presence.
-- Apply this migration in Supabase SQL Editor after the friends_system migration.
-- Users publish only to their own private presence topic; accepted friends can read it.

create or replace function public.animeverse_can_view_presence(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and p_user_id is not null
    and (
      p_user_id = (select auth.uid())
      or exists (
        select 1
        from public.friendships f
        where f.user_low = least((select auth.uid()), p_user_id)
          and f.user_high = greatest((select auth.uid()), p_user_id)
      )
    );
$$;

revoke all on function public.animeverse_can_view_presence(uuid) from public, anon, authenticated;
grant execute on function public.animeverse_can_view_presence(uuid) to authenticated;

drop policy if exists "ANIMEVERSE friends can read presence" on realtime.messages;
create policy "ANIMEVERSE friends can read presence"
  on realtime.messages
  for select
  to authenticated
  using (
    extension = 'presence'
    and case
      when realtime.topic() ~ '^animeverse-presence:[0-9a-fA-F-]{36}$'
      then public.animeverse_can_view_presence(
        substring(realtime.topic() from 20)::uuid
      )
      else false
    end
  );

drop policy if exists "ANIMEVERSE users publish own presence" on realtime.messages;
create policy "ANIMEVERSE users publish own presence"
  on realtime.messages
  for insert
  to authenticated
  with check (
    extension = 'presence'
    and realtime.topic() = 'animeverse-presence:' || (select auth.uid())::text
  );

grant select, insert on table realtime.messages to authenticated;

notify pgrst, 'reload schema';
