# TaskFlow API

The REST API from the TaskFlow design document in the project wiki.
This first part protects every `/api` endpoint (story AB#1094). The task and list endpoints are
added by story AB#1097 through `createRouter()` in `src/server.js`.

It uses only Node.js built-in modules, so there is nothing to install.

## What every `/api` request goes through

1. **Sign-in check.** A Microsoft Entra ID v2 access token must be sent as `Authorization: Bearer <token>`.
   The API checks its RS256 signature against the tenant's published keys, the issuer, the audience
   (the TaskFlow API's client ID), the tenant, the expiry, and that it carries the `Tasks.ReadWrite`
   scope. Entra ID tokens normally last 60–90 minutes; TaskFlow also rejects any token issued more
   than one hour earlier.
2. **Rate limit.** 100 requests per minute for each signed-in user, and 20 per minute for each client
   address without a valid token. Requests over the limit get `429` with `Retry-After`.
   The limit is checked before the sign-in check, so repeated bad tokens are throttled too.
3. **TLS only.** The server listens for HTTPS with TLS 1.2 or later and has no plain HTTP listener.

| Response | When |
|---|---|
| `401` with `WWW-Authenticate: Bearer` | No token, or the token is rejected (`error="invalid_token"`) |
| `429` with `Retry-After` | Over the rate limit |
| `503` | The Entra ID signing keys can't be loaded, so no token can be checked |

The rate limit is kept in memory, so with several API virtual machines each one counts separately.

## Configuration

| Variable | Required | Meaning |
|---|---|---|
| `ENTRA_TENANT_ID` | Yes | The TaskFlow Microsoft Entra ID tenant (directory) ID |
| `ENTRA_API_CLIENT_ID` | Yes | The TaskFlow API app registration's application (client) ID; the token audience |
| `ENTRA_REQUIRED_SCOPE` | No | Delegated scope every token must carry. Default `Tasks.ReadWrite` |
| `TLS_CERT_FILE`, `TLS_KEY_FILE` | Yes | PEM certificate and private key for HTTPS |
| `PORT` | No | HTTPS port. Default `8443` |

```bash
npm start
npm test
```

`npm run test:ci` also writes `test-results.xml` in JUnit format. Tests that check a test case
in the Azure Test Plans test plan carry its ID in their name, such as `[TC1117]`; CI uses those
IDs to report each run's results against the plan.

The HTTPS tests create a throwaway certificate with `openssl`. On Windows they also find the copy
that comes with Git for Windows; set `OPENSSL_BIN` if it is somewhere else. Without `openssl`,
those tests are skipped.

## Still to do outside this code

**Register TaskFlow in Microsoft Entra ID** (task AB#1135):

1. Register **TaskFlow API**. In its manifest set `"requestedAccessTokenVersion": 2`, then under
   **Expose an API** add the scope `Tasks.ReadWrite`. Its application ID is `ENTRA_API_CLIENT_ID`.
2. Register the web app as a single-page application and the mobile app as a public client with
   its redirect URIs, and grant both the delegated `Tasks.ReadWrite` permission. They sign in with
   the authorisation code flow and PKCE (stories 1095 and 1098).

**On the Azure virtual machines** (task AB#1138):

- Install a certificate from a trusted certificate authority for `TLS_CERT_FILE` / `TLS_KEY_FILE`,
  and allow only port 443 inbound in the network security group.
- Confirm the disks holding the database and its backups are encrypted at rest:

  ```bash
  az disk list --resource-group <group> --query "[].{disk:name, encryption:encryption.type}" -o table
  ```

  Every disk should show `EncryptionAtRestWithPlatformKey` or a customer-managed key type.
