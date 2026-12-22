-- Ephemeral PostgreSQL fixture for the friend-chat migration integration test.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema realtime;
create extension if not exists pgcrypto;

create table auth.users (id uuid primary key);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  display_name text,
  avatar_url text
);
create table public.friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  primary key (user_low,user_high),
  constraint friendships_ordered_pair check (user_low < user_high)
);
create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending',
  responded_at timestamptz
);
create or replace function auth.uid()
returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

insert into auth.users(id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002'),
  ('00000000-0000-0000-0000-000000000003');
insert into public.profiles(id,username,display_name) values
  ('00000000-0000-0000-0000-000000000001','alice','Alice'),
  ('00000000-0000-0000-0000-000000000002','bob','Bob'),
  ('00000000-0000-0000-0000-000000000003','mallory','Mallory');
insert into public.friendships(user_low,user_high) values
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');

create publication supabase_realtime;
