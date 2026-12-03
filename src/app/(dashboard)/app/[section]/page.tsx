import {CRM} from '@/components/crm';
export default async function Page({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<{view?:string}>}){const {section}=await params;const {view}=await searchParams;return <CRM section={section} initialLeadView={view==='requirements'?'requirements':'leads'}/>}
