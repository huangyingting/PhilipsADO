import {
  ANONYMOUS_LIMIT_PER_MINUTE,
  SIGNED_IN_LIMIT_PER_MINUTE,
  clientAddressKey,
  createRateLimiter,
} from './security/rateLimiter.js';
import { KeySetUnavailableError, TokenRejectedError } from './security/tokenVerifier.js';

const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

function sendJson(res, status, body, headers = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    ...(payload ? { 'Content-Type': 'application/json; charset=utf-8' } : {}),
    'Content-Length': Buffer.byteLength(payload),
    ...headers,
  });
  res.end(payload);
}

function bearerToken(req) {
  const match = /^Bearer[ \t]+(\S+)[ \t]*$/i.exec(req.headers.authorization ?? '');
  return match ? match[1] : null;
}

function compilePath(path) {
  const names = [];
  const pattern = path.replace(/\{(\w+)\}/g, (_, name) => {
    names.push(name);
    return '([^/]+)';
  });
  return { regex: new RegExp(`^${pattern}/?$`), names };
}

/**
 * Minimal router. Route paths use `{name}` placeholders, for example `/api/tasks/{id}`.
 * A handler receives `{ req, params, query, auth }` and returns `{ status, body, headers }`.
 */
export function createRouter() {
  const routes = [];
  const add = (method) => (path, handler) => {
    routes.push({ method, handler, ...compilePath(path) });
    return router;
  };
  const router = {
    get: add('GET'),
    post: add('POST'),
    patch: add('PATCH'),
    put: add('PUT'),
    delete: add('DELETE'),
    match(method, pathname) {
      let pathMatched = false;
      for (const route of routes) {
        const found = route.regex.exec(pathname);
        if (!found) continue;
        pathMatched = true;
        if (route.method !== method) continue;
        const params = Object.fromEntries(route.names.map((name, i) => [name, decodeURIComponent(found[i + 1])]));
        return { handler: route.handler, params };
      }
      return pathMatched ? { methodNotAllowed: true } : null;
    },
  };
  return router;
}

/**
 * Builds the request handler. Every `/api` request is checked in this order:
 * identify the caller from the bearer token, apply the rate limit for that caller
 * (or for the client address when there is no valid token), then require a valid token.
 * Rate limiting comes before the sign-in check so that requests with bad tokens are throttled too.
 */
export function createApp({
  verifyToken,
  router = createRouter(),
  rateLimiter = createRateLimiter(),
  limits = { signedIn: SIGNED_IN_LIMIT_PER_MINUTE, anonymous: ANONYMOUS_LIMIT_PER_MINUTE },
  logger = console,
}) {
  async function handle(req, res) {
    const url = new URL(req.url, 'https://localhost');
    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'not_found' });
    }

    let auth = null;
    let tokenRejected = false;
    const token = bearerToken(req);
    if (token) {
      try {
        auth = await verifyToken(token);
      } catch (error) {
        if (error instanceof KeySetUnavailableError) {
          logger.error?.('Cannot check access tokens:', error.message);
          return sendJson(res, 503, { error: 'unavailable', message: 'Sign-in checks are temporarily unavailable.' });
        }
        if (!(error instanceof TokenRejectedError)) throw error;
        tokenRejected = true;
      }
    }

    const rate = auth
      ? rateLimiter.check(`user:${auth.tenantId}:${auth.userId}`, limits.signedIn)
      : rateLimiter.check(clientAddressKey(req.socket.remoteAddress), limits.anonymous);
    const rateHeaders = { 'RateLimit-Limit': rate.limit, 'RateLimit-Remaining': rate.remaining };
    if (!rate.allowed) {
      return sendJson(
        res,
        429,
        { error: 'too_many_requests', message: 'Too many requests. Try again later.' },
        { ...rateHeaders, 'Retry-After': rate.retryAfterSeconds },
      );
    }

    if (!auth) {
      return sendJson(
        res,
        401,
        { error: 'unauthorized', message: 'A valid Microsoft Entra ID access token is required.' },
        { ...rateHeaders, 'WWW-Authenticate': tokenRejected ? 'Bearer error="invalid_token"' : 'Bearer' },
      );
    }

    const route = router.match(req.method, url.pathname);
    if (!route) return sendJson(res, 404, { error: 'not_found' }, rateHeaders);
    if (route.methodNotAllowed) return sendJson(res, 405, { error: 'method_not_allowed' }, rateHeaders);

    const result = await route.handler({ req, params: route.params, query: url.searchParams, auth });
    return sendJson(res, result?.status ?? 200, result?.body, { ...rateHeaders, ...(result?.headers ?? {}) });
  }

  return function requestListener(req, res) {
    handle(req, res).catch((error) => {
      logger.error?.('Unhandled request error:', error);
      if (!res.headersSent) sendJson(res, 500, { error: 'internal_error' });
      else res.destroy();
    });
  };
}
