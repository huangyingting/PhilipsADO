# AzDoSpec skills for this repository

Spec-driven development with the backlog, wiki and test plans in Azure DevOps and the
code in GitHub. 

This file is for whoever maintains the skills. For how to use the workflow, see the
[development workflow guide](../../../docs/workflow.md).

## Commands

| Command | What it does |
|---|---|
| `/azdo` | Shows where every requirement stands and offers the next step |
| `/azdo-init` | Connects this clone to the Azure DevOps project (once per clone) |
| `/azdo-propose <idea>` | Drafts requirements and test cases, creates them after approval |
| `/azdo-bug <what went wrong>` | Reports a bug with its repro steps and test case, after approval |
| `/azdo-apply [id]` | Builds an approved, scheduled requirement or bug fix and opens a pull request |
| `/azdo-archive [id]` | Merges a finished requirement or fixed bug into the spec and closes it |

## How work moves

1. `/azdo-propose` creates the requirements as drafts, each in its capability's area path,
   with test cases and links to the requirements it depends on.
2. The product owner approves a requirement by adding the tag `approved` and putting it in
   an iteration. In the Agile process `Active` only means work has started.
3. `/azdo-apply` creates the tasks, marks the ones only a person can do with `manual`, and
   opens a pull request. Tests that check a test case carry `[TC<id>]` in their name.
4. The pull request needs `AB#<id>` in its description, passing tests and a review. Merging
   closes the code tasks; CI then reports the test results against the test plan.
5. Whoever does a `manual` task closes it. `/azdo-archive` then updates the test plan and the
   design page and closes the requirement.

A bug takes the same road, shorter: `/azdo-bug` files it with a test case, the product owner
triages it, `/azdo-apply` fixes it test first with `Fixes AB#<id>`, merging resolves it, and
`/azdo-archive` closes it once its test passes on `main`.

## Where to change what

This folder holds `/azdo` and everything the commands share. The other command
skills (`../azdo-*/SKILL.md`) are a few lines each that load `references/rules.md`
and one procedure. Change behaviour in the shared files, not in the commands, so
every step stays consistent.

| To change | Edit |
|---|---|
| Rules every step follows: approval, manual tasks, where decisions live, commands | `references/rules.md` |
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

Without them, CI skips the report and says so. The token expires: set a reminder to
replace it before its expiry date, or the report stops with an error.

This is the only part of the workflow that runs a script rather than an MCP tool,
because CI has no MCP host. Its tests run with
`node --test ".github/scripts/*.test.mjs"`.
