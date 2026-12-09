# Wizard — Guide the User Through the Workflow

Every AzDOSpec command ends here, so the user always knows where they are and what
comes next. `/azdo` runs only this procedure.

---

## The workflow

| Step | Command | Who acts | Finished when |
|---|---|---|---|
| 1 | `/azdo-init` | Assistant, once per clone | The `azdospec.*` git config exists |
| 2 | `/azdo-propose <idea>` | Assistant drafts, user approves the draft | The requirements exist in Azure Boards, in their first state |
| — | Approve and schedule | Product owner, on the board | Each requirement carries `approved` and is in an iteration below the project root |
| 3 | `/azdo-apply [id]` | Assistant | The pull request is open and linked to the work items |
| — | Review and merge | Reviewers | The pull request is merged into the default branch and every code task is done |
| — | Manual tasks | The people named on them | Every `manual` task is closed |
| 4 | `/azdo-archive [id]` | Assistant | The spec store is updated and the requirement is closed |

Bugs take a shorter path through the same steps:

| Step | Command | Who acts | Finished when |
|---|---|---|---|
| Report | `/azdo-bug <what went wrong>` | Assistant drafts, user approves the draft | The Bug exists, `Tested By` its test case |
| — | Triage | Product owner | It has a priority, carries `approved` and is in an iteration below the project root |
| Fix | `/azdo-apply [id]` | Assistant | The pull request with `Fixes AB#<id>` is open |
| — | Review and merge | Reviewers | Merged; the bug is `Resolved` |
| Close | `/azdo-archive [id]` | Assistant | Its test passed on the default branch and the bug is closed |

`/azdo` shows where things stand and offers the next step at any time.
`/azdo:init`, `/azdo:propose`, `/azdo:bug`, `/azdo:apply` and `/azdo:archive`, the
Claude Code form, mean the same as the `/azdo-…` commands.

## 1. Work out where things stand

Read only. Nothing in this section writes to Azure DevOps or the repository.

1. Read the configuration with `git config --local --get-regexp '^azdospec\.'`.
   If it is empty, the only possible step is `/azdo-init`; skip to section 3.
2. Find the requirements and bugs with one query — `wit_query`, action `wiql`:

   ```sql
   SELECT [System.Id] FROM WorkItems
   WHERE [System.TeamProject] = @project
     AND ([System.WorkItemType] IN GROUP 'Microsoft.RequirementCategory'
       OR [System.WorkItemType] IN GROUP 'Microsoft.BugCategory')
     AND [System.Tags] CONTAINS 'azdospec'
     AND [System.State] <> 'Removed'
   ORDER BY [System.Id]
   ```

3. Read them in one call — `wit_work_item`, action `get_batch`, relations
   expanded — for their type, title, state, iteration, tags, severity, parent,
   children and predecessors.
4. Read every child task and every predecessor in one more `get_batch`, with the
   fields title, type, state and tags.
5. List the repository's pull requests once — GitHub `list_pull_requests` with
   state `all`, or Azure DevOps `repo_pull_request`, action `list` — and match each
   to its requirement by a branch name carrying `AB<id>-` or `EXT-<id>-`.

That is four or five calls however many requirements there are. Don't read items
one at a time.

Each requirement is in exactly one stage:

| Stage | Condition | Next action |
|---|---|---|
| Draft | Not approved, or its iteration is the project root | Product owner adds `approved` and schedules it |
| Ready to build | Approved and scheduled, no child tasks | `/azdo-apply <id>` |
| In progress | Has tasks; the pull request is missing or open, or a code task is open | Finish the work, review and merge |
| Waiting on manual tasks | Pull request merged and every code task done; a `manual` task is open | The person responsible finishes and closes it |
| Ready to archive | Every task in the Completed category and the pull request merged | `/azdo-archive <id>` |
| Archived | The requirement is in the Completed category | Nothing |

A bug uses the same stages with three differences. A draft bug is **waiting for
triage**. A bug needs no code tasks: it is in progress once it is `Active` or has a
pull request. And it is **ready to archive** once its pull request is merged, which
leaves it `Resolved` in Agile and CMMI, and its `manual` tasks are closed.

Flag, without changing the stage, a requirement that has tasks but no `approved`
tag or no iteration, and any task missing the `azdospec` tag.

Approved and the in-progress states are defined in `rules.md`. The Completed
category is `Done` in Scrum and Basic and `Closed` in Agile and CMMI.

## 2. Show the progress

A short table — ID, type, title, stage, next action — with the archived items
counted rather than listed. Then one recommended next step, chosen in this order:

1. A requirement or bug ready to archive: it closes finished work.
2. A `1 - Critical` or `2 - High` bug ready to fix, or waiting for triage: a broken
   product comes before new behaviour.
3. A requirement ready to build whose `Predecessor` items are archived. One whose
   predecessors are unfinished is ready but not recommended; say what it waits for.
   Lower-severity bugs ready to fix rank with these, by priority.
4. An open pull request waiting for review.
5. Manual tasks waiting on a person, named with who must act.
6. Drafts waiting for the product owner, and bugs waiting for triage.
7. With no requirements at all, `/azdo-propose`.

Say in a sentence why that step comes next. `/azdo-bug` is always a valid
alternative to offer when the user mentions something broken.

## 3. Offer the next step

End every command, and `/azdo`, this way.

- Ask with the host's structured question tool, such as `ask_user` in Copilot CLI
  or the question tool in VS Code. Offer two to four choices: the recommended next
  command first, then real alternatives, then **Stop here**. Without such a tool, list
  the commands as text and stop.
- When the user picks a command, carry it out now in the same conversation: read
  that command's skill file (`azdo-<step>/SKILL.md`, beside the `azdo` skill folder)
  and follow it. Don't ask them to type it.
- Approving and scheduling a requirement is the product owner's decision. Offer
  **Approve and schedule <id> in <iteration>** only to a user who says they decide
  for the backlog. Picking it is approval for that exact change: confirm the
  organization and project, add the tag `approved`, set the iteration, and report
  it. It doesn't change the state; `apply` does that when work starts.
- If the user dismisses the question or doesn't answer, stop. Say which command
  continues later. Silence is never approval.
- The wizard only moves between steps. It never skips a step's own gate: the draft
  approval in `propose`, the readiness check in `apply`, or the completion check in
  `archive`.
