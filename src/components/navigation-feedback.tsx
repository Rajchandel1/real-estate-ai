'use client';
import {useEffect,useState} from 'react';
import {usePathname,useSearchParams} from 'next/navigation';
import {RESERVED_SLUGS} from '@/lib/slug-names';
import {AgencyLoader,type PublicAgencyBrand} from './agency-brand';
export function NavigationFeedback({brand}:{brand?:PublicAgencyBrand|null}){
 const pathname=usePathname(),search=useSearchParams(),[pending,setPending]=useState(false);
 useEffect(()=>setPending(false),[pathname,search]);
 useEffect(()=>{let timer:ReturnType<typeof setTimeout>;const click=(e:MouseEvent)=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const link=(e.target as Element)?.closest<HTMLAnchorElement>('a[href]');if(!link||link.target==='_blank'||link.hasAttribute('download'))return;const url=new URL(link.href);if(url.origin!==location.origin||url.pathname===location.pathname&&url.search===location.search)return;setPending(true);clearTimeout(timer);timer=setTimeout(()=>setPending(false),15000)};document.addEventListener('click',click,true);const reset=()=>setPending(false);window.addEventListener('pageshow',reset);return()=>{clearTimeout(timer);document.removeEventListener('click',click,true);window.removeEventListener('pageshow',reset)}},[]);
 const first=pathname?.split('/')[1],publicPage=!!first&&!RESERVED_SLUGS.has(first);
 if(!pending||publicPage&&!brand)return null;
 return brand?<div className="navigation-feedback agency-navigation-feedback"><AgencyLoader brand={brand} compact/></div>:<div className="navigation-feedback" role="status" aria-live="polite"><span/>Opening page…</div>;
}
