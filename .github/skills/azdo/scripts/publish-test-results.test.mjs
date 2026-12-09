import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseJUnit, summarise, testCaseIds } from './publish-test-results.mjs';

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
