'use client';
import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {ChevronLeft,ChevronRight,Expand,Pause,Play} from 'lucide-react';
import type {Property} from '@/lib/types';
import {propertyImages} from '@/lib/property-images';
import {Modal} from './ui';

export function PropertyGallery({property}:{property:Property}){
 const photos=propertyImages(property),[index,setIndex]=useState(0),[open,setOpen]=useState(false),[paused,setPaused]=useState(false),[hovered,setHovered]=useState(false),[interacting,setInteracting]=useState(false);
 const gesture=useRef<{id:number;x:number;y:number}|null>(null),suppressClick=useRef(false);
 const current=Math.min(index,Math.max(0,photos.length-1));
 const move=(delta:number)=>{if(photos.length>1)setIndex(i=>(i+delta+photos.length)%photos.length)};
 useEffect(()=>{if(photos.length<2||open||paused||hovered||interacting||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=setInterval(()=>setIndex(i=>(i+1)%photos.length),5000);return()=>clearInterval(timer)},[photos.length,open,paused,hovered,interacting]);
 useEffect(()=>{if(!open)return;const key=(e:KeyboardEvent)=>{if(e.key==='ArrowLeft'){e.preventDefault();move(-1)}if(e.key==='ArrowRight'){e.preventDefault();move(1)}};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key)},[open,photos.length]);
 useEffect(()=>{setIndex(0);setOpen(false);gesture.current=null;suppressClick.current=false;setInteracting(false)},[property.id]);
 if(!photos.length)return <div className="gallery-empty">No photos added yet</div>;
 const controls=<><button type="button" className="gallery-arrow previous" aria-label="Previous photo" onClick={()=>move(-1)}><ChevronLeft/></button><button type="button" className="gallery-arrow next" aria-label="Next photo" onClick={()=>move(1)}><ChevronRight/></button></>;
 const pointerDown=(e:PointerEvent<HTMLElement>)=>{suppressClick.current=false;if(!e.isPrimary){gesture.current=null;setInteracting(false);return}if(photos.length<2||e.pointerType==='mouse'&&e.button!==0)return;gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY};setInteracting(true);e.currentTarget.setPointerCapture(e.pointerId)};
 const pointerMove=(e:PointerEvent<HTMLElement>)=>{const start=gesture.current;if(start?.id===e.pointerId&&(Math.abs(e.clientX-start.x)>10||Math.abs(e.clientY-start.y)>10))suppressClick.current=true};
 const pointerUp=(e:PointerEvent<HTMLElement>)=>{const start=gesture.current;gesture.current=null;setInteracting(false);if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.abs(dx)>=45&&Math.abs(dx)>Math.abs(dy)*1.3){suppressClick.current=true;move(dx<0?1:-1)}};
 const swipe={onPointerDown:pointerDown,onPointerMove:pointerMove,onPointerUp:pointerUp,onPointerCancel:()=>{gesture.current=null;setInteracting(false)}};
 const close=()=>{setOpen(false);gesture.current=null;suppressClick.current=false;setInteracting(false)};
 return <section className="property-gallery" aria-label="Property photos" onPointerEnter={e=>{if(e.pointerType==='mouse')setHovered(true)}} onPointerLeave={e=>{if(e.pointerType==='mouse')setHovered(false)}} onFocusCapture={e=>{if(e.target.matches(':focus-visible'))setHovered(true)}} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHovered(false)}}>
  <div className="gallery-main"><button type="button" className="gallery-open" {...swipe} onClick={e=>{if(suppressClick.current&&e.detail>0){e.preventDefault();suppressClick.current=false;return}suppressClick.current=false;setOpen(true)}} aria-label={`Open photo ${current+1} of ${photos.length}`}><img draggable={false} src={photos[current]} alt={`${property.title} — photo ${current+1}`} decoding="async"/><span className="gallery-expand"><Expand size={16}/> View photos</span></button>{photos.length>1&&controls}<span className="gallery-counter">{current+1} / {photos.length}</span>{photos.length>1&&<button type="button" className="gallery-play" onClick={()=>setPaused(v=>!v)} aria-label={paused?'Play slideshow':'Pause slideshow'}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}</div>
  {photos.length>1&&<div className="gallery-thumbnails">{photos.map((src,i)=><button type="button" key={src} aria-label={`Show photo ${i+1}`} aria-pressed={current===i} onClick={()=>setIndex(i)}><img src={src} alt="" loading="lazy"/></button>)}</div>}
  {open&&<Modal title={property.title} subtitle={`Photo ${current+1} of ${photos.length}${photos.length>1?' · Swipe to browse':''}`} wide onClose={close}><div className="photo-viewer"><div className="photo-canvas" {...swipe}><img draggable={false} src={photos[current]} alt={`${property.title} — photo ${current+1}`}/></div>{photos.length>1&&controls}</div></Modal>}
 </section>;
}
