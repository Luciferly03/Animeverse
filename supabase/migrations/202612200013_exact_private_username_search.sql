-- Allow an exact username lookup to find a private profile.
-- Partial discovery remains limited to public profiles.
create or replace function public.animeverse_search_users(p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_query text := lower(btrim(coalesce(p_query,'')));
begin
  if v_me is null then
    raise exception 'Sign in to discover people.';
  end if;

  if length(v_query) < 2 or length(v_query) > 20 or v_query !~ '^[a-z0-9_.]+$' then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'username', matches.username,
        'display_name', matches.display_name,
        'avatar_url', matches.avatar_url
      )
      order by matches.rank, lower(matches.username)
    )
    from (
      select
        p.username,
        p.display_name,
        p.avatar_url,
        case
          when lower(p.username) = v_query then 0
          when lower(p.username) like v_query || '%' then 1
          else 2
        end as rank
      from public.profiles p
      where p.id <> v_me
        and lower(p.username) like '%' || v_query || '%'
        and (
          coalesce(p.is_public, true)
          or lower(p.username) = v_query
        )
      order by rank, lower(p.username)
      limit 12
    ) matches
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.animeverse_search_users(text) from public, anon, authenticated;
grant execute on function public.animeverse_search_users(text) to authenticated;
notify pgrst, 'reload schema';
