'use client';
import {useEffect,useState} from 'react';
import {useWorkspace} from '@/store/workspace';
import {Storefront} from './storefront';
import {PublicProperty} from './public-property';
/** Catalogue records already contain public detail data; do not fetch it again on click. */
export function PublicCatalogue(){
 const {db}=useWorkspace(),[selected,setSelected]=useState<string|null>(null);
 const base='/'+db.broker.slug;
 useEffect(()=>{const restore=()=>{const prefix=base+'/properties/';const id=location.pathname.startsWith(prefix)?decodeURIComponent(location.pathname.slice(prefix.length)):null;setSelected(id&&db.properties.some(p=>p.id===id)?id:null)};restore();window.addEventListener('popstate',restore);return()=>window.removeEventListener('popstate',restore)},[base,db.properties]);
 const open=(id:string)=>{setSelected(id);window.history.pushState(null,'',base+'/properties/'+encodeURIComponent(id));window.scrollTo({top:0,behavior:'instant'})};
 const back=()=>{setSelected(null);window.history.pushState(null,'',base);window.scrollTo({top:0,behavior:'instant'})};
 return <><div hidden={selected!==null}><Storefront onOpenProperty={open}/></div>{selected&&<PublicProperty key={selected} propertyId={selected} onBack={back}/>}</>;
}
