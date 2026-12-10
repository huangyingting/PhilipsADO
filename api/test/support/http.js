import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

/** Sends one request and resolves to `{ status, headers, body, json, tlsProtocol }`. */
export function send({ secure = false, port, method = 'GET', path = '/api/tasks', token, headers = {}, ca }) {
  const request = secure ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
        agent: false,
        ...(secure ? { ca, servername: 'localhost' } : {}),
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf8');
          let json;
          try {
            json = body ? JSON.parse(body) : undefined;
          } catch {
            json = undefined;
          }
          resolve({ status: res.statusCode, headers: res.headers, body, json, tlsProtocol: res.socket?.getProtocol?.() });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

export function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
}

export function close(server) {
  return new Promise((resolve) => server.close(() => resolve()));
}
