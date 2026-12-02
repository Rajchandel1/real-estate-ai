alter table public.agencies add column if not exists is_suspended boolean not null default false;
create table public.platform_user_controls (
 user_id uuid primary key references auth.users(id) on delete cascade,
 disabled boolean not null default false, reason text not null default '',
 updated_by uuid references auth.users(id) on delete set null, updated_at timestamptz not null default now()
);
-- Keep a moderation decision even if a broker removes and recreates the same listing ID.
create table public.platform_listing_controls (
 agency_id uuid not null references public.agencies(id) on delete cascade, property_id text not null,
 disabled boolean not null default false, reason text not null default '',
 updated_by uuid references auth.users(id) on delete set null, updated_at timestamptz not null default now(),
 primary key(agency_id,property_id)
);
create table public.agency_visitors_daily (
 agency_id uuid not null references public.agencies(id) on delete cascade, day date not null default current_date,
 visitor_hash text not null check(length(visitor_hash)=64), page_views integer not null default 1 check(page_views>0),
 last_seen timestamptz not null default now(), primary key(agency_id,day,visitor_hash)
);
create index agency_visitors_recent on public.agency_visitors_daily(day,agency_id);
create table public.platform_audit_events (
 id bigint generated always as identity primary key, actor_id uuid references auth.users(id) on delete set null,
 action text not null, target_id text not null, details jsonb not null default '{}', created_at timestamptz not null default now()
);
alter table public.platform_user_controls enable row level security;
alter table public.platform_listing_controls enable row level security;
alter table public.agency_visitors_daily enable row level security;
alter table public.platform_audit_events enable row level security;
revoke all on public.platform_user_controls,public.platform_listing_controls,public.agency_visitors_daily,public.platform_audit_events from anon,authenticated;
create or replace function public.can_manage_property_images(agency_folder text)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from public.agency_memberships m join public.agencies a on a.id=m.agency_id
 where m.user_id=(select auth.uid()) and m.active and m.agency_id::text=agency_folder and not a.is_suspended
 and not exists(select 1 from public.platform_user_controls uc where uc.user_id=m.user_id and uc.disabled)
 and not exists(select 1 from public.agency_memberships om join public.platform_user_controls uc on uc.user_id=om.user_id
 where om.agency_id=a.id and om.role='owner' and uc.disabled));
$$;
revoke all on function public.can_manage_property_images(text) from public,anon;
grant execute on function public.can_manage_property_images(text) to authenticated;
