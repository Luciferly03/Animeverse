-- Public profile visibility and a safe, read-only profile projection.
-- No existing profile, library, or rating data is deleted.

alter table public.profiles
  add column if not exists is_public boolean not null default true;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
drop policy if exists "Public profiles and owners can view profiles" on public.profiles;
create policy "Public profiles and owners can view profiles"
  on public.profiles for select
  using (is_public = true or (select auth.uid()) = id);

create or replace function public.get_public_profile_by_username(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'profile', jsonb_build_object(
      'username', p.username,
      'display_name', p.display_name,
      'bio', p.bio,
      'avatar_url', p.avatar_url,
      'favorite_genres', p.favorite_genres,
      'preferences', p.preferences,
      'is_public', p.is_public
    ),
    'library', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', li.media_type,
        'media_id', li.media_id,
        'title', li.title,
        'cover_url', li.cover_url,
        'status', li.status,
        'progress', li.progress,
        'total_episodes', li.total_episodes,
        'metadata', li.metadata
      ) order by li.updated_at desc)
      from public.library_items li
      where li.user_id = p.id
    ), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'media_type', r.media_type,
        'media_id', r.media_id,
        'score', r.score
      ))
      from public.ratings r
      where r.user_id = p.id
    ), '[]'::jsonb)
  )
  from public.profiles p
  where lower(p.username) = lower(trim(p_username))
    and p.is_public = true
  limit 1;
$$;

revoke all on function public.get_public_profile_by_username(text) from public;
grant execute on function public.get_public_profile_by_username(text) to anon, authenticated;
