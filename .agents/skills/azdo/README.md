# AzDoSpec skills for this repository

Spec-driven development with the backlog, wiki and test plans in Azure DevOps and the
code in GitHub. 

## Commands

| Command | What it does |
|---|---|
| `/azdo` | Shows where every requirement stands and offers the next step |
| `/azdo-init` | Connects this clone to the Azure DevOps project (once per clone) |
| `/azdo-propose <idea>` | Drafts requirements and test cases, creates them after approval |
| `/azdo-apply [id]` | Builds an approved, scheduled requirement and opens a pull request |
| `/azdo-archive [id]` | Merges a finished requirement into the spec and closes it |

## Where to change what

This folder holds `/azdo` and everything the commands share. The other command
skills (`../azdo-*/SKILL.md`) are a few lines each that load `references/rules.md`
and one procedure. Change behaviour in the shared files, not in the commands, so
every step stays consistent.

| To change | Edit |
|---|---|
| Rules every step follows: approvals, configuration, repository host | `references/rules.md` |
| How a step works | `references/init.md`, `propose.md`, `apply.md` or `archive.md` |
| Work item types, fields, links and tags | `references/work-items.md` |
| How progress is worked out and the next step offered | `references/wizard.md` |
| A command's name, hint text or menu description | That command's `SKILL.md` frontmatter |

To add a step, create `../azdo-<step>/SKILL.md` that links to
`../azdo/references/rules.md` and a new procedure in `references/`, then add it to
the tables in `references/rules.md` and `references/wizard.md`.

The `azdospec.*` git config keys and the `azdospec` work item tag keep their names,
so existing clones and work items keep working.

Skill names must be lowercase letters, numbers and hyphens, and match the folder
name. After editing, start a new Copilot session (or reload VS Code) to pick up the
changes, and try the command on a real requirement before sharing it.
