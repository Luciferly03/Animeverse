-- ANIMEVERSE profile security hardening.
-- Safe to re-run; no user/profile data is deleted or rewritten.

-- Permit the one approved dotted username at the CHECK level. The trigger below
-- limits that exception to the designated account and enforces the normal format.
alter table public.profiles
  drop constraint if exists profiles_username_format;

alter table public.profiles
  add constraint profiles_username_format
  check (username ~ '^[a-zA-Z0-9_.]{3,20}$');

create or replace function public.validate_animeverse_profile_text()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  is_lucifer_account boolean := false;
  clean_username text := lower(btrim(coalesce(new.username, '')));
  expected_avatar_prefix text;
begin
  expected_avatar_prefix :=
    'https://nytgvprcjydzargtyxau.supabase.co/storage/v1/object/public/avatars/'
    || new.id::text || '/';

  select coalesce(bool_or(lower(u.email) = 'animeversesupport@gmail.com'), false)
    into is_lucifer_account
  from auth.users u
  where u.id = new.id;

  if new.username is not null then
    if clean_username in (
      'admin', 'support', 'staff', 'moderator',
      'animeverse', 'official', 'root'
    ) then
      raise exception 'That username is reserved. Please choose another.'
        using errcode = '22023';
    end if;

    if is_lucifer_account and clean_username = 'lucifer.ly' then
      null;
    elsif new.username !~ '^[a-zA-Z0-9_]{3,20}$' then
      raise exception 'Username must be 3–20 letters, numbers, or underscores.'
        using errcode = '22023';
    end if;
  end if;

  if public.animeverse_profile_text_is_blocked(new.username) then
    raise exception 'That username contains language that is not allowed on ANIMEVERSE.'
      using errcode = '22023';
  end if;

  if public.animeverse_profile_text_is_blocked(new.display_name) then
    raise exception 'That display name contains language that is not allowed on ANIMEVERSE.'
      using errcode = '22023';
  end if;

  if new.avatar_url is not null and new.avatar_url <> '' then
    if left(new.avatar_url, length(expected_avatar_prefix)) <> expected_avatar_prefix
       or new.avatar_url ~ '[[:space:]<>"]'
       or new.avatar_url !~ '^https://nytgvprcjydzargtyxau\.supabase\.co/storage/v1/object/public/avatars/[0-9a-fA-F-]{36}/[^?#]+$' then
      raise exception 'Avatar must be stored in your own ANIMEVERSE avatar folder.'
        using errcode = '22023';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_validate_profile_text on public.profiles;
create trigger profiles_validate_profile_text
before insert or update of username, display_name, avatar_url on public.profiles
for each row execute function public.validate_animeverse_profile_text();


-- Restrict avatar uploads and mutations to each authenticated user's own folder.
-- The bucket is public so profile images can be displayed by public profile pages;
-- public read access does not grant write access.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "Users can upload their own ANIMEVERSE avatars" on storage.objects;
create policy "Users can upload their own ANIMEVERSE avatars"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users can update their own ANIMEVERSE avatars" on storage.objects;
create policy "Users can update their own ANIMEVERSE avatars"
on storage.objects for update to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users can delete their own ANIMEVERSE avatars" on storage.objects;
create policy "Users can delete their own ANIMEVERSE avatars"
on storage.objects for delete to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users can read their own ANIMEVERSE avatars" on storage.objects;
create policy "Users can read their own ANIMEVERSE avatars"
on storage.objects for select to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);
