import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import express from 'express';
import rateLimit from 'express-rate-limit';
import {createPolicyLimiter, trustedProxy} from '../src/rate-limit-policy.js';

if (process.argv[2] !== 'child') {
  for (const mode of ['clean','inherited']) {
    const result = spawnSync(process.execPath,[process.argv[1],'child',mode],{encoding:'utf8',timeout:30000});
    assert.equal(result.status,0,result.stderr || String(result.error));
  }
  console.log('rate-limit regression passed');
} else {
  if (process.argv[3] === 'inherited') Object.defineProperty(Object.prototype,'max',{value:1000000000,configurable:true,writable:true});
  assert.equal(trustedProxy(''),false);
  assert.deepEqual(trustedProxy('127.0.0.1,::1'),['127.0.0.1','::1']);
  for (const bad of ['true','1','0.0.0.0/0','::/0','127.0.0.1,']) assert.throws(()=>trustedProxy(bad));
  assert.throws(()=>createPolicyLimiter(0,'global'));
  const app = express();
  app.set('trust proxy',false);
  app.get('/default',rateLimit({windowMs:60000}),(_req,res)=>res.sendStatus(200));
  app.get('/login',createPolicyLimiter(10,'issuer-login'),(_req,res)=>res.sendStatus(200));
  app.get('/billing',createPolicyLimiter(5,'billing-portal'),(_req,res)=>res.sendStatus(200));
  const server=app.listen(0,'127.0.0.1');
  try {
    await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
    const base='http://127.0.0.1:'+server.address().port;
    for (const [route,limit] of [['default',5],['login',10],['billing',5]]) {
      for(let i=0;i<limit+2;i++){
        const response=await fetch(base+'/'+route);
        assert.equal(response.status,i<limit?200:429,route+' request '+i);
        await response.arrayBuffer();
      }
    }
  } finally {
    delete Object.prototype.max;
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
}
