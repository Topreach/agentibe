import test from 'node:test';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import {approvedUrl,isPublicAddress,createTransport} from '../backend/src/connections/transport.mjs';
import {checkOffer,loadFixture} from './conformance/contract-harness.mjs';

// Fixed seeds make CI failures reproducible; fast-check also reports a shrunk counterexample.
const options={numRuns:1000,seed:20261231};
const octet=fc.integer({min:0,max:255});
test('generated supplier destinations never allow private IPv4 ranges',()=>{
 fc.assert(fc.property(octet,octet,octet,(a,b,c)=>{
  for(const ip of [`10.${a}.${b}.${c}`,`127.${a}.${b}.${c}`,`192.168.${b}.${c}`,`169.254.${b}.${c}`]){
   assert.equal(isPublicAddress(ip),false);assert.throws(()=>approvedUrl('https://'+ip));
  }
 }),options);
});
test('generated supplier credentials and fragments cannot enter endpoint configuration',()=>{
 fc.assert(fc.property(fc.string({minLength:1,maxLength:100}),value=>{
  const encoded=encodeURIComponent(value);
  assert.throws(()=>approvedUrl(`https://user:${encoded}@supplier.example.com/search`));
  assert.throws(()=>approvedUrl(`https://supplier.example.com/search#${encoded}`));
 }),options);
});
test('generated mixed public/private DNS answers are rejected before network access',async()=>{
 await fc.assert(fc.asyncProperty(octet,octet,async(a,b)=>{
  let opened=false;
  const send=createTransport({origin:'https://supplier.example.com',resolve:async()=>[
   {address:'8.8.8.8',family:4},{address:`10.1.${a}.${b}`,family:4}
  ],requestImpl:()=>{opened=true;throw Error('Unexpected network access');}});
  await assert.rejects(send('https://supplier.example.com/search'),{code:'blocked_endpoint'});
  assert.equal(opened,false);
 }),{...options,numRuns:250});
});
test('generated foreign origins cannot receive a saved supplier request',async()=>{
 await fc.assert(fc.asyncProperty(fc.integer({min:1,max:999999}),async n=>{
  let resolved=false;
  const send=createTransport({origin:'https://supplier.example.com',resolve:async()=>{resolved=true;return [];}});
  await assert.rejects(send(`https://other-${n}.example.com/search`),{code:'blocked_endpoint'});
  assert.equal(resolved,false);
 }),{...options,numRuns:250});
});
test('generated catalogue prices survive normalization without mutating supplier evidence',()=>{
 fc.assert(fc.property(fc.integer({min:0,max:100000000}),minor=>{
  const offer=loadFixture('fixtures/offers/product-fixed.json');
  offer.pricing.amount=`${Math.floor(minor/100)}.${String(minor%100).padStart(2,'0')}`;
  const before=structuredClone(offer),listing=checkOffer(offer);
  assert.equal(Math.round(listing.price.amount*100),minor);
  assert.equal(listing.supplier.country,'BH');
  assert.deepEqual(offer,before);
 }),options);
});
test('generated quotation descriptions never become a fabricated zero price',()=>{
 fc.assert(fc.property(fc.string({maxLength:500}),description=>{
  const offer=loadFixture('fixtures/offers/service-quote.json');offer.description=description;
  const listing=checkOffer(offer);
  assert.equal(listing.price.amount,null);
  assert.equal(listing.service.availability.status,'request_required');
 }),options);
});
