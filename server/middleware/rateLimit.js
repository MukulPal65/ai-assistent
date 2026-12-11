// Simple in-memory fixed-window rate limiter middleware.
function createRateLimiter({ windowMs, max, keyFn, message }) {
  const hits = new Map();

  return function rateLimit(req, res, next) {
    const now = Date.now();
    // Prune expired buckets occasionally so the map stays small.
    if (hits.size > 1000) {
      for (const [k, v] of hits) {
        if (v.resetAt <= now) hits.delete(k);
      }
    }

    const key = keyFn(req) || "unknown";
    let bucket = hits.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      hits.set(key, bucket);
    }

    bucket.count += 1;
    if (bucket.count > max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfter));
      return res.status(429).json({
        error: message || "Too many requests. Please try again later.",
      });
    }

    next();
  };
}

module.exports = { createRateLimiter };
