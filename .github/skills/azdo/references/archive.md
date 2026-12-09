# Archive — Merge the Change Into the Spec

The step that keeps the specification alive. Skip it and the backlog becomes a
changelog: a record of what was done, with nothing that states what is true now.

---

## 1. Verify the change is finished

Every task Done, and the pull request merged. "Done" here and below means the
Completed category of the process: `Done` in Scrum and Basic, `Closed` in Agile
and CMMI. If something is open, list it and
stop — archiving a change that is not delivered writes behaviour into the spec
that does not exist in the product.

A `manual` task is closed by the person who did the work. If one is open, name it
and what it needs, and stop. Never close it yourself, even when the user says it's
done: ask them to close it, so the record shows who confirmed it.

When CI reports results to the test plan, check the latest outcome of each of the
item's test cases. Find the latest CI run on the default branch with GitHub
`actions_list`, read the log of its *Report test results* job with `get_job_logs`,
and take the Azure Test Plans run ID from the line `Published test run <id>`. Then
read that run with `testplan_test_run`, action `get_results`. A failed case stops
the archive. A case with no result, or a run older than the merge, is listed for the
user to confirm the case was tested by hand or to wait for the next run.

The tasks are the requirement's children: read the requirement with
`wit_work_item`, relations expanded, then the tasks' states with `get_batch`.

The pull request is found by its branch, not by its links, so the check is the
same in split organizations. Find the branch as `apply.md` does, then list the
pull requests from it: with GitHub `list_pull_requests`, or with Azure DevOps
`repo_pull_request`, action `list`. A pull request merged into a branch other than
the default one has not delivered the change: treat it as open.

When there is no branch or no merged pull request — the branch was deleted
with no local copy, or the remote is on another host — ask the user whether
it merged rather than assuming either way.

**A bug** is finished when its fix is merged, which in Agile and CMMI leaves it
`Resolved`, its `manual` tasks are closed, and its test case passed on the default
branch. A bug that is `Resolved` but whose test case failed or has no result is not
fixed yet: say so, and leave it `Resolved` for the user to reopen or retest.

## 2. Apply the deltas

A bug has no delta tag: it brings the product back in line with the spec. When
`/azdo-bug` created a test case for it, treat that case as `ADDED` below, so the
spec gains the scenario that was missing. When its test case already existed,
nothing in the spec changes. A bug carries no Decisions, so the design page stays
as it is.

For each requirement, read its delta tag and update the spec store accordingly.

| Tag | What to do |
|---|---|
| `ADDED` | Add the requirement and its scenarios to the capability's spec |
| `MODIFIED` | Replace what it supersedes, in place |
| `REMOVED` | Retire what it names |

Resolve what a `MODIFIED` or `REMOVED` supersedes by its link first, and by its
prose only when it carries no link. One that identifies neither cannot be
applied. Ask rather than guess: a spec that quietly accumulates two
contradictory versions of the same behaviour is worse than no spec.

The link names the requirement; with the `wiki` and `epic` stores it does not
name the passage. Use the prose to find the passage and the link to be sure it
is the right one. Where the prose no longer matches what the spec says, apply by
the link and report the drift.

### Per store

**`testplans`** — Move the test cases of `ADDED` and `MODIFIED` requirements from
`Design` to `Ready` with `wit_work_item_write`; edit the ones a `MODIFIED`
supersedes rather than adding a second copy; close the ones a `REMOVED` names. The
suite for the Area Path is the spec.

**`wiki`** — Rewrite the page for the Area Path with the deltas applied. Read it
with `wiki`, action `get_page`, including content and its eTag, and write it back
with `wiki_upsert_page`, passing that eTag. The wiki then refuses the update if the
page changed in between; read it again and reapply rather than overwriting.

The page states current behaviour, not history: no changelog section, no "as of
version X". The page's revision history already records how it got here.

**`epic`** — The same, in the description of the capability Epic, with
`wit_work_item_write`.

**`none`** — Nothing to merge. The Done requirements are the record.

### Design page

With `azdospec.design-page` set, fold the requirement's **Decisions** into that wiki
page, in the section each belongs to, and drop the "proposed" wording: once
archived they are what was built. Leave out decisions about how the work was done
rather than how the product behaves. Read and update the page with its eTag, as
for the `wiki` store, so an edit made in between isn't overwritten.

## 3. Close the change

Move the requirements to the first state of the process's Completed category —
`Done` in Scrum and Basic, `Closed` in Agile and CMMI — with
`wit_work_item_write`. Leave `REMOVED`
requirements in that state as well — they were delivered; what they described
is what no longer exists. Close the Feature only when every requirement under it
is closed.

Use `Removed`, not that state, only for work that was abandoned without being built.

Close a bug the same way, from `Resolved` to `Closed` in Agile and CMMI. In Scrum and
Basic the merge already moved it to `Done`; leave it there.

## 4. Report

Post a closing comment on the requirement, and on the Feature when it closes, with
`wit_work_item_comment_write`, stating what changed in the spec — which requirements were added,
which behaviour was replaced, which was retired — and link the spec store page,
suite or Epic, and the design page when it changed.

Then tell the user the same, with the URL, and finish with the last section of
`wizard.md`.
