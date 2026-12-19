-- Private onboarding details. Date of birth must never be readable through public profiles.
create table if not exists public.profile_private_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dob date,
  updated_at timestamptz not null default now()
);

alter table public.profile_private_details enable row level security;
revoke all on public.profile_private_details from anon;
grant select, insert, update on public.profile_private_details to authenticated;

drop policy if exists "Users read their private profile details" on public.profile_private_details;
create policy "Users read their private profile details"
  on public.profile_private_details for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users insert their private profile details" on public.profile_private_details;
create policy "Users insert their private profile details"
  on public.profile_private_details for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users update their private profile details" on public.profile_private_details;
create policy "Users update their private profile details"
  on public.profile_private_details for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
