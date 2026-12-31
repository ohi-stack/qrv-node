import { trustedProxies } from '../src/trusted-proxies.js';
import { pathToFileURL } from 'node:url';

const origin = 'https://qrv.network';
const api = 'https://api.qrv.network/api/v1';
const forbidden = ['DATABASE_URL','SUPABASE_SECRET_KEY','SUPABASE_SERVICE_ROLE_KEY','QRV_SIGNING_PRIVATE_KEY','QRV_WEBHOOK_SECRET','STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','DB_ADMIN_URL'];
const optionalUrls = {
  APP_BASE_URL: origin, API_BASE_URL: api, VITE_APP_BASE_URL: origin, VITE_QRV_API_BASE_URL: api,
  VERIFY_BASE_URL: origin+'/verify', REGISTRY_BASE_URL: origin+'/registry', ISSUER_BASE_URL: origin+'/issuer',
  DOCS_BASE_URL: origin+'/docs', DEVELOPERS_BASE_URL: origin+'/developers', STATUS_BASE_URL: origin+'/status', STORE_BASE_URL: origin+'/store',
  VITE_QRV_VERIFY_BASE_URL: origin+'/verify', VITE_QRV_REGISTRY_BASE_URL: origin+'/registry', VITE_QRV_ISSUER_BASE_URL: origin+'/issuer',
  VITE_QRV_DOCS_BASE_URL: origin+'/docs', VITE_QRV_DEVELOPERS_BASE_URL: origin+'/developers', VITE_QRV_STATUS_BASE_URL: origin+'/status'
};
const same = (value, target) => typeof value === 'string' && value.replace(/\/$/, '') === target;

export function checkProductionConfig(env) {
  const errors = [], warnings = [];
  for (const [name, target] of Object.entries({QRV_PLATFORM_ORIGIN:origin,QRV_API_BASE_URL:api})) {
    if (!same(env[name], target)) errors.push(name+' must be the canonical production URL');
  }
  for (const [name, target] of Object.entries(optionalUrls)) {
    if (env[name] && !same(env[name], target)) errors.push(name+' must be the canonical production URL');
  }
  for (const name of forbidden) {
    if (env[name]) errors.push(name+' must not be configured on the platform node');
  }
  for (const name of ['QRV_PLATFORM_API_KEY','SESSION_SECRET','ISSUER_ACCESS_CODE','QRV_PLATFORM_ISSUER_ID','QRV_PLATFORM_ISSUER_NAME']) {
    if (!env[name]) warnings.push(name+' is not configured; issuer operations must stay disabled');
  }
  for (const name of ['SESSION_SECRET','QRV_PLATFORM_API_KEY','QRV_API_KEY']) {
    if (env[name] && env[name].length < 32) errors.push(name+' must be at least 32 characters when configured');
  }
  if (env.QRV_API_KEY && !env.QRV_PLATFORM_API_KEY) warnings.push('Legacy API key fallback configured; migrate to scoped QRV_PLATFORM_API_KEY');
  try { trustedProxies(env); } catch { errors.push('QRV_TRUSTED_PROXY_CIDRS is invalid'); }
  if (env.QRV_TRUST_PROXY) warnings.push('QRV_TRUST_PROXY is obsolete; use QRV_TRUSTED_PROXY_CIDRS');
  return {service:'qrv-platform',architecture:'two-node-consolidated',platform:origin,api,ok:errors.length===0,errors,warnings};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const report = checkProductionConfig(process.env);
  console.log(JSON.stringify(report,null,2));
  if (!report.ok) process.exitCode = 1;
}
