-- ANIMEVERSE Friends RPC repair.
-- Requires 202612200010_friends_system.sql (friend_requests/friendships tables).
-- Recreate the no-argument RPC and refresh PostgREST's schema cache.
create or replace function public.animeverse_friend_center()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'Sign in to view your friends.';
  end if;

  return jsonb_build_object(
    'friends', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'username', p.username,
          'display_name', p.display_name,
          'avatar_url', p.avatar_url,
          'since', f.created_at
        ) order by lower(p.username)
      )
      from public.friendships f
      join public.profiles p
        on p.id = case when f.user_low = v_me then f.user_high else f.user_low end
      where f.user_low = v_me or f.user_high = v_me
    ), '[]'::jsonb),
    'incoming', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'username', p.username,
          'display_name', p.display_name,
          'avatar_url', p.avatar_url,
          'created_at', r.created_at
        ) order by r.created_at desc
      )
      from public.friend_requests r
      join public.profiles p on p.id = r.sender_id
      where r.recipient_id = v_me and r.status = 'pending'
    ), '[]'::jsonb),
    'outgoing', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'username', p.username,
          'display_name', p.display_name,
          'avatar_url', p.avatar_url,
          'created_at', r.created_at
        ) order by r.created_at desc
      )
      from public.friend_requests r
      join public.profiles p on p.id = r.recipient_id
      where r.sender_id = v_me and r.status = 'pending'
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.animeverse_friend_center() from public, anon, authenticated;
grant execute on function public.animeverse_friend_center() to authenticated;

notify pgrst, 'reload schema';
