import type {PoolClient} from 'pg';
import type {Broker} from './types';
import {companySlugBase,emailSlugBase,RESERVED_SLUGS,slugCandidate} from './slug-names';
type Query=Pick<PoolClient,'query'>;
/** Caller must own a transaction. Claims also reserve old URLs against takeover. */
export async function reserveAgencySlug(c:Query,agencyId:string,base:string){
 await c.query("select pg_advisory_xact_lock(hashtextextended('agency-slug-allocation',0))");
 for(let attempt=0;attempt<1000;attempt++){
  const slug=slugCandidate(base,attempt);if(RESERVED_SLUGS.has(slug))continue;
  const inserted=await c.query<{slug:string}>(`insert into public.agency_slug_claims(slug,agency_id) select $1,$2 where not exists(select 1 from public.agencies where slug=$1 and id<>$2) on conflict(slug) do nothing returning slug`,[slug,agencyId]);
  if(inserted.rows[0])return slug;
  const existing=await c.query<{agency_id:string}>('select agency_id from public.agency_slug_claims where slug=$1',[slug]);if(existing.rows[0]?.agency_id===agencyId)return slug;
 }
 throw Error('Could not allocate a website address. Please try another company name.');
}
export async function chooseAgencySlug(c:Query,agencyId:string,current:{slug:string;email_slug:string|null;broker:Broker},next:Broker){
 let emailSlug=current.email_slug;
 if(!emailSlug){
  const owner=await c.query<{email:string}>(`select u.email from public.agency_memberships m join auth.users u on u.id=m.user_id where m.agency_id=$1 and m.role='owner' order by m.user_id limit 1`,[agencyId]);
  emailSlug=await reserveAgencySlug(c,agencyId,emailSlugBase(owner.rows[0]?.email||current.slug+'@local'));
 }
 const base=next.showCompanyNameInUrl?companySlugBase(next.name):null;
 const slug=base?(current.broker.showCompanyNameInUrl&&companySlugBase(current.broker.name)===base?current.slug:await reserveAgencySlug(c,agencyId,base)):emailSlug;
 return {slug,emailSlug};
}
