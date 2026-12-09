import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import {
  KeySetUnavailableError,
  TokenRejectedError,
  createRemoteKeyProvider,
  createTokenVerifier,
} from '../src/security/tokenVerifier.js';
import { close, listen } from './support/http.js';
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
  toJwk,
} from './support/tokens.js';

const key = createSigningKey();
const verifier = (overrides = {}) =>
  createTokenVerifier({
    tenantId: TENANT_ID,
    audience: AUDIENCE,
    requiredScope: SCOPE,
    keyProvider: staticKeyProvider(key),
    now: () => NOW_MS,
    ...overrides,
  });

async function rejected(token, reason, verify = verifier()) {
  await assert.rejects(verify(token), (error) => {
    assert.ok(error instanceof TokenRejectedError, `expected TokenRejectedError, got ${error}`);
    assert.equal(error.reason, reason);
    return true;
  });
}

describe('token verification', () => {
  it('accepts a valid token and returns the caller', async () => {
    const identity = await verifier()(signToken(key));
    assert.deepEqual(identity, { userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', tenantId: TENANT_ID, name: 'Test User' });
  });

  it('accepts a token whose audience list includes TaskFlow', async () => {
    await verifier()(signToken(key, { aud: [OTHER_AUDIENCE, AUDIENCE] }));
  });

  // ADO test case 1133: Reject a token for another application
  it('rejects a token issued for another application', () => rejected(signToken(key, { aud: OTHER_AUDIENCE }), 'wrong audience'));

  it('rejects a token from another tenant', async () => {
    const otherTenant = '44444444-4444-4444-8444-444444444444';
    await rejected(
      signToken(key, { iss: `https://login.microsoftonline.com/${otherTenant}/v2.0`, tid: otherTenant }),
      'wrong issuer',
    );
    await rejected(signToken(key, { tid: otherTenant }), 'wrong tenant');
  });

  it('rejects a v1 token issuer', () => rejected(signToken(key, { iss: `https://sts.windows.net/${TENANT_ID}/` }), 'wrong issuer'));

  // ADO test case 1117: Reject an expired token
  it('rejects a token issued more than one hour ago even if Entra ID has not expired it yet', () =>
    rejected(signToken(key, { iat: NOW_SECONDS - 3601, nbf: NOW_SECONDS - 3601, exp: NOW_SECONDS + 1799 }), 'older than one hour'));

  it('accepts a token issued 59 minutes ago', async () => {
    await verifier()(signToken(key, { iat: NOW_SECONDS - 3540, nbf: NOW_SECONDS - 3540, exp: NOW_SECONDS + 60 }));
  });

  it('rejects an expired token', () =>
    rejected(signToken(key, { iat: NOW_SECONDS - 600, nbf: NOW_SECONDS - 600, exp: NOW_SECONDS - 31 }), 'expired'));

  it('rejects a token that is not yet valid', () => rejected(signToken(key, { nbf: NOW_SECONDS + 31 }), 'not yet valid'));

  it('rejects a token issued in the future', () => rejected(signToken(key, { iat: NOW_SECONDS + 31 }), 'issued in the future'));

  it('rejects a token signed with an unknown key', async () => {
    const other = createSigningKey('other-key');
    await rejected(signToken(other), 'unknown signing key');
  });

  it('rejects a token whose signature does not match the key', async () => {
    const impostor = createSigningKey(key.kid);
    await rejected(signToken(impostor), 'invalid signature');
  });

  it('rejects a token whose payload was changed after signing', async () => {
    const [header, , signature] = signToken(key).split('.');
    const tampered = Buffer.from(JSON.stringify({ oid: 'someone-else' })).toString('base64url');
    await rejected(`${header}.${tampered}.${signature}`, 'invalid signature');
  });

  it('rejects unsigned and HMAC tokens', async () => {
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    await rejected(`${encode({ alg: 'none', kid: key.kid })}.${encode({ oid: 'x' })}.`, 'not a signed JWT');
    await rejected(signToken(key, {}, { alg: 'HS256' }), 'unsupported algorithm');
  });

  it('rejects malformed tokens', async () => {
    await rejected('not-a-token', 'not a signed JWT');
    await rejected('a.b.c', 'malformed header');
    await rejected('x'.repeat(9000), 'missing or oversized token');
  });

  it('rejects a token without a user ID or the TaskFlow scope', async () => {
    await rejected(signToken(key, { oid: undefined }), 'missing user ID');
    await rejected(signToken(key, { scp: 'User.Read' }), 'missing required scope');
    await rejected(signToken(key, { scp: undefined, roles: ['Tasks.ReadWrite'] }), 'missing required scope');
  });
});

describe('Entra ID signing keys', () => {
  async function withKeyServer(handler, run) {
    let requests = 0;
    const server = createServer((req, res) => {
      requests += 1;
      handler(req, res);
    });
    const port = await listen(server);
    try {
      await run(`http://127.0.0.1:${port}/keys`, () => requests);
    } finally {
      await close(server);
    }
  }
  const serveKeys = (...keys) => (req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ keys: keys.map(toJwk) }));
  };

  it('verifies a token with keys loaded from the key endpoint, and caches them', async () => {
    await withKeyServer(serveKeys(key), async (url, requests) => {
      const verify = verifier({ keyProvider: createRemoteKeyProvider({ url }) });
      await verify(signToken(key));
      await verify(signToken(key));
      assert.equal(requests(), 1);
    });
  });

  it('reloads keys for an unknown key ID at most once per cooldown', async () => {
    await withKeyServer(serveKeys(key), async (url, requests) => {
      let clock = NOW_MS;
      const provider = createRemoteKeyProvider({ url, now: () => clock, refreshCooldownMs: 60_000 });
      assert.ok(await provider.getKey(key.kid));
      assert.equal(await provider.getKey('rotated-key'), null);
      assert.equal(await provider.getKey('rotated-key'), null);
      assert.equal(requests(), 1);
      clock += 60_000;
      await provider.getKey('rotated-key');
      assert.equal(requests(), 2);
    });
  });

  it('reports the key endpoint as unavailable instead of rejecting the token', async () => {
    await withKeyServer(
      (req, res) => {
        res.writeHead(500);
        res.end();
      },
      async (url) => {
        const verify = verifier({ keyProvider: createRemoteKeyProvider({ url }) });
        await assert.rejects(verify(signToken(key)), KeySetUnavailableError);
      },
    );
  });
});
