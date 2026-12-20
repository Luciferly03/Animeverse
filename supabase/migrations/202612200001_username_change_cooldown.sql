-- Enforce a 14-day username change interval on the server.
-- The first username change is allowed; each subsequent change starts a new cooldown.
alter table public.profiles
  add column if not exists username_changed_at timestamptz;

create or replace function public.enforce_username_change_cooldown()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.username is distinct from old.username then
    if old.username_changed_at is not null
       and old.username_changed_at > now() - interval '14 days' then
      raise exception 'You can change your username again on %.',
        to_char(old.username_changed_at + interval '14 days', 'Mon DD, YYYY')
        using errcode = 'P0001';
    end if;

    new.username_changed_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_username_change_cooldown on public.profiles;
create trigger profiles_username_change_cooldown
before update of username on public.profiles
for each row
execute function public.enforce_username_change_cooldown();
