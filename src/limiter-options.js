const policies = new Set(['global','issuer-login','billing-portal']);
const intervalMs = 60_000;

// Only fixed policy categories, bounded to one event per policy per minute per process.
// No request objects, addresses, identifiers, headers, credentials, or arbitrary errors.
export function createRateLimitReporter({now=Date.now,emit=(event)=>console.warn(JSON.stringify(event))}={}){
  const last = new Map();
  return (policy)=>{
    if(!policies.has(policy))return false;
    const current = now();
    if(last.has(policy)&&current-last.get(policy)<intervalMs)return false;
    last.set(policy,current);
    try{emit({event:'rate_limit_exceeded',policy});}catch{/* logging must not alter enforcement */}
    return true;
  };
}
const report = createRateLimitReporter();

export function limiterOptions(limit,policy){
  if(!Number.isSafeInteger(limit)||limit<1||limit>10000)throw new Error('Invalid request limit');
  if(policy!==undefined&&!policies.has(policy))throw new Error('Invalid rate policy');
  const options = Object.assign(Object.create(null),{windowMs:60000,limit,standardHeaders:'draft-7',legacyHeaders:false,passOnStoreError:false});
  if(policy!==undefined)options.handler=(_req,res,_next,config)=>{
    report(policy);
    if(!res.writableEnded)res.status(config.statusCode).send(config.message);
  };
  return options;
}
