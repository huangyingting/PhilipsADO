import { createSign, generateKeyPairSync } from 'node:crypto';
import { entraIssuer } from '../../src/security/tokenVerifier.js';

export const TENANT_ID = '11111111-1111-4111-8111-111111111111';
export const AUDIENCE = '22222222-2222-4222-8222-222222222222';
export const OTHER_AUDIENCE = '33333333-3333-4333-8333-333333333333';
export const SCOPE = 'Tasks.ReadWrite';
export const NOW_MS = Date.UTC(2026, 11, 9, 9, 0, 0);
export const NOW_SECONDS = NOW_MS / 1000;

export function createSigningKey(kid = 'test-key') {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return { kid, privateKey, publicKey };
}

export function staticKeyProvider(...keys) {
  const byKid = new Map(keys.map((key) => [key.kid, key.publicKey]));
  return { getKey: async (kid) => byKid.get(kid) ?? null };
}

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Signs an Entra-shaped v2 access token. Claims default to a valid token issued at NOW. */
export function signToken(key, claimOverrides = {}, headerOverrides = {}) {
  const claims = {
    iss: entraIssuer(TENANT_ID),
    aud: AUDIENCE,
    tid: TENANT_ID,
    oid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Test User',
    scp: SCOPE,
    iat: NOW_SECONDS,
    nbf: NOW_SECONDS,
    exp: NOW_SECONDS + 3600,
    ...claimOverrides,
  };
  for (const [name, value] of Object.entries(claims)) if (value === undefined) delete claims[name];
  const header = { alg: 'RS256', typ: 'JWT', kid: key.kid, ...headerOverrides };
  const signingInput = `${encode(header)}.${encode(claims)}`;
  const signature = createSign('RSA-SHA256').update(signingInput).sign(key.privateKey).toString('base64url');
  return `${signingInput}.${signature}`;
}

/** The public half of `key` as an Entra-style JWKS entry. */
export function toJwk(key) {
  const { n, e } = key.publicKey.export({ format: 'jwk' });
  return { kty: 'RSA', use: 'sig', kid: key.kid, n, e };
}
