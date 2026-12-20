-- Harden profile usernames and avatar URLs at the database boundary.
-- This trigger also runs for direct Supabase table updates, not only the app UI.

-- The CHECK constraint must permit the one approved dotted username; the trigger below
-- enforces that every other account still uses only letters, numbers and underscores.
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username ~ '^[a-zA-Z0-9_.]{3,20}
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
  expected_avatar_prefix := 'https://nytgvprcjydzargtyxau.supabase.co/storage/v1/object/public/avatars/' || new.id::text || '/';

  select lower(u.email) = 'animeversesupport@gmail.com'
    into is_lucifer_account
  from auth.users u
  where u.id = new.id;

  if new.username is not null then
    if clean_username in ('admin','support','administrator','root','moderator','mod','help','helpdesk','staff','official','animeverse','security','system','api','null','undefined') then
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
       or new.avatar_url ~ '[[:space:]<>"]' then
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
);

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
  expected_avatar_prefix := 'https://nytgvprcjydzargtyxau.supabase.co/storage/v1/object/public/avatars/' || new.id::text || '/';

  select lower(u.email) = 'animeversesupport@gmail.com'
    into is_lucifer_account
  from auth.users u
  where u.id = new.id;

  if new.username is not null then
    if clean_username in ('admin','support','administrator','root','moderator','mod','help','helpdesk','staff','official','animeverse','security','system','api','null','undefined') then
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
       or new.avatar_url ~ '[[:space:]<>"]' then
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
