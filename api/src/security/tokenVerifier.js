import { createPublicKey, verify } from 'node:crypto';

export const MAX_TOKEN_AGE_SECONDS = 60 * 60;
export const CLOCK_TOLERANCE_SECONDS = 30;
const MAX_TOKEN_LENGTH = 8 * 1024;

/** The token is not acceptable. Callers answer 401. */
export class TokenRejectedError extends Error {
  constructor(reason) {
    super(`Access token rejected: ${reason}`);
    this.name = 'TokenRejectedError';
    this.reason = reason;
  }
}

/** The signing keys could not be loaded, so no token can be checked. Callers answer 503. */
export class KeySetUnavailableError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'KeySetUnavailableError';
  }
}

export function entraIssuer(tenantId) {
  return `https://login.microsoftonline.com/${tenantId}/v2.0`;
}

export function entraKeysUrl(tenantId) {
  return `https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`;
}

/**
 * Loads Microsoft Entra ID signing keys and caches them. An unknown key ID triggers a reload,
 * at most once per `refreshCooldownMs`, so forged key IDs cannot be used to flood Entra ID.
 */
export function createRemoteKeyProvider({
  url,
  fetchImpl = fetch,
  cacheMs = 24 * 60 * 60 * 1000,
  refreshCooldownMs = 5 * 60 * 1000,
  timeoutMs = 5000,
  now = Date.now,
}) {
  let keys = new Map();
  let loadedAt = -Infinity;
  let pending = null;

  async function load() {
    let response;
    try {
      response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      throw new KeySetUnavailableError('Could not reach the signing key endpoint', { cause: error });
    }
    if (!response.ok) {
      throw new KeySetUnavailableError(`Signing key endpoint answered HTTP ${response.status}`);
    }
    const document = await response.json().catch(() => null);
    if (!document || !Array.isArray(document.keys)) {
      throw new KeySetUnavailableError('Signing key endpoint returned an invalid document');
    }
    const loaded = new Map();
    for (const jwk of document.keys) {
      if (jwk.kty !== 'RSA' || typeof jwk.kid !== 'string' || (jwk.use && jwk.use !== 'sig')) continue;
      try {
        loaded.set(jwk.kid, createPublicKey({ key: { kty: 'RSA', n: jwk.n, e: jwk.e }, format: 'jwk' }));
      } catch {
        // Skip a malformed key rather than failing every request.
      }
    }
    keys = loaded;
    loadedAt = now();
  }

  function refresh() {
    pending ??= load().finally(() => {
      pending = null;
    });
    return pending;
  }

  return {
    async getKey(kid) {
      const age = now() - loadedAt;
      if (age >= cacheMs || (!keys.has(kid) && age >= refreshCooldownMs)) {
        await refresh();
      }
      return keys.get(kid) ?? null;
    },
  };
}

function decodeSegment(segment, what) {
  try {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  } catch {
    throw new TokenRejectedError(`malformed ${what}`);
  }
}

/**
 * Returns `verifyToken(token)`, which resolves to the caller's identity or throws
 * TokenRejectedError / KeySetUnavailableError.
 *
 * Accepts only RS256 Entra ID v2 access tokens issued by `tenantId` for `audience`,
 * carrying `requiredScope`, and issued no more than one hour ago.
 */
export function createTokenVerifier({ tenantId, audience, requiredScope, keyProvider, now = Date.now }) {
  const issuer = entraIssuer(tenantId);

  return async function verifyToken(token) {
    if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH) {
      throw new TokenRejectedError('missing or oversized token');
    }
    const parts = token.split('.');
    if (parts.length !== 3 || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) {
      throw new TokenRejectedError('not a signed JWT');
    }
    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const header = decodeSegment(encodedHeader, 'header');
    if (header.alg !== 'RS256') throw new TokenRejectedError('unsupported algorithm');
    if (typeof header.kid !== 'string') throw new TokenRejectedError('missing key ID');

    const key = await keyProvider.getKey(header.kid);
    if (!key) throw new TokenRejectedError('unknown signing key');
    const signatureValid = verify(
      'RSA-SHA256',
      Buffer.from(`${encodedHeader}.${encodedPayload}`),
      key,
      Buffer.from(encodedSignature, 'base64url'),
    );
    if (!signatureValid) throw new TokenRejectedError('invalid signature');

    const claims = decodeSegment(encodedPayload, 'payload');
    const nowSeconds = now() / 1000;

    if (claims.iss !== issuer) throw new TokenRejectedError('wrong issuer');
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!audiences.includes(audience)) throw new TokenRejectedError('wrong audience');
    if (claims.tid !== tenantId) throw new TokenRejectedError('wrong tenant');
    if (typeof claims.exp !== 'number' || nowSeconds > claims.exp + CLOCK_TOLERANCE_SECONDS) {
      throw new TokenRejectedError('expired');
    }
    if (typeof claims.nbf === 'number' && nowSeconds < claims.nbf - CLOCK_TOLERANCE_SECONDS) {
      throw new TokenRejectedError('not yet valid');
    }
    if (typeof claims.iat !== 'number') throw new TokenRejectedError('missing issue time');
    if (claims.iat > nowSeconds + CLOCK_TOLERANCE_SECONDS) throw new TokenRejectedError('issued in the future');
    // Entra ID access tokens last 60-90 minutes; TaskFlow accepts them for one hour only.
    if (nowSeconds - claims.iat > MAX_TOKEN_AGE_SECONDS) throw new TokenRejectedError('older than one hour');
    if (typeof claims.oid !== 'string' || claims.oid === '') throw new TokenRejectedError('missing user ID');
    const scopes = typeof claims.scp === 'string' ? claims.scp.split(' ') : [];
    if (!scopes.includes(requiredScope)) throw new TokenRejectedError('missing required scope');

    return { userId: claims.oid, tenantId: claims.tid, name: claims.name ?? null };
  };
}
