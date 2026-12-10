# Archive — Verify, Merge the Change Into the Spec, and Close

The step that keeps the specification true. It closes an item only when the change is
on the default branch and there is evidence it works there; then it writes the change
into the spec, and closes the item last. Skip it and the backlog becomes a changelog: a
record of what was done, with nothing that states what is true now.

Closed means **verified on the default branch**, not released. When an item's criteria
name an environment it must be accepted in, that acceptance is part of its evidence.

---

## 1. Check the item is delivered

Read the item with `wit_work_item`, relations expanded: state, revision, description,
tags, children and test cases. Then:

- **State.** It must be `Resolved` in Agile and CMMI, or still in progress in Scrum and
  Basic. An item closed as a duplicate, rejected or won't-fix isn't delivered: it has
  nothing to archive. When it is still `Active` but its final pull request is merged,
  see below.
- **Pull requests.** Find them by branch, as `apply.md` does, and by the item's links.
  The final one is merged into the default branch: note its merge commit. Any other pull
  request the item needs is merged too; one that is open, or merged into another branch,
  hasn't delivered anything. When neither the branch nor the pull request can be found,
  ask the user whether it merged rather than assuming.
- **Not reverted.** The default branch still contains the merge commit, and no later
  commit reverts it.
- **Checklist.** Every entry in the description is ticked, or the user says why one no
  longer applies. Don't tick it for them.
- **Tasks.** Every child task is in the Completed category (`Closed` in Agile and CMMI,
  `Done` in Scrum and Basic). A `manual` task is closed by the person who did it, with
  what they checked and on which build. Never close one yourself, even when the user says
  it's done: ask them to close it, so the record shows who confirmed it.

When something is open, list it with who must act, and stop. Change nothing.

**Still `Active` after the merge.** The keyword didn't move it: the repository isn't
connected, or the description lacked `Resolved AB#<id>`. When the signed-in user owns the
item and the merge is confirmed, record `Resolved` with a revision guard, with the pull
request's URL and merge commit in the history and a hyperlink to the pull request. Then
continue. Don't open another pull request for it.

## 2. Check the evidence

Start from the merge commit and the item's test cases, never from "the latest run".

For each test case the item needs:

1. **Find the run for the merged code.** On GitHub, list the CI workflow's runs on the
   default branch with `actions_list` and take the one whose commit is the merge commit,
   or a later commit on the default branch that still contains it. Note the run and its
   attempt. A run on another branch, or older than the merge, isn't evidence.
2. **Check the tests really ran.** The run's test reports list the tests by name. The
   test tagged `[TC<id>]` must have passed, at the level the item needs: a skipped UI test
   is not a pass, even when the API test for the same case passed. A UI test also needs
   to know what it ran against: the deployed build behind `E2E_BASE_URL` must be the merged
   code or later, which the workflow run alone doesn't show.
3. **Find the published result.** Read the log of its *Report test results* job with
   `get_job_logs` and take the Azure Test Plans run from the line `Published test run
   <id>`; read it with `testplan_test_run`, action `get_results`. A green job with no such
   line published nothing. The publisher writes one outcome per case to **every** point of
   that case in the plan, whatever its configuration: a point labelled with a platform the
   workflow didn't run on proves nothing about that platform.
4. **A case tested by hand** needs a record: who, which build, which environment and the
   result, as a manual test run or on the item's manual task.

Then decide:

| Evidence | What to do |
|---|---|
| Every case passed on the merged code | Continue |
| A case failed because the change is wrong | Stop. Say so; the owner reopens the item to `Active` and fixes it |
| A case failed for a reason outside the change: flaky test, broken environment, another change | Stop. Report it separately, with `/azdo-bug` if it is a defect. Don't reopen or reassign this item |
| Missing, skipped, partial, or on the wrong commit | Stop. Rerun the tests on the merged code, or get the product owner's agreement to an equivalent manual check and its record. Leave the item `Resolved` |

Never treat a skipped test, a passing harness test, or a green job with nothing published
as a pass.

## 3. Apply the deltas

Before writing anything, note what this step will change: the test cases and their
revisions, and the wiki pages with their ETags. Then write one thing at a time, each
guarded by what you read (`rules.md`). When a write is refused or fails halfway, read
again and resume from what is already done; never write the same change twice.

A bug has no delta tag: it brings the product back in line with the spec. When
`/azdo-bug` created a test case for it, treat that case as `ADDED` below. When its test
case already existed, nothing in the spec changes. A bug carries no Decisions, so the
design page stays as it is.

A requirement marked "no spec change", such as a refactoring, changes nothing in the
spec: go to step 4.

For each requirement, read its delta tag:

| Tag | What to do |
|---|---|
| `ADDED` | Add the requirement and its scenarios to the capability's spec |
| `MODIFIED` | Replace what it supersedes |
| `REMOVED` | Retire what it names |

Resolve what a `MODIFIED` or `REMOVED` supersedes by its link first, and by its prose only
when it carries no link. One that identifies neither cannot be applied. Ask rather than
guess: a spec that quietly holds two contradictory versions of the same behaviour is
worse than no spec.

### Per store

**`testplans`** — Move the item's `Design` cases to `Ready`. For a `MODIFIED`
requirement, close the `Ready` cases its new cases replace (`work-items.md`); for a
`REMOVED` one, close the cases it names. Before closing a case, check that no other open
requirement or plan still uses it; when one does, leave it and tell the owners. Change
each case with a revision guard, and skip one already in its target state. The cases in
`Ready` are the spec.

**`wiki`** — Rewrite the page for the Area Path with the deltas applied. Read it with
`wiki`, action `get_page`, keep its ETag, and pass that ETag to `wiki_upsert_page`. When
the page refuses the update, someone changed it: read it again and apply the change to
the new text, keeping theirs.

The page states current behaviour, not history: no changelog section, no "as of
version X". The page's revision history already records how it got here.

**`epic`** — The same, in the description of the capability Epic, with a revision guard.

**`none`** — Nothing to merge. The closed requirements are the record.

### Design page

With `azdospec.design-page` set, fold the requirement's **Decisions** into that wiki
page, in the section each belongs to, and drop the "proposed" wording: once archived they
are what was built. Leave out decisions about how the work was done rather than how the
product behaves. Read and write it with its ETag, as for the `wiki` store, and skip a
decision the page already states.

## 4. Close the item

Last, after everything above is written and read back. Close the item, moving it to the
first state of the Completed category — `Closed` in Agile and CMMI, `Done` in Scrum and
Basic — with a revision guard on the latest revision this run read or wrote: after the
`Resolved` fallback, that is the revision the fallback returned. When the item changed
since, read it again and check that nothing you relied on changed.

Leave `REMOVED` requirements in that state as well: they were delivered; what they
described is what no longer exists. Use `Removed` only for work abandoned without being
built.

Close a Feature only when its outcome is met and every requirement under it is closed or
removed with a reason. Removed requirements aren't delivered scope: say so in its comment.

## 5. Report

Post a closing comment on the item, and on the Feature when it closes, with
`wit_work_item_comment_write`: the pull request and merge commit, the run or runs that are
its evidence, the manual checks and who did them, and what changed in the spec — cases
moved to `Ready` or closed, pages updated, the design page when it changed.

Then tell the user the same, with the URLs, and finish with the last section of
`wizard.md`.

A repeated `/azdo-archive` on a closed item finds nothing to do: say so and change nothing.
