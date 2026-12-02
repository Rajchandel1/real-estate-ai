import {NextRequest,NextResponse} from 'next/server';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {pool} from '@/lib/db';
import {slugSchema} from '@/lib/validation';
import {PUBLIC_AGENCY_AVAILABLE,PUBLIC_LISTING_AVAILABLE} from '@/lib/platform-visibility';
import {consumeLimit} from '@/lib/rate-limit';
const schema=z.object({slug:slugSchema,visitorId:z.string().uuid(),propertyId:z.string().min(1).max(100).optional()}).strict();
export async function POST(request:NextRequest){
 const origin=request.headers.get('origin');if(origin&&origin!==request.nextUrl.origin)return new NextResponse(null,{status:403});
 if(Number(request.headers.get('content-length')||0)>2048)return new NextResponse(null,{status:413});
 let data:z.infer<typeof schema>;try{const raw=await request.text();if(raw.length>2048)return new NextResponse(null,{status:413});data=schema.parse(JSON.parse(raw))}catch{return new NextResponse(null,{status:400})}
 const c=await pool.connect();try{
  const agency=await c.query<{id:string}>(`select a.id from public.agency_slug_claims sc join public.agencies a on a.id=sc.agency_id where sc.slug=$1 and ${PUBLIC_AGENCY_AVAILABLE}`,[data.slug]);if(!agency.rowCount)return new NextResponse(null,{status:404});const agencyId=agency.rows[0].id;
  if(data.propertyId){const p=await c.query(`select p.id from public.properties p where p.agency_id=$1 and p.id=$2 and p.status='Active' and ${PUBLIC_LISTING_AVAILABLE}`,[agencyId,data.propertyId]);if(!p.rowCount)return new NextResponse(null,{status:404})}
  const visitorHash=createHash('sha256').update(agencyId+':'+data.visitorId).digest('hex');
  await consumeLimit(c,'traffic:'+agencyId+':'+visitorHash,120,600);
  await c.query(`insert into public.agency_visitors_daily(agency_id,day,visitor_hash) values($1,(now() at time zone 'Asia/Kolkata')::date,$2) on conflict(agency_id,day,visitor_hash) do update set page_views=agency_visitors_daily.page_views+1,last_seen=now()`,[agencyId,visitorHash]);
  // Keep at most 90 days of detailed anonymous browser counts for this agency.
  await c.query("delete from public.agency_visitors_daily where agency_id=$1 and day<current_date-90",[agencyId]);
  return new NextResponse(null,{status:204});
 }catch{return new NextResponse(null,{status:503})}finally{c.release()}
}
