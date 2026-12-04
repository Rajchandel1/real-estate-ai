'use client';
import {createContext,useContext,useEffect,useState,type CSSProperties,type ReactNode} from 'react';
import type {Broker} from '@/lib/types';
export type PublicAgencyBrand=Pick<Broker,'name'|'siteColor'|'slug'|'logo'>;
const BrandContext=createContext<PublicAgencyBrand|null>(null);
export function PublicBrandProvider({brand,children}:{brand:PublicAgencyBrand|null;children:ReactNode}){return <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>}
export function AgencyLogo({broker,className='agency-mark'}:{broker:Pick<Broker,'name'|'logo'|'siteColor'>;className?:string}){
 const [failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[broker.logo]);const logo=broker.logo&&!failed?broker.logo:'';
 return <span className={className+(logo?' has-logo':'')} style={{background:logo?'#fff':broker.siteColor}}>{logo?<img className="agency-logo-image" src={logo} alt={broker.name+' logo'} draggable={false} onError={()=>setFailed(true)}/>:broker.name.slice(0,2).toUpperCase()}</span>;
}
export function AgencyLoader({brand:explicit,compact=false}:{brand?:PublicAgencyBrand|null;compact?:boolean}){
 const context=useContext(BrandContext),brand=explicit||context;
 return <div className={'agency-loader'+(compact?' compact':'')} role="status" aria-live="polite" style={{'--loader-color':brand?.siteColor||'#6258e8'} as CSSProperties}><div className="agency-loader-mark">{brand?<AgencyLogo broker={brand} className="agency-loader-logo"/>:<span className="agency-loader-dot"/>}</div><div>{brand&&<b>{brand.name}</b>}<span>{compact?'Opening page…':'Loading properties…'}</span></div></div>;
}
