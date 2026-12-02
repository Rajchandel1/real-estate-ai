import type {Property} from './types';
/** Keep old single-photo listings and new galleries compatible. */
export function propertyImages(p:Pick<Property,'image'|'images'>){
 return [...new Set([p.image,...(p.images||[])].filter(Boolean))].slice(0,5);
}
