import { spawn } from 'node:child_process';
import {developerPages} from '../src/developer-pages.js';
import { setTimeout as delay } from 'node:timers/promises';

const port = Number(process.env.QRV_TEST_PORT || 39091);
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ['server.js'], {
  env: {
    ...process.env,
    NODE_ENV: 'production',
    QRV_TRUSTED_PROXY_CIDRS: '127.0.0.1',
    QRV_ADMIN_READONLY_ENABLED: 'false',
    QRV_CUSTOMER_PORTAL_ENABLED: 'false',
    SESSION_SECRET: 'local-regression-test-secret-not-for-production',
    ISSUER_ACCESS_CODE: 'local-regression-test-code',
    QRV_PLATFORM_API_KEY: 'local-regression-test-api-key',
    QRV_PLATFORM_ISSUER_ID: 'test-issuer',
    QRV_PLATFORM_ISSUER_NAME: 'Test Issuer',
    PORT: String(port),
    QRV_PLATFORM_ORIGIN: base,
    QRV_API_BASE_URL: 'http://127.0.0.1:9/api/v1'
  },
  stdio: ['ignore', 'pipe', 'pipe']
});

let stdout = '';
let stderr = '';
child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

async function waitForServer() {
  for (let i = 0; i < 50; i += 1) {
    if (child.exitCode !== null) throw new Error(`Server exited early (${child.exitCode}).\n${stdout}\n${stderr}`);
    try {
      const response = await fetch(`${base}/healthz`);
      if (response.ok) return;
    } catch {}
    await delay(100);
  }
  throw new Error(`Server did not become ready.\n${stdout}\n${stderr}`);
}

async function assertHtml(path, expected, forbidden = null) {
  const response = await fetch(`${base}${path}`, { headers: { accept: 'text/html' }, redirect: 'manual' });
  const body = await response.text();
  if (!body.includes(expected)) throw new Error(`${path} missing expected marker: ${expected}`);
  if (forbidden && body.includes(forbidden)) throw new Error(`${path} unexpectedly contained marker: ${forbidden}`);
  return response;
}

async function assertJson(path) {
  const response = await fetch(`${base}${path}`, { headers: { accept: 'application/json' }, redirect: 'manual' });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) throw new Error(`${path} must remain JSON, got ${contentType}`);
  await response.json();
  return response;
}

try {
  await waitForServer();

  await assertHtml('/', 'id="root"', 'Verify a QR-V record');
  const wallet=await assertHtml('/wallet','id="root"');
  if(wallet.status!==200||wallet.headers.get('cache-control')!=='no-store'||!wallet.headers.get('x-robots-tag')?.includes('noindex'))throw new Error('Wallet route must be private-cache protected');
  for(const path of ['/pricing','/store','/billing']){
    const commercial=await assertHtml(path,'Checkout is currently unavailable','id="root"');
    if(commercial.status!==503||commercial.headers.get('cache-control')!=='no-store')throw new Error('Billing route must fail closed when provider catalog is unavailable');
  }
  await assertHtml('/protocol', '<h1>QRVP-1 protocol — implementation notes</h1>', 'id="root"');
  await assertHtml('/products/certificate-verification', '<h1>Certificate verification</h1>', 'id="root"');
  await assertHtml('/solutions/education', '<h1>Education and training</h1>', 'id="root"');
  await assertHtml('/docs/overview/what-is-qr-v', '<h1>What is QR-V?</h1>', 'id="root"');
  await assertHtml('/issuer/onboarding', '<h1>Get started as an issuer</h1>', 'id="root"');
  await assertHtml('/support', '<h1>QR-V support center</h1>', 'id="root"');
  await assertHtml('/legal', '<h1>Legal information</h1>', 'id="root"');
  for (const [legacy,target] of Object.entries({'/contact':'/support','/terms':'/legal/terms','/privacy':'/legal/privacy','/explorer':'/registry'})) {
    for (const method of ['GET','HEAD']) {
      const response=await fetch(base+legacy,{method,redirect:'manual'});
      if(response.status!==308||response.headers.get('location')!==target)throw new Error('Legacy marketing redirect failed: '+method+' '+legacy);
    }
  }
  for(const [route,title] of [['/legal/terms','Terms of Service'],['/legal/privacy','Privacy Policy']]){
    const response=await assertHtml(route,title+' — publication pending','id="root"');
    if(response.status!==503||response.headers.get('cache-control')!=='no-store'||!response.headers.get('x-robots-tag')?.includes('noindex'))throw new Error('Unapproved legal policy must fail closed: '+route);
  }
  for(const route of ["/products/certificate-verification","/products/document-verification","/products/identity-verification","/products/membership-verification","/products/product-authentication","/products/asset-registration","/products/property-records","/products/financial-records","/products/verified-contact-card","/products/api","/products/enterprise","/products/white-label","/solutions/education","/solutions/government","/solutions/business","/solutions/identity","/solutions/membership","/solutions/certificates","/solutions/documents","/solutions/products","/solutions/property","/solutions/financial-records","/solutions/assets","/solutions/agents","/products","/solutions"]) {
    const response=await assertHtml(route,'<h1>','id="root"');
    if(response.status!==200)throw new Error('Editorial route not available: '+route);
  }
  for(const [route,definition] of Object.entries(developerPages)){
    const response=await assertHtml(route,'<title>'+definition.title.replaceAll('&','&amp;').replaceAll("'","&#039;")+'</title>','id="root"');
    if(response.status!==200)throw new Error('Developer route failed: '+route);
  }
  await assertHtml('/developers/quickstart','<pre style=','id="root"');
  await assertHtml('/developers/verification','AbortSignal.timeout(10000)','id="root"');
  // Confirm MIME and content at the real Express endpoints, not a SPA fallback.
  const robots=await fetch(base+'/robots.txt');
  if(robots.status!==200||!robots.headers.get('content-type')?.startsWith('text/plain')||!(await robots.text()).includes('Sitemap: https://qrv.network/sitemap.xml'))throw new Error('Canonical robots.txt route invalid');
  const manifest=await fetch(base+'/site.webmanifest');
  if(manifest.status!==200||!manifest.headers.get('content-type')?.startsWith('application/manifest+json')||(await manifest.json()).start_url!=='/')throw new Error('Canonical web manifest route invalid');
  const sitemap=await fetch(base+'/sitemap.xml');
  const xml=await sitemap.text();
  if(sitemap.status!==200||!sitemap.headers.get('content-type')?.includes('xml')||!xml.includes('https://qrv.network/products/certificate-verification')||xml.includes('https://qrv.network/verify/scan')||xml.includes('https://qrv.network/issuer/dashboard'))throw new Error('Sitemap must advertise only implemented public surfaces');
  for(const route of ['/contact','/terms','/privacy','/explorer','/legal/terms','/legal/privacy']){
    if(xml.includes('https://qrv.network'+route+'</loc>')||xml.includes(base+route+'</loc>'))throw new Error('Noncanonical or unapproved route in sitemap: '+route);
  }
  const unfinished=await assertHtml('/verify/scan','Capability not available','id="root"');
  if(unfinished.status!==501)throw new Error('Unimplemented route must not become a successful verification or homepage');
  const unknown=await assertHtml('/unrecognized-route-example','Page not found','id="root"');
  if(unknown.status!==404)throw new Error('Unknown page must return 404');

  await assertHtml('/verify', 'Verify a QR-V record', 'id="root"');
  await assertHtml('/registry', 'Public Registry Lookup', 'id="root"');
  await assertHtml('/issuer', 'QR-V Issuer Portal', 'id="root"');

  const deniedLogin = await fetch(base+'/issuer/login',{method:'POST',headers:{origin:'https://untrusted.example'},body:new URLSearchParams({accessCode:'local-regression-test-code'}),redirect:'manual'});
  if(deniedLogin.status!==403)throw new Error('Cross-origin issuer login must be denied');
  const login = await fetch(base+'/issuer/login',{method:'POST',headers:{origin:base},body:new URLSearchParams({accessCode:'local-regression-test-code'}),redirect:'manual'});
  if(login.status!==303)throw new Error('Configured issuer login failed');
  const cookie=login.headers.get('set-cookie')?.split(';')[0];
  if(!cookie)throw new Error('Issuer session cookie missing');
  const form=await fetch(base+'/issuer/records/new',{headers:{cookie},redirect:'manual'});
  const html=await form.text();
  const token=html.match(/name="_csrf" value="([^"]+)"/)?.[1];
  if(form.status!==200||!token||form.headers.get('cache-control')!=='no-store')throw new Error('Protected issuer form unavailable');
  const post=async(body,origin=base)=>fetch(base+'/issuer/records',{method:'POST',headers:{cookie,origin},body:new URLSearchParams(body),redirect:'manual'});
  if((await post({recordType:'certificate'})).status!==403)throw new Error('Missing issuer CSRF token accepted');
  if((await post({_csrf:token,recordType:'certificate'},'https://untrusted.example')).status!==403)throw new Error('Cross-origin issuer mutation accepted');
  if((await post({_csrf:token,recordType:'certificate'})).status!==422)throw new Error('Incomplete certificate accepted');
  if((await post({_csrf:token,recordType:'certificate',owner:'Test',title:'Test',expirationDate:'2026-02-30'})).status!==422)throw new Error('Invalid calendar date accepted');
  const portalPath=base+'/issuer/billing/portal';
  const anonymousPortal=await fetch(portalPath,{method:'POST',redirect:'manual'});
  if(anonymousPortal.status!==303||anonymousPortal.headers.get('location')!=='/issuer')throw new Error('Anonymous portal request must require issuer authentication');
  const portalPost=(data,origin=base)=>fetch(portalPath,{method:'POST',headers:{cookie,origin},body:new URLSearchParams(data),redirect:'manual'});
  if((await portalPost({})).status!==403)throw new Error('Missing portal CSRF token accepted');
  if((await portalPost({_csrf:token},'https://untrusted.example')).status!==403)throw new Error('Cross-origin portal request accepted');
  const disabledPortal=await portalPost({_csrf:token});
  if(disabledPortal.status!==503||disabledPortal.headers.get('cache-control')!=='no-store')throw new Error('Disabled portal must fail closed');
  const manage=await fetch(base+'/issuer/billing/manage',{headers:{cookie},redirect:'manual'});
  if(manage.status!==503)throw new Error('Disabled portal management page must fail closed');
  const directPortal=await fetch(base+'/api/v1/billing/portal/session',{method:'POST',headers:{'content-type':'application/json'},body:'{}',redirect:'manual'});
  if(directPortal.status!==404)throw new Error('Public platform proxy must block direct portal creation');
  const records=await fetch(base+'/issuer/records',{headers:{cookie},redirect:'manual'});
  if(records.status!==503)throw new Error('Unavailable issuer records must fail visibly');

  for (const path of ['/admin', '/admin/dashboard']) {
    const admin = await assertHtml(path, 'Administration unavailable', 'id="root"');
    if (admin.status !== 503 || admin.headers.get('cache-control') !== 'no-store') {
      throw new Error(path + ' must fail closed without caching');
    }
  }
  const readiness = await assertJson('/readyz');
  if (readiness.status !== 503) throw new Error('Unavailable upstream must not be ready');

  const adminApi = await assertJson('/api/v1/admin/summary');
  if (adminApi.status !== 404) throw new Error('Private administrative API must not be proxied publicly');

  for(const path of ['/api/v1/billing/operator/summary','/api/v1/billing/entitlement','/api/v1/billing/webhook']){
    const privateBilling=await assertJson(path);
    if(privateBilling.status!==404)throw new Error('Private billing API must not be exposed through platform proxy');
  }
  await assertJson('/healthz');
  await assertJson('/version');

  const apiCompat = await fetch(`${base}/api/v1/status`, { headers: { accept: 'application/json' }, redirect: 'manual' });
  const apiCompatType = apiCompat.headers.get('content-type') || '';
  if (apiCompatType.includes('text/html')) throw new Error('/api/v1/* was intercepted by SPA fallback.');

  const directQrvid = await fetch(`${base}/QRV-TEST-CERT-000001`, { redirect: 'manual' });
  if (directQrvid.status !== 308 || directQrvid.headers.get('location') !== '/verify/QRV-TEST-CERT-000001') {
    throw new Error('Direct QRVID compatibility redirect was intercepted by SPA fallback.');
  }

  const legacyVerify = await fetch(`${base}/`, {
    headers: { 'x-forwarded-host': 'verify.qrv.network', accept: 'text/html' },
    redirect: 'manual'
  });
  if (legacyVerify.status !== 308 || legacyVerify.headers.get('location') !== `${base}/verify`) {
    throw new Error('verify.qrv.network must redirect before SPA fallback.');
  }

  const legacyIssuer = await fetch(`${base}/dashboard`, {
    headers: { 'x-forwarded-host': 'issuer.qrv.network', accept: 'text/html' },
    redirect: 'manual'
  });
  if (legacyIssuer.status !== 308 || legacyIssuer.headers.get('location') !== `${base}/issuer/dashboard`) {
    throw new Error('issuer.qrv.network must redirect before SPA fallback.');
  }

  // One successful login has already consumed one of ten attempts.
  for(let attempt=0;attempt<10;attempt++){
    const denied=await fetch(base+'/issuer/login',{method:'POST',headers:{origin:base},body:new URLSearchParams({accessCode:'incorrect'}),redirect:'manual'});
    if(denied.status!==(attempt===9?429:401))throw new Error('Issuer login quota not enforced');
  }
  // One same-origin, CSRF-valid disabled-portal attempt has already been counted.
  for(let attempt=0;attempt<5;attempt++){
    const denied=await portalPost({_csrf:token});
    if(denied.status!==(attempt===4?429:503))throw new Error('Billing portal quota not enforced');
  }
  console.log('QR-V Sites runtime convergence routing contract passed.');
} finally {
  child.kill('SIGTERM');
}
