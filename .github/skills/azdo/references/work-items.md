# Work Items — Types, Fields, Links and Tools

Read this before creating or updating anything in Azure Boards. Every tool here is
on the Azure DevOps server, and every call names the backlog's project,
`azdospec.project`.

---

## Resolve the type before using it

Work item type names depend on the project's process. Never assume them: read
what the project actually exposes, and map to the closest available type rather
than silently creating something else.

| Level | Agile | Scrum | CMMI | Basic |
|---|---|---|---|---|
| Portfolio | Epic | Epic | Epic | Epic |
| Change | Feature | Feature | Feature | — |
| Requirement | User Story | Product Backlog Item | Requirement | Issue |
| Work | Task | Task | Task | Task |
| Defect | Bug | Bug | Bug | Issue, tagged `bug` |

The requirement level is the *Requirements category* of the process. Find which
of these types the project has with `wit_work_item`, action `get_type`; its states
and their categories come from the same call. WIQL can also select the category
directly: `[System.WorkItemType] IN GROUP 'Microsoft.RequirementCategory'`.

Basic has no Feature level. On a Basic project, a change becomes a single Issue
and its requirements become the checklist in the description; say so instead of
inventing a hierarchy the project cannot hold.

## What a change creates

| Item | When | Parent |
|---|---|---|
| Epic | Only when the change spans several Features | — |
| Feature | The change itself, when it has more than one requirement | Epic, if any |
| Requirement-category item | One per delta | The Feature, when there is one |
| Task | Only for a `manual` checklist entry, or when the draft splits the work between people or the team plans in hours | Its requirement |
| Test Case | One per scenario, only when `azdospec.spec-store` is `testplans` | Linked, not parented |

A bug is not part of a change. `/azdo-bug` creates it on its own, in the capability's Area
Path, with at most one new test case; `apply` gives it tasks only for manual work.

## Fields

Write each section into its native field. Never dump everything into the
description — a work item whose acceptance criteria live in the description is
invisible to every board, query and report that looks for them.

**All types**

| Content | Field |
|---|---|
| Title | `System.Title` |
| Body | `System.Description` |
| Capability | `System.AreaPath` |
| Sprint | `System.IterationPath` |
| Tags | `System.Tags` — always includes `azdospec`; see below for the others |
| Owner | `System.AssignedTo` |

The tags this workflow reads:

| Tag | On | Means | Added by |
|---|---|---|---|
| `azdospec` | Every item it creates | Belongs to this workflow | `propose`, `bug`, `apply` |
| `ADDED`, `MODIFIED`, `REMOVED` | Requirements | The delta, see below | `propose` |
| `approved` | Requirements and bugs | The product owner approved it for development, when `azdospec.readiness` is `tag` | The product owner |
| `manual` | Tasks | Done by a person, not by code | `apply` |

Tags are one field, separated by `; `. Setting it replaces every tag, so read the
current value and add to it.

**Requirement-category item**

| Content | Field |
|---|---|
| Scenarios, in Gherkin | `Microsoft.VSTS.Common.AcceptanceCriteria` |
| Why it matters | `Microsoft.VSTS.Common.BusinessValue` |
| Estimate | `Microsoft.VSTS.Scheduling.Effort` (Scrum), `…StoryPoints` (Agile), `…Size` (CMMI) |

**Task**

| Content | Field |
|---|---|
| Estimate in hours | `Microsoft.VSTS.Scheduling.RemainingWork` |

**Bug**

| Content | Field |
|---|---|
| Steps to reproduce, expected, actual, evidence | `Microsoft.VSTS.TCM.ReproSteps`, in Markdown |
| Environment, version, browser or device | `Microsoft.VSTS.TCM.SystemInfo` |
| Impact: `1 - Critical` to `4 - Low` | `Microsoft.VSTS.Common.Severity` |
| Rank, set at triage | `Microsoft.VSTS.Common.Priority` |
| Build or commit it was found in | `Microsoft.VSTS.Build.FoundIn`, when known |

A Bug has no acceptance criteria field: its test case states the expected behaviour.
In Agile and CMMI it has a `Resolved` state between `Active` and `Closed`; the final pull
request of a fix names it, and `archive` closes the bug once the fix is verified.

## Tools

| To | Tool and action |
|---|---|
| Create an item | `wit_work_item_write`, `create` |
| Create tasks under a requirement | `wit_work_item_write`, `add_child` |
| Change fields, state or tags | `wit_work_item_write`, `update`, or `update_batch` for several items |
| Read one or many items | `wit_work_item`, `get` or `get_batch`, with the fields you need; expand relations to see links |
| Run a query | `wit_query`, `wiql` |
| Link two items | `wit_work_item_link_write`, `link` |
| Add a progress comment | `wit_work_item_comment_write`, `add` |

Description, acceptance criteria and comments accept Markdown; say so with the
field's format. Pass values as they are: the tools take structured arguments, so
nothing needs escaping and line breaks survive.

### Guard updates with the revision

Every read returns the item's `rev`. To change an item you read earlier, put a `Test`
on `/rev` first in the same update; if anyone changed the item since, the whole update
is refused and nothing is written:

```json
[
  { "op": "Test", "path": "/rev", "value": 12 },
  { "op": "Add", "path": "/fields/System.AssignedTo", "value": "dev@contoso.com" },
  { "op": "Replace", "path": "/fields/System.State", "value": "Active" }
]
```

That is how `apply` claims an item: two developers who read the same revision can't
both win. When the update is refused, read the item again and decide afresh. Change items one
at a time this way; keep `update_batch` for items nobody else is expected to touch,
such as ones created in the same step.

### Queries

A flat query returns IDs only. Read the fields you need afterwards with `get_batch`,
in batches, and relations only for the items whose links matter.

Requirements and bugs live in two categories; select both, even when bugs are shown
with requirements on the board:

```sql
([System.WorkItemType] IN GROUP 'Microsoft.RequirementCategory'
  OR [System.WorkItemType] IN GROUP 'Microsoft.BugCategory')
```

**Ready**, unclaimed or not: in `tag` mode `[System.Tags] CONTAINS 'approved'`, in
`column` mode `[System.BoardColumn] = 'Ready'`, and in both the item is still in the
process's first state: `New` in Agile, CMMI and Scrum, `To Do` in Basic. In Scrum's `tag`
mode, an item in `Approved`, or in `Committed` with nobody assigned, is ready too (`rules.md`).
`System.BoardColumn` is the column on the board of the team that owns the item's area;
when another team also shows the item, compare against `azdospec.team`'s board in the web
portal before relying on it.

**Waiting for me**: `[System.AssignedTo] = @Me AND [System.State] NOT IN ('Closed',
'Done', 'Removed')`, with the type limited to requirements, bugs and `Task`. Test plans and
test suites are work items too and are assigned to whoever created them; without the type
filter they show up as work, and without the state filter so does everything already
finished.

## Links

| Relationship | Link type | Reference name |
|---|---|---|
| Parent → child | Child | `System.LinkTypes.Hierarchy-Forward` |
| Child → parent | Parent | `System.LinkTypes.Hierarchy-Reverse` |
| Must finish first | Predecessor | `System.LinkTypes.Dependency-Reverse` |
| Follows | Successor | `System.LinkTypes.Dependency-Forward` |
| Related | Related | `System.LinkTypes.Related` |
| Verified by a test | Tested By | `Microsoft.VSTS.Common.TestedBy-Forward` |

The link is added on the item it describes: a requirement gets its `Parent`, the
item that waits gets its `Predecessor`, the requirement or bug gets `Tested By` its test
case, and a bug gets `Related` to the requirement that introduced the behaviour. Read the
item's relations first and skip a link it already has.

A work item holds at most 1000 links and 100 tags; long text fields hold up to
one million characters.

## Content per item

Keep each item to what its level is for. A change produces a tree, so an item
carrying every section a standalone work item could carry makes the tree
unreadable.

**Feature** — the problem, the outcome, and what is explicitly out of scope.
Business value in its field. No acceptance criteria: those belong to its
requirements.

**Requirement** — one user story (`As a… I want… so that…`), the scenarios as
Gherkin acceptance criteria, and a short checklist in the description: what has to be
done, with `(manual)` entries and their owners. The checklist stays there for the life of
the item; `apply` ticks it and `archive` checks it. One delta tag: `ADDED`, `MODIFIED` or
`REMOVED`, or the words "no spec change" in the description for a refactoring.

**Task** — what to do and where, in one or two sentences. No acceptance
criteria; the requirement owns those.

## Delta tags

Every requirement carries exactly one, and archive reads it to know what to do
with the spec:

| Tag | Means | On archive |
|---|---|---|
| `ADDED` | Behaviour that does not exist yet | Added to the spec |
| `MODIFIED` | Behaviour that exists and changes | Replaces what the spec says |
| `REMOVED` | Behaviour that goes away | Retired from the spec |

A `MODIFIED` or `REMOVED` requirement must identify what it supersedes, or
archive cannot apply it. It carries both of these whenever it can:

- **The link** — a `Related` link to the Done requirement that put the
  behaviour in the spec. This is the identity: archive resolves by it first, and
  it survives every rewording of the spec.
- **The prose** — the scenario or requirement as the spec states it today.
  Always present: it is what a reader sees during refinement, and it is what
  archive resolves by when there is no work item to link. A spec written before
  azdospec, or imported from a wiki, has nothing to link to.

Where the two disagree, the link wins and archive reports the drift.

With the `testplans` store, the cases say it too. A `MODIFIED` requirement gets a new
`Design` case for each changed scenario, `Related` to the `Ready` case it replaces; the
`Ready` case is left untouched until archive, because it still describes the product
until the change ships. A `REMOVED` requirement names the cases it retires and says
how the removal is checked. A case is a shared work item, used by every suite and plan
it is in: archive checks for other users before retiring one.

## Idempotency

Before creating anything, search the project for an open item with the same
title and the `azdospec` tag. If one exists, update it instead of creating a
duplicate, and tell the user you did. With `wit_query`, action `wiql`:

```sql
SELECT [System.Id] FROM WorkItems
WHERE [System.TeamProject] = @project
  AND [System.Tags] CONTAINS 'azdospec'
  AND [System.Title] = '<title>'
  AND [System.State] NOT IN ('Done', 'Closed', 'Removed')
```

`Done` and `Closed` cover the Completed state of every stock process.
