import test from 'node:test';
import assert from 'node:assert/strict';
import {amountInRupees,inputForPriceUnit,propertyPriceRupees,storedPriceFromRupees,displayPropertyPrice} from '../src/lib/prices';
import {readPropertiesCSV,toCSV,parseCSV} from '../src/lib/csv';
import {seedWorkspace} from '../src/lib/seed';
test('1000 rupees remains 1000 rupees through sale storage and display',()=>{
 const rupees=amountInRupees('1000','rupees')!;assert.equal(rupees,1000);
 const price=storedPriceFromRupees(rupees,'sale');assert.equal(price,0.01);assert.equal(propertyPriceRupees({price,purpose:'sale'}),1000);assert.equal(displayPropertyPrice({price,purpose:'sale'}),'₹1,000');
});
test('explicit lakh and crore inputs convert to the same actual INR amount',()=>{
 assert.equal(amountInRupees('75','lakh'),7500000);assert.equal(amountInRupees('1.5','crore'),15000000);
 assert.equal(amountInRupees('₹75,00,000','rupees'),7500000);
 assert.equal(amountInRupees(inputForPriceUnit(1000,'crore'),'crore'),1000);
 assert.equal(amountInRupees(inputForPriceUnit(0.01,'crore'),'crore'),0.01);
});
test('editing existing prices preserves their value and rent is monthly rupees',()=>{
 assert.equal(inputForPriceUnit(propertyPriceRupees({price:75,purpose:'sale'}),'rupees'),'7500000');
 assert.equal(displayPropertyPrice({price:25000,purpose:'rent'}),'₹25,000 / month');
 for(const input of ['', '-1000','NaN','Infinity','1e3'])assert.equal(amountInRupees(input,'rupees'),null);
});
test('amounts retain decimal digits without rounding or binary multiplication drift',()=>{
 for(const amount of [1000,999.99,1000.125,0.01,0.001]){
  assert.equal(amountInRupees(String(amount),'rupees'),amount);
  assert.equal(propertyPriceRupees({price:storedPriceFromRupees(amount,'sale'),purpose:'sale'}),amount);
 }
 assert.equal(displayPropertyPrice({price:storedPriceFromRupees(1000.125,'sale'),purpose:'sale'}),'₹1,000.125');
});
test('CSV prices use entered rupees unless a different unit is explicitly supplied',()=>{
 const p=readPropertiesCSV('title,price,sqft,location\nTest home,1000,1200,Baner')[0];assert.equal(propertyPriceRupees(p as any),1000);
 const unit=readPropertiesCSV('title,price,price_unit,sqft,location\nTest home,75,lakh,1200,Baner')[0];assert.equal(propertyPriceRupees(unit as any),7500000);
 const property={...seedWorkspace().properties[0],price:storedPriceFromRupees(1000.125,'sale')};const csv=toCSV([property]);assert.equal(parseCSV(csv)[1][3],'1000.125');assert.equal(propertyPriceRupees(readPropertiesCSV(csv)[0] as any),1000.125);
});
