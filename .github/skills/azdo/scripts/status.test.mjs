import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { belongsTo, classify, parseAzureReposRemote, parseGitHubRemote } from './status.mjs';

const CATEGORIES = { New: 'Proposed', Active: 'InProgress', Resolved: 'Resolved', Closed: 'Completed', Removed: 'Removed' };
const categoryOf = (type, state) => CATEGORIES[state];
const requirement = (overrides = {}) => ({
  id: 10, type: 'User Story', state: 'New', tags: 'azdospec; ADDED', iteration: 'Proj\\Iteration 1', ...overrides,
});
const task = (id, state, tags = 'azdospec') => ({ id, type: 'Task', state, tags, manual: tags.includes('manual') });
const merged = [{ merged: true, baseBranch: 'main' }];
const stage = (args) =>
  classify({ requirement: requirement(), tasks: [], pullRequests: [], categoryOf, projectName: 'Proj', defaultBranch: 'main', ...args }).stage;

describe('requirement stages', () => {
  it('keeps a requirement in draft until it is approved and scheduled', () => {
    assert.equal(stage({}), 'draft');
    assert.equal(stage({ requirement: requirement({ tags: 'azdospec; approved' }) }), 'ready-to-build');
    assert.equal(stage({ requirement: requirement({ tags: 'azdospec; approved', iteration: 'Proj' }) }), 'draft');
  });

  it('does not treat the Agile Active state as approval', () => {
    assert.equal(stage({ requirement: requirement({ state: 'Active' }) }), 'draft');
  });

  it('accepts the Scrum Approved state as approval', () => {
    assert.equal(stage({ requirement: requirement({ state: 'Approved' }) }), 'ready-to-build');
  });

  it('is in progress until the pull request is merged into the default branch and code tasks are done', () => {
    const tasks = [task(1, 'Closed')];
    assert.equal(stage({ tasks }), 'in-progress');
    assert.equal(stage({ tasks, pullRequests: [{ merged: true, baseBranch: 'develop' }] }), 'in-progress');
    assert.equal(stage({ tasks: [task(1, 'Active')], pullRequests: merged }), 'in-progress');
    assert.equal(stage({ tasks, pullRequests: merged }), 'ready-to-archive');
  });

  it('waits on open manual tasks after the code is merged', () => {
    const tasks = [task(1, 'Closed'), task(2, 'New', 'azdospec; manual')];
    assert.equal(stage({ tasks, pullRequests: merged }), 'waiting-on-manual-tasks');
  });

  it('ignores removed tasks and archives closed requirements', () => {
    assert.equal(stage({ tasks: [task(1, 'Closed'), task(2, 'Removed')], pullRequests: merged }), 'ready-to-archive');
    assert.equal(stage({ requirement: requirement({ state: 'Closed' }), tasks: [task(1, 'Active')] }), 'archived');
  });

  it('warns when work started without approval or on untagged tasks', () => {
    const { warnings } = classify({
      requirement: requirement({ state: 'Active' }), tasks: [task(1, 'Active', '')], pullRequests: [],
      categoryOf, projectName: 'Proj', defaultBranch: 'main',
    });
    assert.deepEqual(warnings, ['Work started without the approved tag.', 'Tasks without the azdospec tag: 1.']);
  });
});

describe('pull requests and remotes', () => {
  it('matches a pull request to a requirement by its branch', () => {
    assert.equal(belongsTo('feature/AB1094-authentication', 1094), true);
    assert.equal(belongsTo('refs/heads/fix/EXT-1094-x', 1094), true);
    assert.equal(belongsTo('feature/AB10945-other', 1094), false);
    assert.equal(belongsTo('feature/AB1094', 1094), false);
  });

  it('reads GitHub and Azure Repos remotes', () => {
    assert.equal(parseGitHubRemote('https://github.com/o/repo.git'), 'o/repo');
    assert.equal(parseGitHubRemote('git@github.com:o/repo'), 'o/repo');
    assert.deepEqual(parseAzureReposRemote('https://me@dev.azure.com/org/My%20Project/_git/repo'), {
      organization: 'org', project: 'My Project', repository: 'repo',
    });
    assert.equal(parseGitHubRemote('https://dev.azure.com/org/p/_git/r'), null);
  });
});
