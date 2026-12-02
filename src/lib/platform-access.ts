export function platformAdminEmails(env:Record<string,string|undefined>=process.env){
 return (env.PLATFORM_ADMIN_EMAILS||env.CRM_OWNER_EMAIL||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
}
export function isPlatformAdminEmail(email:string|undefined,env:Record<string,string|undefined>=process.env){return !!email&&platformAdminEmails(env).includes(email.toLowerCase())}
