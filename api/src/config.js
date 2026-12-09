const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function requireGuid(env, name) {
  const value = (env[name] ?? '').trim().toLowerCase();
  if (!GUID.test(value)) throw new Error(`${name} must be set to a GUID`);
  return value;
}

function requireValue(env, name) {
  const value = (env[name] ?? '').trim();
  if (!value) throw new Error(`${name} must be set`);
  return value;
}

export function loadConfig(env = process.env) {
  const port = Number(env.PORT ?? 8443);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a port number');
  return {
    tenantId: requireGuid(env, 'ENTRA_TENANT_ID'),
    audience: requireGuid(env, 'ENTRA_API_CLIENT_ID'),
    requiredScope: (env.ENTRA_REQUIRED_SCOPE ?? 'Tasks.ReadWrite').trim(),
    port,
    tlsCertFile: requireValue(env, 'TLS_CERT_FILE'),
    tlsKeyFile: requireValue(env, 'TLS_KEY_FILE'),
  };
}
