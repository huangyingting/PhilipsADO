#!/usr/bin/env node
// Prints where every AzDoSpec requirement stands, as JSON. Read only.
// Usage: node .github/skills/azdo/scripts/status.mjs [requirement ID] [--text]
import { pathToFileURL } from 'node:url';
import { createClient, idFromUrl, readConfig, run } from './ado.mjs';

const BATCH_SIZE = 200;
const FIELDS = ['System.Id', 'System.Title', 'System.WorkItemType', 'System.State', 'System.Tags', 'System.IterationPath', 'System.AssignedTo'];

export const STAGES = {
  draft: 'Product owner adds the approved tag and schedules it in an iteration',
  'ready-to-build': '/azdo-apply {id}',
  'in-progress': 'Finish the work, then review and merge the pull request',
  'waiting-on-manual-tasks': 'The person responsible finishes and closes the manual tasks',
  'ready-to-archive': '/azdo-archive {id}',
  archived: 'Nothing',
};

export function hasTag(tags, tag) {
  return (tags ?? '').split(';').some((t) => t.trim().toLowerCase() === tag);
}

/**
 * Puts one requirement in exactly one stage. `categoryOf(type, state)` returns the
 * process state category: Proposed, InProgress, Resolved, Completed or Removed.
 */
export function classify({ requirement, tasks, pullRequests, categoryOf, projectName, defaultBranch }) {
  const warnings = [];
  const approved = hasTag(requirement.tags, 'approved') || ['Approved', 'Committed'].includes(requirement.state);
  const scheduled = Boolean(requirement.iteration) && requirement.iteration !== projectName;
  const live = tasks.filter((task) => categoryOf(task.type, task.state) !== 'Removed');
  const open = (task) => categoryOf(task.type, task.state) !== 'Completed';
  const openCode = live.filter((task) => !task.manual && open(task));
  const openManual = live.filter((task) => task.manual && open(task));
  const merged = pullRequests.some((pr) => pr.merged && (!defaultBranch || pr.baseBranch === defaultBranch));

  let stage;
  if (categoryOf(requirement.type, requirement.state) === 'Completed') stage = 'archived';
  else if (live.length === 0) stage = approved && scheduled ? 'ready-to-build' : 'draft';
  else if (!merged || openCode.length > 0) stage = 'in-progress';
  else if (openManual.length > 0) stage = 'waiting-on-manual-tasks';
  else stage = 'ready-to-archive';

  if (live.length > 0 && !approved) warnings.push('Work started without the approved tag.');
  if (live.length > 0 && !scheduled) warnings.push('Work started but the requirement is not in an iteration.');
  const untagged = tasks.filter((task) => !hasTag(task.tags, 'azdospec')).map((task) => task.id);
  if (untagged.length) warnings.push(`Tasks without the azdospec tag: ${untagged.join(', ')}.`);

  return {
    stage,
    next: STAGES[stage].replace('{id}', requirement.id),
    approved,
    scheduled,
    openCodeTasks: openCode.map((task) => task.id),
    openManualTasks: openManual.map((task) => task.id),
    warnings,
  };
}

/** A pull request belongs to a requirement when its branch carries AB<id>- or EXT-<id>-. */
export function belongsTo(branch, id) {
  return new RegExp(`(^|/)(AB|EXT-)${id}-`).test(branch.replace(/^refs\/heads\//, ''));
}

export function parseGitHubRemote(url) {
  const match = /github\.com[/:]([^/]+)\/(.+?)(\.git)?$/i.exec(url ?? '');
  return match ? `${match[1]}/${match[2]}` : null;
}

export function parseAzureReposRemote(url) {
  const patterns = [
    /dev\.azure\.com\/([^/]+)\/([^/]+)\/_git\/([^/]+)$/,
    /ssh\.dev\.azure\.com:v3\/([^/]+)\/([^/]+)\/([^/]+)$/,
    /([^/.]+)\.visualstudio\.com\/(?:DefaultCollection\/)?([^/]+)\/_git\/([^/]+)$/,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(url ?? '');
    if (match) return { organization: match[1], project: decodeURIComponent(match[2]), repository: decodeURIComponent(match[3]) };
  }
  return null;
}

function workItem(raw) {
  const f = raw.fields;
  return {
    id: raw.id,
    title: f['System.Title'],
    type: f['System.WorkItemType'],
    state: f['System.State'],
    tags: f['System.Tags'] ?? '',
    iteration: f['System.IterationPath'],
    assignedTo: f['System.AssignedTo']?.displayName ?? null,
    relations: raw.relations ?? [],
  };
}

async function fetchItems(client, ids, { relations = false } = {}) {
  const items = [];
  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const body = relations
      ? { ids: ids.slice(i, i + BATCH_SIZE), $expand: 'Relations' }
      : { ids: ids.slice(i, i + BATCH_SIZE), fields: FIELDS };
    const { data } = await client.request('POST', 'wit/workitemsbatch', { body });
    items.push(...data.value.map(workItem));
  }
  return items;
}

function pullRequestsFor(config, warnings) {
  let remote;
  try {
    remote = run('git', ['remote', 'get-url', 'origin']);
  } catch {
    warnings.push('No origin remote, so pull requests were not checked.');
    return { pullRequests: [], defaultBranch: null };
  }
  const gitHubRepo = parseGitHubRemote(remote);
  if (gitHubRepo) {
    try {
      const defaultBranch = run('gh', ['repo', 'view', gitHubRepo, '--json', 'defaultBranchRef', '--jq', '.defaultBranchRef.name']);
      const list = JSON.parse(run('gh', ['pr', 'list', '--repo', gitHubRepo, '--state', 'all', '--limit', '500',
        '--json', 'number,state,headRefName,baseRefName,url,title']));
      return {
        defaultBranch,
        pullRequests: list.map((pr) => ({
          number: pr.number, title: pr.title, url: pr.url, branch: pr.headRefName,
          baseBranch: pr.baseRefName, state: pr.state.toLowerCase(), merged: pr.state === 'MERGED',
        })),
      };
    } catch (error) {
      warnings.push(`GitHub pull requests could not be read (${error.message.split('\n')[0]}); is gh signed in?`);
      return { pullRequests: [], defaultBranch: null };
    }
  }
  if (parseAzureReposRemote(remote)) return { azureRepos: parseAzureReposRemote(remote), pullRequests: [], defaultBranch: null };
  warnings.push('The remote is neither GitHub nor Azure Repos, so pull requests were not checked.');
  return { pullRequests: [], defaultBranch: null };
}

async function azureReposPullRequests(repo, warnings) {
  try {
    const client = createClient({ organization: repo.organization, project: repo.project });
    const { data } = await client.request('GET', `git/repositories/${encodeURIComponent(repo.repository)}`);
    const defaultBranch = (data.defaultBranch ?? '').replace(/^refs\/heads\//, '');
    const list = await client.list(`git/repositories/${encodeURIComponent(repo.repository)}/pullrequests`, {
      query: { 'searchCriteria.status': 'all', $top: 500 },
    });
    return {
      defaultBranch,
      pullRequests: list.map((pr) => ({
        number: pr.pullRequestId, title: pr.title, url: `${client.projectUrl}/_git/${repo.repository}/pullrequest/${pr.pullRequestId}`,
        branch: pr.sourceRefName.replace(/^refs\/heads\//, ''), baseBranch: pr.targetRefName.replace(/^refs\/heads\//, ''),
        state: pr.status, merged: pr.status === 'completed',
      })),
    };
  } catch (error) {
    warnings.push(`Azure Repos pull requests could not be read: ${error.message}`);
    return { pullRequests: [], defaultBranch: null };
  }
}

export async function status({ onlyId } = {}) {
  const config = readConfig();
  if (!config) return { configured: false, next: '/azdo-init', requirements: [] };

  const client = createClient({ organization: config.organization, project: config.project });
  const warnings = [];
  const wiql = `SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project
    AND [System.WorkItemType] IN GROUP 'Microsoft.RequirementCategory'
    AND [System.Tags] CONTAINS 'azdospec' AND [System.State] <> 'Removed' ORDER BY [System.Id]`;
  const { data: found } = await client.request('POST', 'wit/wiql', { body: { query: wiql } });
  let ids = found.workItems.map((item) => item.id);
  if (onlyId) ids = ids.filter((id) => id === onlyId);

  const requirements = await fetchItems(client, ids, { relations: true });
  const related = (item, rel) => item.relations.filter((r) => r.rel === rel).map((r) => idFromUrl(r.url)).filter(Boolean);
  const extraIds = new Set();
  for (const item of requirements) {
    for (const id of related(item, 'System.LinkTypes.Hierarchy-Forward')) extraIds.add(id);
    for (const id of related(item, 'System.LinkTypes.Dependency-Reverse')) if (!ids.includes(id)) extraIds.add(id);
    for (const id of related(item, 'System.LinkTypes.Hierarchy-Reverse')) extraIds.add(id);
  }
  const others = new Map((await fetchItems(client, [...extraIds])).map((item) => [item.id, item]));
  const byId = new Map([...requirements.map((item) => [item.id, item]), ...others]);

  const categories = new Map();
  for (const type of new Set([...byId.values()].map((item) => item.type))) {
    const states = await client.list(`wit/workitemtypes/${encodeURIComponent(type)}/states`);
    categories.set(type, new Map(states.map((s) => [s.name, s.category])));
  }
  const categoryOf = (type, state) => categories.get(type)?.get(state) ?? 'Unknown';

  let prs = pullRequestsFor(config, warnings);
  if (prs.azureRepos) prs = await azureReposPullRequests(prs.azureRepos, warnings);

  const results = requirements.map((requirement) => {
    const tasks = related(requirement, 'System.LinkTypes.Hierarchy-Forward')
      .map((id) => byId.get(id))
      .filter((item) => item && item.type === 'Task')
      .map((task) => ({ ...task, manual: hasTag(task.tags, 'manual') }));
    const pullRequests = prs.pullRequests.filter((pr) => belongsTo(pr.branch, requirement.id));
    const verdict = classify({
      requirement, tasks, pullRequests, categoryOf, projectName: config.project, defaultBranch: prs.defaultBranch,
    });
    const parentId = related(requirement, 'System.LinkTypes.Hierarchy-Reverse')[0];
    return {
      id: requirement.id,
      title: requirement.title,
      state: requirement.state,
      iteration: requirement.iteration,
      tags: requirement.tags,
      parent: parentId ? { id: parentId, title: byId.get(parentId)?.title ?? null } : null,
      ...verdict,
      predecessors: related(requirement, 'System.LinkTypes.Dependency-Reverse').map((id) => ({
        id,
        title: byId.get(id)?.title ?? null,
        archived: byId.has(id) && categoryOf(byId.get(id).type, byId.get(id).state) === 'Completed',
      })),
      tasks: tasks.map((task) => ({
        id: task.id, title: task.title, state: task.state, manual: task.manual,
        done: categoryOf(task.type, task.state) === 'Completed', assignedTo: task.assignedTo,
      })),
      pullRequests: pullRequests.map(({ number, title, url, state, baseBranch }) => ({ number, title, url, state, baseBranch })),
      url: `${client.projectUrl}/_workitems/edit/${requirement.id}`,
    };
  });

  return { configured: true, config, defaultBranch: prs.defaultBranch, requirements: results, warnings };
}

function asText(report) {
  if (!report.configured) return 'Not set up. Run /azdo-init.';
  const lines = report.requirements.map((r) => `${r.id}\t${r.stage}\t${r.title}\t${r.next}${r.warnings.length ? `\t! ${r.warnings.join(' ')}` : ''}`);
  return [...lines, ...report.warnings.map((w) => `! ${w}`)].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const onlyId = Number(args.find((arg) => /^\d+$/.test(arg))) || undefined;
  status({ onlyId })
    .then((report) => {
      process.stdout.write(`${args.includes('--text') ? asText(report) : JSON.stringify(report, null, 2)}\n`);
      if (!report.configured) process.exitCode = 2;
    })
    .catch((error) => {
      process.stderr.write(`${error.message}\n`);
      process.exitCode = 1;
    });
}
