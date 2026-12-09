# Development workflow: from user story to merged code

This guide explains how work moves from an idea in Azure Boards to tested, merged code in
GitHub, and who does what along the way. It is for everyone on the team: product owners
who write and approve stories, developers who build them with GitHub Copilot, reviewers,
and the administrators who keep the setup running.

- [1. Overview](#1-overview)
- [2. Where everything lives](#2-where-everything-lives)
- [3. Key ideas](#3-key-ideas)
- [4. Roles](#4-roles)
- [5. Getting started](#5-getting-started)
- [6. The commands](#6-the-commands)
- [7. A change from start to finish](#7-a-change-from-start-to-finish)
- [8. Bugs](#8-bugs)
- [9. Writing good requirements](#9-writing-good-requirements)
- [10. Branches, commits and pull requests](#10-branches-commits-and-pull-requests)
- [11. Tests and the test plan](#11-tests-and-the-test-plan)
- [12. Keeping the specification current](#12-keeping-the-specification-current)
- [13. Administration](#13-administration)
- [14. Troubleshooting](#14-troubleshooting)
- [15. Changing the workflow](#15-changing-the-workflow)
- [16. Reference](#16-reference)

---

## 1. Overview

We use **spec-driven development**: before any code is written, the change is described
as requirements with testable acceptance criteria, and someone who owns the backlog
approves it. The code then implements exactly those requirements, the tests prove it, and
once the change ships, the specification is updated to say what the product does now.

The plan and the record of the work live in **Azure DevOps**: the backlog in Azure Boards,
the acceptance tests in Azure Test Plans, and the design in the project wiki. The code lives
in **GitHub**. The two are connected through the Azure Boards app, so commits and pull
requests show up on the work items they deliver.

GitHub Copilot does the routine work through five commands, plus one that tells you where
things stand:

```mermaid
flowchart LR
    A["/azdo-init<br/>connect a clone<br/>(once)"] --> B["/azdo-propose<br/>draft requirements<br/>and test cases"]
    B --> C{{"Product owner<br/>approves and<br/>schedules"}}
    C --> D["/azdo-apply<br/>tasks, branch,<br/>code, pull request"]
    D --> E{{"Review, CI,<br/>merge"}}
    E --> F["/azdo-archive<br/>update the spec,<br/>close the story"]
    S["/azdo<br/>status and next step"] -.-> B & D & F
```

The hexagon-shaped steps are done by people. Copilot never approves a requirement on its
own, never merges a pull request, and never closes a task that only a person can do.

Bugs take a shorter road through the same steps: `/azdo-bug` reports one, the product owner
triages it, `/azdo-apply` fixes it and `/azdo-archive` closes it. See [Bugs](#8-bugs).

## 2. Where everything lives

| What | Where |
|---|---|
| Backlog: features, user stories, tasks | Azure Boards, project [PhilipsADO](https://dev.azure.com/pipelineonazure/PhilipsADO/_boards/board) |
| Acceptance tests, one test case per scenario | Azure Test Plans, plan [1091](https://dev.azure.com/pipelineonazure/PhilipsADO/_testPlans/define?planId=1091), one suite per capability |
| Architecture and design decisions | Project wiki, page [TaskFlow Design Document](https://dev.azure.com/pipelineonazure/PhilipsADO/_wiki/wikis/PhilipsADO.wiki/169) |
| Code, branches, pull requests | GitHub, [huangyingting/PhilipsADO](https://github.com/huangyingting/PhilipsADO) |
| End-to-end UI tests | `e2e/` in the repository, written with Playwright; see [`e2e/README.md`](../e2e/README.md) |
| Automated checks and test runs | GitHub Actions: `.github/workflows/ci.yml` and `work-item-check.yml` |
| Test results | Azure Test Plans, reported by CI after each merge to `main` |
| The Copilot commands | `.github/skills/` in the repository |
| MCP server settings | `.mcp.json` in the repository |

Nothing about a change is kept in a folder of the repository. To see what is planned, in
progress or done, look at Azure Boards, or run `/azdo`.

## 3. Key ideas

### Capabilities are Area Paths

Each part of the product is a **capability**, and each capability is an Area Path under
`PhilipsADO`:

| Capability | Area Path | Test suite |
|---|---|---|
| API | `PhilipsADO\API` | 1143 |
| Web | `PhilipsADO\Web` | 1141 |
| Mobile | `PhilipsADO\Mobile` | 1144 |
| Security | `PhilipsADO\Security` | 1140 |
| Performance | `PhilipsADO\Performance` | 1142 |

A requirement is filed under the capability it changes, never under the project root. The
test suite with the same name holds that capability's current specification.

### Work item types

The project uses the **Agile** process.

| Item | Work item type | Created by | Notes |
|---|---|---|---|
| Change | Feature | `/azdo-propose` | Only when a change has more than one requirement |
| Requirement | User Story | `/azdo-propose` | One behaviour change, with Gherkin acceptance criteria |
| Test case | Test Case | `/azdo-propose` | One per scenario, linked to its story with *Tested By* |
| Task | Task | `/azdo-apply` | Children of the story, created only when the work starts |
| Defect | Bug | `/azdo-bug` | Something that doesn't work as specified; `Tested By` the test case that proves it fixed |

### Tags

| Tag | On | Means | Added by |
|---|---|---|---|
| `azdospec` | Everything the workflow creates | Belongs to this workflow | Copilot |
| `ADDED` / `MODIFIED` / `REMOVED` | User stories | What the story does to the specification | Copilot, in the draft |
| `approved` | User stories and bugs | The product owner accepted it | **The product owner only** |
| `manual` | Tasks | Work no code change can do, such as registering an app or configuring a server | Copilot, from the draft |

### Approval is a tag, not a state

In the Agile process, `Active` only means that someone has started. It does not mean the
story was accepted. A story is **ready to build** when both are true:

1. It carries the tag `approved`.
2. Its iteration is a sprint (for example `PhilipsADO\Iteration 1`), not the project root.

`/azdo-apply` refuses to start on a story that fails either check.

### Stages

`/azdo` places every story in exactly one stage:

| Stage | When | What happens next |
|---|---|---|
| Draft | Not approved, or not in a sprint | The product owner approves and schedules it |
| Ready to build | Approved and scheduled, no tasks yet | A developer runs `/azdo-apply <id>` |
| In progress | Has tasks; the pull request is open or missing, or a code task is open | Finish, review and merge |
| Waiting on manual tasks | Code merged, but a `manual` task is open | The person named on the task does it and closes it |
| Ready to archive | Every task closed and the pull request merged | A developer runs `/azdo-archive <id>` |
| Archived | The story is `Closed` | Nothing |

Bugs go through the same stages. A bug that is not yet approved and scheduled is *waiting
for triage*, a bug needs no code tasks, and a bug is ready to archive as soon as its fix is
merged.

### Dependencies

When one story needs another to be done first, the story that waits gets a *Predecessor*
link to the one it needs. `/azdo` won't recommend building a story whose predecessors aren't
archived. Stories in different capabilities that affect each other get a *Related* link.

## 4. Roles

| Role | Does | Typical actions |
|---|---|---|
| **Product owner** | Decides what is built and when | Describes the need, answers Copilot's questions, reviews the draft, adds `approved`, sets the iteration, accepts decisions, triages bugs |
| **Developer** | Builds approved stories and fixes bugs with Copilot | Runs `/azdo-propose`, `/azdo-apply`, `/azdo-archive`; reviews and corrects the code Copilot writes; keeps tests tagged |
| **Reviewer** | Checks the pull request | Reviews the code and tests, approves the pull request |
| **Anyone who finds a problem** | Reports it | Runs `/azdo-bug`, or asks a developer to; answers questions about how to reproduce it |
| **Owner of a manual task** | Does work outside the code | Registers the app, configures the server, gets the sign-off, then closes the task in Azure Boards |
| **Project administrator** (Azure DevOps) | Keeps the project structure | Creates Area Paths, manages the GitHub connection and team settings |
| **Repository administrator** (GitHub) | Keeps the repository safe | Maintains branch rules and secrets, renews the CI token |

One person can hold several roles. On a small team the developer is often the reviewer too;
the branch rules allow a repository administrator to merge their own pull request, but
everyone else needs a reviewer.

## 5. Getting started

### What you need

- **Access to Azure DevOps**: membership of the `PhilipsADO` project in the
  `pipelineonazure` organization. Creating test plans and suites needs the
  *Basic + Test Plans* access level (or a Visual Studio Enterprise subscription); with plain
  *Basic* you can still work with stories, tasks and test case work items.
- **Access to GitHub**: write access to `huangyingting/PhilipsADO`.
- **GitHub Copilot** in one of these: VS Code with the Copilot extension, Copilot CLI, or
  the Copilot app.
- **git**, and **Node.js 22** or later to run the API and E2E tests locally.

You do **not** need the Azure CLI or the GitHub CLI. Copilot reaches both services through
MCP servers, signed in with your own accounts.

### Step 1: Clone the repository

```bash
git clone https://github.com/huangyingting/PhilipsADO.git
cd PhilipsADO
```

Open the folder in VS Code, or start Copilot CLI in it. Copilot discovers the commands in
`.github/skills/` automatically.

### Step 2: Sign in to the MCP servers

The repository's `.mcp.json` defines the servers Copilot uses:

| Server | Needed for the workflow | Purpose |
|---|---|---|
| `ado` | Yes | Azure DevOps: work items, test plans, wiki, queries. Points at `https://mcp.dev.azure.com/pipelineonazure` |
| GitHub | Yes | Pull requests and branches. Comes with VS Code, Copilot CLI and the Copilot app, so it is **not** in `.mcp.json` |
| `playwright` | No | Browser automation, used occasionally for things the APIs can't do |
| `workiq` | No | Microsoft 365 information |

The first time Copilot uses the `ado` server, your host asks you to sign in with the
Microsoft account that has access to the organization. In VS Code you can also start it
from the Command Palette with **MCP: List Servers**, then **ado**, then **Start**. In
Copilot CLI, `/mcp` shows the servers and their status. The GitHub server uses the GitHub
account you are signed in to Copilot with.

You sign in once; the host keeps the session. Never paste a token into the chat.

### Step 3: Connect your clone

Run:

```
/azdo-init
```

Copilot checks both servers, finds the project, test plan and design page, and writes the
settings to your clone's local git config. Nothing is committed. For this project, you can
also paste the settings directly:

```bash
git config --local azdospec.organization pipelineonazure
git config --local azdospec.project PhilipsADO
git config --local azdospec.area-root PhilipsADO
git config --local azdospec.spec-store testplans
git config --local azdospec.test-plan-id 1091
git config --local azdospec.repo-host github
git config --local azdospec.design-page "/TaskFlow Design Document"
```

### Step 4: Check it works

```
/azdo
```

You should see a table of the current stories and their stages, followed by a question
offering the next step. If Copilot says a server is missing or not signed in, see
[Troubleshooting](#14-troubleshooting).

## 6. The commands

Type the commands in Copilot Chat (agent mode in VS Code) or in Copilot CLI. The colon form,
such as `/azdo:apply`, means the same as the hyphen form.

Every command ends by showing where things stand and offering the next step as a choice.
Pick one to continue in the same conversation, or choose **Stop here**. Copilot never
takes the next step without your answer.

### `/azdo` — where things stand

```
/azdo
/azdo 1094
```

Reads Azure Boards and GitHub, places every story and bug in a stage, and recommends one next
step. It changes nothing. With an ID it reports on that item only.

It recommends, in this order: an item ready to archive, a critical or high-severity bug, a
story ready to build whose predecessors are done, an open pull request waiting for review,
manual tasks waiting on someone, drafts and bugs waiting for the product owner, and finally
`/azdo-propose` when there is nothing at all.

A product owner can approve and schedule a story or bug from this menu. Copilot offers that
choice only to someone who says they decide for the backlog.

### `/azdo-init` — connect a clone (once per clone)

Writes the `azdospec.*` settings described in [Getting started](#step-3-connect-your-clone).
Run it again to change them. It also checks for the test plan, the design page, the team's
area settings and the branch rules, and tells you what is missing and who can fix it.

### `/azdo-propose <idea>` — draft a change

```
/azdo-propose Let users share a task list with other team members, read-only
```

1. **Reads the current specification** of the capabilities the idea touches, so it doesn't
   propose something that already exists.
2. **Asks what it doesn't know**, in one numbered list: the problem, who it is for, what is
   out of scope, what it depends on. It never invents requirements or acceptance criteria.
   If you ask it to choose for you, it records its choice under **Decisions** on the story,
   marked as proposed, so the product owner sees it.
3. **Shows the whole draft**: the Feature (if there is more than one story), each story with
   its delta tag and Gherkin scenarios, dependencies, the task checklist with manual items
   marked, and where each item will go.
4. **Creates it only after you approve.** Stories are created as drafts (`New`, no
   `approved` tag), with one test case per scenario in the capability's test suite, in the
   `Design` state.

If a capability doesn't exist yet, Copilot asks you to have a project administrator create
its Area Path first. If what you describe is really something broken, Copilot says so and
offers `/azdo-bug` instead.

### `/azdo-bug <what went wrong>` — report a bug

```
/azdo-bug The task list still shows a task after I delete it and refresh the page
```

1. **Checks it is a bug** and not unfinished work or a new wish. See [Bugs](#8-bugs).
2. **Asks for the facts it doesn't have**: steps to reproduce, expected and actual result,
   environment and version, how often it happens, and the impact. It proposes a severity and
   says why.
3. **Finds what it belongs to**: the capability, the test case that describes the expected
   behaviour, the story that introduced it, and any open bug that looks the same.
4. **Shows the draft** and creates it only after you approve: the Bug, its links, and a new
   test case in `Design` when no existing one covers the behaviour.

### `/azdo-apply [id]` — build an approved story or fix an approved bug

```
/azdo-apply 1094
```

1. **Checks readiness**: the `approved` tag and a sprint. If either is missing, it says what
   and who can fix it, and stops.
2. Moves the story to `Active`.
3. **Creates the tasks** from the checklist in the story's description, as child tasks in the
   same area and sprint, and removes the checklist (the tasks replace it). Manual tasks get
   the `manual` tag and are left unassigned.
4. **Creates or reuses the branch** `feature/AB<id>-<short-name>`.
5. **Implements** the story with tests. Each commit message ends with `AB#<id>`. Each test
   that checks a test case carries `[TC<id>]` in its name.
6. **Posts progress comments** on the story at milestones only, at most one every five
   minutes.
7. **Opens the pull request** with `AB#<story>` and `Fixes AB#<task>` for each code task in
   the description, then checks that Azure Boards actually linked it.

The code is yours to review. Copilot writes it in your working copy; read it, run it and
correct it before you ask for a review.

For a bug it creates no code tasks, uses a `fix/AB<id>-<short-name>` branch, writes the
failing test first, and puts `Fixes AB#<bug>` in the pull request.

### `/azdo-archive [id]` — close a finished story or a fixed bug

```
/azdo-archive 1094
```

1. **Checks the work is finished**: every task closed, the pull request merged into `main`,
   and no failed test case in the test plan. A test case with no result is listed for you
   to confirm it was tested by hand. If a manual task is open, it names the task and stops;
   it never closes it for you.
2. **Updates the specification**: moves the story's test cases from `Design` to `Ready`, or
   edits or closes the ones a `MODIFIED` or `REMOVED` story replaces.
3. **Updates the design page** with the story's decisions, now as facts rather than
   proposals.
4. **Closes the story**, and the Feature when all of its stories are closed, with a comment
   saying what changed in the specification.

## 7. A change from start to finish

This follows a real story, **1094 Authentication and security**, through every step.

**1. The idea.** The product owner wants every API endpoint protected by sign-in. A developer
runs something like:

```
/azdo-propose Protect every TaskFlow API endpoint with sign-in, rate limiting and HTTPS only
```

Copilot reads the current specification, then asks its questions in one list, for example
which identity provider to use and where the service runs. The product owner answers:
Microsoft Entra ID, on Azure virtual machines.

**2. The draft.** Copilot shows the user story with the tag `ADDED` and its scenarios, such as
*Reject a request without a token* and *Reject an expired token*; a task checklist with two
items marked `(manual)`; the destination `PhilipsADO\Security`; and its links. The developer
replies "approve", and Copilot creates story 1094 and one test case per scenario in the
Security suite (1140).

**3. Approval.** The product owner opens story 1094 on the board, reads it, adds the tag
`approved` and sets the iteration to `PhilipsADO\Iteration 1`.

**4. Build.** The developer runs `/azdo-apply 1094`. Copilot creates five tasks:

| Task | Title | Kind |
|---|---|---|
| 1135 | Register TaskFlow in Microsoft Entra ID and add sign-in to the web and mobile apps | `manual` |
| 1136 | Validate Entra access tokens on every API endpoint, including the one-hour limit | code |
| 1137 | Add rate limiting on every endpoint | code |
| 1138 | Configure TLS on the Azure virtual machines and confirm disk encryption | `manual` |
| 1139 | Write security tests | code |

It then creates the branch `feature/AB1094-authentication-security`, writes the code and
tests, and opens pull request #1 with this in the description:

```
AB#1094
Fixes AB#1136, Fixes AB#1137, Fixes AB#1139
```

The manual tasks 1135 and 1138 are left out of `Fixes`, because merging code doesn't do them.

**5. Review and merge.** GitHub runs the *Work item reference*, *Tests* and *E2E* checks. A reviewer
approves, and the pull request is merged. Azure Boards closes tasks 1136, 1137 and 1139, and
CI reports the tagged test results to test plan 1091.

**6. Manual tasks.** Whoever registers the app in Entra ID closes task 1135; whoever
configures the virtual machines closes 1138.

**7. Archive.** The developer runs `/azdo-archive 1094`. Copilot checks the tasks, the merge
and the test results, moves the test cases to `Ready`, writes the decisions (Microsoft Entra
ID, Azure virtual machines) into the design page, and closes the story.

At any point, `/azdo` shows which of these steps the story is at.

## 8. Bugs

### Is it a bug?

| What you see | What it is | What to do |
|---|---|---|
| The product does something other than a `Ready` test case or a closed story says | A bug | `/azdo-bug` |
| It crashes, loses or exposes data, or shows an error nobody can act on | A bug, even if no test case mentions it | `/azdo-bug` |
| A story still being built doesn't work yet; its pull request isn't merged | Unfinished work | Fix it on that story's branch. No bug |
| A test failed on a pull request | Unfinished work | Fix it in the pull request. No bug |
| It works as specified, but you want it to work differently, or to do more | A change | `/azdo-propose` |

We track bugs in Azure Boards, not in GitHub issues, so they sit on the same backlog as the
stories and the product owner can rank them together.

### Severity and priority

The person reporting sets the **severity**, how bad it is. The product owner sets the
**priority**, how soon it gets fixed.

| Severity | When |
|---|---|
| 1 - Critical | Data loss or exposure, a security hole, or the product unusable with no workaround |
| 2 - High | A main function broken, and the workaround is hard |
| 3 - Medium | A function broken, with a reasonable workaround |
| 4 - Low | Cosmetic, or a minor inconvenience |

Triage a critical bug the same day, not at the next planning meeting.

### A bug from start to finish

```mermaid
flowchart LR
    A["/azdo-bug<br/>report, with a<br/>test case"] --> B{{"Product owner<br/>triages: priority,<br/>approved, sprint"}}
    B --> C["/azdo-apply<br/>failing test first,<br/>then the fix"]
    C --> D{{"Review, CI,<br/>merge"}}
    D --> E["/azdo-archive<br/>test passed on main,<br/>close the bug"]
```

1. **Report.** `/azdo-bug` creates the Bug (`New`) with its repro steps, severity and
   environment, linked to the story that introduced the behaviour and to a test case. When no
   test case covered the behaviour, it creates one: the spec had a gap, and the fix closes it.
2. **Triage.** The product owner sets the priority, adds `approved` and puts the bug in a
   sprint, or closes it as *Won't fix* or *As designed* with a comment.
3. **Fix.** `/azdo-apply <bug>` writes the test for the bug's test case, tagged `[TC<id>]`,
   and runs it to see it **fail** for the reason the bug describes. Only then does it fix the
   code. The branch is `fix/AB<id>-<short-name>` and the pull request description says
   `Fixes AB#<bug>`.
4. **Merge.** Azure Boards moves the bug to `Resolved`: fixed, but not yet confirmed.
5. **Close.** After CI has reported the test results from `main`, `/azdo-archive <bug>` checks
   that the bug's test case passed and closes the bug. A new test case moves to `Ready`.

### Failures found by CI

A test that fails on `main` after a merge is a bug. Run `/azdo-bug` and say so; Copilot reads
the failed results of the latest run from the test plan and fills in the test case, the error
and the build link.

A test that fails, then passes when the job runs again, is **flaky**. That is a bug too, in
the test rather than the product. Report it, and mark the test `test.fixme` until it is fixed
rather than letting it fail at random; a test nobody trusts stops protecting anything.

## 9. Writing good requirements

Copilot drafts the requirements, but they are only as good as the answers it gets. When you
describe an idea or answer its questions:

- **Describe the problem, not the solution.** "Managers can't see overdue tasks across the
  team" is better than "add an overdue column".
- **Say who it is for and what changes for them.** Each story is written as *As a … I want …
  so that …*.
- **Make it testable.** Every scenario must be something a test can check: a starting state,
  an action, an observable result.
- **Say what is out of scope.** It stops the change growing during the build.
- **Name dependencies.** If the story needs another to be finished first, say so; it becomes
  a *Predecessor* link.
- **Mark work that isn't code.** Registering an application, creating or configuring cloud
  resources, buying a licence, a security sign-off. These become `manual` tasks. When that
  work is large or belongs to another team, make it a story of its own so it doesn't hold
  the code back.

A scenario in the acceptance criteria looks like this:

```gherkin
Scenario: Reject a request without a token
  Given the API is running
  When a client calls an /api endpoint without an Authorization header
  Then the response status is 401
```

### Delta tags

Every story says what it does to the specification:

| Tag | Use when | Must include |
|---|---|---|
| `ADDED` | The behaviour doesn't exist yet | The new scenarios |
| `MODIFIED` | Existing behaviour changes | The new scenarios, a *Related* link to the closed story that introduced the old behaviour, and the old behaviour quoted |
| `REMOVED` | Behaviour goes away | A *Related* link to the story that introduced it, and the behaviour quoted |

`/azdo-archive` uses the tag to update the specification, so a `MODIFIED` or `REMOVED` story
that doesn't say what it replaces can't be archived.

### One story, one behaviour

Prefer several small stories in a Feature over one large story. A Feature is only created
when there is more than one story; don't create one to hold a single story.

### Decisions

Open questions that someone answers during refinement are written on the story under
**Decisions**. They stay proposals until the story is archived; then they move to the
design page. If the design page and a story disagree, Copilot points it out and asks.

## 10. Branches, commits and pull requests

### Branch names

```
feature/AB<story id>-<short-name>
```

For example `feature/AB1094-authentication-security`. If a branch with the story's ID already
exists, locally or on GitHub, Copilot reuses it.

### Commit messages

```
feat: verify Entra ID tokens on every endpoint

AB#1094
```

Every commit references the story with `AB#<id>`. Don't put `Fixes` or `Closes` in commit
messages: a pushed commit message can't be corrected, and Azure Boards acts on it as soon as
the commit reaches `main`.

### Pull request description

```
Protect every API endpoint with Entra ID, rate limiting and HTTPS only.

AB#1094
Fixes AB#1136, Fixes AB#1137, Fixes AB#1139
```

- The links come from the **description** only. `AB#` in the title links nothing.
- Repeat `Fixes` before each task. With one `Fixes` before a list, only the first task
  closes.
- The story itself has `AB#<id>` with no keyword, so merging closes the tasks but leaves the
  story open for `/azdo-archive`.
- Leave `manual` tasks out of `Fixes`.
- Only a merge into `main` closes tasks. Merging into another branch links but changes
  nothing.

### Checks and rules on `main`

| Rule | Applies to |
|---|---|
| Every change arrives through a pull request | Everyone, no exceptions |
| The *Work item reference* check passes: the description contains `AB#<id>` | Everyone |
| The *Tests* and *E2E* checks pass | Everyone |
| `main` can't be force-pushed or deleted | Everyone |
| One approving review | Everyone except repository administrators, who may merge their own pull request |

A pull request that genuinely has no work item, such as an automated dependency update, can
carry the label `no-work-item` to pass the work item check.

## 11. Tests and the test plan

### Test cases are the specification

Each scenario in a story becomes a **Test Case** work item in the capability's test suite,
linked to the story. While the story is being built, its test cases are in `Design`; when
it is archived they move to `Ready`. The `Ready` test cases in a suite describe what that
capability does today.

### Tag automated tests with `[TC<id>]`

A test that checks a test case puts the test case ID in its name:

```js
it('rejects requests without a token on every /api endpoint [TC1116]', async () => { /* ... */ });
it('rejects a token issued more than one hour ago [TC1117]', async () => { /* ... */ });
```

Several tests can carry the same ID; the test case fails if any of them fails. A test case
that can only be tested by hand, such as a sign-in that needs a real person's multi-factor
prompt, gets no tag; say so in the pull request and record the result in Azure Test Plans by
hand.

### Which kind of test

Test each scenario at the lowest level that can check it. Fast tests catch most problems;
slow ones only prove that the pieces work together.

| Level | Checks | Where | Speed |
|---|---|---|---|
| Unit | One function or module: rules, calculations, edge cases | `api/test/` (and later `web/`, `mobile/`) | Milliseconds |
| API | The HTTP interface: status codes, validation, security | `api/test/` | Milliseconds to seconds |
| End-to-end (E2E) | A whole user flow through a real browser | `e2e/tests/<capability>/` | Seconds per test |

Most scenarios belong in unit and API tests. Write an E2E test for the flows a user must
always be able to complete: signing in, opening the task list, adding and finishing a task.
If a story's scenario is about what the user sees or does on a screen, it gets an E2E test.

### End-to-end UI tests

E2E tests use [Playwright](https://playwright.dev) and live in `e2e/`. They follow the same
`[TC<id>]` rule, and each carries a tag for its capability, matching the Area Path:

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

| Tag | Use for |
|---|---|
| `@web`, `@mobile`, `@api`, `@security`, `@performance` | The capability the test belongs to; one per test |
| `@smoke` | The handful of tests that cover the core path and must pass for any release |

**Which tests run when.** Every pull request and every push to `main` runs the whole E2E
suite, while it stays under about ten minutes. When it grows past that, pull requests will
run only `@smoke` and the capabilities they change (`--grep "@smoke|@web"`), and `main` will
keep running everything. Only the results from `main` go to the test plan, so a partial run
never hides a failure there.

**The app under test.** The tests run against the TaskFlow web app at `E2E_BASE_URL`. In CI
that is a repository variable; without it, tests of the app are skipped with a note saying
why, and only the toolchain's own smoke test runs. Until the web app is in this repository,
`E2E_BASE_URL` points at a deployed test environment. Test accounts are dedicated accounts in
a test tenant, never a real person's.

**When an E2E test fails in CI**, download the `e2e-report` artifact from the run. It has
the HTML report, screenshots, and a trace of each retried test, which you can open with
`npx playwright show-trace`. CI retries a failing test twice; a test that passes on a retry
is listed as flaky and should be fixed (see [Bugs](#failures-found-by-ci)).

[`e2e/README.md`](../e2e/README.md) has the details for test authors.

### How results reach Azure Test Plans

```mermaid
flowchart LR
    A[Merge to main] --> B[Tests job<br/>api/test-results.xml]
    A --> C[E2E job<br/>e2e/test-results.xml]
    B --> D[Report test results job<br/>reads the TC tags]
    C --> D
    D --> E[One automated test run<br/>in test plan 1091]
```

On every push to `main`, CI runs the API tests and the E2E tests in parallel, each writing a
JUnit report. The *Report test results* job then runs
`.github/scripts/publish-test-results.mjs` on both reports and creates one automated test run
in plan 1091, with one result per tagged test case. A test case checked by both an API test
and an E2E test fails if either fails. The run's comment links to the GitHub Actions run.
Pull requests run the tests but don't report, so the plan only shows what is merged.

To see the results, open the test plan, select a suite, and look at the **Execute** tab, or
open **Test Plans > Runs**. `/azdo-archive` reads the same results and refuses to archive a
story or bug with a failed test case.

### Running the tests locally

```bash
cd api
npm test          # quick run
npm run test:ci   # also writes test-results.xml

cd ../e2e
npm install
npx playwright install chromium
npx playwright test                       # everything
npx playwright test --grep @smoke         # by tag
npx playwright test --ui                  # interactive, to write or debug a test
```

## 12. Keeping the specification current

`/azdo-archive` is what keeps the documentation true. Without it, the backlog becomes a
list of what was done, with nothing saying what the product does now.

| Source | Holds | Updated by |
|---|---|---|
| Test suites in plan 1091 | Current behaviour, as scenarios, per capability | `/azdo-archive` |
| [TaskFlow Design Document](https://dev.azure.com/pipelineonazure/PhilipsADO/_wiki/wikis/PhilipsADO.wiki/169) | Architecture and decisions that apply across stories | `/azdo-archive`, from each story's Decisions |
| User stories | Proposed changes, open questions, decisions while in progress | `/azdo-propose`; read-only once archived |

Archive a story soon after its pull request merges and its tasks close. `/azdo` puts stories
that are ready to archive first in its recommendations for this reason.

## 13. Administration

These settings are made once by an administrator. Copilot can't make them, because neither
MCP server offers them; when a command needs one, it says exactly what to do and where, and
waits for you to confirm.

### Azure DevOps (project administrator)

| Task | Where |
|---|---|
| Add a capability (Area Path) under `PhilipsADO` | Project settings > Boards > Project configuration > Areas |
| Make sure the team sees sub-areas: **Include sub areas** must be on for `PhilipsADO` | Project settings > Boards > Team configuration > Areas |
| Connect or check the GitHub repository | Project settings > GitHub connections |
| Show bugs on the backlog with the stories: choose **Bugs are managed with requirements** | Project settings > Boards > Team configuration > Working with bugs |
| Add sprints | Project settings > Boards > Project configuration > Iterations |
| Give people the Test Plans access level | Organization settings > Users |

After adding a capability, `/azdo-propose` creates its test suite the first time a story is
filed under it.

### GitHub (repository administrator)

| Task | Where |
|---|---|
| Branch rules on `main` (two rulesets: *Pull requests and checks*, and *Review*) | Settings > Rules > Rulesets |
| CI secrets | Settings > Secrets and variables > Actions > Secrets |
| `E2E_BASE_URL`, the web app the E2E tests run against | Settings > Secrets and variables > Actions > Variables |

The CI report needs four repository secrets:

| Secret | Value |
|---|---|
| `AZDO_ORGANIZATION` | `pipelineonazure` |
| `AZDO_PROJECT` | `PhilipsADO` |
| `AZDO_TEST_PLAN_ID` | `1091` |
| `AZDO_TOKEN` | An Azure DevOps personal access token with **Test Management (Read & write)** only |

Without them, CI skips the report and shows a notice. The token expires: create it with an
expiry date, put a reminder in the calendar a week before, and replace the secret before it
runs out. They are secrets rather than variables because this repository's Actions logs are
public.

Branch rules need a public repository, or a private one on GitHub Pro, Team or Enterprise.

### Onboarding a new team member

1. Add them to the `PhilipsADO` project in Azure DevOps, with *Basic + Test Plans* if they
   will create test plans or suites.
2. Give them write access to the GitHub repository.
3. Point them to [Getting started](#5-getting-started).

## 14. Troubleshooting

**Copilot says the Azure DevOps (or GitHub) server is missing or not signed in.**
Start the server and sign in from your MCP settings: in VS Code, **MCP: List Servers** >
**ado** > **Start**; in Copilot CLI, `/mcp`. Make sure you opened the repository folder
itself, so the host reads `.mcp.json`. Copilot stops rather than working around a missing
server; this is deliberate.

**The `/azdo…` commands don't appear.**
Start a new Copilot session or reload VS Code. The commands are read from `.github/skills/`
when a session starts. Check that you are on a branch that has them.

**`/azdo-apply` refuses to start.**
The story is missing the `approved` tag or a sprint. Copilot says which. The product owner
adds them; an `Active` state alone doesn't count.

**The *Work item reference* check fails.**
Add `AB#<story id>` to the pull request **description** (not the title) and save; the check
runs again.

**The pull request doesn't appear on the work item.**
It can take a minute. If it still doesn't appear, check **Project settings > GitHub
connections** in Azure DevOps and make sure the repository is listed. Links only come from
the description.

**Merging didn't close the tasks.**
Check that each task had its own `Fixes` (`Fixes AB#1, Fixes AB#2`), that the pull request
merged into `main`, and that the task isn't a `manual` one.

**CI shows "Set the AZDO_ORGANIZATION … secrets to report results".**
One of the four secrets is missing. See [Administration](#github-repository-administrator).

**CI's report step fails with "did not return JSON; check AZDO_TOKEN".**
The token has expired or lacks the Test Management scope. Azure DevOps answers a bad token
with a sign-in page rather than an error. Create a new token and replace the secret.

**The CI log says "Not in test plan 1091, so not reported: TC…".**
A `[TC<id>]` tag names a test case that isn't in any suite of plan 1091, so its result was
skipped. Fix the ID in the test name, or add the test case to its capability's suite.

**Copilot asks for an Area Path that doesn't exist.**
A project administrator creates it under `PhilipsADO`, then you tell Copilot it's done.

**A story disappears from the team's backlog.**
It is filed under an Area Path the team doesn't include. Turn on **Include sub areas** for
`PhilipsADO` in the team's area settings.

**In a work item comment, `#1` turned into a link to work item 1.**
Azure DevOps links every `#<number>` in comments to a work item. Write "pull request 1" or
use the full GitHub URL.

**The E2E job passes, but the app's tests show as skipped.**
`E2E_BASE_URL` isn't set. Set the repository variable to the test environment's address.

**An E2E test passes locally but fails in CI.**
Download the `e2e-report` artifact and open the trace of the failed attempt. The usual causes
are timing (wait for an element with `expect(...)`, never a fixed delay), test data left by
an earlier test, or a difference between your environment and the one in `E2E_BASE_URL`.

**A new bug doesn't appear on the backlog.**
The team shows bugs as tasks. A project administrator chooses **Bugs are managed with
requirements** under the team's **Working with bugs** setting.

**`/azdo-archive` won't close a resolved bug.**
Its test case failed, or has no result yet from `main`. Wait for CI on `main` to finish and
report, then run it again. If the test failed, the bug isn't fixed: reopen it by setting it
back to `Active`.

## 15. Changing the workflow

The commands are ordinary files in the repository, and the team owns them. They started from
the open-source [AzDOSpec](https://github.com/Gn0m0-dei/azdospec) project (MIT licence) but no
longer follow it.

| To change | Edit |
|---|---|
| Rules for every step: approval, manual tasks, tools, hard rules | `.github/skills/azdo/references/rules.md` |
| How one step works | `.github/skills/azdo/references/init.md`, `propose.md`, `bug.md`, `apply.md` or `archive.md` |
| Work item types, fields, links and tags | `.github/skills/azdo/references/work-items.md` |
| Stages and the next-step menu | `.github/skills/azdo/references/wizard.md` |
| A command's name or description | Its `SKILL.md` front matter |
| The CI checks and test reporting | `.github/workflows/` and `.github/scripts/` |
| E2E settings: browsers, retries, reports | `e2e/playwright.config.js` |

Change a workflow file through a pull request like any other code, with a task in Azure
Boards. After the change merges, everyone picks it up by pulling `main` and starting a new
Copilot session. The maintainer notes are in
[`.github/skills/azdo/README.md`](../.github/skills/azdo/README.md).

## 16. Reference

### Project settings

| Setting | Value |
|---|---|
| Azure DevOps organization | `pipelineonazure` |
| Project | `PhilipsADO`, Agile process |
| Team | PhilipsADO Team |
| Sprints | `PhilipsADO\Iteration 1`, `Iteration 2`, `Iteration 3` |
| Test plan | 1091 (root suite 1092) |
| Design page | `/TaskFlow Design Document` |
| GitHub repository | `huangyingting/PhilipsADO`, connected to Azure Boards |
| Default branch | `main` |

### Local settings written by `/azdo-init`

| Key | Value here | Meaning |
|---|---|---|
| `azdospec.organization` | `pipelineonazure` | Azure DevOps organization of the backlog |
| `azdospec.project` | `PhilipsADO` | Project of the backlog |
| `azdospec.area-root` | `PhilipsADO` | Area Path the capabilities sit under |
| `azdospec.spec-store` | `testplans` | Where the current specification is kept: `testplans`, `wiki`, `epic` or `none` |
| `azdospec.test-plan-id` | `1091` | The specification test plan |
| `azdospec.repo-host` | `github` | `github` (connected), `azure-repos`, or `external` (not linked) |
| `azdospec.design-page` | `/TaskFlow Design Document` | Wiki page that receives archived decisions |

See them with `git config --local --get-regexp '^azdospec\.'`.

### Story states (Agile)

| State | Means here |
|---|---|
| New | Drafted; waiting for approval and a sprint |
| Active | Work has started (set by `/azdo-apply`) |
| Resolved | Not used by the workflow |
| Closed | Archived: delivered and in the specification |
| Removed | Abandoned without being built |

### Bug states (Agile)

| State | Means here |
|---|---|
| New | Reported; waiting for triage |
| Active | Being fixed (set by `/azdo-apply`) |
| Resolved | The fix is merged (set by Azure Boards from `Fixes AB#<id>`); waiting for its test to pass on `main` |
| Closed | Confirmed fixed (set by `/azdo-archive`), or closed at triage as *Won't fix* or *As designed* |

### What Copilot will and won't do

| Copilot will | Copilot won't |
|---|---|
| Ask before creating anything from a draft | Invent requirements or acceptance criteria |
| Create tasks, branches, commits and pull requests for an approved story | Add the `approved` tag on its own judgement |
| Post progress comments at milestones | Post working notes or long transcripts to Azure DevOps |
| Tell you exactly which setting an administrator must change | Change admin settings, secrets or branch rules |
| Report every item it creates with its ID and link | Close a `manual` task, or merge a pull request |
| Stop and say so when a server is unavailable | Ask for, receive or store a token |

### Glossary

| Term | Meaning |
|---|---|
| Capability | A part of the product, represented by an Area Path and a test suite |
| Change | One idea, delivered as one or more user stories, grouped under a Feature when there are several |
| Delta tag | `ADDED`, `MODIFIED` or `REMOVED`: what a story does to the specification |
| Living specification | The `Ready` test cases in each capability's suite, describing current behaviour |
| Manual task | A task tagged `manual`; done and closed by a person, not by merging code |
| MCP server | A service that gives Copilot tools for another system, such as Azure DevOps or GitHub |
| `AB#<id>` | A reference to an Azure Boards work item in GitHub commits and pull requests |
| `[TC<id>]` | A reference to a test case in an automated test's name |
| E2E test | An end-to-end test that drives the product through a real browser, in `e2e/` |
| Flaky test | A test that sometimes fails and sometimes passes on the same code; treated as a bug |
| Severity / Priority | How bad a bug is (set by the reporter) / how soon it is fixed (set by the product owner) |
