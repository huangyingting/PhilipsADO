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
as requirements with testable acceptance criteria, and the product owner approves it. One
developer then claims it, the code implements exactly those requirements, the tests prove
it on the merged code, and the specification is updated to say what the product does now.

The plan and the record of the work live in **Azure DevOps**: the backlog in Azure Boards,
the acceptance tests in Azure Test Plans, and the design in the project wiki. The code lives
in **GitHub**. The two are connected through the Azure Boards app, so commits and pull
requests show up on the work items they deliver.

GitHub Copilot does the routine work through five commands, plus one that tells you where
things stand:

```mermaid
flowchart LR
    A["/azdo-init<br/>connect a clone<br/>(once)"] --> B["/azdo-propose<br/>draft or refine<br/>stories and test cases"]
    B --> C{{"Product owner<br/>approves"}}
    C --> D["/azdo-apply<br/>claim, branch,<br/>code, pull request"]
    D --> E{{"Review, CI,<br/>merge"}}
    E --> F["/azdo-archive<br/>check the evidence,<br/>update the spec, close"]
    S["/azdo<br/>what's waiting<br/>for you"] -.-> B & D & F
```

The hexagon-shaped steps are done by people. Copilot never approves a requirement, never
takes an item someone else owns, never merges a pull request, and never closes a task that
only a person can do.

Bugs take a shorter road through the same steps: `/azdo-bug` reports one, the product owner
triages it, a developer claims and fixes it with `/azdo-apply`, and `/azdo-archive` closes it.
See [Bugs](#8-bugs).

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
| Change | Feature | `/azdo-propose`, or anyone on the board | Only when a change has more than one story |
| Requirement | User Story | `/azdo-propose`, or anyone on the board | One behaviour change, with Gherkin acceptance criteria and a short checklist |
| Test case | Test Case | `/azdo-propose` | One per scenario, linked to its story with *Tested By* |
| Task | Task | `/azdo-apply` | Only for work a person outside the code must do (`manual`), or when a story is split between developers |
| Defect | Bug | `/azdo-bug` | Something that doesn't work as specified; `Tested By` the test case that proves it fixed |

A story or Feature someone filed on the board is refined with `/azdo-propose <id>` rather
than copied.

### Tags

| Tag | On | Means | Added by |
|---|---|---|---|
| `azdospec` | Everything the workflow creates | Belongs to this workflow | Copilot |
| `ADDED` / `MODIFIED` / `REMOVED` | User stories | What the story does to the specification | Copilot, in the draft |
| `approved` | User stories and bugs | The product owner approved it for development, when the team uses the tag (below) | **The product owner only** |
| `manual` | Tasks | Work no code change can do, such as registering an app or configuring a server | Copilot, from the draft |

### Approval and ownership

In the Agile process, `Active` only means that someone has started. It does not mean the
story was approved. A story or bug is **ready** when the product owner has approved its
scope, which the team records in one way, set by `/azdo-init` as `azdospec.readiness`:

| Mode | The product owner | Used here |
|---|---|---|
| `tag` | Adds the tag `approved` | **Yes**, for now |
| `column` | Moves the card to the **Ready** column of the team's board (the state stays `New`) | Not yet: the team board has no Ready column, and bugs are shown as tasks |

A sprint is optional: plan with iterations if the team wants to, but `/azdo-apply` doesn't
require one.

**One owner at a time.** A ready item is unassigned, or assigned to the developer chosen at
planning. `/azdo-apply` claims it for you in one revision-checked update, setting *Assigned
To* and `Active` together, so two people can't claim the same item. If someone else already
owns it, Copilot stops and tells you who. Taking it over needs their agreement, or the team
lead's, and a comment on the item. When two people work on one story, the story keeps one
owner and the parts become tasks.

**Scope changes need the product owner.** Once a story is approved, a change to its
behaviour or acceptance criteria goes back to the product owner, with
`/azdo-propose <id> <change>`. Fixing a typo doesn't.

### Stages

`/azdo` places every story and bug in exactly one stage, from its state, readiness and owner:

| Stage | State | What happens next |
|---|---|---|
| Draft | `New`, not approved | The product owner approves it, or rejects it with a reason. A bug here is *waiting for triage* |
| Ready | `New`, approved | A developer claims it with `/azdo-apply <id>` |
| In progress | `Active`, assigned | Its owner builds it and gets the pull request merged |
| Awaiting verification | `Resolved` | Manual tasks are closed by their owners; then the owner runs `/azdo-archive <id>` |
| Done | `Closed` | Nothing |

`/azdo` shows what is waiting for you first, then the team's queue.

### Dependencies

When one story needs another to be done first, the story that waits gets a *Predecessor*
link to the one it needs. `/azdo` won't recommend building a story whose predecessors aren't
archived. Stories in different capabilities that affect each other get a *Related* link.

## 4. Roles

| Role | Does | Typical actions |
|---|---|---|
| **Product owner** | Decides what is built and when | Describes the need, reviews drafts, approves stories, triages bugs, decides on scope changes while work is in progress |
| **Reporter** | Raises a need or a problem | Files a story or Feature on the board, or runs `/azdo-bug`; confirms Copilot's draft. Confirming files it; it doesn't approve it |
| **Developer** | Builds approved stories and fixes bugs with Copilot | Claims an item with `/azdo-apply`, reviews and corrects the code Copilot writes, keeps tests tagged, runs `/azdo-archive` |
| **Reviewer** | Checks the pull request | Reviews the code and tests, approves the pull request |
| **Verifier**, or **owner of a manual task** | Does a check or work outside the code | Registers the app, configures the server, checks a flow by hand; records what they did and on which build, then closes the task |
| **Project administrator** (Azure DevOps) | Keeps the project structure | Creates Area Paths, manages the GitHub connection, team settings and board columns |
| **Repository administrator** (GitHub) | Keeps the repository safe | Maintains branch rules and secrets, renews the CI token |

One person can hold several roles. On a small team the developer is often the reviewer too;
the branch rules allow a repository administrator to merge their own pull request, but
everyone else needs a reviewer.

*Assigned To* always names the person accountable for the item right now: the developer
while it is being built and verified, the person who will do a manual task. Copilot works as
whoever is signed in, and never assigns work to someone who didn't agree to it.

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
git config --local azdospec.team "PhilipsADO Team"
git config --local azdospec.readiness tag
```

### Step 4: Check it works

```
/azdo
```

You should see what is waiting for you, then a table of the current stories and their
stages, followed by a question offering the next step. If Copilot says a server is missing or not signed in, see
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

Reads Azure Boards and GitHub and changes nothing. It shows **what is waiting for you** —
items assigned to you, pull requests waiting for your review — then every open story and bug
with its stage and owner, and recommends one next step. With an ID it reports on that item
only. If a server can't be reached, it says what it couldn't read rather than showing an
empty list.

It recommends, in this order: a critical bug; your own item that is ready to verify and
archive; your own work in progress or a review waiting for you; a ready item, yours first,
then an unassigned one whose predecessors are done; for a product owner, drafts and bugs
waiting for triage; and finally `/azdo-propose` when there is nothing at all.

Approving is done on the board by the product owner. `/azdo` says what they need to do but
never does it.

### `/azdo-init` — connect a clone (once per clone)

Writes the `azdospec.*` settings described in [Getting started](#step-3-connect-your-clone).
Run it again to change them. It also checks for the test plan, the design page, the team, how
approval is recorded, the team's area and bug settings and the branch rules, and tells you
what is missing and who can fix it.

### `/azdo-propose` — draft, refine or revise a change

```
/azdo-propose Let users share a task list with other team members, read-only
/azdo-propose 1095
/azdo-propose 1094 Also reject tokens issued for another application
```

With an idea, Copilot drafts a new change. With the ID of a story or Feature someone filed on
the board, it refines that item — adding acceptance criteria, child stories and test cases —
instead of creating a copy. With an ID and a change, it revises a story that is already ready
or in progress.

1. **Reads the current specification** of the capabilities the idea touches, so it doesn't
   propose something that already exists.
2. **Asks what it doesn't know**, in one numbered list: the problem, who it is for, what is
   out of scope, what it depends on. It never invents requirements or acceptance criteria.
   If you ask it to choose for you, it records its choice under **Decisions** on the story,
   marked as proposed, so the product owner sees it.
3. **Shows the whole draft**: the Feature (if there is more than one story), each story with
   its delta tag and Gherkin scenarios, dependencies, a short checklist with manual items and
   who will do them, the test cases, and where each item will go.
4. **Creates or updates it only after you confirm.** Stories are created as drafts (`New`),
   with one test case per scenario in the capability's test suite, in the `Design` state.
   Your confirmation files the draft; the product owner still approves it.

A **revision** of an approved story shows what changes against what was approved. Changed
behaviour or acceptance criteria are written only after the product owner decides, and the
decision is recorded with them on the story; `/azdo-apply` won't build changed criteria
without it. The story's `Ready` test cases are never edited before the change
ships; changed scenarios get new `Design` cases that replace them at archive.

If a capability doesn't exist yet, Copilot asks you to have a project administrator create
its Area Path first. If what you describe is really something broken, Copilot says so and
offers `/azdo-bug` instead.

### `/azdo-bug <what went wrong>` — report a bug

```
/azdo-bug The task list still shows a task after I delete it and refresh the page
```

1. **Checks it is a bug** and not unfinished work, a test or environment problem, or a new
   wish. See [Bugs](#8-bugs).
2. **Asks for the facts it doesn't have**: steps to reproduce, expected and actual result,
   environment and version, how often it happens, the impact, and who should check the fix if
   it needs a person. It proposes a severity and says why.
3. **Finds what it belongs to**: the capability, the test case that describes the expected
   behaviour, the story that introduced it, and any open bug that looks the same.
4. **Shows the draft** and creates it only after you confirm: the Bug, its links, and a new
   test case in `Design` when no existing one covers the behaviour. The bug is left
   unassigned, in the product owner's triage queue.

### `/azdo-apply [id]` — claim and build a ready story or bug

```
/azdo-apply 1094
```

1. **Checks readiness**: approved (the `approved` tag here), acceptance criteria present,
   predecessors done, and nobody else assigned. If something fails, it says what and who can
   fix it, and stops.
2. **Claims it** for you: *Assigned To* and `Active` in one update that fails if anyone
   changed the item since it was read. If someone else got there first, it stops.
3. **Creates tasks only where people are needed**: one per `(manual)` checklist entry,
   assigned to the person named, and code tasks only when the draft split the work. The
   checklist stays in the story, and Copilot ticks it as entries are done.
4. **Creates or reuses the branch** `feature/AB<id>-<short-name>`, never someone else's.
5. **Implements** the story with tests. Each commit message ends with `AB#<id>`. Each test
   that checks a test case carries `[TC<id>]` in its name. If the scope turns out to be wrong,
   it stops and suggests `/azdo-propose <id> <change>`.
6. **Opens the pull request**, asks for a reviewer, and checks that Azure Boards linked it.
   The pull request that finishes the story says `Resolved AB#<id>`; an earlier, partial one
   says just `AB#<id>`.
7. **Comments once** on the story: the pull request, and what remains, with names.

The code is yours to review. Copilot writes it in your working copy; read it, run it and
correct it before you ask for a review.

For a bug it uses a `fix/AB<id>-<short-name>` branch and writes the failing test first.

**Several rounds on one story.** You don't need `/azdo-apply` for every round. Within one
pull request, keep working in the same conversation, or just commit and push to the branch.
Run `/azdo-apply <id>` again when you come back in a new session or start the next pull
request: it sees the story is already yours and `Active`, skips the claim, reuses the
branch, tasks and open pull request, and picks up from the unticked checklist entries. After
one part is merged, the next part starts on a new branch from `main`
(`feature/AB<id>-<short-name>-2`). Every part says `AB#<id>`; only the last one says
`Resolved AB#<id>`.

### `/azdo-archive [id]` — verify and close a delivered story or bug

```
/azdo-archive 1094
```

1. **Checks it is delivered**: the final pull request merged into `main` and not reverted,
   every checklist entry ticked, every task closed — a `manual` task by the person who did
   it. If the story is still `Active` although its final pull request merged, the owner's
   archive records `Resolved` first, with the pull request and commit.
2. **Checks the evidence** for the merged commit, not the latest run: the CI run for that
   commit, the tagged tests in its reports, and the result published to the test plan. A
   skipped UI test, a green job that published nothing, or a run from another branch is not
   evidence. A check done by hand needs who did it, on which build, and the result.
3. **Updates the specification** one write at a time, each guarded against someone else's
   edit: moves the story's test cases from `Design` to `Ready`, closes the ones a `MODIFIED` or
   `REMOVED` story replaces once nothing else uses them, and adds the story's decisions to the
   design page, keeping anything someone else changed there.
4. **Closes the story last**, and the Feature when its outcome is met, with a comment saying
   what changed. If something fails halfway, running it again picks up where it stopped.

*Closed* means verified on `main`, not released to users.

## 7. A change from start to finish

An example of a story going through every step. The IDs are illustrative.

**1. The idea.** An end user files a Feature on the board: *Share a task list*. A developer
runs `/azdo-propose <feature id>`. Copilot reads the Feature and the current specification of
the Web capability, then asks its questions in one list: who can see a shared list, whether
they can edit it, what happens when access is removed.

**2. The draft.** Copilot shows two stories under the Feature, each `ADDED`, with scenarios
such as *A viewer sees the shared list* and *A viewer can't edit a task*; a checklist with one
entry marked `(manual)` for the product owner to confirm the wording of the invitation email;
one test case per scenario; and the destination `PhilipsADO\Web`. The reporter confirms, and
Copilot creates the stories and test cases, in `Design`.

**3. Approval.** The product owner reads the stories on the board and adds `approved` to the
first one. It is now ready; nobody owns it yet.

**4. Build.** A developer runs `/azdo-apply <story id>`. Copilot claims the story — assigned to
the developer, `Active` — and creates one `manual` task, assigned to the product owner. It
creates `feature/AB<id>-share-task-list`, writes the code and tests tagged `[TC<id>]`, including
an E2E test for the viewer's flow, and opens the pull request:

```
Lets the owner of a task list share it read-only with team members.

Resolved AB#<story id>
```

**5. Review and merge.** GitHub runs the *Work item reference*, *Tests* and *E2E* checks. A
reviewer approves and the pull request is merged into `main`. The story should move to
`Resolved`; CI runs the tests on `main` and reports the tagged results to test plan 1091.

**6. Manual task.** The product owner checks the invitation email on the test environment,
writes what they saw and on which build in the task, and closes it.

**7. Archive.** The developer runs `/azdo-archive <story id>`. Copilot confirms the merge, the
ticked checklist and the closed task, finds the CI run for the merge commit, checks that every
tagged test ran and passed — including the E2E test, against a deployment of that build —
moves the test cases to `Ready`, adds the decisions to the design page and closes the story.

At any point, `/azdo` shows which of these steps the story is at and who has to act.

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
    A["/azdo-bug<br/>report, with a<br/>test case"] --> B{{"Product owner<br/>triages: priority,<br/>approves"}}
    B --> C["/azdo-apply<br/>claim, failing test<br/>first, then the fix"]
    C --> D{{"Review, CI,<br/>merge"}}
    D --> E["/azdo-archive<br/>test passed on the<br/>merged code, close"]
```

1. **Report.** `/azdo-bug` creates the Bug (`New`, unassigned) with its repro steps, severity
   and environment, linked to the story that introduced the behaviour and to a test case. When
   no test case covered the behaviour, it creates one: the spec had a gap, and the fix closes
   it.
2. **Triage.** The product owner sets the priority and approves it, or closes it as *Won't
   fix*, *As designed* or a duplicate with a comment. Filing a bug, even a critical one, isn't
   approval to start.
3. **Fix.** A developer runs `/azdo-apply <bug>`, which claims it, writes the test for the
   bug's test case, tagged `[TC<id>]`, and runs it to see it **fail** for the reason the bug
   describes. Only then does it fix the code. The branch is `fix/AB<id>-<short-name>` and the
   pull request description says `Resolved AB#<bug>`.
4. **Merge.** The bug moves to `Resolved`: fixed, but not yet confirmed.
5. **Close.** `/azdo-archive <bug>` checks that the bug's test passed on the merged code, and
   that whoever was to check the fix by hand has done so, then closes the bug. A new test case
   moves to `Ready`.

### Failures found by CI

When a test fails on `main` after a merge, work out what failed before filing anything.
`/azdo-bug` reads the failing run for that commit and its results:

| The failure | What it is |
|---|---|
| The product no longer does what a `Ready` test case says | A bug in the product: `/azdo-bug` |
| The test fails, then passes when the job runs again | A **flaky** test: a bug in the test, not the product. Report it, and mark the test `test.fixme` until it is fixed, with someone assigned to fix it |
| The environment, the network, a missing secret or report | Not a product bug: tell whoever runs CI |

A story whose own test fails during `/azdo-archive` goes back to its developer. A failure
caused by something else doesn't reopen or reassign that story.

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
| `MODIFIED` | Existing behaviour changes | The new scenarios, a *Related* link to the closed story that introduced the old behaviour, the old behaviour quoted, and new `Design` test cases each *Related* to the `Ready` case they replace |
| `REMOVED` | Behaviour goes away | A *Related* link to the story that introduced it, the behaviour quoted, the test cases it retires, and how the removal is checked |

`/azdo-archive` uses the tag to update the specification, so a `MODIFIED` or `REMOVED` story
that doesn't say what it replaces can't be archived. A refactoring that changes no behaviour
has no delta tag: its description says "no spec change" and names the tests that must keep
passing.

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
fix/AB<bug id>-<short-name>
```

For example `feature/AB1094-authentication-security`. If a branch with the item's ID already
exists and is yours, Copilot reuses it; it never pushes to a branch someone else is working on.

### Commit messages

```
feat: verify Entra ID tokens on every endpoint

AB#1094
```

Every commit references the item with `AB#<id>`. Don't put `Fixes`, `Resolved` or `Closes` in
commit messages: a pushed commit message can't be corrected, and Azure Boards acts on it as
soon as the commit reaches `main`.

### Pull request description

```
Protect every API endpoint with Entra ID, rate limiting and HTTPS only.

Resolved AB#1094
```

| This pull request | Description carries |
|---|---|
| Finishes the story or bug | `Resolved AB#<id>`: on merge into `main` the item moves to `Resolved`, ready to verify |
| Is one part of a larger story, with more to come | `AB#<id>` only: links without changing the state |
| Finishes a code task, when the story has them | `Fixes AB#<task id>`, repeated before each task |

- The links come from the **description** only. `AB#` in the title links nothing.
- Never `Fixes AB#<story>`: in this process it would close the story straight away and skip
  the verification in `/azdo-archive`.
- Leave `manual` tasks out: merging code doesn't do them.
- Only a merge into `main` changes a state. Merging into another branch links but changes
  nothing.
- If the item doesn't move to `Resolved` after the merge, nothing is lost: `/azdo-archive`
  records it after confirming the merge.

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
open **Test Plans > Runs**. `/azdo-archive` reads the run for the merge commit, and the test
reports behind it, before it closes anything.

Know what a result does and doesn't say:

- A test case gets **one** outcome for all of its tests: if the API test passed and the E2E
  test was skipped, the case still shows *Passed*. Archive reads the test reports to tell.
- The outcome is written to **every** point of the case in the plan, whatever configuration
  the point names. CI runs on Ubuntu with Chromium; a point labelled *Windows 10* proves
  nothing about Windows.
- If the secrets are missing, *Report test results* shows green and publishes nothing. A
  green job is not a published run.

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

Archive a story soon after its pull request merges and its tasks close. `/azdo` recommends
your own items that are ready to verify before new work for this reason.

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
| To approve by board column (`azdospec.readiness column`): add a **Ready** column after New, mapped to `New` for both User Story and Bug; bugs must be managed with requirements first | The team's board > Settings > Columns |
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
The story isn't approved, has no acceptance criteria, waits for a predecessor, or belongs to
someone else. Copilot says which. The product owner approves; an `Active` state alone doesn't
count, and a sprint isn't needed.

**`/azdo-apply` says someone else claimed the item.**
They got there first, or it was assigned at planning. Talk to them: a handoff needs their
agreement, or the team lead's, and a comment on the item.

**The *Work item reference* check fails.**
Add `AB#<story id>` to the pull request **description** (not the title) and save; the check
runs again.

**The pull request doesn't appear on the work item.**
It can take a minute. If it still doesn't appear, check **Project settings > GitHub
connections** in Azure DevOps and make sure the repository is listed. Links only come from
the description.

**Merging didn't move the story or bug to `Resolved`.**
Check that the description said `Resolved AB#<id>` (not in the title), that the pull request
merged into `main`, and that the repository is listed under **GitHub connections**. Either
way, `/azdo-archive` records `Resolved` after confirming the merge.

**Merging didn't close the code tasks.**
Check that each task had its own `Fixes` (`Fixes AB#1, Fixes AB#2`), and that the task isn't a
`manual` one.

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

**`/azdo-archive` won't close a resolved story or bug.**
It says what is missing: an open task, an unticked checklist entry, or evidence for the merge
commit — a failed, skipped or unpublished test, or no run for that commit yet. Wait for CI on
`main`, or rerun it, then run archive again. If the change itself is wrong, it isn't done:
the owner sets it back to `Active` and fixes it.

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
| `azdospec.team` | `PhilipsADO Team` | The team whose board and settings the workflow reads |
| `azdospec.readiness` | `tag` | How the product owner approves: `tag` (`approved`) or `column` (Ready column). Unset means `tag` |

See them with `git config --local --get-regexp '^azdospec\.'`.

### Story states (Agile)

| State | Means here |
|---|---|
| New | Drafted. Ready once the product owner approves it |
| Active | Claimed and being built (set by `/azdo-apply`) |
| Resolved | The final pull request is merged (from `Resolved AB#<id>`); waiting for verification |
| Closed | Verified on `main` and in the specification (set by `/azdo-archive`) |
| Removed | Rejected or abandoned without being built, with a reason |

### Bug states (Agile)

| State | Means here |
|---|---|
| New | Reported; waiting for triage, or approved and waiting for a developer |
| Active | Claimed and being fixed (set by `/azdo-apply`) |
| Resolved | The fix is merged (from `Resolved AB#<id>`); waiting for its test to pass on the merged code |
| Closed | Confirmed fixed (set by `/azdo-archive`), or closed at triage as *Won't fix*, *As designed* or a duplicate, with a comment |

### What Copilot will and won't do

| Copilot will | Copilot won't |
|---|---|
| Ask you to confirm a draft before creating or changing anything from it | Invent requirements, acceptance criteria or repro steps |
| Claim a ready item for you, and build it up to a pull request | Approve work, add the `approved` tag or move a card to Ready |
| Stop when an item belongs to someone else, and say who | Take over someone else's item, or push to their branch |
| Check the evidence for the merged commit before closing anything | Treat a skipped test or a green job with nothing published as a pass |
| Guard its updates so it doesn't overwrite someone else's change | Close a `manual` task, or merge a pull request |
| Tell you exactly which setting an administrator must change | Change admin settings, secrets or branch rules |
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
| Ready | Approved by the product owner for development and not yet claimed: the `approved` tag, or the Ready column, depending on `azdospec.readiness` |
| Claim | `/azdo-apply` assigning an item to you and setting it `Active` in one update that fails if someone changed it first |
| Evidence | The CI run for the merge commit, its test reports and the published result, plus any manual check with who, which build and the result |
