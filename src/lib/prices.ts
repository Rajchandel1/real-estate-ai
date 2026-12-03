export type PriceUnit='rupees'|'lakh'|'crore';
export const priceMultipliers:Record<PriceUnit,number>={rupees:1,lakh:100000,crore:10000000};
export function formatRupees(value:number){
 const [whole,fraction]=shiftDecimal(Math.abs(value),0).split('.');
 const tail=whole.slice(-3),head=whole.slice(0,-3).replace(/\B(?=(\d{2})+(?!\d))/g,',');
 return (value<0?'-':'')+'₹'+(head?head+',':'')+tail+(fraction?'.'+fraction:'');
}
/** Shift decimal digits rather than multiplying binary floats or rounding user amounts. */
function shiftDecimal(value:number|string,places:number){
 const match=String(value).match(/^(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);if(!match)return String(value);
 const digits=match[1]+(match[2]||''),point=match[1].length+Number(match[3]||0)+places;
 const raw=point<=0?'0.'+'0'.repeat(-point)+digits:point>=digits.length?digits+'0'.repeat(point-digits.length):digits.slice(0,point)+'.'+digits.slice(point);
 const [whole,fraction='']=raw.split('.'),tail=fraction.replace(/0+$/,'');return (whole.replace(/^0+(?=\d)/,'')||'0')+(tail?'.'+tail:'');
}
export function moneyInputNumber(input:string):number|null{const raw=input.replace(/[₹,\s]/g,'');if(!/^\d+(?:\.\d*)?$/.test(raw))return null;const value=Number(raw);return Number.isFinite(value)&&value>=0?value:null}
// Existing sale records are stored in lakh; rental records are rupees per month.
export const propertyPriceRupees=(p:{price:number;purpose:'sale'|'rent'})=>p.purpose==='sale'?Number(shiftDecimal(p.price,5)):p.price;
export const storedPriceFromRupees=(value:number,purpose:'sale'|'rent')=>purpose==='sale'?Number(shiftDecimal(value,-5)):value;
export const displayPropertyPrice=(property:{price:number;purpose:'sale'|'rent'})=>formatRupees(propertyPriceRupees(property))+(property.purpose==='rent'?' / month':'');
export function amountInRupees(input:string,unit:PriceUnit):number|null{
 const raw=input.replace(/[₹,\s]/g,'');if(!/^\d+(?:\.\d*)?$/.test(raw))return null;
 const amount=Number(shiftDecimal(raw,unit==='crore'?7:unit==='lakh'?5:0));return Number.isFinite(amount)&&amount>0?amount:null;
}
export function inputForPriceUnit(rupees:number,unit:PriceUnit){return shiftDecimal(rupees,unit==='crore'?-7:unit==='lakh'?-5:0)}
