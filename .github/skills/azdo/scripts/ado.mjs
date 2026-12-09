import { execFileSync } from 'node:child_process';

export const AZURE_DEVOPS_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798';

export function run(command, args, options = {}) {
  const settings = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, ...options };
  // az is a batch file on Windows and can only be started through cmd.exe, which
  // would reinterpret characters such as & | ( ). Only plain words are allowed through.
  if (process.platform === 'win32' && command === 'az') {
    const unsafe = args.find((arg) => !/^[\w.:/=-]+$/.test(arg));
    if (unsafe) throw new Error(`Refusing to pass "${unsafe}" to az through cmd.exe.`);
    return execFileSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `az ${args.join(' ')}`], settings).trim();
  }
  return execFileSync(command, args, settings).trim();
}

/** The clone's `azdospec.*` git config, or null when /azdo-init hasn't run. */
export function readConfig(cwd = process.cwd()) {
  let output;
  try {
    output = run('git', ['config', '--local', '--get-regexp', '^azdospec\\.'], { cwd });
  } catch {
    return null;
  }
  const config = {};
  for (const line of output.split(/\r?\n/)) {
    const match = /^azdospec\.(\S+)\s+(.*)$/.exec(line.trim());
    if (match) config[match[1]] = match[2];
  }
  return config.organization && config.project ? config : null;
}

/**
 * The Authorization header. A personal access token in AZDO_TOKEN wins, which is how
 * CI signs in; otherwise the signed-in Azure CLI provides a short-lived token. Neither
 * is ever printed or written to disk.
 */
export function authorization(env = process.env) {
  if (env.AZDO_TOKEN) return `Basic ${Buffer.from(`:${env.AZDO_TOKEN}`).toString('base64')}`;
  let token;
  try {
    token = run('az', ['account', 'get-access-token', '--resource', AZURE_DEVOPS_RESOURCE, '--query', 'accessToken', '-o', 'tsv']);
  } catch {
    throw new Error('Could not get an Azure DevOps token. Run "az login" (Azure global cloud), or set AZDO_TOKEN.');
  }
  return `Bearer ${token}`;
}

export function createClient({ organization, project, auth = authorization(), fetchImpl = fetch }) {
  const organizationUrl = `https://dev.azure.com/${encodeURIComponent(organization)}`;
  const projectUrl = `${organizationUrl}/${encodeURIComponent(project)}`;

  async function request(method, path, { body, query = {}, scope = 'project', contentType = 'application/json' } = {}) {
    const url = new URL(`${scope === 'project' ? projectUrl : organizationUrl}/_apis/${path}`);
    for (const [name, value] of Object.entries({ 'api-version': '7.1', ...query })) {
      if (value !== undefined && value !== null) url.searchParams.set(name, String(value));
    }
    const response = await fetchImpl(url, {
      method,
      headers: {
        Authorization: auth,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': contentType }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`${method} ${url.pathname} answered HTTP ${response.status}: ${text.slice(0, 300)}`);
    }
    // A rejected token gets HTTP 203 with a sign-in page rather than an error.
    if (text && !(response.headers.get('content-type') ?? '').includes('json')) {
      throw new Error(`${method} ${url.pathname} did not return JSON; the token was probably rejected.`);
    }
    return { data: text ? JSON.parse(text) : null, continuationToken: response.headers.get('x-ms-continuationtoken') };
  }

  /** Follows continuation tokens and returns every item of a paged `value` list. */
  async function list(path, options = {}) {
    const items = [];
    let continuationToken;
    do {
      const query = { ...(options.query ?? {}), continuationToken };
      const { data, continuationToken: next } = await request('GET', path, { ...options, query });
      items.push(...(data?.value ?? []));
      continuationToken = next || undefined;
    } while (continuationToken);
    return items;
  }

  return { request, list, organizationUrl, projectUrl };
}

/** The numeric work item ID at the end of a relation URL. */
export function idFromUrl(url) {
  const match = /\/(\d+)$/.exec(url ?? '');
  return match ? Number(match[1]) : null;
}
