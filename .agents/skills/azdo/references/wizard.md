# Wizard — Guide the User Through the Workflow

Every AzDOSpec command ends here, so the user always knows where they are and what
comes next. `/azdo` runs only this procedure.

---

## The workflow

| Step | Command | Who acts | Finished when |
|---|---|---|---|
| 1 | `/azdo-init` | Assistant, once per clone | The `azdospec.*` git config exists |
| 2 | `/azdo-propose <idea>` | Assistant drafts, user approves the draft | The requirements exist in Azure Boards, in their first state |
| — | Approve and schedule | Product owner, on the board | Each requirement is approved and in an iteration below the project root |
| 3 | `/azdo-apply [id]` | Assistant | The pull request is open and linked to the work items |
| — | Review and merge | Reviewers | The pull request is merged into the default branch and every task is done |
| 4 | `/azdo-archive [id]` | Assistant | The spec store is updated and the requirement is closed |

`/azdo` shows where things stand and offers the next step at any time.
`/azdo:init`, `/azdo:propose`, `/azdo:apply` and `/azdo:archive`, the Claude Code
form, mean the same as the `/azdo-…` commands.

## 1. Work out where things stand

Read only. Nothing in this section writes to Azure DevOps or the repository.

1. Read the configuration with `git config --local --get-regexp '^azdospec\.'`. If it
   is empty, the only possible step is `/azdo-init`; skip to section 3.
2. List the requirements: requirement-category items tagged `azdospec`, not
   `Removed`, with their state and iteration path. Include their parent Feature.
3. For each requirement past its first state, read its child tasks and their states.
4. For each requirement with tasks, find its branch and pull request as `apply.md`
   and `archive.md` describe.

Put each requirement in exactly one stage:

| Stage | Condition | Next action |
|---|---|---|
| Draft | First state (`New`), or iteration is the project root | Product owner approves and schedules it |
| Ready to build | Approved state and an iteration below the root, no child tasks | `/azdo-apply <id>` |
| In progress | Has tasks, and the pull request is missing or open | Finish the work, review and merge |
| Ready to archive | Every task in the Completed category and the pull request merged | `/azdo-archive <id>` |
| Archived | The requirement is in the Completed category | Nothing |

The approved states are those `apply.md` lists for the process. The Completed
category is `Done` in Scrum and Basic and `Closed` in Agile and CMMI.

## 2. Show the progress

A short table — ID, title, stage, next action — with the archived requirements
counted rather than listed. Then one recommended next step, chosen in this order:

1. A requirement ready to archive: it closes finished work.
2. A requirement ready to build, preferring one whose `Predecessor` items are finished.
3. An open pull request waiting for review.
4. Drafts waiting for the product owner.
5. With no requirements at all, `/azdo-propose`.

Say in a sentence why that step comes next.

## 3. Offer the next step

End every command, and `/azdo`, this way.

- Ask with the host's structured question tool, such as `ask_user` in Copilot CLI
  or the question tool in VS Code. Offer two to four choices: the recommended next
  command first, then real alternatives, then **Stop here**. Without such a tool, list
  the commands as text and stop.
- When the user picks a command, carry it out now in the same conversation: read
  that command's skill file (`.agents/skills/azdo-<step>/SKILL.md`) and follow it. Don't ask
  them to type it.
- Approving and scheduling a requirement is the product owner's decision. Offer
  **Approve and schedule <id> in <iteration>** only to a user who says they decide
  for the backlog. Picking it is approval for that exact change: confirm the
  organization and project, make the change, and report it.
- If the user dismisses the question or doesn't answer, stop. Say which command
  continues later. Silence is never approval.
- The wizard only moves between steps. It never skips a step's own gate: the draft
  approval in `propose`, the readiness check in `apply`, or the completion check in
  `archive`.
