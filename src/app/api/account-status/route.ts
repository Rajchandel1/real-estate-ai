import {NextResponse} from 'next/server';
import {requireAgency} from '@/lib/authz';
export const dynamic='force-dynamic';
export async function GET(){try{await requireAgency();return NextResponse.json({open:true},{headers:{'Cache-Control':'no-store'}})}catch(e){const m=e instanceof Error?e.message:'';if(m==='DASHBOARD_CLOSED'||m==='ACCESS_REVOKED')return NextResponse.json({open:false,revoked:m==='ACCESS_REVOKED'},{status:403,headers:{'Cache-Control':'no-store'}});return NextResponse.json({open:false},{status:m==='UNAUTHENTICATED'?401:503,headers:{'Cache-Control':'no-store'}})}}
