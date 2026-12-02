import {redirect} from 'next/navigation';
import {readPrivateWorkspace} from '@/lib/workspace-server';
import {WorkspaceProvider} from '@/store/workspace';
import {AccountClosed} from '@/components/account-closed';
import {AccountAccessGuard} from '@/components/account-access-guard';
import {platformAdminEmails} from '@/lib/platform-access';
import {LogoutButton} from '@/components/logout-button';
export const metadata={robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default async function DashboardLayout({children}:{children:React.ReactNode}){
 if(!process.env.DATABASE_URL)return <main className="auth-page"><section className="auth-card"><h1>Connect your database</h1><p>The app is running. The database connection is still required before the private CRM can open.</p><p>Set the Supabase pooler connection string in <code>DATABASE_URL</code> in your local environment, then reload this page.</p><p>Keep the database password private.</p><LogoutButton/></section></main>;
 let initial:Awaited<ReturnType<typeof readPrivateWorkspace>>;
 try{initial=await readPrivateWorkspace()}catch(e){if(e instanceof Error&&e.message==='UNAUTHENTICATED')redirect('/login');if(e instanceof Error&&['DASHBOARD_CLOSED','ACCESS_REVOKED'].includes(e.message))return <AccountClosed adminEmail={platformAdminEmails()[0]||''} revoked={e.message==='ACCESS_REVOKED'}/>;throw e}
 return <AccountAccessGuard adminEmail={platformAdminEmails()[0]||''}><WorkspaceProvider initialData={initial.payload} initialRevision={initial.revision} platformAdmin={initial.platformAdmin}>{children}</WorkspaceProvider></AccountAccessGuard>;
}
