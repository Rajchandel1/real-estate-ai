'use server';
import {z} from 'zod';
import {revalidatePath} from 'next/cache';
import {pool} from '@/lib/db';
import {requirePlatformAdmin} from '@/lib/authz';
import {isPlatformAdminEmail} from '@/lib/platform-access';
const inputSchema=z.object({kind:z.enum(['user','agency','listing']),id:z.string().min(1).max(100),agencyId:z.string().uuid().optional(),disabled:z.boolean(),reason:z.string().trim().max(500).default('')}).strict();
export async function moderatePlatform(input:z.input<typeof inputSchema>){
 const admin=await requirePlatformAdmin(),d=inputSchema.parse(input),c=await pool.connect();let slugs:string[]=[];
 try{await c.query('BEGIN');
  if(d.kind==='user'){
   const user=await c.query<{email:string}>('select email from auth.users where id=$1',[z.string().uuid().parse(d.id)]);if(!user.rowCount)throw Error('User not found');
   if(d.disabled&&isPlatformAdminEmail(user.rows[0].email))throw Error('Platform administrators cannot be disabled here');
   const orgs=await c.query<{slug:string}>(`select a.id,a.slug from public.agencies a where exists(select 1 from public.agency_memberships m where m.agency_id=a.id and m.user_id=$1) order by a.id for update`,[d.id]);slugs=orgs.rows.map(a=>a.slug);
   await c.query('insert into public.platform_user_controls(user_id,disabled,reason,updated_by) values($1,$2,$3,$4) on conflict(user_id) do update set disabled=excluded.disabled,reason=excluded.reason,updated_by=excluded.updated_by,updated_at=now()',[d.id,d.disabled,d.reason,admin.id]);
  }else{
   const agencyId=z.string().uuid().parse(d.kind==='agency'?d.id:d.agencyId);
   const org=await c.query<{slug:string}>('select slug from public.agencies where id=$1 for update',[agencyId]);if(!org.rowCount)throw Error('Agency not found');slugs=[org.rows[0].slug];
   if(d.kind==='agency')await c.query('update public.agencies set is_suspended=$2,revision=revision+1,updated_at=now() where id=$1',[agencyId,d.disabled]);
   else{
    const listing=await c.query('select id from public.properties where agency_id=$1 and id=$2',[agencyId,d.id]);if(!listing.rowCount)throw Error('Listing not found');
    await c.query('insert into public.platform_listing_controls(agency_id,property_id,disabled,reason,updated_by) values($1,$2,$3,$4,$5) on conflict(agency_id,property_id) do update set disabled=excluded.disabled,reason=excluded.reason,updated_by=excluded.updated_by,updated_at=now()',[agencyId,d.id,d.disabled,d.reason,admin.id]);
   }
  }
  await c.query('insert into public.platform_audit_events(actor_id,action,target_id,details) values($1,$2,$3,$4::jsonb)',[admin.id,d.kind+(d.disabled?'.disabled':'.enabled'),d.id,JSON.stringify({agencyId:d.agencyId,reason:d.reason})]);
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');return {ok:false as const,error:e instanceof Error?e.message:'Could not update access'}}finally{c.release()}
 for(const slug of slugs)revalidatePath('/'+slug,'layout');revalidatePath('/admin');revalidatePath('/app','layout');return {ok:true as const};
}
