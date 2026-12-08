import assert from 'node:assert/strict';
import {developerPages,verificationExample} from '../src/developer-pages.js';
// Execute the exact read-only JavaScript sample displayed in the documentation.
const {verifyRecord}=await import('data:text/javascript;base64,'+Buffer.from(verificationExample).toString('base64'));
const id='QRV-TEST-CERT-000001';
const body={qrvid:id,state:'VERIFIED',status:'VERIFIED',verified:true,ok:true};
const reply=(status,data,contentType='application/json')=>async(url,options)=>{
  assert.equal(url,'https://api.qrv.network/api/v1/verify/'+id);
  assert.equal(options.redirect,'error');
  assert.equal(options.cache,'no-store');
  return new Response(JSON.stringify(data),{status,headers:{'content-type':contentType}});
};
assert.equal((await verifyRecord(id,reply(200,body))).state,'VERIFIED');
for(const state of ['REVOKED','EXPIRED'])assert.equal((await verifyRecord(id,reply(200,{...body,state,status:state,verified:false,ok:false}))).state,state);
assert.equal((await verifyRecord(id,reply(404,{qrvid:id,state:'NOT_FOUND',ok:false}))).state,'NOT_FOUND');
for(const [status,data] of [[429,body],[500,body],[503,body],[200,{...body,qrvid:'QRV-OTHER'}],[200,{...body,ok:false}],[404,{...body,state:'NOT_FOUND'}]])assert.equal((await verifyRecord(id,reply(status,data))).state,'UNAVAILABLE');
assert.equal((await verifyRecord(id,reply(200,body,'text/html'))).state,'UNAVAILABLE');
assert.equal((await verifyRecord(id,async()=>{throw new Error('offline')})).state,'UNAVAILABLE');
assert.equal((await verifyRecord('invalid',async()=>{throw new Error('must not request')})).state,'UNAVAILABLE');
assert.equal(developerPages['/developers/sdks/javascript'].example,verificationExample);
assert.ok(developerPages['/developers/sdks/typescript'].example.includes('Promise<Result>'));
console.log('Developer sample fail-closed verification checks passed');
