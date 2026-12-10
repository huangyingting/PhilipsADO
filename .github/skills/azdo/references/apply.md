# Apply — Build a Ready Requirement or Fix a Ready Bug

Claims a ready requirement or bug for the signed-in developer, then builds it: a branch,
commits that reference it, tests tagged with its test cases, and a linked pull request.
A bug follows the same steps; where it differs, the step says so.

---

## 1. Check readiness

Read the item with `wit_work_item`: state, board column, tags, assignee, revision,
acceptance criteria (for a bug, its repro steps and expected result), and relations for
its predecessors, tasks and test cases.

It is ready to build when all of these hold:

- **Approved**, in the team's mode (`rules.md`): the `approved` tag, or the Ready column
  of `azdospec.team`'s board with the item still in the process's first state.
- **Approved as it stands**: read the item's revisions with `wit_work_item`, action
  `list_revisions`. When its acceptance criteria (for a bug, its repro steps) changed after
  the approval, a recorded scope-change decision from the product owner must follow that
  change. Otherwise the new scope isn't approved yet.
- **Specified**: acceptance criteria, or for a bug an expected result, and the test cases
  the draft named.
- **Unblocked**: every `Predecessor` is closed, or the user knows it isn't and accepts
  building on it anyway.
- **Not someone else's**: nobody is assigned, or the signed-in user is.

An item already `Active` is resumed, not re-checked as new, when it is assigned to the
signed-in user and the checks above hold for it. An `Active` item with no approval in its
history waits for the product owner.

When a condition fails, say which one, and who resolves it: the product owner approves
and specifies, the current owner hands over. Offer to walk the user through it, never to
bypass it. An iteration is not needed.

## 2. Claim it

Before anything else is created, claim the item in one conditional update, as
`work-items.md` shows: a `Test` on the revision you read, then the signed-in user as
`Assigned To` and the process's in-progress state (`rules.md`).

- **Refused because the item changed**: read it again. When someone else now owns it,
  stop and say who. Otherwise go back to step 1 with the new revision.
- **Assigned to someone else** from the start: stop, say who, and offer to draft a
  handoff request for them. Take it over only when they, or the team lead, agree and a
  comment on the item says so.
- **Timed out**: read the item before trying again; the claim may have been saved.

## 3. Create the tasks that need people

The checklist stays in the requirement's description: it is what `apply` ticks and
`archive` checks. Create work items only for what someone other than the developer
must do, or where the draft asked for them:

- A **`manual` task** for each `(manual)` entry, as a child of the item, tagged `azdospec`
  and `manual`, assigned to the person the draft named. Never start or close one.
- **Code tasks** only when the draft split the work between people or the team plans in
  hours; each is assigned to its developer.

Read the item's existing children first and reuse any that match: a resumed `apply`
never creates a task twice.

When the work turns out to need several people after all, ask the product owner rather
than splitting it silently: the item keeps one owner, and the parts become tasks.

**A bug** gets a `manual` task only for work outside the code, such as changing a
setting in a cloud environment.

## 4. Create the branch

Look for a branch that already carries the ID, and for open pull requests from it:

```bash
git fetch origin
git branch --all --list '*/AB<id>-*' '*/EXT-<id>-*'
```

Reuse the one that belongs to this item and this developer. A branch someone else is
pushing to is theirs: don't push to it unless they agree. A branch listed as
`remotes/origin/<branch>` is `<branch>` everywhere below. A branch whose pull request is
already merged is finished: start the next part from the updated default branch, on a new
branch with a suffix, such as `feature/AB<id>-<slug>-2`. Otherwise name one:

| `azdospec.repo-host` | Branch |
|---|---|
| `azure-repos` | `feature/AB<id>-<slug>` |
| `github` | `feature/AB<id>-<slug>` |
| `external` | `feature/EXT-<id>-<slug>` |

A bug's branch starts with `fix/` instead of `feature/`. A code task owned by another
developer gets its own branch, named for the task's ID.

Create it from the default branch and push it with `git push -u origin <branch>`.
Branches, commits and pushes are the one place `git` is used.

## 5. Build

Reference the work item in every commit, with no state keyword. With `azure-repos` or
`github`:

```
<type>: <summary>

AB#<id>
```

In split organizations (`external`):

```
<type>: <summary>

Refs: EXT-<id>
```

No `#` anywhere else in the message, for the reason `rules.md` gives. State keywords go
only in a pull request description: a commit reaching the default branch would move the
item, and a commit message can't be corrected once pushed.

Write automated tests for the item's test cases. A test that checks a test case puts its
ID in the test's name as `[TC<id>]`, for example
`it('rejects an expired token [TC1117]', …)`. CI reads those IDs to report results
against the test plan, so a case with no tagged test shows as never run.

Test each scenario at the lowest level that can check it: rules and edge cases in unit
and API tests, and only whole user flows through the UI. A scenario a user performs in a
browser gets a Playwright test in `e2e/tests/<capability>/`, written as `e2e/README.md`
describes: `test` from `fixtures.js`, the `[TC<id>]` in its title, and the capability's
tag, such as `@web`. Add `@smoke` only for the core path every release must keep working.
A UI test that was skipped proves nothing; `archive` treats it so.

A case that can only be tested by hand, such as a sign-in that needs a real person's
multi-factor prompt, gets no tag; say so in the pull request, and make sure the item names
who will check it.

**A bug** is fixed test first. Write the test for its test case and run it to see it fail
for the reason the bug describes; a test that passes before the fix proves nothing. Then
fix the code until it passes. Fix only the bug: a refactoring noticed on the way is a
requirement of its own.

When the scope turns out to be wrong — a scenario can't be met as written, or a new one
is needed — stop and use `/azdo-propose <id> <change>`. The product owner decides; the code
follows the decision, not the other way round.

Tick the checklist entries in the item's description as they are done, with a revision
guard. Keep plans, analysis and working notes local: Azure DevOps gets milestones, not a
transcript.

## 6. Open the pull request

One item may take several pull requests. Only the one that finishes it names a state:

| This pull request | Description carries |
|---|---|
| Finishes the requirement or bug | `Resolved AB#<id>` in Agile and CMMI; `AB#<id>` in Scrum and Basic, which have no Resolved state |
| Is one part, with more to come | `AB#<id>` only |
| Finishes a code task | `Fixes AB#<task id>` for that task, repeating `Fixes` before each one |

Decide which it is from the checklist: when entries other than `manual` ones are still
unticked and will come in a later pull request, this one is a part. When unsure, ask. A
part that turns out to be the last can still finish the item: `/azdo-archive` records
`Resolved` after confirming the merge.

When a pull request from this branch is already open, push to it and update its
description; don't open a second one.

Leave `manual` tasks out: merging code doesn't do them. Put the IDs in the description,
not the title, which links nothing. A state keyword applies only when the pull request
is merged into the default branch.

```markdown
<what it does, and for a bug what was wrong>

Resolved AB#<id>
```

| `azdospec.repo-host` | Open it with |
|---|---|
| `github` | GitHub `create_pull_request`, from the branch into the default branch |
| `azure-repos` | Azure DevOps `repo_pull_request_write`, from the branch into the default branch, then `wit_work_item_link_write`, action `link_to_pull_request`, for the item and each code task |

Request a reviewer who isn't the author. When the repository runs the work item check
described in the `azdo` README, a pull request without `AB#<id>` in its description fails
it; the check reads the text only, so confirm the link for real.

With `github`, read the item with `wit_work_item`, relations expanded, and look for a
relation named `GitHub Pull Request`. It can take a minute to appear. When it is still
missing, say so and point the user at the repository's entry in **Project settings >
GitHub connections**; don't report the pull request as linked.

In split organizations, open the pull request on the repository's own host, titled
`EXT-<id> <slug>`, with `EXT-<id>` and no `AB#` in the description, and link no work items:
the IDs belong to another organization. No backlog URL in the description either.

## 7. Report

Post one comment on the item for each pull request: the pull request, and what remains
before it can be archived — other pull requests, manual tasks with their owners, checks
someone has to do by hand. Then tell the user the same, and whether the link to the work
item was confirmed.

What happens on merge: with `Resolved AB#<id>`, the item should move to `Resolved`.
If it doesn't — the repository isn't connected, or the keyword wasn't recognised —
`/azdo-archive` records `Resolved` after confirming the merge. Nobody needs another pull
request for it.

Finish with the last section of `wizard.md`. The next step belongs to the reviewer;
`/azdo-archive` follows once the final pull request is merged and every task is done.
