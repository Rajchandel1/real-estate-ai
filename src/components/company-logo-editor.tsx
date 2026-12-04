'use client';
import {useEffect,useRef,useState} from 'react';
import {Upload} from 'lucide-react';
import type {Broker} from '@/lib/types';
import {prepareImageUpload,verifyImageUpload} from '@/app/actions/uploads';
import {createSupabaseBrowser} from '@/lib/supabase/browser';
import {AgencyLogo} from './agency-brand';
export function CompanyLogoEditor({broker,onChange}:{broker:Broker;onChange:(url:string)=>void}){
 const [uploading,setUploading]=useState(false),[error,setError]=useState(''),[preview,setPreview]=useState(''),objectUrl=useRef('');
 useEffect(()=>()=>{if(objectUrl.current)URL.revokeObjectURL(objectUrl.current)},[]);
 const clearPreview=()=>{if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current='';setPreview('')};
 return <section className="company-logo-editor wide"><div className="company-logo-heading"><AgencyLogo broker={{...broker,logo:preview||broker.logo}} className="company-logo-preview"/><div><h3>Company logo</h3><p>Shown in your buyer website header and animated loader.</p><small>PNG, JPG or WebP · up to 2 MB. Your full logo stays visible.</small></div></div><label className="field"><span><Upload size={15}/> {uploading?'Uploading logo…':broker.logo?'Replace logo':'Upload logo'}</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size<=0||file.size>2*1024*1024){setError('Choose a PNG, JPG or WebP logo smaller than 2 MB');return}setError('');setUploading(true);clearPreview();objectUrl.current=URL.createObjectURL(file);setPreview(objectUrl.current);try{const signed=await prepareImageUpload({type:file.type as 'image/png'|'image/jpeg'|'image/webp',size:file.size});const {error}=await createSupabaseBrowser().storage.from('property-images').uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type});if(error)throw error;const url=await verifyImageUpload({path:signed.path,type:file.type});onChange(url)}catch(e){const message=e instanceof Error?e.message:'';setError(!message||/Server Components render|digest property/i.test(message)?'Could not upload your logo. Please try again.':message)}finally{clearPreview();setUploading(false)}}}/></label>{broker.logo&&<button type="button" className="text-button" disabled={uploading} onClick={()=>{onChange('');setError('')}}>Remove logo</button>}{error&&<p className="error-text" role="alert">{error}</p>}</section>;
}
