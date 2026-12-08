export function limiterOptions(limit){
  if(!Number.isSafeInteger(limit)||limit<1||limit>10000)throw new Error('Invalid request limit');
  return Object.assign(Object.create(null),{windowMs:60000,limit,standardHeaders:'draft-7',legacyHeaders:false,passOnStoreError:false});
}
