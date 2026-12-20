-- ANIMEVERSE Friends: private invitations, accepted friendships, and friend-only collection access.
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint friend_requests_no_self check (sender_id <> recipient_id)
);
create unique index if not exists friend_requests_one_pending_pair
  on public.friend_requests(sender_id, recipient_id) where status = 'pending';
create unique index if not exists friend_requests_one_pending_unordered_pair
  on public.friend_requests(least(sender_id,recipient_id),greatest(sender_id,recipient_id))
  where status = 'pending';
create index if not exists friend_requests_recipient_pending_idx
  on public.friend_requests(recipient_id, created_at desc) where status = 'pending';

create table if not exists public.friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_low,user_high),
  constraint friendships_ordered_pair check (user_low < user_high)
);

alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
revoke all on table public.friend_requests, public.friendships from public, anon, authenticated;

create or replace function public.animeverse_find_user(p_username text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_user uuid; v_profile record;
begin
  if (select auth.uid()) is null then raise exception 'Sign in to find friends.'; end if;
  if p_username is null or btrim(p_username) !~ '^[a-zA-Z0-9_.]{3,20}$' then
    raise exception 'Enter a valid username (3–20 characters).';
  end if;
  select p.id,p.username,p.display_name,p.avatar_url,p.is_public
    into v_profile from public.profiles p
    where lower(p.username)=lower(btrim(p_username)) limit 1;
  if not found then return null; end if;
  if v_profile.id = (select auth.uid()) then raise exception 'That is your own username.'; end if;
  return jsonb_build_object('username',v_profile.username,'display_name',v_profile.display_name,'avatar_url',v_profile.avatar_url);
end;
$$;

create or replace function public.animeverse_send_friend_request(p_username text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_me uuid := (select auth.uid()); v_target uuid; v_id uuid;
begin
  if v_me is null then raise exception 'Sign in to invite friends.'; end if;
  select p.id into v_target from public.profiles p
    where lower(p.username)=lower(btrim(coalesce(p_username,''))) limit 1;
  if v_target is null then raise exception 'No account found with that username.'; end if;
  if v_target = v_me then raise exception 'You cannot add yourself.'; end if;
  if exists(select 1 from public.friendships f where f.user_low=least(v_me,v_target) and f.user_high=greatest(v_me,v_target)) then
    raise exception 'You are already friends.';
  end if;
  if exists(select 1 from public.friend_requests r where r.status='pending' and
      ((r.sender_id=v_me and r.recipient_id=v_target) or (r.sender_id=v_target and r.recipient_id=v_me))) then
    raise exception 'A friend invitation is already waiting.';
  end if;
  insert into public.friend_requests(sender_id,recipient_id) values(v_me,v_target) returning id into v_id;
  return jsonb_build_object('request_id',v_id,'status','pending');
end;
$$;

create or replace function public.animeverse_respond_friend_request(p_request_id uuid,p_accept boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_me uuid := (select auth.uid()); v_request public.friend_requests%rowtype;
begin
  if v_me is null then raise exception 'Sign in to manage invitations.'; end if;
  select * into v_request from public.friend_requests r
    where r.id=p_request_id and r.recipient_id=v_me and r.status='pending' for update;
  if not found then raise exception 'This invitation is no longer available.'; end if;
  if p_accept then
    insert into public.friendships(user_low,user_high)
      values(least(v_me,v_request.sender_id),greatest(v_me,v_request.sender_id))
      on conflict do nothing;
    update public.friend_requests set status='accepted',responded_at=now() where id=p_request_id;
    update public.friend_requests set status='cancelled',responded_at=now()
      where status='pending' and ((sender_id=v_me and recipient_id=v_request.sender_id) or (sender_id=v_request.sender_id and recipient_id=v_me));
    return jsonb_build_object('status','accepted');
  end if;
  update public.friend_requests set status='declined',responded_at=now() where id=p_request_id;
  return jsonb_build_object('status','declined');
end;
$$;

create or replace function public.animeverse_friend_center()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Sign in to view your friends.'; end if;
  return jsonb_build_object(
    'friends',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'username',p.username,'display_name',p.display_name,'avatar_url',p.avatar_url,'since',f.created_at) order by lower(p.username))
      from public.friendships f join public.profiles p on p.id=case when f.user_low=v_me then f.user_high else f.user_low end
      where f.user_low=v_me or f.user_high=v_me),'[]'::jsonb),
    'incoming',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'username',p.username,'display_name',p.display_name,'avatar_url',p.avatar_url,'created_at',r.created_at) order by r.created_at desc)
      from public.friend_requests r join public.profiles p on p.id=r.sender_id
      where r.recipient_id=v_me and r.status='pending'),'[]'::jsonb),
    'outgoing',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'username',p.username,'display_name',p.display_name,'avatar_url',p.avatar_url,'created_at',r.created_at) order by r.created_at desc)
      from public.friend_requests r join public.profiles p on p.id=r.recipient_id
      where r.sender_id=v_me and r.status='pending'),'[]'::jsonb)
  );
end;
$$;

create or replace function public.animeverse_remove_friend(p_friend_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Sign in to manage friends.'; end if;
  delete from public.friendships where user_low=least(v_me,p_friend_id) and user_high=greatest(v_me,p_friend_id);
  if not found then raise exception 'Friendship not found.'; end if;
  return jsonb_build_object('status','removed');
end;
$$;

create or replace function public.animeverse_get_friend_profile(p_username text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_me uuid := (select auth.uid()); v_friend uuid; v_profile jsonb;
begin
  if v_me is null then raise exception 'Sign in to view friend profiles.'; end if;
  select p.id into v_friend from public.profiles p where lower(p.username)=lower(btrim(coalesce(p_username,''))) limit 1;
  if v_friend is null then raise exception 'Profile not found.'; end if;
  if v_friend <> v_me and not exists(select 1 from public.friendships f
    where f.user_low=least(v_me,v_friend) and f.user_high=greatest(v_me,v_friend)) then
    raise exception 'You need to be friends to view this collection.';
  end if;
  select jsonb_build_object('username',p.username,'display_name',p.display_name,'bio',p.bio,'avatar_url',p.avatar_url,'favorite_genres',p.favorite_genres)
    into v_profile from public.profiles p where p.id=v_friend;
  return jsonb_build_object(
    'profile',v_profile,
    'library',coalesce((select jsonb_agg(jsonb_build_object(
      'media_type',li.media_type,'media_id',li.media_id,'title',li.title,
      'cover_url',coalesce(li.cover_image,li.cover_url),'status',li.status,
      'progress',li.progress,'total_episodes',li.total_episodes,'score',li.score,
      'episodes_watched',li.episodes_watched,'chapters_read',li.chapters_read,
      'total_chapters',li.total_chapters,'volumes_read',li.volumes_read,
      'total_volumes',li.total_volumes,'metadata',li.metadata
    ) order by li.updated_at desc) from public.library_items li where li.user_id=v_friend),'[]'::jsonb),
    'ratings',coalesce((select jsonb_agg(jsonb_build_object('media_type',r.media_type,'media_id',r.media_id,'score',r.score))
      from public.ratings r where r.user_id=v_friend),'[]'::jsonb),
    'reviews',coalesce((select jsonb_agg(jsonb_build_object('media_type',recent.media_type,'media_id',recent.media_id,'score',recent.score,'body',recent.body,'created_at',recent.created_at) order by recent.created_at desc)
      from (select rv.media_type,rv.media_id,rv.score,rv.body,rv.created_at from public.reviews rv
        where rv.user_id=v_friend order by rv.created_at desc limit 100) recent),'[]'::jsonb)
  );
end;
$$;

revoke all on function public.animeverse_find_user(text) from public,anon,authenticated;
revoke all on function public.animeverse_send_friend_request(text) from public,anon,authenticated;
revoke all on function public.animeverse_respond_friend_request(uuid,boolean) from public,anon,authenticated;
revoke all on function public.animeverse_friend_center() from public,anon,authenticated;
revoke all on function public.animeverse_remove_friend(uuid) from public,anon,authenticated;
revoke all on function public.animeverse_get_friend_profile(text) from public,anon,authenticated;
grant execute on function public.animeverse_find_user(text) to authenticated;
grant execute on function public.animeverse_send_friend_request(text) to authenticated;
grant execute on function public.animeverse_respond_friend_request(uuid,boolean) to authenticated;
grant execute on function public.animeverse_friend_center() to authenticated;
grant execute on function public.animeverse_remove_friend(uuid) to authenticated;
grant execute on function public.animeverse_get_friend_profile(text) to authenticated;
