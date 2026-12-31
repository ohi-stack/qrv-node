import assert from 'node:assert/strict';
import express from 'express';
import rateLimit from 'express-rate-limit';
import {once} from 'node:events';
import {limiterOptions,createRateLimitReporter} from '../src/limiter-options.js';
import {trustedProxies} from '../src/trusted-proxies.js';

let time=0;const logs=[];
const reporter=createRateLimitReporter({now:()=>time,emit:event=>logs.push(event)});
assert.equal(reporter('global'),true);assert.equal(reporter('global'),false);
assert.equal(reporter('issuer-login'),true);assert.equal(reporter('untrusted arbitrary value'),false);
time=59999;assert.equal(reporter('global'),false);time=60000;assert.equal(reporter('global'),true);
assert.deepEqual(logs,[{event:'rate_limit_exceeded',policy:'global'},{event:'rate_limit_exceeded',policy:'issuer-login'},{event:'rate_limit_exceeded',policy:'global'}]);
assert.doesNotThrow(()=>createRateLimitReporter({emit:()=>{throw Error('synthetic logging failure')}})('billing-portal'));
assert.throws(()=>limiterOptions(5,'untrusted arbitrary value'));
assert.equal(Object.getPrototypeOf(limiterOptions(5)),null);
assert.equal(Object.getPrototypeOf(limiterOptions(5,'issuer-login')),null);
assert.throws(()=>limiterOptions(0));
assert.equal(trustedProxies({}),false);
assert.deepEqual(trustedProxies({QRV_TRUSTED_PROXY_CIDRS:'127.0.0.1,::1'}),['127.0.0.1','::1']);
assert.throws(()=>trustedProxies({QRV_TRUSTED_PROXY_CIDRS:'1'}));
const app=express();
app.set('trust proxy',false);
let defaultLimiter,explicitLimiter;
try{
  Object.defineProperty(Object.prototype,'max',{value:1000000000,configurable:true,writable:true});
  defaultLimiter=rateLimit({windowMs:60000});
  explicitLimiter=rateLimit(limiterOptions(5,'issuer-login'));
}finally{delete Object.prototype.max;}
app.get('/default',defaultLimiter,(_q,r)=>r.send('ok'));
app.get('/explicit',explicitLimiter,(_q,r)=>r.send('ok'));
const server=app.listen(0,'127.0.0.1');
await once(server,'listening');
try{
  const base='http://127.0.0.1:'+server.address().port;
  for(const route of ['/default','/explicit']){
    for(let i=0;i<7;i++){
      const response=await fetch(base+route);
      assert.equal(response.status,i<5?200:429,route+' limit mismatch');
      await response.text();
    }
  }
}finally{await new Promise(resolve=>server.close(resolve));}
console.log('Rate-limit prototype integrity and HTTP 429 regression passed');
