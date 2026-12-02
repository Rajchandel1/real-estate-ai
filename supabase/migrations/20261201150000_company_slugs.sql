alter table public.agencies add column if not exists email_slug text;
create table public.agency_slug_claims (
 slug text primary key check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 2 and 80),
 agency_id uuid not null references public.agencies(id) on delete cascade deferrable initially deferred,
 created_at timestamptz not null default now()
);
create index agency_slug_claims_agency on public.agency_slug_claims(agency_id);
alter table public.agency_slug_claims enable row level security;
revoke all on public.agency_slug_claims from anon,authenticated;
insert into public.agency_slug_claims(slug,agency_id) select slug,id from public.agencies;
