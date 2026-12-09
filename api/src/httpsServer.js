import { createServer } from 'node:https';

export const MIN_TLS_VERSION = 'TLSv1.2';

/**
 * HTTPS-only server: TLS 1.2 or later ends here on the Azure VM. There is deliberately no
 * plain HTTP listener, so a client that connects without TLS never receives a response.
 */
export function createHttpsServer(requestListener, { key, cert }) {
  return createServer({ key, cert, minVersion: MIN_TLS_VERSION }, requestListener);
}
