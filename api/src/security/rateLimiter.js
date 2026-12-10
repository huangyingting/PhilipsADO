import { isIPv6 } from 'node:net';

export const SIGNED_IN_LIMIT_PER_MINUTE = 100;
export const ANONYMOUS_LIMIT_PER_MINUTE = 20;

/**
 * Sliding-window limiter: a key may make `limit` requests in any `windowMs` period.
 * Denied requests are not counted, so a throttled client recovers as soon as its oldest
 * request leaves the window. State is in memory, so limits apply per API instance.
 */
export function createRateLimiter({ windowMs = 60_000, now = Date.now, sweepEvery = 1000 } = {}) {
  const history = new Map();
  let checks = 0;

  function sweep(currentTime) {
    for (const [key, times] of history) {
      if (times.length === 0 || currentTime - times[times.length - 1] >= windowMs) history.delete(key);
    }
  }

  return {
    check(key, limit) {
      const currentTime = now();
      if (++checks % sweepEvery === 0) sweep(currentTime);

      const times = history.get(key) ?? [];
      while (times.length > 0 && currentTime - times[0] >= windowMs) times.shift();

      if (times.length >= limit) {
        history.set(key, times);
        const retryAfterMs = times[0] + windowMs - currentTime;
        return { allowed: false, limit, remaining: 0, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
      }
      times.push(currentTime);
      history.set(key, times);
      return { allowed: true, limit, remaining: limit - times.length, retryAfterSeconds: 0 };
    },
    get trackedKeys() {
      return history.size;
    },
  };
}

function expandIPv6(address) {
  const [head, tail = null] = address.split('::');
  const headParts = head ? head.split(':') : [];
  const tailParts = tail === null ? [] : tail ? tail.split(':') : [];
  const missing = 8 - headParts.length - tailParts.length;
  const parts = tail === null ? headParts : [...headParts, ...Array(missing).fill('0'), ...tailParts];
  return parts.map((part) => part.padStart(4, '0').toLowerCase());
}

/**
 * Rate-limit key for a client address. IPv6 clients are grouped by /64 prefix, because one
 * client typically controls a whole /64 and could otherwise rotate addresses to evade limits.
 */
export function clientAddressKey(address = '') {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return `ip:${mapped[1]}`;
  if (isIPv6(address)) return `ip:${expandIPv6(address.split('%')[0]).slice(0, 4).join(':')}::/64`;
  return `ip:${address}`;
}
