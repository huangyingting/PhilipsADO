# Init — Set Up a Clone

Runs once per clone. Everything it resolves goes to the clone's local git
config, under the `azdospec.*` keys `rules.md` lists, which the other three
commands read. Nothing is written into the repository, so every teammate, and
every new clone, runs init once — and finds what an earlier run created instead
of creating it again.

---

## 0. Check the tools

Make the reads `rules.md` describes: `core_list_projects` on the Azure DevOps
server, and `get_me` on the GitHub server when the remote is on GitHub. If either
server is missing or refuses, say which, tell the user to start it or sign in to it
from their MCP settings, and stop. Nothing below works without them.

## 1. Look for an existing configuration

```bash
git config --local --get-regexp '^azdospec\.'
```

If it prints anything, this clone is already set up. Show the configuration and
ask whether to change it; stop unless the user says yes. The exceptions are a
configuration without `azdospec.repo-host`, `azdospec.design-page`, `azdospec.team` or
`azdospec.readiness`: work out the missing keys as steps 2, 3a and 4a describe, show
them, and offer to add those keys alone. Until `azdospec.readiness` is set, the workflow
reads readiness as `tag`, exactly as before.

If the repository carries an `.azdospec.json` from an earlier version, migrate it
rather than asking everything again. Show what it holds and, once the user
confirms, write it as step 6 does:

| `.azdospec.json` | git config |
|---|---|
| `organization` | `azdospec.organization` |
| `project` | `azdospec.project` |
| `area_root` | `azdospec.area-root` |
| `spec_store` | `azdospec.spec-store` |
| `test_plan_id` | `azdospec.test-plan-id`, unless it is `null` |
| `repository` | Nothing — it comes from the remote |

Then offer to delete the file, and delete it only on a yes; removing it from the
repository is a change for the user to commit.

## 2. Resolve the destination

Read the repository's organization, project and name from the remote, as
`rules.md` describes.

The backlog lives in the organization the `ado` server serves. List its projects
with `core_list_projects` and propose the one matching the repository; when the
repository is in Azure Repos, propose its own project. Confirm with the user. If the
backlog belongs in another organization, the `ado` entry in `.mcp.json` must point
there: say so and stop.

Show the destination and confirm it before writing anything. An organization
holds many projects, and a change created in the wrong one is tedious to undo.

### GitHub remote

The Azure Boards app links `AB#<id>` to a work item only when the repository is
connected to the project, and neither server can read that connection. Ask the
user to open **Project settings > GitHub connections** in the backlog's project and
say whether the repository is listed. Don't connect it on their behalf.

| Answer | `azdospec.repo-host` |
|---|---|
| Listed | `github` |
| Not listed, or not known | `external` — a split |

Say that connecting it would let `AB#<id>` link commits and pull requests, and
that `apply` confirms the connection for real: when the first pull request's link
doesn't appear on its work item, the repository isn't connected after all.

### Other remotes

A remote in Azure Repos is `azure-repos` when its organization matches the
backlog's, and `external` otherwise; `rules.md` says how a second server reaches it.
Any other remote is `external`.

## 3. Choose the area root

The Area Path under which this repository's capabilities live. Read the area paths of
the team (step 3a) with `work`, action `get_team_settings`, and propose the one matching
the repository name; confirm with the user, and offer the project root when
nothing matches.

Capabilities become children of this root. `propose` asks for each one when a
change first needs it; an administrator creates it, as `rules.md` describes. The
team must include sub-areas of the root, or the requirements filed under them
disappear from its backlog: check `get_team_settings`, and when sub-areas aren't
included, ask a project administrator to tick **Include sub areas** in the team's
area settings.

The same settings say where bugs appear, as `bugsBehavior`. `/azdo-bug` files bugs
for the product owner to rank alongside requirements, which needs `AsRequirements`.
When it is anything else, ask a project administrator to choose **Bugs are managed with
requirements** under **Team configuration > Working with bugs**.

## 3a. Choose the team and how approval is recorded

List the project's teams with `core_list_project_teams` and confirm which one owns this
repository's work; record it as `azdospec.team`. Its board is the one the product owner
works on.

Then choose how the product owner marks an item ready (`rules.md`), one mode for the whole
team:

| Mode | Needs | Choose it when |
|---|---|---|
| `tag` | Nothing | The default, and the safe choice until the board is checked |
| `column` | A **Ready** column after New on the team's board, mapped to `New` for both stories and bugs, and bugs managed with requirements | The product owner prefers dragging cards, and the check below passes |

Neither server reads board columns. For `column`, ask the user to confirm the column and
its mappings, then check it for real: ask the product owner to move one story and one bug
into Ready, read both with `wit_work_item`, and expect `System.BoardColumn` to be `Ready`
and `System.State` to be `New` for each. When either fails, or bugs aren't managed with
requirements, use `tag` and say what is missing.

Switching modes later is a team decision. Items already approved one way stay approved:
tell the product owner to mark them the new way before switching.

## 4. Detect the spec store

Look for the spec test plan first — another clone may already have created it.
List the plans with `testplan` and look for `<repository> — specification`.

If it exists, propose `testplans` with that plan. If not, create it with
`testplan_test_plan_write` and keep its ID and its root suite's ID. A permission
error means Test Plans is not licensed for the signed-in user, which is common
and not a problem. Any other error is a real one: report it.

| Result | Default | Also offer |
|---|---|---|
| Test plan found or created | `testplans` | `wiki`, `epic`, `none` |
| Permission denied | `wiki` | `epic`, `none` |

State which one you detected and why, then let the user override it. Record
`test-plan-id` when the store is `testplans`.

The trade-offs belong in the conversation, not in a lecture: `testplans` makes
the spec executable, `wiki` reads best, `epic` works anywhere at the cost of a
backlog item that never closes, `none` keeps no merged spec at all.

## 4a. Find the design page

Ask whether the project's wiki has a design document, and list its pages with
`wiki`, action `list_pages`, to choose from. When there is one, record its path as
`azdospec.design-page`; `archive` keeps it up to date with the decisions of finished
requirements, so it stays the one place that describes the design. When there is
none, leave the key unset and say that decisions will then live only on the work
items.

## 5. Check the branch protection

### GitHub repository

Neither server reads branch protection. Check what you can: read
`.github/workflows/work-item-check.yml` on the default branch with
`get_file_contents`. Then ask the user whether **Settings > Rules** has the rules
the `azdo` skill's README describes: a pull request for every change to the default
branch, a review, and the work item check, tests and E2E tests passing.

The Azure Boards app links a pull request to a work item only when `AB#<id>` is in
its description, and nothing refuses a pull request without it unless the check is
required. Offer to add the workflow file as a separate change for the user to
approve; branch rules are set by a repository administrator. A private repository
on GitHub Free can't have branch protection.

### Same organization, Azure Repos

The `Work item linking` policy refuses a pull request with no work item attached.
Without it the chain from requirement to merged code has a gap. Ask a project
administrator to turn it on for the default branch under **Project settings >
Repositories > Policies**, as blocking. This step is optional in the sense that
the rest still works; it is the only part of the chain that a person can bypass.

### Split organizations

Skip the policy, and say why: it would live in the repository's organization,
where no work item from the backlog can satisfy it, so it would block every pull
request.

When the repository is in another Azure DevOps organization, check that its
server entry exists and can read the repository with `repo_repository`. When it
can't, ask the user to add the entry `rules.md` describes and sign in to it.

With a remote on neither Azure DevOps nor GitHub there is nothing to check. Say
that `/azdo-apply` will push the branch and leave the pull request to the user.

## 6. Write the configuration

```bash
git config --local azdospec.organization contoso
git config --local azdospec.project Payments
git config --local azdospec.area-root 'Payments\API'
git config --local azdospec.spec-store wiki
git config --local azdospec.repo-host github
git config --local azdospec.design-page '/Payments Design'
git config --local azdospec.team 'Payments Team'
git config --local azdospec.readiness tag
```

Add `azdospec.test-plan-id` when the store is `testplans`. When reconfiguring
away from it, remove the key with `git config --local --unset
azdospec.test-plan-id`.

Nothing is committed. The configuration says where this clone's work items live
and nothing about any change; the change state lives in Azure DevOps, which is
the point of the tool.

## 7. Report

Say what was configured, which spec store is in use, which team and approval mode,
which repository host was chosen and on what evidence, whether the branch protection is
in place or what is missing, and that `/azdo-propose` is the next step.

Give the `git config` lines of step 6 for the team: pasting them into another
clone sets it up with the same area root and spec store. Running `/azdo-init`
there works too.

In split organizations, add what that means: nothing links the repository to the
backlog, so merging a pull request closes no task — they are moved to Done by
hand.

Finish with the last section of `wizard.md`; the usual next step is `/azdo-propose`.
