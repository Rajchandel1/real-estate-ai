import 'server-only';
import {createSupabaseServer} from '@/lib/supabase/server';
import {pool} from '@/lib/db';
import {emptyWorkspace} from './empty-workspace';
import {emailSlugBase} from './slug-names';
import {reserveAgencySlug} from './agency-slugs';
import {isPlatformAdminEmail} from './platform-access';
import type {PoolClient} from 'pg';
export async function requireIdentity(){
 const sb=await createSupabaseServer();const {data:{user},error}=await sb.auth.getUser();
 if(error||!user||!user.email)throw new Error('UNAUTHENTICATED');
 return user;
}
export async function requireAgency(){
const user=await requireIdentity();
await assertUserOpen(user.id);
const {rows}=await pool.query<{agency_id:string;role:'owner'|'agent';slug:string;timezone:string}>(`select m.agency_id,m.role,a.slug,a.timezone from public.agency_memberships m join public.agencies a on a.id=m.agency_id where m.user_id=$1 and m.active=true order by a.created_at limit 1`,[user.id]);
if(rows[0]){await assertAgencyOpen(pool,rows[0].agency_id,user.id);return {agencyId:rows[0].agency_id,userId:user.id,role:rows[0].role,slug:rows[0].slug,timeZone:rows[0].timezone,platformAdmin:isPlatformAdminEmail(user.email)}};
const previous=await pool.query('select 1 from public.agency_memberships where user_id=$1 limit 1',[user.id]);if(previous.rowCount)throw Error('ACCESS_REVOKED');
// Any authenticated user can now bootstrap their own workspace
const email=user.email||'';
const baseSlug=emailSlugBase(email);
const client=await pool.connect();try{await client.query('BEGIN');
await client.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[user.id]);
const concurrent=await client.query<{agency_id:string;role:'owner'|'agent';slug:string;timezone:string}>(`select m.agency_id,m.role,a.slug,a.timezone from public.agency_memberships m join public.agencies a on a.id=m.agency_id where m.user_id=$1 and m.active order by a.created_at limit 1`,[user.id]);
if(concurrent.rows[0]){const m=concurrent.rows[0];await assertAgencyOpen(client,m.agency_id,user.id);await client.query('COMMIT');return {agencyId:m.agency_id,userId:user.id,role:m.role,slug:m.slug,timeZone:m.timezone,platformAdmin:isPlatformAdminEmail(user.email)}}
const agencyId=crypto.randomUUID();const slug=await reserveAgencySlug(client,agencyId,baseSlug);
const org=await client.query<{id:string}>(`insert into public.agencies(id,slug,email_slug,broker) values($1,$2,$2,$3::jsonb) returning id`,[agencyId,slug,JSON.stringify(emptyWorkspace(slug).broker)]);
await client.query(`insert into public.agency_memberships(user_id,agency_id,role) values($1,$2,'owner')`,[user.id,org.rows[0].id]);
await client.query('COMMIT');return {agencyId:org.rows[0].id,userId:user.id,role:'owner' as const,slug,timeZone:'Asia/Kolkata',platformAdmin:isPlatformAdminEmail(user.email)};
}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
}
export async function requireOwner(){const member=await requireAgency();if(member.role!=='owner')throw Error('Owner permission required');return member}
export async function requirePlatformAdmin(){const user=await requireIdentity();if(!user.email_confirmed_at||!isPlatformAdminEmail(user.email))throw Error('FORBIDDEN');return user}
async function assertUserOpen(userId:string){const r=await pool.query('select 1 from public.platform_user_controls where user_id=$1 and disabled',[userId]);if(r.rowCount)throw Error('DASHBOARD_CLOSED')}
export async function assertAgencyOpen(c:Pick<PoolClient,'query'>,agencyId:string,userId:string){
 const r=await c.query(`select a.is_suspended or exists(select 1 from public.platform_user_controls where user_id=$2 and disabled) or exists(select 1 from public.agency_memberships m join public.platform_user_controls uc on uc.user_id=m.user_id where m.agency_id=a.id and m.role='owner' and uc.disabled) as closed from public.agencies a where a.id=$1`,[agencyId,userId]);
 if(!r.rows[0]||r.rows[0].closed)throw Error('DASHBOARD_CLOSED');
}
