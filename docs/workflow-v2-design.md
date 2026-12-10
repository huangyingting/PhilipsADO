# Workflow v2 — design for review

Status: **implemented in the skills and [the guide](workflow.md) on 2026-12-10, after a
partial pilot (see [Pilot results](#pilot-results-2026-12-10)).** Approval stays on the
`approved` tag (`azdospec.readiness tag`) until this team's board has a Ready column. Step 2
of the pilot is still open, so the fallback in section 4 applies when a merge doesn't move
an item to Resolved. The rest of this page is the design as reviewed: "today" means v1.

This design is for the PhilipsADO Agile team, its connected GitHub repository and test
plan 1091. It doesn't change a board, migrate test suites or assign real work by itself.

**Recommendation:** keep the six commands. For an ordinary story the path is: review the
scenarios → mark Ready → one developer claims it → merge a linked PR → verify and close.
Use Test Plans for behaviour, not for every code edit. A dashboard, query-based suites and
a cloud agent are optional; none should block a developer from using the basic workflow.

- [1. Goals and principles](#1-goals-and-principles)
- [2. What changes from today](#2-what-changes-from-today)
- [3. Roles and responsibility](#3-roles-and-responsibility)
- [4. Lifecycle: states, board columns and stages](#4-lifecycle-states-board-columns-and-stages)
- [5. The commands, step by step](#5-the-commands-step-by-step)
- [6. Scenarios](#6-scenarios)
- [7. What is verified and what the pilot must prove](#7-what-is-verified-and-what-the-pilot-must-prove)
- [8. One-time setup](#8-one-time-setup)
- [9. Pilot plan](#9-pilot-plan)
- [10. Decisions needed](#10-decisions-needed)

---

## 1. Goals and principles

**Goals**

1. Flexible: the size of the process matches the size of the change.
2. Uses Azure DevOps and GitHub for what they already do well, instead of re-implementing
   it in Copilot instructions.
3. Unclaimed work has a visible queue; work in progress has one accountable person.
4. Everyone sees the same state, whether or not they use Copilot.

**Principles**

| Principle | Means |
|---|---|
| **Record decisions where people work** | Boards records decisions and assignments. A Ready column is a team agreement, not an access control. GitHub enforces configured merge rules. Copilot assists; it does not grant authority. |
| **State identifies the next action** | State and the owning team's column tell people where to look. Neither `Resolved` nor a green check proves a particular change was delivered. |
| **Defaults, decided per change** | Copilot proposes how much process a change needs (a Feature or not, tasks or not, which tests, how many pull requests) in its draft. The person confirms or changes it. |
| **Ownership is not approval** | `Assigned To` is the current human owner, not the reporter, approver, GitHub reviewer or automation identity. Unassigned New and Ready items are legitimate. |

**Hard rules** — the only ones that are not defaults:

1. A reporter may confirm the draft to file it. Only the product owner or their agreed delegate approves the scope for development. These are different decisions.
2. Copilot never invents a requirement, an acceptance criterion or a repro step.
3. For tracked work, `apply` must establish readiness and ownership before coding. The skill checks this; a board column cannot prevent local edits, a push or a merge.
4. A tracked PR references the correct item in its **description**. The [required check](../.github/workflows/work-item-check.yml) checks the syntax `AB#<digits>` or the `no-work-item` label, not the item's existence, owner or approval. Confirm the actual PR link on the item. Reserve the label for genuinely untracked changes.

## 2. What changes from today

| Today | v2 | Why |
|---|---|---|
| Approval is the `approved` tag | Prefer the owning team's **Ready** column if the pilot can distinguish it for both stories and bugs. Otherwise keep the tag as the one signal | Avoid two conflicting sources of approval |
| Ready to build needs a sprint | A sprint is optional; teams plan however they like | Iteration is a planning tool, not a gate |
| `/azdo` infers stage from tasks and pull requests | Read state, agreed approval signal and owner for triage; look up tasks, reviews and evidence for the next action | Missing tasks no longer make an Active story look unstarted |
| `/azdo` can approve and schedule | `/azdo` only reads | Name matches behaviour; approving is the product owner's action on the board |
| Story `apply` normally creates code tasks, plans parallel work and reports progress | Keep the checklist in the story. Use tasks for manual steps, separate owners or hour-based planning; comment at handoff | Less to maintain for one developer |
| Story PR lists `Fixes AB#<task>` for code tasks; a fix PR uses `Fixes AB#<bug>` | Target `Resolved AB#<id>` on the final PR for **either** a story or a bug | One convention that leaves verification to `archive`; test both item types before adoption |
| Static test suite per capability; Copilot adds each test case to it | Keep the static suites. Trial a query-based suite separately before considering migration | Preserve existing test points and results; automate membership only if it helps |
| No rule for changing a requirement in progress | `/azdo-propose <id> <change>` revises it and its test cases together | Closes a real gap without a new command |
| Ownership is not an `apply` precondition | `apply` claims or resumes work for the signed-in developer; it cannot silently take another person's item | One coordinator, with optional tasks for collaborators |
| — | Optional: after claiming an item, delegate only content approved for the target repository's audience | The Azure Boards integration transfers work item text into the PR |

Unchanged: the six commands (`/azdo`, `init`, `propose`, `bug`, `apply`, `archive`), test
plan 1091 as the specification, `[TC<id>]` test tagging and CI reporting, the E2E job, the
GitHub rulesets, the design page.

## 3. Roles and responsibility

### Roles

| Role | Responsible for |
|---|---|
| **Product owner** | What gets built and in what order. Reviews drafts, moves items into Ready, triages bugs, sets priority, accepts changes to requirements in progress |
| **Developer** | Building and fixing. Claims Ready items, works with Copilot, opens and follows up the pull request, archives |
| **Reviewer** | Reviews code and tests in GitHub. Request a reviewer explicitly, or use `CODEOWNERS` later for paths with an eligible owner. A review request is not an approval. |
| **Reporter / verifier** | The reporter supplies the bug's facts. The agreed verifier (not necessarily the reporter) performs any required manual check. |
| **Owner of a manual task** | Work outside the code: a cloud setting, an app registration, a sign-off |
| **Project administrator** (Azure DevOps) | Area Paths, board columns, suites, shared queries, team settings |
| **Repository administrator** (GitHub) | Rulesets, `CODEOWNERS`, secrets and variables |

Roles are team decisions; write access alone does not make someone the product owner.
Resolve the developer's Azure DevOps identity in that organization, separately from their
GitHub identity. If the account is ambiguous, ask them to claim the item on the board and
verify the resulting assignment before starting. Never match accounts by display name alone.

### Who owns an item at each stage

| Stage | `Assigned To` | Set by |
|---|---|---|
| Draft story | The product owner, or whoever proposed it | `/azdo-propose`, as part of the approved draft |
| New bug | May be empty in the product owner's triage queue | `/azdo-bug`; `Created By` is whoever filed it. If filed on behalf of someone, agree who will verify it; do not infer that from `Created By`. |
| Ready | Empty (anyone may claim it) or a named developer chosen at planning | Product owner or team |
| Active | The developer doing the work | `/azdo-apply` claims it for the signed-in person |
| Manual task | The person who will do it | Named in the draft; set when the task is created |
| Resolved | Normally the developer. If another person must verify, give them a named verification task or explicitly hand over the item | Agree the handoff with the recipient; don't assume a merge reassigns it |
| Closed | Unchanged | — |

### Copilot's rules about ownership

1. **Claim once.** Read state, readiness, assignee and revision. If eligible, make one MCP
   work item update: `Test /rev` first, then set the assignee and state (`Active`). Only after success
   start a branch or create tasks. On conflict, re-read; the losing claimant stops. On a
   timeout, inspect the saved item, tasks, branch and PR before retrying.
2. **Don't take over.** If the owner is someone else, stop. A handoff needs confirmation
   from the current owner or the agreed team lead, the new assignee and a brief reason on
   the item. If the caller owns a child task, work on that task, not as the parent owner.
3. **Hand work to a person, not a notification.** Name the assignee and expected action in
   the agreed task or handoff. An @mention is a courtesy; delivery depends on user settings.
4. **Show “waiting for me” first.** Query ADO using `@Me`; query pending reviews using the
   signed-in GitHub user. Show unclaimed work separately, not as someone's assignment.

## 4. Lifecycle: states, board columns and stages

Target: stories and bugs share the **PhilipsADO Team** product board. Today the team shows
bugs as tasks. A bug's column on the story board is not a usable approval signal until a
team admin changes that setting and tests the mapping. `System.BoardColumn` can also be
affected by another team's board. Do not infer approval from a similarly named column.
Choose one mode per team/cohort at cutover, not “column OR tag.” If the configured signal
is missing or ambiguous, stop and ask the product owner; do not fall back per item.
The owner's board move or tag change in item history is sufficient approval of the criteria
at that revision. If history doesn't establish who approved which scope, get the owner's
confirmation on the item. On an Active item, consult that decision, not its current column.

```mermaid
stateDiagram-v2
    [*] --> Draft: /azdo-propose or /azdo-bug
    Draft --> Ready: product owner approves scope
    Ready --> Active: /azdo-apply claims it
    Active --> Resolved: final PR merged into main
    Resolved --> Closed: /azdo-archive
    Resolved --> Active: confirmed defect or revert before archive
    Draft --> Rejected: product owner records disposition
    Ready --> Draft: scope needs a new decision
```

| Stage | State | Board column | Owner | Next action |
|---|---|---|---|---|
| Draft | New | New | Product owner or triage queue | Review, approve for work or record why it won't be built |
| Ready | New (proposed mapping; pilot first) | **Ready**, or New with the agreed approval tag in tag-only mode | Empty or a named developer | A developer claims it before starting local or cloud work |
| In progress | Active | Active | Developer | Build, review, merge |
| Awaiting verification | Resolved | Resolved | Developer or agreed verifier | Check all delivery tasks, merge and test evidence before `/azdo-archive <id>` |
| Done | Closed | Closed | — | Nothing |
| Rejected, not delivered | Story: Removed. Bug: a supported non-fix disposition, with reason (the Agile Bug here has no Removed state) | Depends on type | Triage owner | No delivery archive; review any draft cases before retiring them |

**What to put in the PR description.** Use the keyword for each item the PR actually
finishes. These transitions are expected on `main`, not proven in this project:

| Item | In the pull request description | Why |
|---|---|---|
| User Story or Bug, final PR | `Resolved AB#<id>` | Target the named state. Bare `Fixes` would normally close a Story here (its Resolved state is in the *In Progress* category); on a Bug it would normally resolve it. |
| Code task completed by this PR | `Fixes AB#<task-id>` | A code task can finish before its parent. Do not list a `manual` task this way. |
| Story/Bug with work still outstanding in another PR | `AB#<id>` only | Link the parent without changing its state. An abandoned or unmerged PR isn't delivery. |

Use bare `AB#<id>` in commits; put transition keywords only in the PR description that
finishes the corresponding item.
Verify the actual link, merge into the default branch (`main` here) and resulting state.
If automation doesn't transition the item, its owner can move it to Resolved **after**
confirming the merge; no dummy task or second PR is needed. A rejected/duplicate Bug that
ends in Closed is not a delivered fix. For delivered items, Closed means **verified on
main**, not deployed to production. If release acceptance matters, name the environment and
require deployment evidence in that item's criteria.

### What a change creates

| Item | Create or reuse it when |
|---|---|
| User Story with criteria and a short checklist | Tracking feature or engineering work. No wrapper story for a Bug or an exempt PR. |
| Test Case linked by `Tested By` | A behaviour needs a scenario. Reuse an accurate case; create a Design case for new or changed expectations. |
| Feature | A group of stories needs a shared outcome. A single story need not have a new Feature. |
| Task tagged `manual` | Someone must do work the code cannot do; name them. |
| Code task | A separate person owns part of the work, or the team plans by hours. |
| Bug | Something doesn't work as specified; use `/azdo-bug`. |

### Test cases and the living specification

| Test case state | Means |
|---|---|
| Design | Proposed with a story or bug that isn't archived yet |
| Ready | Accepted behaviour of the integrated build, not a promise about what is already deployed |
| Closed | Retired by a `REMOVED` or replaced by a `MODIFIED` story |

In plan 1091 the specification is the **Ready** cases; the **execution suite** must contain
both Design and Ready cases so CI can publish before archive. Keep the existing static
suites unless an isolated trial passes. A query-based alternative selects Test Case, the
intended project and capability area, and state in (Design, Ready). Check membership against
the intended IDs: area alone may include unrelated cases and a tag-only filter can omit
existing ones. Query-based suites have no manual “add case” step.

Keep the story/Bug's `Tested By` links whichever suite type is used. A capability query
organizes cases; it doesn't provide Azure's **requirement-based suite** reporting for
manual execution. Don't create a suite per story unless the team needs that report.

Do not edit today's Ready behaviour just to draft a change. For `MODIFIED`, link a Design
successor to the exact Ready case it will replace; tag the new tests with the successor's
ID. For `REMOVED`, name the old case and how the absence or replacement will be checked.
The old case need not pass obsolete expectations. A case is a shared work item: editing or
closing it affects every suite and plan that uses it. At archive, check other consumers
before retiring it. If impact can't be established or requirements conflict, leave the
case unchanged and reconcile with its owners. A bug restoring existing behaviour reuses its
case; a new case is needed only for a missing scenario.

## 5. The commands, step by step

The usual path for a story already filed in Boards is `/azdo-propose <id>` to refine it,
product-owner approval in Boards, `/azdo-apply <id>` to build it and `/azdo-archive <id>`
to verify and close it. `/azdo` can show the next action without taking it.

### `/azdo` — what's waiting, and for whom (read-only)

| | |
|---|---|
| Reads | Run the team's shared queries (or equivalent WIQL scoped to project, area and tracked items). Flat WIQL returns IDs, not hydrated items or links: batch-read fields; request relations separately where needed. Read assigned manual tasks and GitHub review requests from their own queues. Page/batch as needed. |
| Shows | "Waiting for me" first, then a table by stage, then one recommended next step |
| Writes | Nothing |
| Recommends | Urgent production triage first; otherwise recommend an action the current person can take. A Resolved item is a candidate for verification, not automatically ready to close. If a service is unavailable, show what is unknown, not an empty queue. |

### `/azdo-init` — once per clone

Confirm the organization, project, team, repo, spec store and readiness mode once per
clone. For Test Plans, identify the plan, suite type and access. Show the setting or
admin check needed when a capability isn't readable through MCP; don't silently change
it, create a replacement plan or require a dashboard. If a team uses Wiki rather than
Test Plans, verify against the page, PR and test evidence, not a nonexistent test run.

### `/azdo-propose` — draft, refine or revise a change

Start with an idea or an existing Story/Feature ID. Use `/azdo-propose <id> <change>`
to revise an accepted item.

1. Read the current spec (Ready test cases) of the capabilities the idea touches.
2. Ask what is missing, in one message.
3. Draft the criteria, dependencies and shortest useful checklist, including any manual
   steps and owners. For behaviour changes, identify scenarios, case IDs and the delta
   (`ADDED`, `MODIFIED` or `REMOVED`); for a pure refactor, say **no spec change** and name
   the regression checks. Agree on a Feature, child tasks or E2E only where needed.
4. **Reporter confirms the draft.** Reuse an existing story or Feature by verified ID,
   including one filed in the UI; show any adoption/tagging before writing. A matching
   title alone is not consent to overwrite. For a Feature, refine the relevant child stories,
   not a duplicate Feature. Link each case; add it to a static suite, or verify its
   membership in the query suite. Resume partial creation from the confirmed IDs.
5. Report, @mention the product owner if they aren't the person running it.

Revising an item in progress:

1. Compare the proposed change against the accepted criteria and affected case IDs.
   Editorial clarification needs no new kickoff. Changed behaviour or acceptance criteria
   require an explicit product-owner decision before implementing or merging that scope;
   record the decision on the item. An @mention is not approval.
2. With confirmation, condition updates on the revisions read. Update the story, its
   draft cases and affected tasks; tell the owner/reviewer of an open PR which tests
   need rerunning. There is no cross-item transaction: report any unfinished write and
   reconcile by ID on resume. A closed story stays history; propose a linked change instead.

### `/azdo-bug <what went wrong>`

Collect repro steps, expected and actual behaviour, environment and impact. Link an
existing case, introducing story and failing run when known. Distinguish an unfinished PR,
a product defect and a test/environment failure; a retry alone doesn't decide which.
Check for duplicates, show the draft, then file on confirmation. The product owner triages
priority and ownership; filing, even at high severity, does not approve coding.

### `/azdo-apply [id]` — build a story or fix a bug

1. **Ready check.** Read the owning team's approval signal, the accepted criteria (or a
   Bug's repro and expected result), prerequisites and assignee. Resume an Active item
   only if it is the person's work and the current scope was accepted. An Active state or
   an empty iteration is not proof of approval; a sprint is not required.
2. **Claim it.** Use the revision-checked assignment and state change in section 3.
3. **Tasks.** Create a task for each `manual` checklist entry, assigned to its owner, and
   @mention them. Reuse matching child tasks on resume. Create code tasks only if the draft
   said so; identify each owner if the work is split.
4. **Branch.** Check the linked PRs and existing branches for this item or task before
   creating `feature/AB<id>-<slug>` (`fix/` for a bug). Resume only the branch for this
   unit of work; a shared parent ID isn't permission to push to another developer's branch.
5. **Build.** Code and tests at the lowest level that can check each scenario; `[TC<id>]`
   in test names; E2E for user flows. A bug is fixed test first. Commits end with
   `AB#<id>`.
6. **Pull request.** Link the parent, using `Resolved AB#<id>` instead of a bare reference
   only for its final PR. Reference completed code tasks separately. Update the checklist,
   verify the PR link on the item and obtain the review required by the repository.
7. **Comment once** on the work item: pull request opened, what remains (manual tasks, with
   owners).

**E2E scope:** run the full suite on PRs while it is short. If it becomes slow, a proposed
alternative is smoke plus affected user journeys on PRs and full regression on `main`;
run the full suite on the PR when shared UI, authentication, routing or unknown impact
makes a narrower selection unreliable. The PR author names the affected journeys and the
reviewer checks the selection. This is a future CI choice, not a filter implemented today.

**Local versus cloud:** use local development by default for private work. GitHub's
[Azure Boards integration](https://docs.github.com/en/copilot/how-tos/copilot-integrations/integrate-cloud-agent-with-azure-boards)
copies text fields and the **last 50 comments** into the PR, visible to repository readers.
For a private backlog and public repository, do not delegate an item unless all that
content is approved for public disclosure. Otherwise stay local. Keep private details,
credentials, screenshots and personal data out of public branches, PRs, tests and logs on
either path. Cloud delegation also needs the right plan, app permissions, a human owner
and an eligible reviewer; it doesn't replace review or archive.

### `/azdo-archive [id]` — close a Resolved item

1. **Delivery.** Re-read the item: it must be Resolved, not Closed as a duplicate or
   rejected. Check the final linked PR (and any other PR required for the item) merged
   into `main`, the change has not been reverted, and the checklist and **all** agreed code
   and manual tasks are complete. Manual tasks are closed by the people who did them.
2. **Evidence.** Start with the final merged SHA and expected scenario IDs, not the “latest”
   test run. Match the GitHub run/attempt, ref and SHA to the merge, or to a verified
   descendant on `main` that still contains the change. For CI-reported cases follow the
   publisher's run ID to the results in the intended plan. Check that the expected tests
   actually ran for their scenario and environment. For UI tests, identify the deployed
   build: the workflow SHA alone doesn't identify what's running at `E2E_BASE_URL`.
3. **Interpret the result.** A passing harness, a green job that published nothing, a
   partial report, a skipped required UI test or an unrelated branch run is not proof.
   A case can be reported Passed when its API test passed but its UI test was skipped.
   For an agreed manual scenario, record the tester, case/scenario, build, environment
   and result, with a link to the manual run or agreed record. If automation is required,
   rerun it; do not waive a required check. If the criteria allow equivalent manual
   verification, identify who accepted it and record the actual check on that build.
   Otherwise leave Resolved and show what's missing.
   A confirmed product failure goes back to its developer for rework; a reporting outage
   or unrelated failure does **not** by itself reopen or reassign the item.
4. **Close last.** Promote only the accepted Design cases and retire only identified old
   cases, using their revisions to detect concurrent edits. Merge shared design decisions
   using the Wiki page's current eTag; on a conflict, re-read and reconcile. Close the
   parent with a revision check against the scope and state you just verified, linking
   PR, build/run and spec. On a partial write, leave the item open and resume only missing
   steps; don't duplicate cases or comments. Close a Feature as delivered only when its
   agreed outcome is met and every child has a recorded disposition. Canceled children
   aren't delivered scope. A no-behaviour-change item records its checks but makes no spec edit.

## 6. Scenarios

These are **expected outcomes**, not executed tests. Use the exceptions that apply; a
normal story does not need a separate meeting, task or document for each row.

| Situation | Expected action and stopping point |
|---|---|
| An end user files a Story or Feature in Boards | Start from its ID. Refine missing criteria with the author; reuse the story or create only the agreed children. Link the proposed cases before asking the product owner to approve development. |
| A normal story | Product owner approves the scenarios → one developer claims it → final PR merges into `main` → owner verifies the merged build and archives. No sprint or code task required in v2. |
| Two people or multiple PRs | Keep one parent owner. Assign separate child tasks if needed. Intermediate PRs link the parent only; the final PR targets Resolved. An open required PR or unfinished task prevents archive. |
| Two people claim the same card | Only the first revision-checked update succeeds. The other person re-reads and stops. A later handoff is an explicit agreement, not a second claim. |
| Ready but incomplete, blocked or changed | Missing criteria, an unmet required predecessor or unclear approval: show the blocker, don't start. A material change while Active needs a new scope decision; an editorial correction does not. |
| An app registration or manual acceptance is needed | Assign the task to the person who can perform it. The PR can merge; the item stays Resolved until the owner records the action and closes the task. Purely operational work can stay a Boards task; don't invent a code PR for it. |
| A user reports a bug | Link the expected behaviour and repro; record severity, priority and verifier. Triage before building, add a regression check, and verify on the agreed build. A duplicate links to the original and records its disposition; it doesn't enter delivery archive. |
| Critical production incident | Follow the team's incident procedure immediately; don't wait for the wizard or assume a notification was received. Record the responsible person and fix evidence. Use the normal reviewed fix path for code. |
| Required E2E skipped, flaky or against the wrong build | Don't count it as a pass. Inspect the named test and the environment. Re-run the affected journey on the right build. If quarantined, assign a follow-up and agree equivalent coverage; quarantine alone is not evidence. |
| A test fails on `main` | If the merged change broke its scenario, return the open item to Active for its owner. If infrastructure or unrelated code failed, report that separately and obtain missing evidence. A regression after archive gets a linked Bug. |
| A merge is reverted | Link the revert PR. Before archive, stop and return the item for rework or cancellation. After archive, keep the original history; open linked work, review which Ready cases and Wiki statements are now inaccurate, and reconcile them against the verified revert. |
| A typo or an internal refactor | A genuinely exempt edit can use `no-work-item`. A tracked refactor still needs review and relevant regression checks; record “no spec change” instead of creating dummy cases. |
| A story crosses capability areas | Give it one primary area, link related work items and each relevant case by ID. Check each case's actual suite/point; don't duplicate the same case into multiple suites for the publisher. |
| A story is rejected or a bug won't be fixed | Record why, using a supported state/reason for that type. Review orphaned Design cases with their owners; never close shared cases automatically. `/azdo` may flag them, not edit them. |
| The product owner never uses Copilot | The owner can review criteria, approve scope, assign items and triage bugs directly in Boards. Shared queries are a convenience, not a prerequisite. |
| A private item is proposed for cloud delegation | Check what would become visible in the target repository. Without disclosure approval or a reviewer, keep development local; don't copy the work item into a public PR by hand either. |
| A write times out halfway through propose or archive | Read back the known IDs, case states and Wiki version; apply only the missing changes. Keep the parent open until its required changes are confirmed. |

## 7. What is verified and what the pilot must prove

| Evidence | What it establishes | What it does not establish |
|---|---|---|
| **Observed in PhilipsADO:** work item type metadata | Story: New, Active, Resolved (*InProgress* category), Closed, Removed. Bug: New, Active, Resolved (*Resolved* category), Closed. Test Case: Design, Ready, Closed. | That a PR moves either type on merge. [Azure Boards documents the keyword rules](https://learn.microsoft.com/en-us/azure/devops/boards/github/link-to-from-github?view=azure-devops); test both types on the pilot default branch. |
| **Observed in PhilipsADO:** team settings, WIQL and batch reads | Bugs are `AsTasks`. `@Me` found Active Story 1094 for the signed-in ADO account. Item reads returned columns Active (1094) and New (1097). | A working second New-mapped column, a product-owner decision, or equivalent behaviour for Bugs or a different team. See [column mappings](https://learn.microsoft.com/en-us/azure/devops/boards/boards/add-columns?view=azure-devops) and [multi-team query caveats](https://learn.microsoft.com/en-us/azure/devops/boards/queries/query-by-workflow-changes?view=azure-devops). |
| **Documented and exposed by MCP:** [revision-checked work item update](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/work-items/update?view=azure-devops-rest-7.1) | The MCP `update` accepts `Test` on `/rev` followed by both field updates in the same request. | Successful two-person claiming through this team's workflow. Demonstrate that the losing update changes neither field. |
| **Observed in plan 1091; documented by Microsoft:** five static capability suites; [suite types](https://learn.microsoft.com/en-us/azure/devops/test/create-test-suites?view=azure-devops) and [shared cases](https://learn.microsoft.com/en-us/azure/devops/test/create-a-test-plan?view=azure-devops) | The existing suites are a usable starting point. Query membership is dynamic and can't be edited manually. | That converting suites preserves point IDs, configuration, reporting or history. Do not remove the existing suites to find out. |
| **Observed in repository:** [CI](../.github/workflows/ci.yml), [publisher](../.github/scripts/publish-test-results.mjs), [UI fixture](../e2e/tests/fixtures.js) and [smoke test](../e2e/tests/harness.spec.js) | PRs run the harness; app tests using the fixture skip without `E2E_BASE_URL`. PRs don't publish. A manual dispatch on a non-default ref can reach the publisher; missing secrets/reports can produce a successful job without a run or with partial results. A case outside the plan can be omitted. | A tested TaskFlow user journey, a complete report from `main`, or successful publication for this change. Check actual run/attempt, ref, SHA, reports and Test Plans results. Do not run a non-default dispatch against the live plan as an experiment. |
| **Observed in publisher:** aggregation by `[TC<id>]` | One failure makes the case Failed; all skips give NotExecuted; one pass plus one skip gives Passed. One case outcome is written to **every point** for its ID in the plan, across suites/configurations. | Which test ran on which platform. A Windows-labelled point does not prove a Windows run; the current E2E job uses Ubuntu and Chromium. Publish pilot cases with one matching point each. For multi-configuration acceptance, require separate evidence and don't use this publisher to report those points until it distinguishes them. |

The review itself changed nothing live. The pilot below ran in a separate project; a passing
PR check is not a substitute for any of its steps.

## 8. One-time setup

Do this **only for an authorized pilot**, then decide separately about rollout. Interactive
work uses Azure DevOps MCP and GitHub MCP; local `git` is for the working copy. An admin
uses the platform UI for settings the available MCP tools don't expose. The CI publisher
has its own credentials; it does not use a developer's MCP sign-in.

| Where | Minimum for the pilot | Optional, not a condition for starting |
|---|---|---|
| Boards | Identify the owning team, approver, area and sample assignees. For a Ready-column trial, first show Bugs as requirements **on the pilot team**; then try the column mappings. In tag mode, agree on the `approved` tag and who applies it. | Shared queries for triage, unclaimed Ready, assigned Active work, Resolved and open manual tasks; a dashboard if people use it. |
| Test Plans | Use an isolated plan, disposable cases, one matching configuration and a static suite. Confirm Test Plans access **and** area permissions for whoever creates suites and records manual results. If access is missing, name the needed person/permission and stop that step. | An isolated query-suite trial. Keep existing static suites 1140–1144, case IDs and past runs untouched. |
| GitHub and CI | Use a connected pilot repo with the same default-branch rules and an eligible reviewer. An admin supplies pilot-only publisher secrets (`AZDO_ORGANIZATION`, `AZDO_PROJECT`, `AZDO_TEST_PLAN_ID`, `AZDO_TOKEN` with Test Management read/write). Use synthetic test data; verify the target before publishing. | `CODEOWNERS` can request reviews; it doesn't enforce approval without a matching rule and an eligible reviewer. Don't bypass a required review in a single-maintainer repo. |

**Before relying on unattended archive:** restrict publishing to the intended default
branch, distinguish missing/partial publication from success, and check expected scenario
and configuration coverage. These are proposed implementation changes, not guarantees of
today's CI. Until then use the evidence checks in section 5; if those checks can't be
made, don't close the item. Keep the current user guide and v1 skills in effect.

## 9. Pilot plan

Use a disposable Agile project/team, its own linked GitHub repository, plan and Wiki page.
Create a Story, Bug and Test Cases with synthetic content; use their **actual pilot IDs**
in branches, PRs and test names. Make default-branch changes through
reviewed PRs in the pilot repo; never point its publisher at plan 1091. If isolation,
permissions or a required reviewer are unavailable, record **not tested**. Don't substitute a
live story or weaken a production rule to finish the exercise.

| Step | Exercise | Pass / fallback |
|---|---|---|
| 1. Approve and claim | Create a Story and Bug as a reporter. Approve each as product owner. Two developers read the same Ready revision and try to claim one item. Check each person's `@Me` view and the unclaimed queue. | Draft and Ready are distinguishable for **both** types on the right team; approval is attributable. Exactly one claim succeeds and only that developer starts work. If the column is ambiguous, retest with tag-only approval. If claims can't be made safely, keep human assignment; no automatic takeover. |
| 2. Link and merge | An intermediate PR references the Story without a keyword. Final reviewed PRs target `Resolved AB#<id>` for the Story and Bug respectively. Capture links, default-branch merge SHAs and resulting ADO states. | Intermediate merge leaves the parent Active; both final merges leave their item Resolved, not Closed. If the keyword fails, verify the integration/link and have the owner record the transition after merge; don't manufacture tasks or another PR. |
| 3. Prove what ran | In the pilot plan, publish a tagged case on the merged build. Inspect the expected JUnit tests, GitHub attempt and ADO run/point. Exercise a missing report or skipped required journey and a result from the wrong ref as negative controls. | Matching evidence supports archive; none of the negative controls does. For UI acceptance the actual journey must run against an identifiable build. Without a real UI, record UI coverage as unproven, not passed by the harness. |
| 4. Close and resume | Attempt archive with an open manual task; then have its owner record the result and close it. Pause the next archive after one case update. Have a second editor change the pilot Wiki page after its initial read. Resume, then repeat after completion. | The open task blocks closure. The stale Wiki update is rejected; the resumed operation preserves the other edit and changes only the remaining cases/decisions. The item closes last. Repeating it creates no duplicate records. |
| 5. Optional: query suite | Use another disposable case in a query suite, **not** a case already in the static suite. Follow Design → Ready → Closed and compare intended membership, point configuration, result and historical run. | Correct members and points before archive, preserved evidence afterward, no duplicate publication. Otherwise keep static suites. Don't migrate live cases until there is a separate, reviewed plan for their IDs, consumers and history. |

Record pass/fail, IDs, revisions, PR links, run/attempt, build and any manual result in the
pilot's private record. The team may adopt the basic path without the optional suite or
cloud agent. If a necessary check fails, use the stated fallback and retest it, or stay on
v1. To stop the pilot, disable its publisher and stop routing new work to it; keep the
record for comparison. No live items, tags or suites need to be restored.

### Pilot results (2026-12-10)

Run in the private project `PhilipsADO-Pilot` (its Wiki page *Pilot record* holds the IDs,
revisions and runs) and the synthetic repository `huangyingting/PhilipsADO-pilot`. Nothing in
`PhilipsADO`, plan 1091 or this repository's `main` changed. One Azure DevOps identity played
every role, the pilot repo has no required-review rule, and CI has no publish token, so
Test Plans evidence came from local runs of the exact merged SHA.

| Step | Outcome |
|---|---|
| 1. Approve and claim | **Pass** for Story and Bug: Ready (mapped to New) is readable and attributable; a `Test /rev` claim succeeds once and a stale claim is rejected without changes. Not tested with two real accounts. |
| 2. Link and merge | **Not tested.** Connecting the pilot project to GitHub needs a GitHub sign-in in the web UI. The intermediate Story PR and the `Resolved AB#` Bug PR are open and held. The fallback (owner records Resolved after confirming the merge) worked on an extra story. |
| 3. Prove what ran | **All negative controls behaved as section 7 predicts:** API pass + UI skip reported Passed; one result was written to a Windows point where nothing ran; a case outside the plan was dropped with exit code 0; on `main`, *Report test results* was green with nothing published. |
| 4. Close and resume | **Pass:** an open manual task blocked archive; a stale Wiki write was rejected and the resumed run kept the other editor's change; completed writes were skipped; the parent closed last; a repeat run had nothing to write. |
| 5. Query suite | **Pass:** exact membership on the matching configuration, manual add refused, point kept while Ready and dropped when Closed, earlier result still readable. |

Findings to carry into the skills: filter "assigned to me" to Story, Bug and Task (a test
plan is also a work item); include the Bug category in Ready queries; make archive read the
story checklist; and always pass the ETag that was read to the MCP Wiki write, which
otherwise fetches the current one itself and overwrites silently.

## 10. Decisions needed

| Decision before rollout | Recommended default |
|---|---|
| Approval signal and authority | Product owner or named delegate. Use Ready only if step 1 passes; otherwise use the audited tag change. If access-controlled approval is required, design and validate that separately. Neither a column nor a tag supplies it. |
| Ownership, tasks and verification | One human owner from claim through closure, with named task owners or an explicit handoff. No mandatory sprint or code task. Named manual verification only where the criteria call for it. |
| Test Plans and E2E | Static suites first. Run the full E2E suite while small; select by risk on PRs only when useful. Never count the harness or a skipped journey as product evidence. |
| Cloud work | Off by default for private backlog items. Consider only after repository visibility, all transferred content, access and review are acceptable. |
| When to change the skills | After the team accepts the pilot evidence and chooses the working defaults. Update skills and the English user guide together for a named cohort. Finish in-flight v1 items under their original rules unless individually migrated with their owners; no bulk retagging or suite replacement. |
