import {VisitorTracker} from '@/components/visitor-tracker';
import {PublicBrandProvider} from '@/components/agency-brand';
import {NavigationFeedback} from '@/components/navigation-feedback';
import {readPublicBrand} from '@/lib/workspace-server';
export default async function PublicLayout({children,params}:{children:React.ReactNode;params:Promise<{agencySlug:string}>}){const {agencySlug}=await params;const agency=await readPublicBrand(agencySlug);const brand=agency?{name:agency.broker.name,logo:agency.broker.logo,siteColor:agency.broker.siteColor,slug:agency.broker.slug}:null;return <PublicBrandProvider brand={brand}><NavigationFeedback brand={brand}/><VisitorTracker slug={agencySlug}/>{children}</PublicBrandProvider>}
