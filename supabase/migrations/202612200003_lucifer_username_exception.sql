-- One-account username exception: Lucifer.ly for animeversesupport@gmail.com only.
-- All other accounts remain limited to letters, numbers, and underscores.
create or replace function public.validate_animeverse_profile_text()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  is_lucifer_account boolean := false;
begin
  select lower(u.email) = 'animeversesupport@gmail.com'
    into is_lucifer_account
  from auth.users u
  where u.id = new.id;

  if new.username is not null then
    if is_lucifer_account and lower(new.username) = 'lucifer.ly' then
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
  return new;
end;
$$;

-- Grant this account one fresh username change by clearing its existing cooldown once.
update public.profiles p
set username_changed_at = null
from auth.users u
where u.id = p.id
  and lower(u.email) = 'animeversesupport@gmail.com';
