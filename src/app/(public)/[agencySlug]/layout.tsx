import {VisitorTracker} from '@/components/visitor-tracker';
export default async function PublicLayout({children,params}:{children:React.ReactNode;params:Promise<{agencySlug:string}>}){const {agencySlug}=await params;return <><VisitorTracker slug={agencySlug}/>{children}</>}
