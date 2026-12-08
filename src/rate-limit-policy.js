import rateLimit from 'express-rate-limit';
export { trustedProxy } from './trusted-proxy.js';

export function createPolicyLimiter(limit, policy) {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error('Invalid request limit');
  if (!['global', 'issuer-login', 'billing-portal'].includes(policy)) throw new Error('Invalid rate policy');
  // The only supported inputs are trusted scalar values, never user-supplied option objects.
  const options = Object.assign(Object.create(null), {
    windowMs: 60_000, limit, standardHeaders: true, legacyHeaders: false,
    passOnStoreError: false,
    handler(req, res, next, config) {
      if (req.rateLimit.used === limit + 1) console.warn(JSON.stringify({event:'rate_limit_exceeded',policy}));
      res.status(config.statusCode).send(config.message);
    },
  });
  return rateLimit(options);
}
