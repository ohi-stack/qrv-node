import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { readFileSync } from 'node:fs';

// Verify exact original variants and supplied artwork are served by the canonical public node.
const assets = {
  '/brand/qrv-logo-on-light.png': '393d4acd7d391b380e02716bac508bec1d282795aa2cffd18af6d2d490f8ab9c',
  '/brand/qrv-logo-on-dark.png': 'c7b1794838a70b955f09182966e7ef57a7564f25bd7ec6e888603846ab90c32a',
  '/brand/concept-developer-docs.jpg': '2f8511e996060f7dd147250de4b7a9ddcff4dbae4ee6575ff92daed31fa2cc86',
  '/brand/concept-sdk-integration.jpg': '3b22534337bd8486baece0258e055fa333508b4054928cc42c934223c98e8bc7',
  '/brand/concept-sdk-build.jpg': 'dad50b1cc676e6daa3e948adf260b4ae9d5817753b0fd5fc55c92c788dcbca93',
  '/brand/concept-asset-registration.jpg': 'e9f065e0960ba023252cc2167673d2fd8a478c2b2d93cea96447da9699c45daa',
};
const port=39172, base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['server.js'],{env:{...process.env,NODE_ENV:'production',PORT:String(port),QRV_API_BASE_URL:'http://127.0.0.1:9/api/v1',QRV_PLATFORM_ORIGIN:base},stdio:'pipe'});
let stderr='';child.stderr.on('data',chunk=>stderr+=chunk);
async function wait(){for(let i=0;i<50;i++){if(child.exitCode!==null)throw Error(stderr);try{if((await fetch(base+'/healthz')).ok)return}catch{}await delay(100)}throw Error('Server not ready: '+stderr)}
let count=0;
async function html(path,markers,status=200){const reply=await fetch(base+path);assert.equal(reply.status,status,path); const body=await reply.text();for(const marker of markers)assert.ok(body.includes(marker),`${path} missing ${marker}`);count++;return body;}
try {
 await wait();
 const app=readFileSync('src/web/App.jsx','utf8');assert.match(app,/\/brand\/qrv-logo-on-light\.png/);assert.match(app,/\/brand\/qrv-logo-on-dark\.png/);assert.match(app,/href="\/developers\/sdks"/);assert.match(app,/href="\/products\/asset-registration"/);assert.doesNotMatch(app,/<StatusPill>TLS 1\.3<\/StatusPill>/);assert.match(app,/<StatusPill>Fail-closed verification<\/StatusPill>/);count++;
 for(const [path,expected] of Object.entries(assets)){const reply=await fetch(base+path);assert.equal(reply.status,200,path);assert.match(reply.headers.get('content-type')??'',/^image\//);assert.equal(createHash('sha256').update(Buffer.from(await reply.arrayBuffer())).digest('hex'),expected,path);count++;}
 const docs=await html('/docs',['<h1>QR-V documentation</h1>','QR-V Developer Documentation','docs-search','Quick Access','Protocol Flow','Why QR-V for Developers','/developers/quickstart','/api-reference','/docs/protocol','/docs/registry','/brand/concept-developer-docs.jpg','Design concept','/brand/qrv-logo-on-dark.png']);
 assert.match(docs,/action="\/docs" method="get"/);count++;
 const filtering=await html('/docs?q=signature',['Signature validation status','/docs/protocol/signatures']);assert.ok(!filtering.includes('data-doc-result="/developers/webhooks"'));count++;
 await html('/docs?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E',['No matching documents','&lt;script&gt;alert(1)&lt;/script&gt;']);
 await html('/developers',['<h1>Developer center</h1>','/developers/sdks','/developers/quickstart','/brand/qrv-logo-on-dark.png','Build applications with QR-V']);
 await html('/developers/sdks',['<h1>Integration examples (not published SDKs)</h1>','No official npm package or SDK release is asserted','GraphQL','Python','Planned','/brand/concept-sdk-integration.jpg','/brand/concept-sdk-build.jpg','/developers/sdks/javascript','/developers/sdks/typescript','/developers/sdks/node','/developers/sdks/rest']);
 await html('/products/asset-registration',['<h1>Asset registration</h1>','QR-V Asset Registration Record','/brand/concept-asset-registration.jpg','$20.00 shown in the artwork is illustrative','not a purchasable offer','Registration does not establish ownership','/issuer/onboarding','/pricing']);
 await html('/store',['Checkout is currently unavailable','No price or payment link is asserted.'],503);
 await html('/verify',['Verify a QR-V record']);
 const ready=await fetch(base+'/readyz');assert.equal(ready.status,503);assert.equal((await ready.json()).ready,false);count++;
 console.log(`QR-V branding and canonical route checks passed (${count} checks).`);
}finally{child.kill('SIGTERM')}
