import assert from 'node:assert/strict';
import { connect } from 'node:tls';
import { after, before, describe, it } from 'node:test';
import { createApp, createRouter } from '../src/app.js';
import { createHttpsServer } from '../src/httpsServer.js';
import { createTokenVerifier } from '../src/security/tokenVerifier.js';
import { createTestCertificate } from './support/certificates.js';
import { close, listen, send } from './support/http.js';
import { AUDIENCE, NOW_MS, SCOPE, TENANT_ID, createSigningKey, signToken, staticKeyProvider } from './support/tokens.js';

const certificate = createTestCertificate();
const key = createSigningKey();

// End-to-end over a real TLS connection, using the same server setup as production.
describe('HTTPS server', { skip: certificate ? false : 'openssl is not available to create a test certificate' }, () => {
  let server;
  let port;

  before(async () => {
    const verifyToken = createTokenVerifier({
      tenantId: TENANT_ID,
      audience: AUDIENCE,
      requiredScope: SCOPE,
      keyProvider: staticKeyProvider(key),
      now: () => NOW_MS,
    });
    const router = createRouter().get('/api/tasks', () => ({ body: [{ id: 't1', title: 'Private task' }] }));
    server = createHttpsServer(createApp({ verifyToken, router, logger: {} }), certificate);
    port = await listen(server);
  });

  after(() => close(server));

  it('serves a signed-in request over TLS 1.2 or later', async () => {
    const res = await send({ secure: true, port, ca: certificate.cert, token: signToken(key) });
    assert.equal(res.status, 200);
    assert.equal(res.json[0].title, 'Private task');
    assert.match(res.tlsProtocol, /^TLSv1\.[23]$/);
  });

  it('rejects a request without a token over TLS', async () => {
    const res = await send({ secure: true, port, ca: certificate.cert });
    assert.equal(res.status, 401);
  });

  // ADO test case 1119: Encrypt traffic
  it('returns no task data to a client that connects without TLS', async () => {
    const outcome = await send({ port, token: signToken(key) }).then(
      (res) => ({ status: res.status, body: res.body }),
      (error) => ({ error }),
    );
    assert.ok(outcome.error || outcome.status !== 200, 'plain HTTP must not succeed');
    assert.equal(outcome.body?.includes('Private task') ?? false, false);
  });

  it('refuses TLS 1.1 connections', async () => {
    const result = await new Promise((resolve) => {
      const socket = connect({
        host: '127.0.0.1',
        port,
        servername: 'localhost',
        ca: certificate.cert,
        minVersion: 'TLSv1',
        maxVersion: 'TLSv1.1',
        ciphers: 'DEFAULT@SECLEVEL=0',
      });
      socket.once('secureConnect', () => {
        resolve(socket.getProtocol());
        socket.destroy();
      });
      socket.once('error', (error) => resolve(error));
    });
    assert.ok(result instanceof Error, `expected the handshake to fail, negotiated ${result}`);
  });
});
