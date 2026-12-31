import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import {trustedProxies} from './src/trusted-proxies.js';
import {limiterOptions} from './src/limiter-options.js';
import {upstreamResponseError,reportReadinessFailure} from './src/upstream-diagnostics.js';
import crypto from 'crypto';
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { qrvApiService } from './src/services/qrvApiService.js';
import {editorialPages} from './src/editorial-pages.js';
import {developerPages} from './src/developer-pages.js';
import {brandedPresentation} from './src/brand-presentation.js';

const app=express();app.disable('x-powered-by');app.set('trust proxy',trustedProxies());app.use(helmet({contentSecurityPolicy:false}));app.use(express.json({limit:'1mb'}));app.use(express.urlencoded({extended:false,limit:'1mb'}));
const NODE_ENV=process.env.NODE_ENV||'development',PORT=Number(process.env.PORT||3000),VERSION=process.env.APP_VERSION||'1.3.0-rc.1',SERVICE='qrv-platform',APP_ORIGIN=(process.env.QRV_PLATFORM_ORIGIN||'https://qrv.network').replace(/\/$/,''),API_BASE_URL=(process.env.QRV_API_BASE_URL||'https://api.qrv.network/api/v1').replace(/\/$/,''),API_ORIGIN=API_BASE_URL.replace(/\/api\/v1$/,''),API_WRITE_KEY=process.env.QRV_PLATFORM_API_KEY||process.env.QRV_API_KEY||'',ISSUER_ID=process.env.QRV_PLATFORM_ISSUER_ID||'',ISSUER_NAME=process.env.QRV_PLATFORM_ISSUER_NAME||'',SESSION_SECRET=process.env.SESSION_SECRET||'',ISSUER_ACCESS_CODE=process.env.ISSUER_ACCESS_CODE||'',SESSION_COOKIE='qrv_issuer_session',SESSION_TTL_MS=Number(process.env.SESSION_TTL_MS||43200000),STARTED_AT=new Date().toISOString();
const __dirname=path.dirname(fileURLToPath(import.meta.url)),WEB_DIST=path.join(__dirname,'dist'),WEB_INDEX=path.join(WEB_DIST,'index.html');
const legacyHostRoutes={'verify.qrv.network':'/verify','issuer.qrv.network':'/issuer','registry.qrv.network':'/registry','explorer.qrv.network':'/explorer','docs.qrv.network':'/docs','developers.qrv.network':'/developers','status.qrv.network':'/status','store.qrv.network':'/store','wallet.qrv.network':'/wallet','admin.qrv.network':'/admin'};
app.use((req,res,next)=>{const host=String(req.hostname||'').toLowerCase();if(host==='www.qrv.network')return res.redirect(308,`${APP_ORIGIN}${req.originalUrl}`);const prefix=legacyHostRoutes[host];if(!prefix)return next();const suffix=req.originalUrl==='/'?'':req.originalUrl;return res.redirect(308,`${APP_ORIGIN}${prefix}${suffix}`);});
app.use(rateLimit(limiterOptions(240,'global')));
const SPA_EXCLUDED_PREFIXES=['/verify','/issuer','/registry','/api','/healthz','/health','/readyz','/version','/metrics','/qr','/robots.txt','/sitemap.xml','/site.webmanifest','/explorer','/status','/admin','/pricing','/store','/billing'];
const pathMatchesPrefix=(pathname,prefix)=>pathname===prefix||pathname.startsWith(`${prefix}/`);
const routeManifest=JSON.parse(fs.readFileSync(path.join(__dirname,'config/routes.manifest.json'),'utf8'));
const declaredStaticRoutes=new Set(Object.values(routeManifest.routeInventory).flat().filter(p=>!p.includes(':')&&!p.includes('*')));
function shouldServeSpa(req){if(!['GET','HEAD'].includes(req.method))return false;if(!req.accepts('html'))return false;const pathname=req.path;if(/^\/QRV-[A-Za-z0-9-]+$/.test(pathname))return false;if(SPA_EXCLUDED_PREFIXES.some(prefix=>pathMatchesPrefix(pathname,prefix)))return false;return (pathname==='/'||pathname==='/wallet'||pathname==='/wallet/')&&fs.existsSync(WEB_INDEX);}
if(NODE_ENV==='production'&&!fs.existsSync(WEB_INDEX))throw new Error('Compiled Sites frontend missing: run npm run build before npm start');
app.use(express.static(WEB_DIST,{index:false,fallthrough:true,maxAge:NODE_ENV==='production'?'1h':0,setHeaders(res,filePath){if(filePath.includes(`${path.sep}assets${path.sep}`))res.setHeader('Cache-Control','public, max-age=31536000, immutable');}}));
app.use((req,res,next)=>{if(/^\/wallet\/?$/.test(req.path))res.set('Cache-Control','no-store').set('X-Robots-Tag','noindex, nofollow');next();});
app.use((req,res,next)=>shouldServeSpa(req)?res.sendFile(WEB_INDEX):next());
const escapeHtml=(v='')=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
function parseCookies(req){const c={};for(const p of String(req.headers.cookie||'').split(';')){const[k,...r]=p.trim().split('=');if(k){try{c[k]=decodeURIComponent(r.join('='));}catch{return {};}}}return c;}
const sign=v=>SESSION_SECRET?crypto.createHmac('sha256',SESSION_SECRET).update(v).digest('base64url'):'';
function createSessionToken(){const p=Buffer.from(JSON.stringify({role:'issuer',issuerId:ISSUER_ID,nonce:crypto.randomBytes(24).toString('base64url'),exp:Date.now()+SESSION_TTL_MS})).toString('base64url');return`${p}.${sign(p)}`;}
function safeEqual(l,r){const a=Buffer.from(String(l||'')),b=Buffer.from(String(r||''));return a.length===b.length&&a.length>0&&crypto.timingSafeEqual(a,b);}
function validSession(req){if(!SESSION_SECRET)return false;const t=parseCookies(req)[SESSION_COOKIE];if(!t||!t.includes('.'))return false;const[p,s]=t.split('.');if(!safeEqual(s,sign(p)))return false;try{const d=JSON.parse(Buffer.from(p,'base64url').toString('utf8'));return d.role==='issuer'&&Boolean(ISSUER_ID)&&d.issuerId===ISSUER_ID&&Number(d.exp)>Date.now();}catch{return false;}}
const requireIssuer=(req,res,next)=>validSession(req)?next():res.redirect(303,'/issuer');
const issuerCsrf=req=>sign('issuer-csrf:'+String(parseCookies(req)[SESSION_COOKIE]||''));
const csrfField=req=>`<input type="hidden" name="_csrf" value="${escapeHtml(issuerCsrf(req))}">`;
function issuerFormOrigin(req,res,next){
  try{
    const origin=req.get('origin')||new URL(req.get('referer')||'invalid').origin;
    if(origin!==new URL(APP_ORIGIN).origin)return res.status(403).send('Cross-origin issuer request denied');
  }catch{return res.status(403).send('Issuer request origin required');}
  next();
}
const requireIssuerCsrf=(req,res,next)=>safeEqual(req.body?._csrf,issuerCsrf(req))?next():res.status(403).send('Invalid issuer form token');
app.use('/issuer',(_q,res,next)=>{res.set('Cache-Control','no-store').set('X-Robots-Tag','noindex, nofollow');next();});
async function api(path,options={}){const headers={accept:'application/json',...(options.headers||{})};if(options.write){if(!API_WRITE_KEY||!ISSUER_ID||!ISSUER_NAME)throw new Error('Issuer API key and issuer scope must both be configured');headers['x-api-key']=API_WRITE_KEY;headers['x-issuer-id']=ISSUER_ID;}if(options.body&&!headers['content-type'])headers['content-type']='application/json';const response=await fetch(`${API_BASE_URL}${path}`,{...options,signal:AbortSignal.timeout(10000),redirect:'manual',headers,body:options.body&&typeof options.body!=='string'?JSON.stringify(options.body):options.body});if(!String(response.headers.get('content-type')||'').includes('json'))throw new Error('Canonical API returned non-JSON or authentication redirect');const payload=await response.json();return{response,payload};}
async function apiRoot(path){const response=await fetch(`${API_ORIGIN}${path}`,{signal:AbortSignal.timeout(10000),redirect:'manual',headers:{accept:'application/json'}});if(!String(response.headers.get('content-type')||'').includes('json'))throw upstreamResponseError('UPSTREAM_NON_JSON',response);let payload;try{payload=await response.json();}catch{throw upstreamResponseError('UPSTREAM_INVALID_JSON',response);}return{response,payload};}
const nav=[['Products','/products'],['Solutions','/solutions'],['Protocol','/protocol'],['How It Works','/how-it-works'],['Verify','/verify'],['Registry','/registry'],['Use Cases','/use-cases'],['Developers','/developers'],['Docs','/docs'],['Pricing','/pricing'],['About','/about']];
const css=`:root{--bg:#030712;--panel:#081426;--line:rgba(96,165,250,.2);--text:#f5f9ff;--muted:#b7c7e2;--gold:#f2d06b}*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;background:linear-gradient(180deg,#06101e,#020617);color:var(--text);min-height:100vh}.wrap{max-width:1180px;margin:auto;padding:22px}.topbar{display:flex;justify-content:space-between;gap:16px;padding:14px;border:1px solid var(--line);border-radius:18px}.nav{display:flex;gap:8px;flex-wrap:wrap}.nav a,.brand{color:inherit;text-decoration:none;font-weight:800}.hero,.section{padding:64px 0 28px}.hero h1,.section h1{font-size:clamp(38px,6vw,70px);line-height:1.03}.lead,p,li{color:var(--muted);font-size:18px;line-height:1.6}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.card{border:1px solid var(--line);background:#081426;border-radius:20px;padding:22px}.actions{display:flex;gap:12px;flex-wrap:wrap;margin:24px 0}.btn,button{padding:12px 18px;border-radius:999px;border:0;background:var(--gold);color:#07111f;font-weight:900;text-decoration:none}.btn.alt{background:transparent;color:white;border:1px solid var(--line)}form.stack{display:grid;gap:12px}input,select,textarea{padding:13px;border-radius:12px;border:1px solid #36507d;background:#071426;color:white}.table{width:100%;border-collapse:collapse}.table td,.table th{padding:11px;border-bottom:1px solid var(--line);text-align:left}.mono{font-family:monospace;word-break:break-all}.status{font-weight:900}.VERIFIED{color:#86efac}.REVOKED,.NOT_FOUND,.UNAVAILABLE{color:#fca5a5}.EXPIRED{color:#fcd34d}.footer{margin-top:50px;padding:28px 0;border-top:1px solid var(--line)}@media(max-width:850px){.topbar{flex-direction:column}.grid{grid-template-columns:1fr}}`;
function shell(title,description,body){return`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><style>${css}</style><link rel="stylesheet" href="/brand/presentation.css"></head><body><div class="wrap"><header class="topbar"><a class="brand" href="/" aria-label="QR-V home"><img src="/brand/qrv-logo-on-dark.png" alt="QR-V Global Verification Network" width="1077" height="375"></a><nav class="nav">${nav.map(([l,h])=>`<a href="${h}">${l}</a>`).join('')}<a href="/issuer">Issuer</a><a href="/status">Status</a><a href="/support">Support</a><a href="/legal">Legal</a></nav></header>${body}<footer class="footer">QR-V™ Global Verification Network • QRVP-1 • QVS-1.0 • Platform ${VERSION}</footer></div></body></html>`;}
function page({eyebrow,title,lead,cards=[],actions=[],heroMedia='',cardHeading='',afterCards=''}){const branded=Boolean(heroMedia||cardHeading||afterCards);return shell(title,lead,`<main${branded?' class="qrv-branded-page"':''}><section class="hero${heroMedia?' qrv-branded-hero':''}"><div><strong>${escapeHtml(eyebrow)}</strong><h1>${escapeHtml(title)}</h1><p class="lead">${escapeHtml(lead)}</p><div class="actions">${actions.map(([l,h,a])=>`<a class="btn${a?' alt':''}" href="${escapeHtml(h)}">${escapeHtml(l)}</a>`).join('')}</div></div>${heroMedia}</section>${cardHeading?`<h2 class="qrv-card-heading">${escapeHtml(cardHeading)}</h2>`:''}<section class="grid${branded&&cards.length===4?' qrv-grid-4':''}">${cards.map(([h,t,u])=>`<article class="card"><h2>${escapeHtml(h)}</h2><p>${escapeHtml(t)}</p>${u?`<a href="${escapeHtml(u)}" aria-label="${escapeHtml(h)}">Open →</a>`:''}</article>`).join('')}</section>${afterCards}</main>`);}
const pages={
'/protocol':['Protocol','QRVP-1','Identifier, resolution, registry lookup, validation, lifecycle status and verification responses.'],
'/how-it-works':['Workflow','Issue → Scan → Verify','Issuers create canonical records; users scan QR-V links; the API returns deterministic lifecycle state.'],
'/use-cases':['Solutions','Verification for records that matter','Certificates, memberships, products, documents, assets and property records.'],
'/about':['Company','About QR-V','Verification infrastructure and protocol layer operated as a ONEGODIAN, LLC product.'],
'/standards':['Standard','QVS-1.0','Operational verification rules for deterministic registry-backed QR-V records.'],
'/security':['Security','Secure by default','The browser platform is separated from the API, datastore and privileged secrets.'],
'/developers':['Developers','Build on QR-V','Canonical API: https://api.qrv.network/api/v1.'],
'/pricing':['Commercial','Issuer pricing','Implementation and recurring issuer plans support certificate and enterprise verification workflows.'],
'/store':['Store','QR-V products and services','Commercial onboarding and implementation packages live on the canonical platform.'],
'/enterprise':['Enterprise','Institutional verification infrastructure','Issuer onboarding, imports, API integration, audit reporting and white-label deployments.'],
'/certificate-verification':['Certificates','Verified Certificates','The first commercial lifecycle: issue, verify, expire or revoke.'],
'/docs':['Documentation','QR-V documentation','Protocol, standard, architecture, verification, issuer and API documentation.'],
'/docs/overview':['Docs','System Overview','qrv.network is the public platform; api.qrv.network is the trusted backend.'],
'/docs/protocol':['Docs','QRVP-1','Canonical verification URLs use qrv.network/verify/{QRVID}.'],
'/docs/verification':['Docs','Verification','Current public states: VERIFIED, REVOKED, EXPIRED and NOT_FOUND.'],
'/docs/registry':['Docs','Registry','Canonical registry persistence remains private behind api.qrv.network.'],
'/docs/issuers':['Docs','Issuers','Issue and manage QR-V records through qrv.network/issuer.'],
'/docs/developers':['Docs','Developers','External systems integrate with api.qrv.network.'],
'/docs/api-reference':['Docs','API Reference','Canonical API base: https://api.qrv.network/api/v1.'],
'/network':['Network','QR-V Global Verification Network','One public platform node and one trusted API/data node form the canonical production network.'],
'/billing':['Billing','Billing & Entitlements','Commercial entitlement enforcement belongs behind the trusted backend. Payment-provider secrets are never exposed here.'],
'/wallet':['Wallet','QR-V Wallet','The wallet requires the compiled web application. No financial custody is implied.'],
'/admin':['Administration','QR-V Administration','Private operational administration is being consolidated under the platform while privileged operations remain API-authorized.']};
const homePage=()=>page({eyebrow:'QR-V™ Global Verification Network',title:'Verify records before relying on them.',lead:'Registry-backed verification infrastructure with one public platform and one trusted API/data boundary.',actions:[['Verify a Record','/verify'],['Become an Issuer','/issuer',true]],cards:[['Verified Certificates','Issue credentials with public verification.','/certificate-verification'],['Issuer Portal','Create and manage QR-V records.','/issuer'],['Developer API','Integrate verification into external systems.','/developers']]});
app.get('/',(_q,r)=>fs.existsSync(WEB_INDEX)?r.sendFile(WEB_INDEX):r.send(homePage()));
// Read-only operator console. Explicit opt-in; deploy behind an MFA-enforcing access gateway.
const ADMIN_ENABLED=process.env.QRV_ADMIN_READONLY_ENABLED==='true';
const ADMIN_USER=process.env.QRV_ADMIN_USERNAME||'';
const ADMIN_SECRET=process.env.QRV_ADMIN_PASSWORD||'';
const ADMIN_READ_KEY=process.env.QRV_ADMIN_READ_KEY||'';
app.use('/admin',(req,res,next)=>{
  res.set('Cache-Control','no-store').set('X-Robots-Tag','noindex, nofollow');
  if(!ADMIN_ENABLED||!ADMIN_USER||ADMIN_SECRET.length<32||!req.secure)return res.status(503).send(page({eyebrow:'Administration',title:'Administration unavailable',lead:'Read-only operator access is not configured or secure transport is unavailable.'}));
  const authorization=String(req.headers.authorization||'');
  let credentials='';
  if(authorization.startsWith('Basic '))credentials=Buffer.from(authorization.slice(6),'base64').toString('utf8');
  const separator=credentials.indexOf(':');
  const userOk=safeEqual(credentials.slice(0,Math.max(0,separator)),ADMIN_USER);
  const secretOk=safeEqual(separator<0?'':credentials.slice(separator+1),ADMIN_SECRET);
  if(!userOk||!secretOk)return res.set('WWW-Authenticate','Basic realm="QR-V Operator", charset="UTF-8"').status(401).send('Operator authentication required');
  if(!['GET','HEAD'].includes(req.method))return res.set('Allow','GET, HEAD').status(405).send('Read-only operator console');
  next();
});
app.get(['/admin','/admin/dashboard'],async(_q,res)=>{
  const results=await Promise.allSettled([apiRoot('/healthz'),apiRoot('/readyz'),(async()=>{
    if(ADMIN_READ_KEY.length<32||ADMIN_READ_KEY===API_WRITE_KEY)throw new Error('Administrative API credential unavailable');
    const {response,payload}=await api('/admin/summary',{headers:{authorization:'Bearer '+ADMIN_READ_KEY}});
    const keys=['records','certificates','registered_issuers','revoked_records','verify_events_24h','audit_events_24h'];
    if(!response.ok||payload.ok!==true||!keys.every(k=>Number.isSafeInteger(payload.metrics?.[k])&&payload.metrics[k]>=0))throw new Error('Invalid administrative summary');
    return payload.metrics;
  })(),(async()=>{
    if(ADMIN_READ_KEY.length<32||ADMIN_READ_KEY===API_WRITE_KEY)throw new Error('Billing credential unavailable');
    const {response,payload}=await api('/billing/operator/summary',{headers:{authorization:'Bearer '+ADMIN_READ_KEY}});
    const keys=['paid_checkouts','checkout_gross_cents','pending_onboarding','locally_approved','suspended'];
    if(!response.ok||payload.ok!==true||!keys.every(k=>typeof payload.metrics?.[k]==='string'&&/^\d{1,15}$/.test(payload.metrics[k])))throw new Error('Invalid billing summary');
    return payload.metrics;
  })()]);
  const billing=results[3].status==='fulfilled'?results[3].value:null;
  const metrics=results[2].status==='fulfilled'?results[2].value:null;
  const count=key=>metrics?String(metrics[key]):'Unavailable';
  const healthy=results[0].status==='fulfilled'&&results[0].value.response.ok&&results[0].value.payload.ok===true;
  const ready=results[1].status==='fulfilled'&&results[1].value.response.ok&&results[1].value.payload.ready===true;
  res.send(page({eyebrow:'Private operator console',title:'QR-V Administration',lead:'Read-only operational status. No issuer or registry mutation is available here.',cards:[
    ['Platform','Running version '+VERSION],
    ['Canonical API',healthy?'Operational':'Unavailable or unconfirmed'],
    ['Registry readiness',ready?'Ready':'Not ready or unconfirmed'],
    ['Registry records',count('records')],
    ['Certificates',count('certificates')],
    ['Registered issuers',count('registered_issuers')],
    ['Revoked records',count('revoked_records')],
    ['Recorded verification events (24h)',count('verify_events_24h')],
    ['Recorded audit events (24h)',count('audit_events_24h')],
    ['Initial paid checkouts',billing?.paid_checkouts||'Unavailable'],
    ['Recorded initial checkout gross (USD; not net revenue)',billing?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(billing.checkout_gross_cents)/100):'Unavailable'],
    ['Pending onboarding',billing?.pending_onboarding||'Unavailable'],
    ['Locally approved, unexpired entitlements',billing?.locally_approved||'Unavailable'],
    ['Suspended entitlements',billing?.suspended||'Unavailable'],
    ['Reconciled renewal invoices',billing&&/^\d{1,15}$/.test(billing.reconciled_renewals||'')?billing.reconciled_renewals:'Unavailable'],
    ['Recorded renewal gross (USD; not net revenue)',billing&&/^\d{1,15}$/.test(billing.renewal_gross_cents||'')?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(billing.renewal_gross_cents)/100):'Unavailable'],
    ['MRR','Not reconciled.'],
    ['Security event detail','Not connected. Aggregate audit counts do not establish audit completeness.']
  ],actions:[['Network status','/status'],['Issuer portal','/issuer',true]]}));
});
app.use('/admin',(_q,res)=>res.status(404).send('Administrative route not found'));
// Pricing is read from the canonical billing API; checkout never activates issuer permissions.
async function commercialCatalog(_req,res){
  res.set('Cache-Control','no-store');
  let cards=[];
  try{
    const {response,payload}=await api('/billing/catalog');
    if(!response.ok||payload.ok!==true||!Array.isArray(payload.offers))throw new Error('Catalog unavailable');
    cards=payload.offers.map(offer=>{
      const u=new URL(offer.checkoutUrl);
      if(u.origin!=='https://buy.stripe.com'||u.username||u.password||u.pathname.startsWith('/test_')||!Array.isArray(offer.charges)||!offer.charges.length)throw new Error('Invalid checkout link');
      const prices=offer.charges.map(x=>{
        if(!Number.isSafeInteger(x.amountCents)||x.amountCents<0||!(x.interval===null||(['day','week','month','year'].includes(x.interval)&&Number.isSafeInteger(x.intervalCount)&&x.intervalCount>0)))throw new Error('Invalid price');
        return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(x.amountCents/100)+(x.interval?' / '+(x.intervalCount===1?'':x.intervalCount+' ')+x.interval+(x.intervalCount===1?'':'s'):' one-time');
      });
      return `<article class="card"><h2>${escapeHtml(offer.name)}</h2><p>${escapeHtml(prices.join(' + '))}</p><p>Review final amount, taxes and terms in Stripe Checkout.</p><a class="btn" rel="noopener noreferrer" href="${escapeHtml(u.href)}">Continue to Stripe Checkout</a></article>`;
    });
  }catch{cards=[];}
  res.status(cards.length?200:503).send(shell('QR-V plans and products','Provider-backed commercial offers',`<main class="section"><h1>QR-V Plans &amp; Products</h1><p>Verified certificate implementation and issuer service offers. Payment does not automatically activate issuer access. Onboarding and entitlement approval are separate.</p><section class="grid">${cards.join('')||'<p role="status">Checkout is currently unavailable. No price or payment link is asserted.</p>'}</section><div class="actions"><a class="btn alt" href="/issuer">Issuer access</a></div></main>`));
}
app.get(['/pricing','/store','/billing'],commercialCatalog);
const CUSTOMER_PORTAL_ENABLED=process.env.QRV_CUSTOMER_PORTAL_ENABLED==='true';
const CUSTOMER_PORTAL_API_KEY=process.env.QRV_CUSTOMER_PORTAL_API_KEY||'';
const BILLING_ACCESS_CODE=process.env.QRV_BILLING_ACCESS_CODE||'';
const portalConfigured=()=>CUSTOMER_PORTAL_ENABLED&&CUSTOMER_PORTAL_API_KEY.length>=32&&CUSTOMER_PORTAL_API_KEY!==API_WRITE_KEY&&CUSTOMER_PORTAL_API_KEY!==ADMIN_READ_KEY&&BILLING_ACCESS_CODE.length>=24&&BILLING_ACCESS_CODE!==ISSUER_ACCESS_CODE&&BILLING_ACCESS_CODE!==CUSTOMER_PORTAL_API_KEY&&Boolean(ISSUER_ID);
app.get('/issuer/billing/manage',requireIssuer,(req,res)=>{
  res.set('Referrer-Policy','no-referrer');
  if(!portalConfigured()||!req.secure)return res.status(503).send(page({eyebrow:'Issuer billing',title:'Customer portal unavailable',lead:'Secure billing access is not configured.'}));
  res.send(shell('Manage billing','Protected Stripe portal access',`<main class="section"><h1>Manage billing</h1><p>Access your linked billing account to review invoices, update payment methods or cancel at the end of a paid period. Plan changes are not supported in this pilot.</p><form class="stack" method="post" action="/issuer/billing/portal">${csrfField(req)}<label>Billing access code <input type="password" name="billingAccessCode" required autocomplete="current-password" maxlength="256"></label><button>Open secure Stripe customer portal</button></form><p><a href="/issuer/billing">Back to billing</a></p></main>`));
});
app.post('/issuer/billing/portal',requireIssuer,issuerFormOrigin,requireIssuerCsrf,rateLimit(limiterOptions(5,'billing-portal')),(async(req,res)=>{
  res.set('Referrer-Policy','no-referrer');
  if(!portalConfigured()||!req.secure)return res.status(503).send('Customer portal unavailable');
  if(typeof req.body.billingAccessCode!=='string'||!safeEqual(req.body.billingAccessCode,BILLING_ACCESS_CODE))return res.status(403).send('Billing access denied');
  try{
    const {response,payload}=await api('/billing/portal/session',{method:'POST',headers:{authorization:'Bearer '+CUSTOMER_PORTAL_API_KEY,'x-issuer-id':ISSUER_ID},body:{}});
    if(!response.ok||payload.ok!==true||typeof payload.url!=='string')throw new Error('Portal unavailable');
    const url=new URL(payload.url);
    if(url.origin!=='https://billing.stripe.com'||url.username||url.password||url.hash||!/^\/p\/session(?:\/|$)/.test(url.pathname))throw new Error('Invalid portal URL');
    return res.redirect(303,url.href);
  }catch{return res.status(503).send('Customer portal unavailable. Return to billing and retry.');}
}));
app.get('/issuer/billing',requireIssuer,async(_q,res)=>{
  try{
    const {response,payload}=await api('/billing/entitlement',{write:true});
    if(response.status===404)return res.status(200).send(page({eyebrow:'Issuer billing',title:'Onboarding pending',lead:'No approved entitlement is linked to this issuer. Payment alone does not grant issuance access.',actions:[['View commercial offers','/pricing']]}));
    if(!response.ok||payload.ok!==true||typeof payload.eligible!=='boolean'||typeof payload.enforcementEnabled!=='boolean'||!Number.isInteger(payload.recordLimit)||!Number.isInteger(payload.used)||payload.used<0||payload.used>payload.recordLimit)throw new Error('Billing data unavailable');
    res.send(page({eyebrow:'Issuer billing',title:'Billing and entitlement',lead:payload.renewalPending===true?'A new paid period is available for reconciliation. Issuance remains subject to the transaction-time entitlement check.':payload.eligible?'Approved entitlement with current payment eligibility.':'Issuance entitlement is not currently eligible.',cards:[['Plan',String(payload.plan)],['Entitlement state',String(payload.state)],['Records used',String(payload.used)+' / '+String(payload.recordLimit)],['Approval expires',String(payload.expiresAt)],['Enforcement',payload.enforcementEnabled?'Enabled':'Disabled (pilot mode)'],['Subscription renewal',payload.renewalEnabled===true?'Enabled':payload.renewalEnabled===false?'Disabled':'Unavailable'],['Provider paid period ends',payload.providerPeriodEnd?String(payload.providerPeriodEnd):'Unavailable']],actions:[['Issuer dashboard','/issuer/dashboard'],['Manage billing','/issuer/billing/manage']]}));
  }catch{return res.status(503).send(page({eyebrow:'Issuer billing',title:'Billing unavailable',lead:'Current entitlement could not be verified.'}));}
});
for(const [route,definition] of Object.entries(developerPages))app.get(route,(_q,res)=>{
  const html=page(brandedPresentation(route,definition,{escapeHtml}));
  const example=definition.example?'<section class="section"><h2>'+escapeHtml(definition.language||'Example')+'</h2><pre style="white-space:pre-wrap;overflow-wrap:anywhere"><code>'+escapeHtml(definition.example)+'</code></pre></section>':'';
  res.send(html.replace('</main>',example+'</main>'));
});
for(const [route,definition] of Object.entries(editorialPages))app.get(route,(req,res)=>res.send(page(brandedPresentation(route,definition,{escapeHtml,query:req.query.q}))));
app.get('/verify/manual',(_q,res)=>res.redirect(308,'/verify'));
app.get('/registry/search',(_q,res)=>res.redirect(308,'/registry'));
app.get('/verify/how-verification-works',(_q,res)=>res.redirect(308,'/docs/verification'));
// Historical marketing URLs retain stable destinations without publishing unapproved policies.
for(const [legacy,target] of Object.entries(routeManifest.legacyMarketingPaths))app.get(legacy,(_q,res)=>res.redirect(308,target));
for(const [route,title] of [['/legal/terms','Terms of Service'],['/legal/privacy','Privacy Policy']])app.get(route,(_q,res)=>res.status(503).set('Cache-Control','no-store').set('X-Robots-Tag','noindex, nofollow').send(page({eyebrow:'Legal and disclosures',title:title+' — publication pending',lead:'The approved '+title.toLowerCase()+' has not been published. This notice is not a policy or agreement.',actions:[['Legal information','/legal'],['Support','/support']]})));
app.get('/about/contact',(_q,res)=>res.redirect(308,'/support'));
app.get('/about/how-it-works',(_q,res)=>res.redirect(308,'/how-it-works'));
app.get('/about/network-architecture',(_q,res)=>res.redirect(308,'/network'));
app.get('/about/security',(_q,res)=>res.redirect(308,'/security'));
app.get('/about/standards',(_q,res)=>res.redirect(308,'/standards'));
app.get('/about/what-is-qr-v',(_q,res)=>res.redirect(308,'/docs/overview/what-is-qr-v'));
// Declared but unfinished public routes must not resolve as QRVIDs or masquerade as the homepage.
app.use((req,res,next)=>{const route=req.path.replace(/\/$/,'')||'/';if(!['GET','HEAD'].includes(req.method)||!declaredStaticRoutes.has(route)||Object.hasOwn(pages,route)||Object.hasOwn(editorialPages,route)||['/verify','/registry','/issuer','/issuer/login','/issuer/dashboard','/issuer/records','/issuer/records/new','/status'].includes(route))return next();if(pathMatchesPrefix(route,'/issuer')&&route!=='/issuer/register'&&!validSession(req))return res.redirect(303,'/issuer');return res.status(501).set('Cache-Control','no-store').set('X-Robots-Tag','noindex, nofollow').send(page({eyebrow:'QR-V',title:'Capability not available',lead:'This route is defined in the development inventory but is not implemented for customer use.',actions:[['Support','/support'],['Home','/']]}));});
for(const[path,d]of Object.entries(pages))app.get(path,(_q,r)=>r.send(page({eyebrow:d[0],title:d[1],lead:d[2]})));
app.get('/issuer/login',(_q,r)=>r.redirect(303,'/issuer'));
app.get('/verify',(_q,r)=>r.send(shell('Verify','Public verification',`<main class="section"><h1>Verify a QR-V record</h1><form class="stack" onsubmit="event.preventDefault();const v=document.getElementById('v').value.trim();if(v)location.href='/verify/'+encodeURIComponent(v)"><input id="v" required placeholder="QRV-CERT-..."><button>Verify</button></form></main>`)));
app.get('/verify/:qrvid',async(req,res)=>{const q=String(req.params.qrvid||'').trim().toUpperCase();try{const{response,payload}=await api(`/verify/${encodeURIComponent(q)}`);const state=String(payload.state||payload.status||(response.status===404?'NOT_FOUND':'UNAVAILABLE')).toUpperCase();if((response.status===404&&state!=='NOT_FOUND')||(response.ok&&!['VERIFIED','REVOKED','EXPIRED'].includes(state))||(!response.ok&&response.status!==404))return res.status(response.status===422?422:503).send(page({eyebrow:'Verification',title:'Verification unavailable',lead:'The authoritative registry did not return an accepted verification state.'}));const record=payload.record||payload;res.setHeader('Cache-Control','no-store');res.status(response.status===404?404:200).send(shell(`${state} • ${q}`,'QR-V verification result',`<main class="section"><h1>${state}</h1><p class="status ${state}">${state}</p><section class="card"><p class="mono">${escapeHtml(q)}</p><p>Issuer: ${escapeHtml(record.issuer||'')}</p><p>Type: ${escapeHtml(record.recordType||'')}</p><p>Subject details are not displayed on this public page without a verified disclosure policy.</p><p class="mono">${escapeHtml(record.hash||'')}</p></section></main>`));}catch(e){res.status(503).send(page({eyebrow:'Verification',title:'Verification temporarily unavailable',lead:'The canonical API could not be reached. No verification state was asserted.'}));}});
app.get('/registry',(_q,r)=>r.send(page({eyebrow:'Registry',title:'Public Registry Lookup',lead:'Use a QRVID to inspect the public-safe canonical record.',actions:[['Verify','/verify']]})));
app.get('/registry/:qrvid',async(req,res)=>{const q=String(req.params.qrvid||'').trim().toUpperCase();try{const{response,payload}=await api(`/records/${encodeURIComponent(q)}`);if(!response.ok)return res.status(response.status).send(page({eyebrow:'Registry',title:'Record not found',lead:q}));res.send(shell(`Registry • ${q}`,'Registry record',`<main class="section"><h1>${escapeHtml(q)}</h1><pre class="card mono">${escapeHtml(JSON.stringify(payload.record||{},null,2))}</pre></main>`));}catch(e){res.status(503).send(page({eyebrow:'Registry',title:'Registry unavailable',lead:e.message}));}});
app.get('/explorer/:qrvid',(req,r)=>r.redirect(308,`/registry/${encodeURIComponent(req.params.qrvid)}`));
app.get('/api-reference',(_q,r)=>r.send(page({eyebrow:'API',title:'QR-V API Reference',lead:'Use https://api.qrv.network/api/v1 for new integrations. qrv.network/api/v1 remains a compatibility path.'})));
app.get('/status',async(_q,r)=>{let h={},ready={};try{h=(await apiRoot('/healthz')).payload;}catch{}try{ready=(await apiRoot('/readyz')).payload;}catch{}r.send(page({eyebrow:'Status',title:'Two-node production status',lead:`Public platform route reachable. API ${h.ok?'operational':'unavailable'}. Registry ${ready.ready?'ready':'not ready'}. A live page alone is not evidence of a production-ready verification service.`}));});
app.get('/issuer',(req,res)=>{if(validSession(req))return res.redirect(303,'/issuer/dashboard');const configured=Boolean(SESSION_SECRET&&ISSUER_ACCESS_CODE&&API_WRITE_KEY&&ISSUER_ID&&ISSUER_NAME);res.status(configured?200:503).send(shell('Issuer Portal','Issuer access',`<main class="section"><h1>QR-V Issuer Portal</h1>${configured?`<form class="stack" method="post" action="/issuer/login"><input type="password" name="accessCode" required><button>Sign In</button></form>`:'<p>Issuer access is fail-closed until production secrets are configured.</p>'}</main>`));});
app.post('/issuer/login',issuerFormOrigin,rateLimit(limiterOptions(10,'issuer-login')),(req,res)=>{if(!SESSION_SECRET||!ISSUER_ACCESS_CODE||!API_WRITE_KEY||!ISSUER_ID||!ISSUER_NAME)return res.status(503).send('Issuer access not configured');if(!safeEqual(req.body?.accessCode,ISSUER_ACCESS_CODE))return res.status(401).send('Access denied');const token=createSessionToken();res.setHeader('Set-Cookie',`${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/issuer; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(SESSION_TTL_MS/1000)}${NODE_ENV==='production'?'; Secure':''}`);res.redirect(303,'/issuer/dashboard');});
app.post('/issuer/logout',requireIssuer,issuerFormOrigin,requireIssuerCsrf,(_q,r)=>{r.setHeader('Set-Cookie',`${SESSION_COOKIE}=; Path=/issuer; HttpOnly; SameSite=Strict; Max-Age=0${NODE_ENV==='production'?'; Secure':''}`);r.redirect(303,'/issuer');});
app.get(['/issuer/dashboard','/issuer/records'],requireIssuer,async(req,res)=>{let records=[];res.setHeader('Cache-Control','no-store');try{const x=await api('/records?limit=25',{write:true});if(!x.response.ok||!Array.isArray(x.payload.records))throw new Error('Invalid records response');records=x.payload.records.filter(record=>record.issuer===ISSUER_NAME);}catch{return res.status(503).send(page({eyebrow:'Issuer',title:'Issuer records unavailable',lead:'The canonical API did not return an authorized records list. Retry later.'}));}res.send(shell('Issuer Dashboard','Record operations',`<main class="section"><h1>Issuer Dashboard</h1><div class="actions"><a class="btn" href="/issuer/records/new">Issue Record</a><a class="btn alt" href="/issuer/billing">Billing</a><form method="post" action="/issuer/logout">${csrfField(req)}<button>Sign Out</button></form></div><section class="card"><table class="table">${records.map(x=>`<tr><td class="mono">${escapeHtml(x.qrvid)}</td><td>${escapeHtml(x.recordType)}</td><td>${escapeHtml(x.state)}</td><td><a href="/issuer/records/${encodeURIComponent(x.qrvid)}">Open</a></td></tr>`).join('')||'<tr><td>No records returned.</td></tr>'}</table></section></main>`));});
app.get('/issuer/records/new',requireIssuer,(req,r)=>r.send(shell('Issue Record','Create QR-V record',`<main class="section"><h1>Issue Record</h1><form class="stack" method="post" action="/issuer/records">${csrfField(req)}<select name="recordType"><option>certificate</option><option>membership</option><option>product</option><option>document</option><option>asset</option><option>property</option></select><p>Issuer scope: ${escapeHtml(ISSUER_NAME||ISSUER_ID||"Not configured")}</p><label>Recipient / Owner <input name="owner" maxlength="255" placeholder="Recipient / Owner"></label><label>Title <input name="title" maxlength="255" placeholder="Title"></label><input type="date" name="expirationDate"><button>Issue QR-V Record</button></form></main>`)));
app.post('/issuer/records',requireIssuer,issuerFormOrigin,requireIssuerCsrf,async(req,res)=>{const type=String(req.body.recordType||'');const owner=String(req.body.owner||'').trim();const title=String(req.body.title||'').trim();const expiry=String(req.body.expirationDate||'');if(!['certificate','membership','product','document','asset','property'].includes(type)||owner.length>255||title.length>255||(type==='certificate'&&(!owner||!title))||(expiry&&(!/^\d{4}-\d{2}-\d{2}$/.test(expiry)||!Number.isFinite(Date.parse(expiry))||new Date(expiry).toISOString().slice(0,10)!==expiry)))return res.status(422).send('Invalid record type, recipient, title or expiration date');try{const{response,payload}=await api('/records',{method:'POST',write:true,body:{recordType:type,issuer:ISSUER_NAME,owner:owner||null,title:title||null,expirationDate:expiry||null}});if(!response.ok)return res.status(response.status).send(response.status===403?'Issuance not authorized. Review /issuer/billing for entitlement status.':'Issuance failed');if(!/^QRV-[A-Z0-9][A-Z0-9-]{2,127}$/.test(String(payload.qrvid||'')))return res.status(502).send('Unexpected issuance response; inspect records before retrying');res.redirect(303,`/issuer/records/${encodeURIComponent(payload.qrvid)}`);}catch(e){res.status(503).send('Issuance unavailable');}});
app.get('/issuer/records/:qrvid',requireIssuer,async(req,res)=>{const q=String(req.params.qrvid||'').trim().toUpperCase();try{const{response,payload}=await api(`/records/${encodeURIComponent(q)}`);if(!response.ok)return res.status(response.status).send('Record not found');const x=payload.record||{};if(x.issuer!==ISSUER_NAME)return res.status(403).send('Record is outside the configured issuer scope');res.send(shell(`Issuer • ${q}`,'Issuer record',`<main class="section"><h1>${escapeHtml(q)}</h1><section class="grid"><article class="card"><p>${escapeHtml(x.title||x.recordType||'')}</p><p>${escapeHtml(x.state||'')}</p><p><a href="/verify/${encodeURIComponent(q)}">Public verification</a></p><p><a href="/issuer/records/${encodeURIComponent(q)}/audit">Audit history</a></p><p><a href="/issuer/records">Back to records</a></p></article><article class="card"><img alt="QR" src="/qr/${encodeURIComponent(q)}.svg" style="max-width:260px;background:white;padding:10px"></article><article class="card">${x.state==='VERIFIED'?`<form method="post" action="/issuer/records/${encodeURIComponent(q)}/revoke">${csrfField(req)}<input name="reason" maxlength="500" required placeholder="Reason"><button>Revoke</button></form>`:''}</article></section></main>`));}catch{res.status(503).send('Record unavailable');}});
app.get('/issuer/records/:qrvid/audit',requireIssuer,async(req,res)=>{
  const q=String(req.params.qrvid||'').trim().toUpperCase();
  if(!/^QRV-[A-Z0-9][A-Z0-9-]{2,127}$/.test(q))return res.status(422).send('Invalid QRVID');
  try{
    const prior=await api('/records/'+encodeURIComponent(q));
    if(!prior.response.ok||prior.payload.record?.issuer!==ISSUER_NAME)return res.status(403).send('Record is outside the configured issuer scope');
    const {response,payload}=await api('/audit/'+encodeURIComponent(q),{write:true});
    if(!response.ok||!Array.isArray(payload.events))throw new Error('Audit unavailable');
    const rows=payload.events.map(e=>`<tr><td>${escapeHtml(e.event_type||'')}</td><td>${escapeHtml(e.created_at||'')}</td></tr>`).join('');
    res.send(shell('Issuer audit history','Recorded registry events',`<main class="section"><h1>Audit history</h1><p>${escapeHtml(q)}</p><p>Recorded events only; absence of an event does not establish that no action occurred.</p><table class="table"><thead><tr><th>Event</th><th>Recorded time</th></tr></thead><tbody>${rows||'<tr><td colspan="2">No recorded events returned.</td></tr>'}</tbody></table><a class="btn" href="/issuer/records/${encodeURIComponent(q)}">Back to record</a></main>`));
  }catch{return res.status(503).send('Audit history unavailable');}
});
app.post('/issuer/records/:qrvid/revoke',requireIssuer,issuerFormOrigin,requireIssuerCsrf,async(req,res)=>{const reason=String(req.body.reason||'').trim();if(!reason||reason.length>500)return res.status(422).send('Revocation reason required (maximum 500 characters)');const q=String(req.params.qrvid||'').trim().toUpperCase();try{const prior=await api(`/records/${encodeURIComponent(q)}`);if(!prior.response.ok||prior.payload.record?.issuer!==ISSUER_NAME)return res.status(403).send('Record is outside the configured issuer scope');const{response}=await api(`/records/${encodeURIComponent(q)}/revoke`,{method:'POST',write:true,body:{reason}});if(!response.ok)return res.status(response.status).send('Revocation failed');res.redirect(303,`/issuer/records/${encodeURIComponent(q)}`);}catch{res.status(503).send('Revocation unavailable');}});
app.get('/qr/:qrvid.svg',async(req,res)=>{const q=String(req.params.qrvid||'').trim().toUpperCase();if(!/^QRV-[A-Z0-9][A-Z0-9-]{2,127}$/.test(q))return res.status(422).send('Invalid QRVID');try{res.type('image/svg+xml').send(await QRCode.toString(`${APP_ORIGIN}/verify/${encodeURIComponent(q)}`,{type:'svg',errorCorrectionLevel:'M',margin:4}));}catch{res.status(500).send('QR generation failed');}});

// Platform metrics & verification telemetry endpoint
app.get(['/metrics','/api/v1/metrics/activity'],async(_q,r)=>{try{const activity=await qrvApiService.getVerificationActivity();r.json({ok:true,service:SERVICE,activity,timestamp:new Date().toISOString()});}catch(e){r.status(500).json({ok:false,error:e.message});}});

// Backward-compatible public API gateway. Backend logic still executes only on api.qrv.network.
app.use('/api/v1/billing',(req,res,next)=>{if(req.method==='GET'&&req.path==='/catalog')return next();return res.set('Cache-Control','no-store').status(404).json({ok:false,error:{code:'NOT_FOUND',message:'API route not found'}});});
app.use('/api/v1/admin',(_q,res)=>res.set('Cache-Control','no-store').status(404).json({ok:false,error:{code:'NOT_FOUND',message:'API route not found'}}));
app.all('/api/v1/*',async(req,res)=>{const target=`${API_ORIGIN}${req.originalUrl}`;try{const headers={accept:req.headers.accept||'application/json','content-type':req.headers['content-type']||'application/json','x-request-id':String(req.headers['x-request-id']||crypto.randomUUID())};const method=req.method.toUpperCase();const options={method,headers,redirect:'manual',signal:AbortSignal.timeout(10000)};if(!['GET','HEAD'].includes(method)&&req.body&&Object.keys(req.body).length)options.body=JSON.stringify(req.body);const upstream=await fetch(target,options);if(!String(upstream.headers.get('content-type')||'').includes('json'))return res.status(503).json({ok:false,state:'UNAVAILABLE',error:{code:'API_ROUTE_UNAVAILABLE',message:'Canonical API did not respond with JSON'}});const body=await upstream.arrayBuffer();res.status(upstream.status);const ct=upstream.headers.get('content-type');if(ct)res.setHeader('content-type',ct);res.setHeader('cache-control',upstream.headers.get('cache-control')||'no-store');return res.send(Buffer.from(body));}catch{return res.status(503).json({ok:false,state:'UNAVAILABLE',error:{code:'API_UNAVAILABLE',message:'Canonical API unavailable'},timestamp:new Date().toISOString()});}});
app.get('/healthz',(_q,r)=>r.json({ok:true,status:'ok',service:SERVICE,version:VERSION,architecture:'two-node-consolidated',frontend:fs.existsSync(WEB_INDEX)?'sites-react':'ssr-fallback',timestamp:new Date().toISOString()}));app.get('/health',(_q,r)=>r.json({ok:true,status:'ok',service:SERVICE,version:VERSION,timestamp:new Date().toISOString()}));app.get('/readyz',async(_q,r)=>{try{const{response,payload}=await apiRoot('/readyz');const ready=response.ok&&payload.ready===true;if(!ready)reportReadinessFailure(upstreamResponseError('UPSTREAM_NOT_READY',response));r.status(ready?200:503).json({ok:ready,ready,service:SERVICE});}catch(e){reportReadinessFailure(e);r.status(503).json({ok:false,ready:false,service:SERVICE,error:'Canonical API unavailable'});}});app.get('/version',(_q,r)=>r.json({ok:true,service:SERVICE,version:VERSION,startedAt:STARTED_AT,platform:APP_ORIGIN,api:API_BASE_URL,frontend:fs.existsSync(WEB_INDEX)?'sites-react':'ssr-fallback'}));
app.get('/site.webmanifest',(_q,r)=>{const manifest=path.join(WEB_DIST,'site.webmanifest');if(fs.existsSync(manifest))return r.type('application/manifest+json').sendFile(manifest);return r.type('application/manifest+json').send({name:'QR-V Global Verification Network',short_name:'QR-V',start_url:'/',display:'standalone',background_color:'#071126',theme_color:'#071126',icons:[]});});
app.get('/robots.txt',(_q,r)=>r.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /issuer/dashboard\nDisallow: /issuer/records\nDisallow: /admin\nSitemap: https://qrv.network/sitemap.xml\n'));app.get('/sitemap.xml',(_q,r)=>{const p=["/","/about","/api-reference","/certificate-verification","/developers","/developers/agents","/developers/agents/examples","/developers/agents/overview","/developers/agents/security","/developers/agents/verification","/developers/api-keys","/developers/examples","/developers/examples/issue","/developers/examples/revoke","/developers/examples/verify","/developers/examples/webhooks","/developers/get-started","/developers/issuance","/developers/quickstart","/developers/rate-limits","/developers/registry","/developers/revocation","/developers/sdks","/developers/sdks/javascript","/developers/sdks/node","/developers/sdks/rest","/developers/sdks/typescript","/developers/security","/developers/webhooks","/docs","/docs/api-reference","/docs/developers","/docs/issuers","/docs/overview","/docs/overview/what-is-qr-v","/docs/protocol","/docs/protocol/identifiers","/docs/protocol/signatures","/docs/registry","/docs/verification","/docs/verification/fail-closed","/docs/verification/qvs-1","/docs/verification/states","/enterprise","/how-it-works","/issuer","/issuer/onboarding","/legal","/network","/pricing","/products","/products/api","/products/asset-registration","/products/certificate-verification","/products/document-verification","/products/enterprise","/products/financial-records","/products/identity-verification","/products/membership-verification","/products/product-authentication","/products/property-records","/products/verified-contact-card","/products/white-label","/protocol","/protocol/cryptography","/protocol/identifier-specification","/protocol/lifecycle","/protocol/qr-vp-1","/protocol/qvs-1","/protocol/verification-model","/registry","/security","/solutions","/solutions/agents","/solutions/assets","/solutions/business","/solutions/certificates","/solutions/documents","/solutions/education","/solutions/financial-records","/solutions/government","/solutions/identity","/solutions/membership","/solutions/products","/solutions/property","/standards","/status","/store","/support","/use-cases","/verify","/verify/help","/verify/verification-states"];r.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${p.map(x=>`<url><loc>${APP_ORIGIN}${x}</loc></url>`).join('')}</urlset>`);});
app.get('/:qrvid(QRV-[A-Za-z0-9-]+)',(req,r)=>r.redirect(308,`/verify/${encodeURIComponent(req.params.qrvid.toUpperCase())}`));app.use((req,r)=>r.status(404).set('X-Robots-Tag','noindex, nofollow').send(page({eyebrow:'QR-V',title:'Page not found',lead:'No implemented route exists at this address.',actions:[['Home','/'],['Support','/support']]})));app.use((e,_q,r,_n)=>{console.error(e);r.status(500).send(page({eyebrow:'QR-V',title:'Platform error',lead:'The request could not be completed.'}));});
app.listen(PORT,'0.0.0.0',()=>{console.log(`${SERVICE} ${VERSION} running on 0.0.0.0:${PORT}`);});
