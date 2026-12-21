begin;
select plan(24);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'profiles has row-level security enabled'
);
select ok(
  not has_table_privilege('anon', 'public.profiles', 'SELECT'),
  'anonymous clients cannot query profile table columns directly'
);
select ok(
  has_table_privilege('authenticated', 'public.profiles', 'SELECT'),
  'authenticated clients retain profile access for their own row'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.library_items'::regclass),
  'library_items has row-level security enabled'
);
select ok(
  not has_table_privilege('anon', 'public.library_items', 'SELECT'),
  'anonymous clients cannot read private libraries'
);
select ok(
  has_table_privilege('authenticated', 'public.library_items', 'SELECT'),
  'authenticated clients can read their own library through RLS'
);
select ok(
  has_table_privilege('authenticated', 'public.library_items', 'INSERT'),
  'authenticated clients can add library entries'
);
select ok(
  has_table_privilege('authenticated', 'public.library_items', 'UPDATE'),
  'authenticated clients can update library entries'
);
select ok(
  has_table_privilege('authenticated', 'public.library_items', 'DELETE'),
  'authenticated clients can remove library entries'
);
select ok(
  not has_table_privilege('anon', 'public.profile_private_details', 'SELECT'),
  'anonymous clients cannot read private profile details'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.profile_private_details'::regclass),
  'private profile details has row-level security enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.ratings'::regclass),
  'ratings has row-level security enabled'
);
select ok(
  not has_table_privilege('anon', 'public.ratings', 'SELECT'),
  'anonymous clients cannot read private ratings'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.reviews'::regclass),
  'reviews has row-level security enabled'
);
select ok(
  not has_table_privilege('anon', 'public.reviews', 'SELECT'),
  'anonymous clients cannot read private reviews'
);
select ok(
  not has_function_privilege('anon', 'public.get_public_profile_by_username(text)', 'EXECUTE'),
  'anonymous clients cannot execute the authenticated public-profile RPC'
);
select ok(
  has_function_privilege('authenticated', 'public.get_public_profile_by_username(text)', 'EXECUTE'),
  'authenticated clients can execute the public-profile RPC'
);
select ok(
  not has_function_privilege('anon', 'public.animeverse_get_friend_profile(text)', 'EXECUTE'),
  'anonymous clients cannot execute the friend-profile RPC'
);
select ok(
  has_function_privilege('authenticated', 'public.animeverse_get_friend_profile(text)', 'EXECUTE'),
  'authenticated clients can execute the friend-profile RPC'
);
select ok(
  not has_function_privilege('anon', 'public.animeverse_search_users(text)', 'EXECUTE'),
  'anonymous clients cannot search community users'
);
select ok(
  has_function_privilege('authenticated', 'public.animeverse_search_users(text)', 'EXECUTE'),
  'authenticated clients can search community users'
);
select ok(
  not has_function_privilege('anon', 'public.is_animeverse_username_available(text)', 'EXECUTE'),
  'anonymous visitors cannot query username availability'
);
select ok(
  has_function_privilege('authenticated', 'public.is_animeverse_username_available(text)', 'EXECUTE'),
  'signed-in users can check username availability without table reads'
);
select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and indexname = 'profiles_username_case_insensitive_uidx'
  ),
  'usernames are unique regardless of letter case'
);

select * from finish();
rollback;
