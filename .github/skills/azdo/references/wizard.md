# Wizard — Guide the User Through the Workflow

Every AzDOSpec command ends here, so the user always knows where they are and what
comes next. `/azdo` runs only this procedure, and only reads.

---

## The workflow

| Step | Command | Who acts | Finished when |
|---|---|---|---|
| 1 | `/azdo-init` | Assistant, once per clone | The `azdospec.*` git config exists |
| 2 | `/azdo-propose <idea>` or `/azdo-propose <id>` | Assistant drafts, the reporter confirms the draft | The requirement and its test cases exist in Azure Boards, state `New` |
| — | Approve | Product owner, on the board | The requirement is ready, as `rules.md` defines for the team's mode |
| 3 | `/azdo-apply [id]` | Developer, with the assistant | The item is claimed and `Active`, and its pull request is open and linked |
| — | Review and merge | Reviewer, developer | The final pull request is merged into the default branch; the item is `Resolved` |
| — | Manual tasks | The people named on them | Every `manual` task is closed by its owner |
| 4 | `/azdo-archive [id]` | Developer, with the assistant | The evidence is checked, the spec updated and the item closed |

Bugs take a shorter path through the same steps:

| Step | Command | Who acts | Finished when |
|---|---|---|---|
| Report | `/azdo-bug <what went wrong>` | Assistant drafts, the reporter confirms the draft | The Bug exists, `Tested By` its test case |
| — | Triage | Product owner | It has a priority and is ready |
| Fix | `/azdo-apply [id]` | Developer, with the assistant | Claimed, fixed test first, pull request open |
| — | Review and merge | Reviewer, developer | Merged; the bug is `Resolved` |
| Close | `/azdo-archive [id]` | Developer, with the assistant | Its test passed on the merged code and the bug is closed |

`/azdo-propose <id> <change>` revises an item that is already ready or in progress.
`/azdo` shows where things stand and offers the next step at any time.
`/azdo:init`, `/azdo:propose`, `/azdo:bug`, `/azdo:apply` and `/azdo:archive`, the
Claude Code form, mean the same as the `/azdo-…` commands.

## 1. Work out where things stand

Read only. Nothing in this section writes to Azure DevOps or the repository.

1. Read the configuration with `git config --local --get-regexp '^azdospec\.'`.
   If it is empty, the only possible step is `/azdo-init`; skip to section 3.
2. Find the open requirements and bugs with one query — `wit_query`, action `wiql` —
   using the two categories `work-items.md` gives:

   ```sql
   SELECT [System.Id] FROM WorkItems
   WHERE [System.TeamProject] = @project
     AND ([System.WorkItemType] IN GROUP 'Microsoft.RequirementCategory'
       OR [System.WorkItemType] IN GROUP 'Microsoft.BugCategory')
     AND [System.Tags] CONTAINS 'azdospec'
     AND [System.State] NOT IN ('Closed', 'Done', 'Removed')
   ORDER BY [System.Id]
   ```

3. Read them with `wit_work_item`, action `get_batch`, in batches: type, title, state,
   board column, tags, assignee, severity and priority. Read relations only for the
   items whose tasks or predecessors matter to the answer.
4. Read their open child tasks in one more `get_batch`: title, state, tags, assignee.
5. List the repository's pull requests once, open and merged — GitHub `list_pull_requests`
   with state `all`, or Azure DevOps `repo_pull_request`, action `list` — and the ones
   waiting for the signed-in user's review. Match pull requests to items by a branch
   carrying `AB<id>-` or `EXT-<id>-`. A merged one whose description carries
   `Resolved AB#<id>` is that item's final pull request.
6. For the flags below, one more query: `azdospec` requirements that are `Removed`, and bugs
   closed without a fix, changed in the last 30 days. Read their `Tested By` cases' states
   with `get_batch`.

When a server doesn't answer, say what couldn't be read rather than showing an empty
list as if nothing were waiting.

Each item is in exactly one stage, worked out from its state, readiness and owner. "First
state" is `New` in Agile, CMMI and Scrum, `To Do` in Basic; the Ready query in
`work-items.md` gives the Scrum exceptions.

| Stage | State | Also | Next action, and whose |
|---|---|---|---|
| Draft | First state | Not ready | Product owner: review, approve or reject. A bug here is **waiting for triage** |
| Ready | First state | Ready, as `rules.md` defines for the mode | A developer: claim it with `/azdo-apply <id>`. Named in the stage when it is already assigned |
| In progress | `Active` (or the process's in-progress state) | Assigned | Its owner: build, open or finish the pull request |
| Awaiting verification | `Resolved` | — | Its owner: close the manual tasks, then `/azdo-archive <id>` |
| Awaiting verification | `Active` | Its final pull request is merged | Its owner: `/azdo-archive <id>`, which records `Resolved` first |

Flag, without changing the stage: an `Active` item nobody is assigned to; an `Active`
item whose history shows no approval; a ready item with no acceptance criteria (or a bug
with no expected result); a task without the `azdospec` tag; a `Removed` story or a bug
closed without a fix that still has `Design` test cases. Never fix them from here.

## 2. Show the progress

First **waiting for you**: items and tasks assigned to the signed-in user, with the
query `work-items.md` gives, and pull requests waiting for their review. Then a short table
of the rest — ID, type, title, stage, owner, next action — with unassigned ready items
shown as the team's queue, not as anyone's work.

Then one recommended next step, for the person asking, chosen in this order:

1. A `1 - Critical` bug in any stage: say who must act now. A critical incident follows
   the team's incident process; don't wait for this workflow.
2. Their own item that is awaiting verification and has everything it needs.
3. Their own item in progress, or a pull request waiting for their review.
4. A ready item: their own first, then an unassigned one whose `Predecessor` items are
   closed, by priority. One whose predecessors are open is ready but not recommended;
   say what it waits for.
5. For a product owner, drafts and bugs waiting for triage.
6. With no requirements at all, `/azdo-propose`.

Say in a sentence why that step comes next. `/azdo-bug` is always a valid alternative to
offer when the user mentions something broken.

## 3. Offer the next step

End every command, and `/azdo`, this way.

- Ask with the host's structured question tool, such as `ask_user` in Copilot CLI
  or the question tool in VS Code. Offer two to four choices: the recommended next
  command first, then real alternatives, then **Stop here**. Without such a tool, list
  the commands as text and stop.
- When the user picks a command, carry it out now in the same conversation: read
  that command's skill file (`azdo-<step>/SKILL.md`, beside the `azdo` skill folder)
  and follow it. Don't ask them to type it.
- Approving is the product owner's action on the board: moving the card to Ready, or
  adding `approved`. Say what they need to do; never offer to do it for them.
- If the user dismisses the question or doesn't answer, stop. Say which command
  continues later. Silence is never approval.
- The wizard only moves between steps. It never skips a step's own gate: the draft
  confirmation in `propose` and `bug`, the readiness check and claim in `apply`, or the
  evidence check in `archive`.
