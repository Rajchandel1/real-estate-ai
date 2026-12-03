import 'server-only';
import {PUBLIC_AGENCY_AVAILABLE} from './platform-visibility';
import {pool} from './db';
import {requirePlatformAdmin} from './authz';

export async function readPlatformDashboard(query:string,page:number){
 await requirePlatformAdmin();const search='%'+query.trim().slice(0,150)+'%',offset=(page-1)*50;
 const [totals,users,agencies,listings]=await Promise.all([
  pool.query(`select (select count(*)::int from auth.users) users,(select count(*)::int from public.agencies) agencies,(select count(*)::int from public.properties) listings,(select count(*)::int from public.platform_user_controls where disabled) disabled_users,(select count(distinct visitor_hash||agency_id::text)::int from public.agency_visitors_daily where day=(now() at time zone 'Asia/Kolkata')::date) visitors_today`),
  pool.query(`select u.id,u.email,u.created_at,u.last_sign_in_at,coalesce(uc.disabled,false) disabled,
   coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',coalesce(a.broker->>'name',a.slug),'slug',a.slug,'role',m.role,'active',m.active)) from public.agency_memberships m join public.agencies a on a.id=m.agency_id where m.user_id=u.id),'[]') memberships,
   count(*) over()::int total from auth.users u left join public.platform_user_controls uc on uc.user_id=u.id
   where coalesce(u.email,'') ilike $1 order by u.created_at desc,u.id limit 50 offset $2`,[search,offset]),
  pool.query(`select a.id,a.slug,coalesce(a.broker->>'name',a.slug) name,a.is_suspended,
   (select string_agg(u.email,', ') from public.agency_memberships m join auth.users u on u.id=m.user_id where m.agency_id=a.id and m.role='owner') owner_email,
   exists(select 1 from public.agency_memberships m join public.platform_user_controls uc on uc.user_id=m.user_id where m.agency_id=a.id and m.role='owner' and uc.disabled) owner_disabled,
   (select count(*)::int from public.properties p where p.agency_id=a.id) listings,
   (select count(*)::int from public.leads l where l.agency_id=a.id and l.kind='lead') leads,
   (select count(*)::int from public.agency_visitors_daily v where v.agency_id=a.id and v.day=(now() at time zone 'Asia/Kolkata')::date) visitors_today,
   (select count(distinct visitor_hash)::int from public.agency_visitors_daily v where v.agency_id=a.id and v.day>=(now() at time zone 'Asia/Kolkata')::date-29) visitors_30d,
   (select coalesce(sum(page_views),0)::int from public.agency_visitors_daily v where v.agency_id=a.id and v.day>=(now() at time zone 'Asia/Kolkata')::date-29) views_30d,
   count(*) over()::int total from public.agencies a where a.slug ilike $1 or a.broker->>'name' ilike $1 or exists(select 1 from public.agency_memberships m join auth.users u on u.id=m.user_id where m.agency_id=a.id and u.email ilike $1)
   order by a.created_at desc,a.id limit 50 offset $2`,[search,offset]),
  pool.query(`select p.id,p.agency_id,p.title,p.status,p.location,p.city,p.image,a.slug,coalesce(a.broker->>'name',a.slug) agency_name,coalesce(lc.disabled,false) disabled,not (${PUBLIC_AGENCY_AVAILABLE}) agency_closed,count(*) over()::int total
   from public.properties p join public.agencies a on a.id=p.agency_id left join public.platform_listing_controls lc on lc.agency_id=p.agency_id and lc.property_id=p.id
   where p.title ilike $1 or p.location ilike $1 or a.slug ilike $1 or a.broker->>'name' ilike $1 order by p.created_at desc,p.id limit 50 offset $2`,[search,offset]),
 ]);
 return JSON.parse(JSON.stringify({totals:totals.rows[0],users:users.rows,agencies:agencies.rows,listings:listings.rows})) as PlatformDashboardData;
}
export type AdminMembership={id:string;name:string;slug:string;role:string;active:boolean};
export type AdminUser={id:string;email:string;created_at:string;last_sign_in_at:string|null;disabled:boolean;memberships:AdminMembership[];total:number};
export type AdminAgency={id:string;slug:string;name:string;is_suspended:boolean;owner_email:string;owner_disabled:boolean;listings:number;leads:number;visitors_today:number;visitors_30d:number;views_30d:number;total:number};
export type AdminListing={id:string;agency_id:string;title:string;status:string;location:string;city:string;image:string;slug:string;agency_name:string;disabled:boolean;agency_closed:boolean;total:number};
export type PlatformDashboardData={totals:{users:number;agencies:number;listings:number;disabled_users:number;visitors_today:number};users:AdminUser[];agencies:AdminAgency[];listings:AdminListing[]};
