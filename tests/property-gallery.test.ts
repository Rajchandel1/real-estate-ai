import test from 'node:test';
import assert from 'node:assert/strict';
import {propertyImages} from '../src/lib/property-images';
import {propertySchema} from '../src/lib/validation';
import {seedWorkspace} from '../src/lib/seed';
import {renderUI} from './helpers/render-ui';
test('gallery supports legacy covers, five photos, and rejects oversized or unsafe galleries',()=>{
 const p=seedWorkspace().properties[0],urls=Array.from({length:5},(_,i)=>`https://example.com/${i}.jpg`);
 assert.deepEqual(propertyImages({...p,image:urls[0]}),[urls[0]]);
 assert.deepEqual(propertyImages({...p,image:urls[0],images:urls}),urls);
 assert.equal(propertySchema.safeParse({...p,image:urls[0],images:urls}).success,true);
 assert.equal(propertySchema.safeParse({...p,images:[...urls,'https://example.com/6.jpg']}).success,false);
 assert.equal(propertySchema.safeParse({...p,images:['javascript:alert(1)']}).success,false);
});
test('detail page has one gallery, clear contact actions and no duplicate listing photo section',()=>{
 const w=structuredClone(seedWorkspace());w.properties[0].image='https://example.com/0.jpg';w.properties[0].images=Array.from({length:5},(_,i)=>`https://example.com/${i}.jpg`);
 const html=renderUI('src/components/public-property.tsx','PublicProperty',{propertyId:'p1'},w);
 for(const label of ['Property photos','Show photo 5','Pause slideshow','Open photo 1 of 5','Enquire about this property','Request a site visit'])assert.ok(html.includes(label),label);
 assert.equal(html.includes('Listing photo'),false);
});
