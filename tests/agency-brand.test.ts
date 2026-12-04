import test from 'node:test';
import assert from 'node:assert/strict';
import {brokerSchema} from '../src/lib/validation';
import {seedWorkspace} from '../src/lib/seed';
import {renderUI} from './helpers/render-ui';
test('company logos appear in buyer headers, settings preview and branded loading UI',()=>{
 const w=structuredClone(seedWorkspace());w.broker.logo='https://example.com/company-logo.png';
 assert.equal(brokerSchema.safeParse(w.broker).success,true);assert.equal(brokerSchema.safeParse({...w.broker,logo:'javascript:alert(1)'}).success,false);
 for(const [file,name,props] of [['src/components/storefront.tsx','Storefront',{}],['src/components/public-property.tsx','PublicProperty',{propertyId:'p1'}],['src/components/brand-settings.tsx','BrandSettings',{openBackup(){},exportBackup(){}}],['src/components/agency-brand.tsx','AgencyLoader',{brand:w.broker}]] as const){const html=renderUI(file,name,props,w);assert.ok(html.includes('src="https://example.com/company-logo.png"'),name)}
 const settings=renderUI('src/components/brand-settings.tsx','BrandSettings',{openBackup(){},exportBackup(){}},w);assert.ok(settings.includes('Company logo'));assert.ok(settings.includes('Replace logo'));assert.ok(settings.includes('Remove logo'));
});
test('agencies without a logo keep their initials and branded loading label',()=>{
 const w=seedWorkspace(),html=renderUI('src/components/agency-brand.tsx','AgencyLoader',{brand:w.broker},w);assert.ok(html.includes('SH'));assert.ok(html.includes('Sharma Realty'));assert.ok(html.includes('Loading properties'));assert.ok(!html.includes('agency-logo-image'));
});
