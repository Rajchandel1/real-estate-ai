// Aliases are fixed by our queries. Moderation state never lives in broker-editable payloads.
export const PUBLIC_AGENCY_AVAILABLE=`not a.is_suspended and not exists (
 select 1 from public.agency_memberships om join public.platform_user_controls uc on uc.user_id=om.user_id
 where om.agency_id=a.id and om.role='owner' and uc.disabled
)`;
export const PUBLIC_LISTING_AVAILABLE=`not exists (
 select 1 from public.platform_listing_controls lc where lc.agency_id=p.agency_id and lc.property_id=p.id and lc.disabled
)`;
