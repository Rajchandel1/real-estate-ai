import {redirect} from 'next/navigation';
import {readPlatformDashboard} from '@/lib/platform-admin';
import {platformAdminEmails} from '@/lib/platform-access';
import {PlatformAdminDashboard} from '@/components/platform-admin-dashboard';
export const dynamic='force-dynamic';
export const metadata={title:'Platform admin',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{tab?:string;q?:string;page?:string}>}){
 const params=await searchParams,tab=['users','agencies','listings','traffic'].includes(params.tab||'')?params.tab!:'agencies',query=(params.q||'').slice(0,150),page=Math.max(1,Math.min(100000,Number.parseInt(params.page||'1',10)||1));
 try{const data=await readPlatformDashboard(query,page);return <PlatformAdminDashboard data={data} tab={tab} query={query} page={page} adminEmails={platformAdminEmails()}/>}catch(e){if(e instanceof Error&&e.message==='UNAUTHENTICATED')redirect('/login');if(e instanceof Error&&e.message==='FORBIDDEN')return <main className="auth-page"><section className="auth-card"><h1>Admin access required</h1><p>This page is restricted to the platform administrator.</p><a className="btn" href="/app/properties">Back to my workspace</a></section></main>;throw e}
}
