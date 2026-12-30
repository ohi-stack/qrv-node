// Readiness diagnostics are private server logs, not public health responses.
// Never log a request path, URL, body, arbitrary header, message, or credential.
export function upstreamResponseError(code,response){
 const value=String(response.headers.get('content-type')||'').toLowerCase();
 const contentType=value.includes('json')?'json':value.includes('html')?'html':'other';
 return Object.assign(new Error('Canonical upstream response failed validation'),{upstreamDiagnostic:{code,status:response.status,contentType}});
}
const knownTransportCodes=new Set(['EAI_AGAIN','ENOTFOUND','ECONNREFUSED','ECONNRESET','ETIMEDOUT','ENETUNREACH','EHOSTUNREACH','UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT','UND_ERR_SOCKET','CERT_HAS_EXPIRED','SELF_SIGNED_CERT_IN_CHAIN','DEPTH_ZERO_SELF_SIGNED_CERT','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','ERR_TLS_CERT_ALTNAME_INVALID']);
const allowedResponseCodes=new Set(['UPSTREAM_NON_JSON','UPSTREAM_INVALID_JSON','UPSTREAM_NOT_READY']);
const lastLog=new Map();
export function reportReadinessFailure(error){
 let details;
 const raw=error?.upstreamDiagnostic;
 if(raw&&allowedResponseCodes.has(raw.code)){
  details={code:raw.code,status:Number.isInteger(raw.status)&&raw.status>=100&&raw.status<=599?raw.status:0,contentType:['json','html','other'].includes(raw.contentType)?raw.contentType:'other'};
 }else{
  const candidate=error?.cause?.code;
  details={code:'UPSTREAM_TRANSPORT',reason:error?.name==='TimeoutError'||error?.name==='AbortError'?'TIMEOUT':knownTransportCodes.has(candidate)?candidate:'OTHER'};
 }
 const now=Date.now();const key=details.code;
 if(lastLog.has(key)&&now-lastLog.get(key)<60000)return;
 lastLog.set(key,now);
 console.warn(JSON.stringify({event:'qrv_api_readiness_failure',...details}));
}
