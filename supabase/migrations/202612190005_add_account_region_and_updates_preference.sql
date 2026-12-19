-- Store account region and optional product-update consent privately.
alter table public.profile_private_details
  add column if not exists country_region text,
  add column if not exists product_updates_opt_in boolean not null default false;

comment on column public.profile_private_details.country_region is
  'Private account country or region; never displayed on public profiles.';
comment on column public.profile_private_details.product_updates_opt_in is
  'Explicit optional consent for ANIMEVERSE product updates; defaults to false.';
