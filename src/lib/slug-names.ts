export const SLUG_SUFFIXES=['pro','prime','plus','homes','realty','group','estate','living','hub','nest','select','partners','studio','urban','local','team'] as const;
export const RESERVED_SLUGS=new Set(['admin','app','api','auth','login','logout','signup','register','settings','account','support','privacy','terms','www']);
export function slugBase(value:string){return value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,54).replace(/-+$/,'')}
export function emailSlugBase(email:string){const base=slugBase(email.split('@')[0]);return base.length>=2?base:'broker'}
export function companySlugBase(name:string){const base=slugBase(name);return base.length>=2&&base!=='my-agency'?base:null}
export function slugCandidate(base:string,attempt:number){
 if(attempt===0)return base;
 const word=SLUG_SUFFIXES[(attempt-1)%SLUG_SUFFIXES.length],round=Math.floor((attempt-1)/SLUG_SUFFIXES.length);
 return `${base}-${word}${round?'-'+(round+1):''}`;
}
