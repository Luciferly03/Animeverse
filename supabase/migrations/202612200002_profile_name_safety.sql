-- Enforce unique usernames (case-insensitive) and clean profile names on the database.
-- Existing duplicate usernames must be resolved before this migration can complete.
create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username))
  where username is not null;

create or replace function public.animeverse_profile_text_is_blocked(value text)
returns boolean
language sql
immutable
as $$
  with normalized as (
    select translate(
      regexp_replace(lower(coalesce(value, '')), '[^a-z0-9]+', '', 'g'),
      '013457', 'oieast'
    ) as compact_text,
    regexp_split_to_array(
      translate(regexp_replace(lower(coalesce(value, '')), '[^a-z0-9]+', ' ', 'g'), '013457', 'oieast'),
      '\\s+'
    ) as words
  )
  select exists (
    select 1
    from unnest(array['fuck', 'shit', 'bitch', 'bastard', 'asshole', 'dick', 'pussy', 'cunt', 'motherfucker', 'slut', 'whore', 'nazi', 'terrorist', 'chutiya', 'madarchod', 'behenchod', 'bhosdi', 'gaand', 'randi', 'harami', 'kamina']::text[]) as blocked(word)
    where strpos((select compact_text from normalized), blocked.word) > 0
  ) or 'rape' = any ((select words from normalized));
$$;

create or replace function public.validate_animeverse_profile_text()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if public.animeverse_profile_text_is_blocked(new.username) then
    raise exception 'That username contains language that is not allowed on ANIMEVERSE.'
      using errcode = '22023';
  end if;
  if public.animeverse_profile_text_is_blocked(new.display_name) then
    raise exception 'That display name contains language that is not allowed on ANIMEVERSE.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_validate_profile_text on public.profiles;
create trigger profiles_validate_profile_text
before insert or update of username, display_name on public.profiles
for each row execute function public.validate_animeverse_profile_text();
