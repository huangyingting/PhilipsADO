import { readFileSync } from 'node:fs';
import { createApp, createRouter } from './app.js';
import { loadConfig } from './config.js';
import { createHttpsServer } from './httpsServer.js';
import { createRemoteKeyProvider, createTokenVerifier, entraKeysUrl } from './security/tokenVerifier.js';

const config = loadConfig();

const verifyToken = createTokenVerifier({
  tenantId: config.tenantId,
  audience: config.audience,
  requiredScope: config.requiredScope,
  keyProvider: createRemoteKeyProvider({ url: entraKeysUrl(config.tenantId) }),
});

// Task and list routes are added by story 1097.
const router = createRouter();

const server = createHttpsServer(createApp({ verifyToken, router }), {
  key: readFileSync(config.tlsKeyFile),
  cert: readFileSync(config.tlsCertFile),
});

server.listen(config.port, () => {
  console.log(`TaskFlow API listening on https://0.0.0.0:${config.port}`);
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
