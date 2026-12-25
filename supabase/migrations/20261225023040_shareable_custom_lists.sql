create table if not exists public.custom_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 90),
  title text not null check (char_length(btrim(title)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 300),
  visibility text not null default 'public' check (visibility in ('public','private')),
  cover_url text check (cover_url is null or char_length(cover_url) <= 2048),
  items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 100 and octet_length(items::text) <= 120000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists custom_lists_owner_updated_idx
  on public.custom_lists (user_id, updated_at desc);
create index if not exists custom_lists_public_updated_idx
  on public.custom_lists (updated_at desc)
  where visibility = 'public';

alter table public.custom_lists enable row level security;
revoke all on table public.custom_lists from public, anon, authenticated;
grant select on table public.custom_lists to anon, authenticated;
grant insert, update, delete on table public.custom_lists to authenticated;

drop policy if exists "Public custom lists are readable" on public.custom_lists;
create policy "Public custom lists are readable"
  on public.custom_lists for select
  to anon, authenticated
  using (visibility = 'public');

drop policy if exists "Owners can read their custom lists" on public.custom_lists;
create policy "Owners can read their custom lists"
  on public.custom_lists for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Owners can create custom lists" on public.custom_lists;
create policy "Owners can create custom lists"
  on public.custom_lists for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners can update custom lists" on public.custom_lists;
create policy "Owners can update custom lists"
  on public.custom_lists for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners can delete custom lists" on public.custom_lists;
create policy "Owners can delete custom lists"
  on public.custom_lists for delete
  to authenticated
  using ((select auth.uid()) = user_id);

comment on table public.custom_lists is
  'User-created anime and manga collections. Public rows are readable by visitors; writes and private rows are owner-only.';
