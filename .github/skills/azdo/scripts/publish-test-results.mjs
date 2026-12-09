#!/usr/bin/env node
// Reports automated test results against the Azure Test Plans test cases they check.
// A test names its test case as [TC<id>]. Usage:
//   node publish-test-results.mjs --junit <file> [--plan <id>] [--run-name <name>] [--dry-run]
// Organization, project and plan come from the arguments, from AZDO_ORGANIZATION,
// AZDO_PROJECT and AZDO_TEST_PLAN_ID, or from the clone's azdospec git config.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createClient, readConfig } from './ado.mjs';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeXml(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code) => {
    if (code[0] === '#') {
      const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(value) ? String.fromCodePoint(value) : whole;
    }
    return ENTITIES[code] ?? whole;
  });
}

function attributes(text) {
  const result = {};
  for (const match of text.matchAll(/([\w:-]+)="([^"]*)"/g)) result[match[1]] = decodeXml(match[2]);
  return result;
}

// An opening tag's attributes; quoted values may contain a raw ">", which Node's JUnit
// reporter leaves unescaped in failure messages.
const ATTRS = '((?:[^>"]|"[^"]*")*?)';

/** Every test case in a JUnit XML report, with its outcome. */
export function parseJUnit(xml) {
  const tests = [];
  for (const match of xml.matchAll(new RegExp(`<testcase\\b${ATTRS}(?:\\/>|>([\\s\\S]*?)<\\/testcase>)`, 'g'))) {
    const attrs = attributes(match[1]);
    const body = match[2] ?? '';
    const failure = new RegExp(`<(failure|error)\\b${ATTRS}(?:\\/>|>([\\s\\S]*?)<\\/\\1>)`).exec(body);
    const skipped = /<skipped\b/.test(body);
    tests.push({
      name: attrs.name ?? '',
      file: attrs.file ?? attrs.classname ?? '',
      durationMs: Math.round(Number(attrs.time ?? 0) * 1000),
      outcome: failure ? 'failed' : skipped ? 'skipped' : 'passed',
      message: failure ? (attributes(failure[2]).message ?? decodeXml(failure[3] ?? '')).trim() : '',
    });
  }
  return tests;
}

export function testCaseIds(name) {
  return [...name.matchAll(/\[TC\s*(\d+)\]/gi)].map((match) => Number(match[1]));
}

/**
 * One outcome per test case: Failed when any of its tests failed, Passed when at least
 * one passed and none failed, NotExecuted when all of them were skipped.
 */
export function summarise(tests) {
  const byCase = new Map();
  for (const test of tests) {
    for (const id of testCaseIds(test.name)) {
      const entry = byCase.get(id) ?? { tests: [], durationMs: 0, failures: [] };
      entry.tests.push(test);
      entry.durationMs += test.durationMs;
      if (test.outcome === 'failed') entry.failures.push(`${test.name}: ${test.message}`.slice(0, 500));
      byCase.set(id, entry);
    }
  }
  for (const entry of byCase.values()) {
    entry.outcome = entry.failures.length ? 'Failed' : entry.tests.some((t) => t.outcome === 'passed') ? 'Passed' : 'NotExecuted';
  }
  return byCase;
}

function parseArgs(argv) {
  const args = { dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') args.dryRun = true;
    else if (arg.startsWith('--')) args[arg.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = argv[++i];
  }
  return args;
}

async function testPointsByCase(client, planId) {
  const points = new Map();
  const suites = await client.list(`testplan/Plans/${planId}/suites`);
  for (const suite of suites) {
    for (const point of await client.list(`testplan/Plans/${planId}/Suites/${suite.id}/TestPoint`)) {
      const caseId = Number(point.testCaseReference?.id);
      if (!points.has(caseId)) points.set(caseId, []);
      points.get(caseId).push(point.id);
    }
  }
  return points;
}

export async function publish({ junit, organization, project, plan, runName, buildUrl, dryRun, log = console.log }) {
  const results = summarise(parseJUnit(readFileSync(junit, 'utf8')));
  const report = [...results].map(([id, r]) => `${id}\t${r.outcome}\t${r.tests.length} test(s)`);
  log(`Test cases found in ${junit}: ${results.size}`);
  for (const line of report) log(`  TC${line}`);
  if (results.size === 0) return { published: false, reason: 'No test names carry [TC<id>].' };
  if (dryRun) return { published: false, reason: 'Dry run.' };

  const client = createClient({ organization, project });
  const pointsByCase = await testPointsByCase(client, plan);
  const missing = [...results.keys()].filter((id) => !pointsByCase.has(id));
  if (missing.length) log(`Not in test plan ${plan}, so not reported: ${missing.map((id) => `TC${id}`).join(', ')}`);
  const pointIds = [...results.keys()].flatMap((id) => pointsByCase.get(id) ?? []);
  if (pointIds.length === 0) return { published: false, reason: `None of the test cases are in test plan ${plan}.` };

  const { data: run } = await client.request('POST', 'test/runs', {
    body: {
      name: runName ?? `Automated tests ${new Date().toISOString()}`,
      plan: { id: String(plan) },
      pointIds,
      automated: true,
      state: 'InProgress',
      ...(buildUrl ? { comment: buildUrl } : {}),
    },
  });
  try {
    const runResults = await client.list(`test/Runs/${run.id}/results`, { query: { $top: 1000 } });
    const updates = runResults.map((result) => {
      const entry = results.get(Number(result.testCase?.id));
      return {
        id: result.id,
        state: 'Completed',
        outcome: entry.outcome,
        durationInMs: entry.durationMs,
        comment: entry.tests.map((t) => t.name).join('\n').slice(0, 1000),
        ...(entry.failures.length ? { errorMessage: entry.failures.join('\n').slice(0, 4000) } : {}),
      };
    });
    await client.request('PATCH', `test/Runs/${run.id}/results`, { body: updates });
  } finally {
    await client.request('PATCH', `test/runs/${run.id}`, { body: { state: 'Completed' } });
  }
  const url = `${client.projectUrl}/_testManagement/runs?_a=resultQuery&runId=${run.id}`;
  log(`Published test run ${run.id}: ${url}`);
  return { published: true, runId: run.id, url, missing };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = parseArgs(process.argv.slice(2));
  const config = readConfig() ?? {};
  const options = {
    junit: args.junit,
    organization: args.organization ?? process.env.AZDO_ORGANIZATION ?? config.organization,
    project: args.project ?? process.env.AZDO_PROJECT ?? config.project,
    plan: args.plan ?? process.env.AZDO_TEST_PLAN_ID ?? config['test-plan-id'],
    runName: args.runName,
    buildUrl: args.buildUrl,
    dryRun: args.dryRun,
  };
  const missing = ['junit', ...(options.dryRun ? [] : ['organization', 'project', 'plan'])].filter((key) => !options[key]);
  if (missing.length) {
    process.stderr.write(`Missing: ${missing.join(', ')}\n`);
    process.exit(2);
  }
  publish(options)
    .then((result) => {
      if (!result.published) console.log(`Nothing published: ${result.reason}`);
    })
    .catch((error) => {
      process.stderr.write(`${error.message}\n`);
      process.exitCode = 1;
    });
}
