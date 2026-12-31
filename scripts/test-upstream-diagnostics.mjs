import {strict as assert} from 'node:assert';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const listen=s=>new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',()=>resolve(s.address().port));});
let mode='blocked',child,logs='';
const upstream=createServer((req,res)=>{
 if(mode==='blocked'){res.writeHead(403,{'content-type':'text/html'});return res.end('<html>PRIVATE_BODY_MARKER</html>');}
 if(mode==='badjson'){res.writeHead(200,{'content-type':'application/json'});return res.end('PRIVATE_BODY_MARKER');}
 if(mode==='notready'){res.writeHead(503,{'content-type':'application/json'});return res.end(JSON.stringify({ready:false,private:'PRIVATE_BODY_MARKER'}));}
 res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ready:true}));
});
try{
 const port=await listen(upstream);const probe=createServer();const targetPort=await listen(probe);await new Promise(r=>probe.close(r));
 child=spawn(process.execPath,['server.js'],{env:{...process.env,NODE_ENV:'test',PORT:String(targetPort),QRV_API_BASE_URL:'http://127.0.0.1:'+port+'/api/v1'},stdio:'pipe'});
 child.stderr.on('data',b=>{logs+=b.toString();});
 const base='http://127.0.0.1:'+targetPort;let healthy=false;for(let i=0;i<60;i++){try{if((await fetch(base+'/healthz')).ok){healthy=true;break;}}catch{}await delay(100);}
 assert.ok(healthy,'platform started');
 for(const state of ['blocked','blocked','badjson','notready','good']){
   mode=state;const result=await fetch(base+'/readyz');const body=await result.json();
   assert.equal(result.status,state==='good'?200:503);assert.equal(body.ready,state==='good');
   assert.ok(!JSON.stringify(body).includes('PRIVATE_BODY_MARKER'));
 }
 await new Promise(r=>upstream.close(r));upstream.closeAllConnections();
 const offline=await fetch(base+'/readyz');assert.equal(offline.status,503);assert.equal((await offline.json()).ready,false);
 await delay(100);
 assert.match(logs,/"code":"UPSTREAM_TRANSPORT"/);
 assert.equal((logs.match(/"code":"UPSTREAM_NON_JSON"/g)||[]).length,1,'HTML 403 diagnostic is rate-limited');
 assert.match(logs,/"status":403/);assert.match(logs,/"contentType":"html"/);
 assert.match(logs,/"code":"UPSTREAM_INVALID_JSON"/);assert.match(logs,/"code":"UPSTREAM_NOT_READY"/);
 assert.doesNotMatch(logs,/PRIVATE_BODY_MARKER|http:\/\/127\.0\.0\.1/);
 console.log('Upstream status, content type, throttling, JSON parsing, and privacy pass.');
}finally{if(child&&child.exitCode===null){child.kill('SIGTERM');await Promise.race([once(child,'exit'),delay(1000)]);}if(upstream.listening)await new Promise(r=>upstream.close(r));}
