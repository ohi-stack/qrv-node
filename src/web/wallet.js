export function parseWalletReference(input, origin='https://qrv.network'){
  const value=String(input||'').trim();
  let id=value;
  if(/^https?:\/\//i.test(value)){
    const url=new URL(value);
    const allowed=new Set([new URL(origin).origin,'https://qrv.network','https://verify.qrv.network']);
    if(!allowed.has(url.origin)||url.username||url.password||url.search||url.hash)throw new Error('Use a QR-V verification link');
    const match=url.pathname.match(/^\/verify\/([^/]+)\/?$/)|| (url.origin==='https://verify.qrv.network'?url.pathname.match(/^\/([^/]+)\/?$/):null);
    if(!match)throw new Error('Use a QR-V verification link');
    id=decodeURIComponent(match[1]);
  }
  id=id.toUpperCase();
  if(id.length>128||!/^QRV-[A-Z0-9][A-Z0-9-]{2,127}$/.test(id))throw new Error('Enter a valid QRVID or QR-V verification link');
  return id;
}
export function walletResult(httpStatus, payload, qrvid){
  const state=String(payload?.state||payload?.status||'').toUpperCase();
  if(payload?.qrvid!==qrvid && payload?.record?.qrvid!==qrvid)return {state:'UNAVAILABLE'};
  if(httpStatus===404&&state==='NOT_FOUND')return {state};
  if(httpStatus<200||httpStatus>=300||!['VERIFIED','REVOKED','EXPIRED'].includes(state))return {state:'UNAVAILABLE'};
  const date=String(payload.record?.expirationDate||payload.expirationDate||'').slice(0,10);
  return {state,expirationDate:/^\d{4}-\d{2}-\d{2}$/.test(date)?date:null};
}
export async function checkWalletReference(qrvid){
  try{
    const response=await fetch('/api/v1/verify/'+encodeURIComponent(qrvid),{headers:{accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!response.headers.get('content-type')?.includes('json'))return {state:'UNAVAILABLE'};
    return walletResult(response.status,await response.json(),qrvid);
  }catch{return {state:'UNAVAILABLE'};}
}
