import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clientAddressKey, createRateLimiter } from '../src/security/rateLimiter.js';

describe('rate limiter', () => {
  it('allows the limit within a minute, then refuses with the time to retry', () => {
    let clock = 0;
    const limiter = createRateLimiter({ now: () => clock });
    for (let i = 0; i < 100; i += 1) {
      clock = i * 100;
      assert.equal(limiter.check('user:a', 100).allowed, true, `request ${i + 1}`);
    }
    clock = 20_000;
    const refused = limiter.check('user:a', 100);
    assert.equal(refused.allowed, false);
    assert.equal(refused.remaining, 0);
    assert.equal(refused.retryAfterSeconds, 40);
  });

  it('counts only the last minute, so capacity returns as old requests age out', () => {
    let clock = 0;
    const limiter = createRateLimiter({ now: () => clock });
    for (let i = 0; i < 20; i += 1) limiter.check('ip:1.2.3.4', 20);
    assert.equal(limiter.check('ip:1.2.3.4', 20).allowed, false);
    clock = 59_999;
    assert.equal(limiter.check('ip:1.2.3.4', 20).allowed, false);
    clock = 60_000;
    assert.equal(limiter.check('ip:1.2.3.4', 20).allowed, true);
  });

  it('keeps separate limits for separate callers', () => {
    const limiter = createRateLimiter({ now: () => 0 });
    for (let i = 0; i < 100; i += 1) limiter.check('user:a', 100);
    assert.equal(limiter.check('user:a', 100).allowed, false);
    assert.equal(limiter.check('user:b', 100).allowed, true);
  });

  it('forgets idle callers', () => {
    let clock = 0;
    const limiter = createRateLimiter({ now: () => clock, sweepEvery: 2 });
    limiter.check('user:a', 100);
    clock = 61_000;
    limiter.check('user:b', 100);
    assert.equal(limiter.trackedKeys, 1);
  });
});

describe('client address keys', () => {
  it('uses IPv4 addresses as they are, including IPv4-mapped IPv6', () => {
    assert.equal(clientAddressKey('203.0.113.7'), 'ip:203.0.113.7');
    assert.equal(clientAddressKey('::ffff:203.0.113.7'), 'ip:203.0.113.7');
  });

  it('groups IPv6 addresses by /64 so a client cannot rotate addresses to evade limits', () => {
    assert.equal(clientAddressKey('2001:db8:1:2::1'), 'ip:2001:0db8:0001:0002::/64');
    assert.equal(clientAddressKey('2001:db8:1:2:ffff::9'), clientAddressKey('2001:db8:1:2::1'));
    assert.notEqual(clientAddressKey('2001:db8:1:3::1'), clientAddressKey('2001:db8:1:2::1'));
    assert.equal(clientAddressKey('::1'), 'ip:0000:0000:0000:0000::/64');
  });
});
