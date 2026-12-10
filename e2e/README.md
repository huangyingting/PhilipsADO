# TaskFlow end-to-end tests

Playwright tests that drive TaskFlow through a real browser. They follow the same rules as
the API tests: a test that checks a test case carries `[TC<id>]` in its name, and CI reports
the results to the Azure Test Plans test plan after each merge to `main`.

## Writing a test

Put tests in `tests/<capability>/`, one file per screen or flow, and import `test` from
`fixtures.js`:

```js
import { expect, test } from '../fixtures.js';

test.describe('Task list', { tag: '@web' }, () => {
  test('shows a new task at the top of the list [TC1150]', async ({ page }) => {
    await page.goto('/tasks');
    await page.getByLabel('Title', { exact: true }).fill('Write the release notes');
    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByRole('listitem').first()).toHaveText(/Write the release notes/);
  });
});
```

- **`[TC<id>]`** in the test's title names the Azure Test Plans test case it checks. Several
  tests may check one case; the case fails if any of them fails.
- **One capability tag** per test or `describe`: `@web`, `@mobile`, `@api`, `@security` or
  `@performance`, matching the Area Path. Add **`@smoke`** to the few tests that cover the
  core path (sign in, open the list, add a task), so they can run on their own.
- Find elements by role and label, as a user would, not by CSS classes.
- Keep end-to-end tests for whole user flows. Rules and edge cases belong in faster unit
  and API tests.

`fixtures.js` skips a test, saying why, when no app is configured. `tests/harness.spec.js`
checks the toolchain itself and needs no app.

## Running the tests

```bash
cd e2e
npm install
npx playwright install chromium
E2E_BASE_URL=https://<environment> npx playwright test     # everything
npx playwright test --grep "@smoke|@web"                   # by tag
npx playwright test --ui                                   # interactive
npx playwright show-report                                 # last HTML report
```

`E2E_BASE_URL` is the TaskFlow web app to test. In CI it comes from the repository variable
of the same name; without it the app's tests are skipped and only the harness test runs.

## In CI

The **E2E** job runs the whole suite on every pull request and every push to `main`. On a
failure it keeps the HTML report and the traces of retried tests as the `e2e-report`
artifact; open a trace with `npx playwright show-trace <trace.zip>`. A test that fails and
then passes on a retry is listed as flaky: fix it, or mark it `test.fixme` with a bug for it,
rather than letting it fail at random.

When the suite gets slow, around ten minutes, run less on pull requests: change the job's
command to `npx playwright test --grep "@smoke|@<capability>"` for the capabilities a pull
request changes, and keep the full run on `main`.

## Still to decide

- **Where the web app runs for a test.** Until the web app is in this repository, tests run
  against a deployed environment named by `E2E_BASE_URL`. Once it is here, add a `webServer`
  entry to `playwright.config.js` so every pull request tests its own code.
- **Signing in.** Use dedicated test accounts in a test tenant without MFA, sign in once in a
  setup project and reuse the session with `storageState`. Never use a real person's account.
