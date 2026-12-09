import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { createClient, parseJUnit, publish, summarise, testCaseIds } from './publish-test-results.mjs';

// Captured from Node's JUnit reporter: note the raw ">" inside the failure attributes.
const NODE_JUNIT = `<?xml version="1.0" encoding="utf-8"?>
<testsuites>
	<testcase name="passes [TC1]" time="0.000444" classname="test" file="s.test.mjs"/>
	<testcase name="fails &amp; &quot;quotes&quot; [TC2]" time="0.000127" classname="test" file="s.test.mjs" failure="boom &lt;x>">
		<failure type="testCodeFailure" message="boom &lt;x>">
[Error [ERR_TEST_FAILURE]: boom &lt;x>] {
  code: 'ERR_TEST_FAILURE'
}
		</failure>
	</testcase>
	<testcase name="skipped [TC3]" time="0.000062" classname="test" file="s.test.mjs">
		<skipped type="skipped" message="not now"/>
	</testcase>
	<testcase name="no test case" time="0.001" classname="test" file="s.test.mjs"/>
</testsuites>`;

describe('JUnit parsing', () => {
  it('reads names, outcomes and failure messages from Node reports', () => {
    const tests = parseJUnit(NODE_JUNIT);
    assert.deepEqual(
      tests.map(({ name, outcome, message }) => ({ name, outcome, message })),
      [
        { name: 'passes [TC1]', outcome: 'passed', message: '' },
        { name: 'fails & "quotes" [TC2]', outcome: 'failed', message: 'boom <x>' },
        { name: 'skipped [TC3]', outcome: 'skipped', message: '' },
        { name: 'no test case', outcome: 'passed', message: '' },
      ],
    );
    assert.equal(tests[0].durationMs, 0);
  });

  it('finds every test case ID in a name', () => {
    assert.deepEqual(testCaseIds('limits rates [TC1118] [tc 1117]'), [1118, 1117]);
    assert.deepEqual(testCaseIds('TC1118 without brackets'), []);
  });
});

describe('outcome per test case', () => {
  const test = (name, outcome) => ({ name, outcome, durationMs: 5, message: outcome === 'failed' ? 'broke' : '' });

  it('fails a test case when any of its tests failed', () => {
    const result = summarise([test('a [TC7]', 'passed'), test('b [TC7]', 'failed')]).get(7);
    assert.equal(result.outcome, 'Failed');
    assert.equal(result.durationMs, 10);
    assert.deepEqual(result.failures, ['b [TC7]: broke']);
  });

  it('passes a test case when a test passed and none failed, even with skips', () => {
    assert.equal(summarise([test('a [TC7]', 'passed'), test('b [TC7]', 'skipped')]).get(7).outcome, 'Passed');
  });

  it('reports a test case whose tests were all skipped as not executed', () => {
    assert.equal(summarise([test('a [TC7]', 'skipped')]).get(7).outcome, 'NotExecuted');
  });

  it('ignores tests that name no test case', () => {
    assert.equal(summarise([test('plain', 'failed')]).size, 0);
  });
});

describe('publishing to Azure Test Plans', () => {
  function fakeAzureDevOps() {
    const calls = [];
    const routes = {
      'GET testplan/Plans/1091/suites': { value: [{ id: 10 }] },
      'GET testplan/Plans/1091/Suites/10/TestPoint': {
        value: [{ id: 500, testCaseReference: { id: 1 } }, { id: 501, testCaseReference: { id: 2 } }],
      },
      'POST test/runs': { id: 77 },
      'GET test/Runs/77/results': { value: [{ id: 9000, testCase: { id: '1' } }, { id: 9001, testCase: { id: '2' } }] },
      'PATCH test/Runs/77/results': { value: [] },
      'PATCH test/runs/77': { id: 77 },
    };
    const fetchImpl = async (url, init) => {
      const path = url.pathname.replace('/org/proj/_apis/', '');
      const key = `${init.method} ${path}`;
      calls.push({ key, body: init.body ? JSON.parse(init.body) : undefined, auth: init.headers.Authorization });
      if (!(key in routes)) return { ok: false, status: 404, text: async () => 'no route', headers: new Map() };
      return { ok: true, status: 200, text: async () => JSON.stringify(routes[key]), headers: new Map([['content-type', 'application/json']]) };
    };
    return { calls, fetchImpl };
  }

  it('creates an automated run for the plan\'s test points, records outcomes and completes it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'junit-'));
    const junit = join(dir, 'results.xml');
    writeFileSync(junit, NODE_JUNIT);
    const { calls, fetchImpl } = fakeAzureDevOps();
    const realFetch = globalThis.fetch;
    globalThis.fetch = fetchImpl;
    try {
      const result = await publish({ junit, organization: 'org', project: 'proj', plan: 1091, token: 'pat', log: () => {} });
      assert.equal(result.published, true);
      assert.deepEqual(result.missing, [3]);
    } finally {
      globalThis.fetch = realFetch;
      rmSync(dir, { recursive: true, force: true });
    }

    assert.equal(calls[0].auth, `Basic ${Buffer.from(':pat').toString('base64')}`);
    const run = calls.find((c) => c.key === 'POST test/runs').body;
    assert.deepEqual(run.pointIds, [500, 501]);
    assert.equal(run.automated, true);
    const updates = calls.find((c) => c.key === 'PATCH test/Runs/77/results').body;
    assert.deepEqual(updates.map((u) => [u.id, u.outcome, u.state]), [[9000, 'Passed', 'Completed'], [9001, 'Failed', 'Completed']]);
    assert.match(updates[1].errorMessage, /boom <x>/);
    assert.deepEqual(calls.at(-1), { key: 'PATCH test/runs/77', body: { state: 'Completed' }, auth: calls[0].auth });
  });

  it('reports a rejected token instead of reading a sign-in page as data', async () => {
    const client = createClient({
      organization: 'org', project: 'proj', token: 'bad',
      fetchImpl: async () => ({ ok: true, status: 203, text: async () => '<html>sign in</html>', headers: new Map([['content-type', 'text/html']]) }),
    });
    await assert.rejects(client.request('GET', 'test/runs'), /check AZDO_TOKEN/);
  });
});
