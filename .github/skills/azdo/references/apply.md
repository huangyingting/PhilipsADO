# Apply — Implement an Approved Change

Turns an approved requirement or bug into tasks, a branch, commits and a pull request.
A bug follows the same steps; where it differs, the step says so.

---

## 1. Check readiness

Read the requirement's state, iteration and tags with `wit_work_item`.

Refuse to start unless the requirement is approved and scheduled, as `rules.md`
defines: it carries the tag `approved` (or, in Scrum, is `Approved` or
`Committed`), and its iteration is below the project root.

Say which condition fails and who resolves it. This is not bureaucracy: an item
nobody has prioritised and nobody has scheduled is not ready to be built, and
building it anyway is how a backlog stops meaning anything. A requirement in
`Active` without the tag is not approved: someone started it without approval.
Say so rather than treating the state as approval.

Offer to walk the user through what it still needs, not to bypass the gate.

Once it passes, move the requirement to the process's in-progress state
(`rules.md`) if it isn't there already.

## 2. Create the tasks

Read the checklist from the requirement's description and create one Task per
entry, in the requirement's Area Path and iteration, as its children with
`wit_work_item_write`, action `add_child`. Every task carries the tag `azdospec`;
an entry marked `(manual)` also carries `manual`, is left unassigned and is never
set to `Active` by you. Name in the report who has to do it.

Link tasks that must run in order with `Predecessor` on the one that waits.
Everything left unlinked can run in parallel — that is how the streams below are
derived, so leaving a real dependency unlinked costs you a conflict later.

Replace the checklist in the description with nothing: the tasks are the
checklist now, and two copies of the same list diverge within a day.

**A bug** is its own unit of work and gets no code tasks. Create a `manual` task only
for work outside the code that the fix needs, such as changing a setting in a cloud
environment.

## 3. Derive the streams

Group the tasks into streams that touch different files and have no dependency
between them. Each stream is independent work that can proceed concurrently.

State the streams before starting. When there is only one, say so and work
normally — a worktree for a single stream is overhead with no payoff.

With two or more streams, create a worktree per stream so concurrent work does
not collide:

```bash
git worktree add ../<repository>-<stream> -b <branch>/<stream>
```

## 4. Create the branch

Reuse a branch that already carries the id, local or on the remote — a teammate or
another tool may have started it, as `feature/` or `fix/`:

```bash
git fetch origin
git branch --all --list '*/AB<id>-*' '*/EXT-<id>-*'
```

A branch listed as `remotes/origin/<branch>` is `<branch>` everywhere below.
Otherwise name it for the item:

| `azdospec.repo-host` | Branch |
|---|---|
| `azure-repos` | `feature/AB<id>-<slug>` |
| `github` | `feature/AB<id>-<slug>` |
| `external` | `feature/EXT-<id>-<slug>` |

A bug's branch starts with `fix/` instead of `feature/`.

Create it locally from the default branch and push it with `git push -u origin
<branch>`. Branches, commits and pushes are the one place `git` is used: the code
is written and tested in the working copy.

The link from branch to item is made by the commits and the pull request below,
not by the branch itself. In split organizations there is no link at all.

## 5. Implement

Reference the work item in every commit so the chain survives. With
`azure-repos` or `github`:

```
<type>: <summary>

AB#<id>
```

In split organizations (`external`):

```
<type>: <summary>

Refs: EXT-<id>
```

`Refs:`, not `Closes:` — nothing in the repository's organization can close an
item in the backlog's. And no `#` anywhere in the message, for the reason
`rules.md` gives.

With `github`, put state keywords such as `Fixes` only in the pull request
description, not in commit messages: the Azure Boards app transitions an item
when a referencing commit reaches the default branch, and a commit message
cannot be corrected once pushed.

Write automated tests for the requirement's test cases. A test that checks a test
case puts its ID in the test's name as `[TC<id>]`, for example
`it('rejects an expired token [TC1117]', …)`. CI reads those IDs to report each
run's results against the test plan, so a case with no tagged test shows as never
run.

Test each scenario at the lowest level that can check it: rules and edge cases in
unit and API tests, and only whole user flows through the UI. A scenario that a user
performs in a browser gets a Playwright test in `e2e/tests/<capability>/`, written as
`e2e/README.md` describes: `test` from `fixtures.js`, the `[TC<id>]` in its title,
and the capability's tag, such as `@web`. Add `@smoke` only when it covers the core
path every release must keep working.

A case that can only be tested by hand, such as a sign-in that needs a real person's
multi-factor prompt, or a check of cloud settings, gets no tag; say so in the pull
request.

**A bug** is fixed test first. Write the test for its test case and run it to see it
fail for the reason the bug describes; a test that passes before the fix proves
nothing. Then fix the code until it passes. Fix only the bug: a refactoring or an
improvement noticed on the way is a requirement of its own.

Post a progress comment on the requirement at each milestone — a stream
finished, a decision taken, a blocker hit — with `wit_work_item_comment_write`,
in Markdown. Never more than one comment every five minutes; a work item nobody
can read is as bad as no work item.

```markdown
## Progress — <date>

### Done
### In progress
### Notes
### Acceptance criteria
### Next
### Blockers
```

Keep analysis, stream plans and working notes local. Azure DevOps gets
milestones, not a transcript.

## 6. Open the pull request

The description is what links the pull request to the work items:

```markdown
<what it does>

AB#<id>
Fixes AB#<task id>, Fixes AB#<task id>
```

| `azdospec.repo-host` | Open it with |
|---|---|
| `github` | GitHub `create_pull_request`, from the branch into the default branch |
| `azure-repos` | Azure DevOps `repo_pull_request_write`, from the branch into the default branch, then `wit_work_item_link_write`, action `link_to_pull_request`, for the requirement and each code task |

On Azure Repos, the work item links are what satisfy the `Work item linking`
policy. Where the tool offers it, set the pull request to complete its linked work
items on merge, so the tasks close without someone ticking them by hand; otherwise
say that whoever completes the pull request should tick that option.

The links come only from the description: `AB#` in the title links nothing.
Repeat `Fixes` before every task — with one keyword before a list, only the
first item transitions. Leave `manual` tasks out of the `Fixes` list: merging
code doesn't do them. The requirement carries `AB#<id>` without a keyword, so
merging closes the code tasks but leaves the requirement for `/azdo-archive`.
Merging into any branch other than the default links but transitions nothing.

**A bug** is the item the pull request fixes, so it takes the keyword:

```markdown
<what was wrong, and what the fix changes>

Fixes AB#<bug id>
```

`Fixes` moves an item to the first state of the Resolved category, and to the
Completed category only when there is none. An Agile or CMMI bug therefore becomes
`Resolved` on merge, fixed but not yet confirmed; `/azdo-archive` closes it once its
test passes on the default branch. In Scrum and Basic it goes straight to `Done`.

When the repository runs the work item check described in the `azdo` README, a pull
request whose description has no `AB#<id>` fails it and can't be merged.

With `github`, confirm the link exists rather than assuming the Azure Boards app
made it: read the requirement with `wit_work_item`, relations expanded, and look
for a relation named `GitHub Pull Request`.

The link can take a minute to appear. When it is still missing, say so and point
the user at the repository's entry in **Project settings > GitHub connections**;
do not report the pull request as linked. A missing link means the repository
isn't connected after all: `azdospec.repo-host` should be `external` until it is.

In split organizations, open the pull request on the repository's own host, titled
`EXT-<id> <slug>`, with `EXT-<id>` and no `AB#` in the description: on Azure Repos
in another organization through that organization's server, on an unconnected
GitHub repository with `create_pull_request`, and elsewhere by asking the user. Don't
link work items: the IDs belong to another organization, and the repository's
organization would read them as its own items. No backlog URL in the description
either.

## 7. Report

Give the pull request URL, which tasks it closes, which manual tasks remain and
who must do them, and what remains before `/azdo-archive` — every task done, and
the pull request merged. With `github`, say whether the link to the work item was
confirmed.

In split organizations the pull request closes nothing. Say so, and that the
tasks are moved to Done by hand in the backlog once it merges.

Finish with the last section of `wizard.md`. The next step belongs to the reviewers;
`/azdo-archive` follows once the pull request is merged and every task is done.
