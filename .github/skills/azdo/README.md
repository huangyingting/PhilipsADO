# AzDoSpec skills for this repository

Spec-driven development with the backlog, wiki and test plans in Azure DevOps and the
code in GitHub. 

This file is for whoever maintains the skills. For how to use the workflow, see the
[development workflow guide](../../../docs/workflow.md).

## Commands

| Command | What it does |
|---|---|
| `/azdo` | Shows what is waiting for you, where every requirement and bug stands, and the next step. Only reads |
| `/azdo-init` | Connects this clone to the Azure DevOps project, team and approval mode (once per clone) |
| `/azdo-propose <idea>` or `<id> [change]` | Drafts a change, refines a story or Feature already on the board, or revises one in progress; writes after confirmation |
| `/azdo-bug <what went wrong>` | Reports a bug with its repro steps and test case, after confirmation |
| `/azdo-apply [id]` | Claims a ready requirement or bug for you and builds it, up to a linked pull request |
| `/azdo-archive [id]` | Checks a delivered item's evidence on the merged code, updates the spec and closes it |

## How work moves

1. `/azdo-propose` creates the requirements as drafts, each in its capability's area path,
   with acceptance criteria, a checklist and `Design` test cases. The reporter confirms the
   draft; that files it, it doesn't approve it.
2. The product owner approves a requirement for development. The team's mode,
   `azdospec.readiness`, says how: the tag `approved` (`tag`, the default) or the Ready
   column of the team's board (`column`). A sprint is optional.
3. A developer runs `/azdo-apply`, which claims the item in one revision-checked update
   (assignee and `Active` together), creates tasks only for manual or split work, and opens a
   pull request. Tests that check a test case carry `[TC<id>]` in their name.
4. The pull request needs `AB#<id>` in its description, passing tests and a review. The one
   that finishes the item says `Resolved AB#<id>`; merging it into `main` should move the item
   to `Resolved`, and if it doesn't, `/azdo-archive` records it after confirming the merge.
5. Whoever does a `manual` task closes it with what they checked. `/azdo-archive` then checks
   the checklist, the tasks and the test results for the merged commit, moves the test cases
   to `Ready`, updates the design page with its ETag, and closes the item last.

A bug takes the same road, shorter: `/azdo-bug` files it with a test case, the product owner
triages it, `/azdo-apply` claims it and fixes it test first, and `/azdo-archive` closes it once
its test passed on the merged code.

The design behind this, and what the pilot showed, is in
[workflow-v2-design.md](../../../docs/workflow-v2-design.md).
## Where to change what

This folder holds `/azdo` and everything the commands share. The other command
skills (`../azdo-*/SKILL.md`) are a few lines each that load `references/rules.md`
and one procedure. Change behaviour in the shared files, not in the commands, so
every step stays consistent.

| To change | Edit |
|---|---|
| Rules every step follows: roles, approval, ownership, concurrency, manual tasks, privacy, commands | `references/rules.md` |
| How a step works | `references/init.md`, `propose.md`, `bug.md`, `apply.md` or `archive.md` |
| Work item types, fields, links and tags | `references/work-items.md` |
| How progress is worked out and the next step offered | `references/wizard.md` |
| How test results reach the test plan | `../../scripts/publish-test-results.mjs`, `../../workflows/ci.yml` |
| A command's name, hint text or menu description | That command's `SKILL.md` frontmatter |

To add a step, create `../azdo-<step>/SKILL.md` that links to
`../azdo/references/rules.md` and a new procedure in `references/`, then add it to
the tables in `references/rules.md` and `references/wizard.md`.

## Tools

Copilot works through two MCP servers, with no command-line fallback:

- **Azure DevOps**, the `ado` entry in the repository's `.mcp.json`. Each user signs
  in to it once from their MCP settings.
- **GitHub**, the server that comes with VS Code, Copilot CLI and the Copilot app.
  Don't add another to `.mcp.json`: two copies give two sets of identical tools.

`git` handles the local working copy. Nothing in the workflow needs the Azure CLI or
the GitHub CLI. A few one-off settings can't be made through either server, such as
creating an Area Path or protecting a branch; the commands ask an administrator to
make them in the web portal.

The procedures name tools as examples; Copilot picks the tool by what it does, so a
renamed tool in a new server version doesn't break a step.

The `azdospec.*` git config keys and the `azdospec` work item tag keep their names,
so existing clones and work items keep working.

Skill names must be lowercase letters, numbers and hyphens, and match the folder
name. After editing, start a new Copilot session (or reload VS Code) to pick up the
changes, and try the command on a real requirement before sharing it.

## Repository setup the workflow expects

**Checks.** `.github/workflows/work-item-check.yml` fails a pull request whose description
has no `AB#<id>`; the label `no-work-item` exempts one, such as a dependency update.
`.github/workflows/ci.yml` has three jobs: *Tests* runs the API tests and the tests of the CI
scripts in `.github/scripts`; *E2E* runs the Playwright tests in `e2e/`; *Report test
results* publishes both to the test plan from `main`.

**Branch protection.** Two rulesets on the default branch:

- *Pull requests and checks*, for everyone with no exceptions: changes arrive through a pull
  request, the `Work item reference`, `Tests` and `E2E` checks pass, and the branch can't be
  force-pushed or deleted.
- *Review*, one approval. Repository admins may bypass it when merging a pull request, so a
  sole maintainer can still merge their own work; everyone else needs a reviewer.

Branch protection on a private repository needs GitHub Pro, Team or Enterprise.

**Test results.** After each push to `main`, CI reports the results of API and E2E tests
tagged `[TC<id>]` to the test plan, as one automated test run. It needs these repository
secrets:

| Secret | Value |
|---|---|
| `AZDO_ORGANIZATION`, `AZDO_PROJECT` | The Azure DevOps organization and project |
| `AZDO_TEST_PLAN_ID` | The spec test plan, `azdospec.test-plan-id` |
| `AZDO_TOKEN` | A personal access token with **Test Management (Read & write)** |

Without them, CI skips the report and says so, and the job still shows green:
`/azdo-archive` looks for the published run, not the colour of the job. The publisher gives a
case one outcome for all its tests (a pass plus a skip counts as passed) and writes it to every
point of the case in the plan, whatever its configuration; archive reads the test reports
for that reason. The token expires: set a reminder to
replace it before its expiry date, or the report stops with an error.

This is the only part of the workflow that runs a script rather than an MCP tool,
because CI has no MCP host. Its tests run with
`node --test ".github/scripts/*.test.mjs"`.
