create table public.library_recommendations (
  id uuid primary key default gen_random_uuid(),
  submitted_at timestamptz not null default now(),
  category text not null,
  title text not null,
  year smallint,
  author text,
  band_name text,
  recommender_name text,
  reason text,
  status text not null default 'pending',
  review_note text,

  constraint library_recommendations_category_fields check (
    (category = 'books' and band_name is null)
    or (category = 'film-and-tv' and author is null and band_name is null)
    or (category = 'music' and author is null and band_name is not null)
    or (category = 'other' and year is null and author is null and band_name is null)
  ),
  constraint library_recommendations_title check (
    title ~ '[^[:space:]]' and char_length(title) <= 300
  ),
  constraint library_recommendations_year check (year between 1 and 9999),
  constraint library_recommendations_author check (
    author ~ '[^[:space:]]' and char_length(author) <= 200
  ),
  constraint library_recommendations_band_name check (
    band_name ~ '[^[:space:]]' and char_length(band_name) <= 200
  ),
  constraint library_recommendations_recommender_name check (
    recommender_name ~ '[^[:space:]]' and char_length(recommender_name) <= 120
  ),
  constraint library_recommendations_reason check (
    reason ~ '[^[:space:]]' and char_length(reason) <= 2000
  ),
  constraint library_recommendations_status check (
    status in ('pending', 'imported', 'duplicate', 'dismissed')
  )
);

create index library_recommendations_pending_idx
  on public.library_recommendations (category, submitted_at, id)
  where status = 'pending';

alter table public.library_recommendations enable row level security;

revoke all on table public.library_recommendations from public, anon, authenticated, service_role;

grant insert (category, title, year, author, band_name, recommender_name, reason)
  on public.library_recommendations to anon;

grant select, update (status, review_note)
  on public.library_recommendations to service_role;

create policy "Visitors can submit library recommendations"
  on public.library_recommendations
  for insert to anon
  with check (status = 'pending' and review_note is null);
