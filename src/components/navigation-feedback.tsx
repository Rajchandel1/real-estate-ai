'use client';
import {useEffect,useState} from 'react';
import {usePathname,useSearchParams} from 'next/navigation';
export function NavigationFeedback(){
 const pathname=usePathname(),search=useSearchParams(),[pending,setPending]=useState(false);
 useEffect(()=>setPending(false),[pathname,search]);
 useEffect(()=>{let timer:ReturnType<typeof setTimeout>;const click=(e:MouseEvent)=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const link=(e.target as Element)?.closest<HTMLAnchorElement>('a[href]');if(!link||link.target==='_blank'||link.hasAttribute('download'))return;const url=new URL(link.href);if(url.origin!==location.origin||url.pathname===location.pathname&&url.search===location.search)return;setPending(true);clearTimeout(timer);timer=setTimeout(()=>setPending(false),15000)};document.addEventListener('click',click,true);const reset=()=>setPending(false);window.addEventListener('pageshow',reset);return()=>{clearTimeout(timer);document.removeEventListener('click',click,true);window.removeEventListener('pageshow',reset)}},[]);
 return pending?<div className="navigation-feedback" role="status" aria-live="polite"><span/>Opening page…</div>:null;
}
