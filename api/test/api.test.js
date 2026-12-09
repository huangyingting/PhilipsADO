import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp, createRouter } from '../src/app.js';
import { createRateLimiter } from '../src/security/rateLimiter.js';
import { KeySetUnavailableError, createTokenVerifier } from '../src/security/tokenVerifier.js';
import { close, listen, send } from './support/http.js';
import {
  AUDIENCE,
  NOW_MS,
  NOW_SECONDS,
  OTHER_AUDIENCE,
  SCOPE,
  TENANT_ID,
  createSigningKey,
  signToken,
  staticKeyProvider,
} from './support/tokens.js';

const key = createSigningKey();
const TASKS = [{ id: 't1', title: 'Private task' }];

function tasksRouter() {
  return createRouter()
    .get('/api/tasks', ({ auth }) => ({ body: { owner: auth.userId, tasks: TASKS } }))
    .post('/api/tasks', () => ({ status: 201, body: { id: 'new' } }))
    .get('/api/tasks/{id}', ({ params }) => ({ body: { id: params.id } }));
}

describe('API security', () => {
  let server;
  let port;
  let verifyToken;

  before(async () => {
    const realVerify = createTokenVerifier({
      tenantId: TENANT_ID,
      audience: AUDIENCE,
      requiredScope: SCOPE,
      keyProvider: staticKeyProvider(key),
      now: () => NOW_MS,
    });
    server = createServer((req, res) => app(req, res));
    port = await listen(server);
    verifyToken = (token) => realVerify(token);
  });

  let app;
  beforeEach(() => {
    app = createApp({
      verifyToken: (token) => verifyToken(token),
      router: tasksRouter(),
      rateLimiter: createRateLimiter(),
      logger: {},
    });
  });

  after(() => close(server));

  it('returns data to a caller with a valid token, with security headers', async () => {
    const res = await send({ port, token: signToken(key) });
    assert.equal(res.status, 200);
    assert.deepEqual(res.json.tasks, TASKS);
    assert.equal(res.headers['strict-transport-security'], 'max-age=31536000; includeSubDomains');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['cache-control'], 'no-store');
  });

  it('passes route parameters to handlers', async () => {
    const res = await send({ port, path: '/api/tasks/abc%20123', token: signToken(key) });
    assert.deepEqual(res.json, { id: 'abc 123' });
  });

  // ADO test case 1116: Reject a request without a token
  it('rejects requests without a token on every /api endpoint', async () => {
    for (const [method, path] of [
      ['GET', '/api/tasks'],
      ['POST', '/api/tasks'],
      ['GET', '/api/tasks/t1'],
      ['DELETE', '/api/lists/l1'],
      ['GET', '/api'],
    ]) {
      const res = await send({ port, method, path });
      assert.equal(res.status, 401, `${method} ${path}`);
      assert.equal(res.headers['www-authenticate'], 'Bearer');
      assert.equal(res.body.includes('Private task'), false);
    }
  });

  it('rejects other authorisation schemes and malformed headers', async () => {
    for (const authorization of ['Basic dXNlcjpwYXNz', 'Bearer', 'Bearer a b', signToken(key)]) {
      const res = await send({ port, headers: { Authorization: authorization } });
      assert.equal(res.status, 401, authorization.slice(0, 20));
    }
  });

  // ADO test case 1133: Reject a token for another application
  it('rejects a token issued for another application', async () => {
    const res = await send({ port, token: signToken(key, { aud: OTHER_AUDIENCE }) });
    assert.equal(res.status, 401);
    assert.equal(res.headers['www-authenticate'], 'Bearer error="invalid_token"');
    assert.equal(res.body.includes('Private task'), false);
  });

  // ADO test case 1117: Reject an expired token
  it('rejects a token issued more than one hour ago', async () => {
    const res = await send({ port, token: signToken(key, { iat: NOW_SECONDS - 3601, exp: NOW_SECONDS + 1799 }) });
    assert.equal(res.status, 401);
    assert.equal(res.headers['www-authenticate'], 'Bearer error="invalid_token"');
  });

  it('requires a token before revealing whether a route exists', async () => {
    assert.equal((await send({ port, path: '/api/unknown' })).status, 401);
    assert.equal((await send({ port, path: '/api/unknown', token: signToken(key) })).status, 404);
    assert.equal((await send({ port, method: 'PATCH', path: '/api/tasks', token: signToken(key) })).status, 405);
  });

  it('answers 404 outside /api', async () => {
    assert.equal((await send({ port, path: '/' })).status, 404);
    assert.equal((await send({ port, path: '/apix' })).status, 404);
  });

  // ADO test case 1118: Limit request rates (signed-in user)
  it('allows a signed-in user 100 requests a minute, then answers 429 with Retry-After', async () => {
    const token = signToken(key);
    for (let i = 1; i <= 100; i += 1) {
      const res = await send({ port, token });
      assert.equal(res.status, 200, `request ${i}`);
    }
    const limited = await send({ port, token });
    assert.equal(limited.status, 429);
    assert.equal(limited.json.error, 'too_many_requests');
    const retryAfter = Number(limited.headers['retry-after']);
    assert.ok(retryAfter >= 1 && retryAfter <= 60, `Retry-After was ${limited.headers['retry-after']}`);
    assert.equal(limited.body.includes('Private task'), false);

    const otherUser = signToken(key, { oid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' });
    assert.equal((await send({ port, token: otherUser })).status, 200, 'another user keeps their own limit');
  });

  // ADO test case 1118: Limit request rates (requests without a valid token)
  it('allows 20 requests a minute per address without a valid token, including rejected tokens', async () => {
    const badToken = signToken(key, { aud: OTHER_AUDIENCE });
    for (let i = 1; i <= 20; i += 1) {
      const res = await send({ port, token: i % 2 ? badToken : undefined });
      assert.equal(res.status, 401, `request ${i}`);
    }
    const limited = await send({ port });
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers['retry-after']) >= 1);

    assert.equal((await send({ port, token: signToken(key) })).status, 200, 'a signed-in user is counted separately');
  });

  it('answers 503 when the signing keys cannot be loaded', async () => {
    const saved = verifyToken;
    verifyToken = async () => {
      throw new KeySetUnavailableError('down');
    };
    try {
      const res = await send({ port, token: signToken(key) });
      assert.equal(res.status, 503);
    } finally {
      verifyToken = saved;
    }
  });

  it('answers 500 without details when a handler fails', async () => {
    app = createApp({
      verifyToken,
      router: createRouter().get('/api/tasks', () => {
        throw new Error('database password is hunter2');
      }),
      logger: {},
    });
    const res = await send({ port, token: signToken(key) });
    assert.equal(res.status, 500);
    assert.equal(res.body.includes('hunter2'), false);
  });
});
