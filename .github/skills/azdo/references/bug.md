# Bug — Report a Defect

Turns a report of something broken into a Bug in Azure Boards, with the steps to
reproduce it and the test case that proves it fixed. The fix then goes through
`/azdo-apply` and `/azdo-archive` like any other item.

---

## 1. Decide whether it is a bug

| What the user describes | What it is |
|---|---|
| The product does something other than its spec says: a `Ready` test case, or a scenario of a closed requirement | A bug |
| It crashes, loses or exposes data, or shows an error nobody can act on, even where the spec says nothing | A bug |
| A requirement still being built doesn't work yet; its pull request isn't merged | Not a bug. It is unfinished work: fix it on that requirement's branch |
| A test failed on a pull request | Not a bug. The pull request isn't finished |
| It works as specified, and the user wants it to work differently or to do more | A change: offer `/azdo-propose` |

Say which it is and why. When it isn't a bug, offer the right step instead and stop.
When it is unclear whether the spec covers the behaviour, read it first, as `propose.md`
step 1 does, rather than guessing.

## 2. Collect the facts

Never invent a step to reproduce, an expected result or an environment. Ask for what is
missing in one numbered message:

- **Steps to reproduce**, from a known starting point: who is signed in, what data exists.
- **Expected result**, and where that comes from: a test case, a requirement, or plain
  sense when the product crashes or loses data.
- **Actual result**, with the error message, a screenshot or a log line.
- **Where**: the environment (local, test, production), the version or commit, and the
  browser or device for a UI problem.
- **How often**: every time, or only sometimes. A bug seen once and not reproduced is
  recorded as such, not dressed up as reproducible.
- **Impact**, for the severity:

| Severity | When |
|---|---|
| `1 - Critical` | Data loss or exposure, a security hole, or the product unusable with no workaround |
| `2 - High` | A main function broken, and the workaround is hard |
| `3 - Medium` | A function broken, with a reasonable workaround |
| `4 - Low` | Cosmetic, or a minor inconvenience |

Propose a severity from the answers and say why; the reporter can change it. Priority is
the product owner's call at triage, so leave it at the process default.

### A failure in CI on the default branch

When the report is a test that failed after a merge, the run is the evidence. Find the
run with GitHub `actions_list`: on the default branch, for the commit where it failed, and
note its attempt. Read its test reports for the failing tests, and the log of its *Report
test results* job with `get_job_logs` for the line `Published test run <id>`; read that run
with `testplan_test_run`, action `get_results`, outcomes `Failed`. Then decide what failed:

| The failure | What it is |
|---|---|
| The product no longer does what a `Ready` case says | A bug in the product |
| The test fails and passes again on a rerun | A flaky test: a bug in the test, not the product |
| The environment, the network, a missing secret or report | Not a product bug. Report it to whoever runs CI |
| A change still on its pull request | Not a bug: unfinished work |

A rerun alone doesn't decide which it is: read the error.

## 3. Find what it belongs to

- **Capability**: the Area Path under `azdospec.area-root` where the broken behaviour lives.
- **The test case** that describes the expected behaviour: list the capability's suite with
  `testplan`, action `list_cases`, and match by title and steps.
- **The requirement** that introduced the behaviour: the test case's `Tested By` link, or a
  closed requirement in that Area Path found with `wit_query`.
- **Duplicates**: open bugs in the same Area Path, with this query and a word or two from
  the title:

  ```sql
  SELECT [System.Id], [System.Title], [System.State] FROM WorkItems
  WHERE [System.TeamProject] = @project
    AND [System.WorkItemType] IN GROUP 'Microsoft.BugCategory'
    AND [System.AreaPath] UNDER '<area path>'
    AND [System.State] NOT IN ('Closed', 'Done', 'Removed')
    AND [System.Title] CONTAINS '<word>'
  ```

  Show any that look the same. When the user agrees one is, offer to add the new facts to it
  as a comment instead of filing another, and stop there.

## 4. Draft

Follow `work-items.md` for the Bug's fields. Show, as one draft:

- **Title**: what is wrong and where, in the user's words: *Task list still shows a deleted
  task after refresh*, not *Delete broken*.
- **Repro steps**: the steps, then *Expected* and *Actual*, then the evidence.
- **System info**: the environment, version, browser or device.
- **Severity**, **Area Path**, and the tag `azdospec`. Leave the assignee and iteration
  empty: the bug waits in the product owner's triage queue.
- **Who verifies the fix**, when it needs a check by hand, such as the reporter. `Created
  By` is whoever filed it, which may not be the person who saw the bug.
- **Links**: `Related` to the requirement that introduced the behaviour, and `Tested By` to
  the test case.
- **The test case**. When one describes the expected behaviour, the fix must make it pass,
  and its automated test must exist by then. When none does, the spec has a gap: draft a new
  test case for the expected behaviour, in the capability's suite, in the `Design` state.
  `archive` moves it to `Ready`, so the spec gains the scenario that was missing.

Ask the reporter to confirm it, and offer to adjust.

## 5. Create

Only after the reporter confirms. Run the duplicate check from `work-items.md` on the title first.

1. Create the Bug with `wit_work_item_write`, action `create`, repro steps and system info
   in Markdown.
2. Create the new test case, when there is one, with `testplan_test_case_write`, then add it
   to the capability's suite with `testplan_test_suite_write`, action `add_test_cases`.
3. Add the links with `wit_work_item_link_write`.

Read the team's settings with `work`, action `get_team_settings`, for `azdospec.team`.
When `bugsBehavior` is not `AsRequirements`, the bug won't appear on the product backlog
for the product owner to rank, and in `column` mode it can't be moved to Ready. Say so, and
that a project administrator can change it under **Project settings > Boards > Team
configuration > Working with bugs**.

## 6. Report

Give the bug's ID and URL, its severity, the test case it is tested by, and what happens
next: the product owner triages it — sets its priority, approves it as the team's mode
says, and may assign it — and then a developer claims and fixes it with `/azdo-apply <id>`.
Filing a bug, even a critical one, is not approval to start. A `1 - Critical` bug should
be triaged now, not at the next planning meeting; say so.

Finish with the last section of `wizard.md`.

---

## Hard rules

1. Nothing is created before the user confirms the draft.
2. Never invent repro steps, results, environments or how often it happens.
3. Never file a bug for unfinished work on an open pull request, or for a change in what the product should do.
