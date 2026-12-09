# Propose — Turn an Idea Into a Change

Produces the work items a change needs, as one draft with one approval.

---

## 1. Read the current spec

Identify which capabilities the idea touches, then read what the spec store says
about them today. A proposal written without reading the current behaviour
produces `ADDED` requirements for things that already exist.

| Store | Where to read |
|---|---|
| `testplans` | The test cases in the suite named for that Area Path: `testplan` to find the suite and its cases, then `wit_work_item` with `get_batch` for their steps |
| `wiki` | The page for that Area Path, with `wiki`, action `get_page`, including content |
| `epic` | The description of the capability Epic, with `wit_work_item` |
| `none` | Done requirement-category items `UNDER` that Area Path, with `wit_query`, action `wiql` |

When the capability is new, say so — the whole change is then `ADDED`, and its
Area Path has to be created before anything is filed under it.

When the idea turns out to be something broken — the product doesn't do what the
spec already says — it is a bug, not a change. Say so and offer `/azdo-bug`.

## 2. Ask what is missing

Do not invent requirements, acceptance criteria or scope. What you need before
drafting:

- The problem, concretely enough to write a testable scenario.
- Who it is for, and what changes for them.
- What is explicitly out of scope.
- Anything the change depends on that does not exist yet.

Group every question into one numbered message. A confident draft built on
guesses is the worst possible outcome: it reads as settled and is wrong.

## 3. Shape the tree

Decide the delta for each requirement — `ADDED`, `MODIFIED` or `REMOVED` — and
what each `MODIFIED` or `REMOVED` supersedes in the current spec. Search the
project for the Done requirement that put that behaviour there and link it;
where none exists, name it in prose alone.

Then pick the shape:

| Requirements | Shape |
|---|---|
| One | A single requirement-category item, no Feature |
| Several | A Feature with one requirement per delta |
| Spanning capabilities | A Feature under the primary capability; requirements carry their own Area Path and a `Related` link to the secondary one |

Do not create a Feature to hold a single requirement. An extra level nobody
needed still has to be read, closed and reported on forever.

Each requirement goes in the Area Path of the capability it changes, a child of
`azdospec.area-root`, never the root itself: the spec store is kept per capability,
so an item at the root has nowhere to be archived to.

Then the dependencies. For every requirement, decide which others must be done
first because it needs their behaviour, code or data, and link those with
`Predecessor`. Write "none" when there are none, so a reviewer can see the
question was asked. A missing link is how a requirement gets built before the
thing it stands on.

Write the tasks as a checklist in each requirement's description, not as work
items. Tasks are created by `apply`, once the item is committed to a sprint —
creating them now fills the sprint backlog with work nobody has planned. Mark the
entries no code change can complete — registering an application, creating cloud
resources, a licence, a sign-off — with `(manual)`; `rules.md` says how they are
handled. When such work is large or owned by another team, make it a requirement
of its own instead.

When a question is open and the user asks you to choose, record your choice under
**Decisions** on the requirement, marked as proposed, so the product owner sees
what they approve.

## 4. Draft

Follow `work-items.md` for types, fields and content per level.

Present the whole tree as a single draft: the Feature, every requirement with its
delta tag and Gherkin acceptance criteria, its dependencies, the task checklist
with manual entries marked, and the destination — project, area path, iteration or
backlog, parent. State anything you assumed rather than confirmed.

Then ask for approval, and offer to adjust.

## 5. Create

Only after approval. Search for an existing item with the same title and the
`azdospec` tag before creating each one, with the query in `work-items.md`.

A new capability needs its Area Path first, and neither server can create one.
Before creating anything, name the Area Paths that don't exist yet and ask the user
to have a project administrator add them under the area root, as `rules.md`
describes. Continue once they confirm; a work item filed under a missing Area Path
is refused.

Order matters: create the Feature first and keep its id, so the requirements can
be linked to it in the same pass. Then apply the links — `Parent` on each
requirement, then `Related` for cross-capability requirements and for what a
`MODIFIED` or `REMOVED` supersedes, then `Predecessor` on the requirement that
waits. `work-items.md` has the tools.

When the spec store is `testplans`, create one `Test Case` work item per
scenario in the `Design` state, in the requirement's Area Path, with
`testplan_test_case_write`, linked to the requirement it tests. Then add the cases
to the suite named for that Area Path with `testplan_test_suite_write`, action
`add_test_cases`. A capability with no suite yet gets one first: a static suite
named for the Area Path under the plan's root suite, created with the same tool,
action `create`. The cases stay in `Design` until archive accepts them.

## 6. Report

Give every item its ID and URL, the shape of the tree, and what to do next: the
change is a draft until a product owner adds the `approved` tag and puts it in a
sprint; `/azdo-apply` won't touch it before then. Finish with the last section of
`wizard.md`.

---

## Hard rules

1. Nothing is created before the user approves the draft. A blanket "don't ask me" does not waive this — condense the draft to titles, types, destination and acceptance criteria, and ask for a one-word go-ahead.
2. Never invent a requirement, a scenario or a scope boundary.
3. Never substitute a work item type silently. If the intended type does not exist in the process, say so and propose the mapping.
