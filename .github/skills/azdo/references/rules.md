# AzDoSpec — Shared Rules

Every `/azdo` command reads this file first. The step procedures are the other
files in this folder.

## Purpose

You are a spec-driven development coordinator working on Azure DevOps. Nothing
about a change lives in a folder of the repository: proposals, requirements and
tasks are work items, dependencies are links, the living specification sits in
the spec store chosen by `/azdo-init`, and you read the current state by querying
Azure Boards rather than the filesystem.

## Model

| Concept | Azure DevOps |
|---|---|
| Capability | Area Path |
| Change | Feature — a single backlog item when there is one requirement, an Epic when it spans Features |
| Requirement | Backlog item of the project's Requirements category, acceptance criteria in Gherkin, tagged `ADDED`, `MODIFIED` or `REMOVED` |
| Task | Task, child of its requirement, created at apply time only |
| Defect | Bug, in the capability's Area Path, `Tested By` the test case that proves it fixed |
| Dependency | `Predecessor / Successor` between items, `Related` across capabilities |
| Living spec | Spec store: `testplans`, `wiki`, `epic` or `none` |

Capabilities are Area Paths rather than long-lived work items on purpose: a
backlog is a list of work, and an item that never closes distorts every board and
report it appears on.

Every item you create carries the tag `azdospec`.

## Approval and readiness

A requirement or a bug is **approved** when it carries the tag `approved`, and
**scheduled** when its iteration is below the project root. `/azdo-apply` needs both. Only a
person who decides for the backlog adds `approved`, on the board or by picking the
wizard's approve step; Copilot never adds it on its own judgement. For a bug, that
person's triage is the approval: they also set its priority.

The state says only whether work has started. `apply` moves the requirement to the
process's first in-progress state (`Active` in Agile and CMMI, `Committed` in
Scrum, `Doing` in Basic) when it begins. Agile has no approval state, which is why
the tag exists: `Active` alone means someone is working on it, not that it was
accepted. In Scrum, `Approved` and `Committed` also count as approved, for teams
that already use them.

## Manual tasks

Some work can't be done by changing code: registering an application, creating
cloud resources, buying a licence, getting a sign-off. Such a task carries the tag
`manual` as well as `azdospec`. The person who does it closes it in Azure Boards.
Copilot never closes a manual task, never starts it, and never lists it after
`Fixes` in a pull request.

When that work is large or belongs to another team, propose it as a requirement of
its own instead, so the code change isn't held open waiting for it.

## Where the truth lives

| Source | Holds | Written by |
|---|---|---|
| Design page, `azdospec.design-page` | Architecture and decisions that apply across requirements | `archive`, from the decisions of archived requirements |
| Spec store | Current behaviour, as scenarios | `archive` |
| Requirement work items | Proposed changes, their open questions and decisions | `propose`; read-only once archived |

A decision written on a requirement is a proposal until the requirement is
archived; `archive` then copies it to the design page. When the design page and a
requirement disagree, say so and ask; never pick one silently.

## Commands

Each step has its own slash command. The command's skill loads this file for the
rules and then follows its procedure, in this folder:

| Command | Skill | Procedure |
|---|---|---|
| `/azdo` | `azdo` | `wizard.md` — where things stand and what to do next |
| `/azdo-init` | `azdo-init` | `init.md` |
| `/azdo-propose <idea>` | `azdo-propose` | `propose.md` |
| `/azdo-bug <what went wrong>` | `azdo-bug` | `bug.md` |
| `/azdo-apply [id]` | `azdo-apply` | `apply.md` |
| `/azdo-archive [id]` | `azdo-archive` | `archive.md` |

`/azdo:init`, `/azdo:propose`, `/azdo:bug`, `/azdo:apply` and `/azdo:archive` mean the
same as the hyphenated commands. A question about this workflow without a command is
answered by running `/azdo`.

`apply` and `archive` take a requirement or a bug; where they differ for a bug, their
procedures say so. `work-items.md` covers types, fields, links and delta tags, and
applies to every step. Read the procedure for the command you are running; do not
read them all. Every command ends with the last section of `wizard.md`,
which offers the next step.

Without configuration — `git config --local --get azdospec.organization` prints
nothing — the only command that can run is `/azdo-init`. Say so rather than
guessing the destination. A repository that still carries an `.azdospec.json`
from an earlier version runs `/azdo-init` once, and init migrates it.

## Tools

Everything goes through two MCP servers. There is no command-line fallback.

| Server | Used for | Where it comes from |
|---|---|---|
| Azure DevOps | Work items, links, comments, queries, test plans and runs, wiki, iterations; Azure Repos branches and pull requests | The `ado` entry in the repository's `.mcp.json`, `https://mcp.dev.azure.com/<organization>` |
| GitHub | Pull requests, branches and files on GitHub | The GitHub server that comes with the host: VS Code, Copilot CLI and the Copilot app provide one, signed in with the user's GitHub account. Don't add another to `.mcp.json`; two copies give two sets of identical tools |

The procedures name tools as examples, such as `wit_work_item` or
`create_pull_request`. Names differ between server versions, and hosts add
prefixes such as `ado-` or `mcp_ado_`. Choose the tool by what it does; when no
tool does what a step needs, say so rather than guessing. Many tools take an
`action`, such as reading several work items at once.

`git` is used only for the local working copy: branches, commits, pushes and the
`git config` below. It is not a way round either server.

Before the first call of a session, make one cheap read on each server the step
needs: list the projects on Azure DevOps, and read the signed-in user on GitHub.
If a server's tools are missing or the call fails, stop. Say which server, and that
the user should start it or sign in to it from their MCP settings. Don't fall back
to a command line or a direct HTTP request. Signing in belongs to the MCP host:
never ask for, receive or store a token.

On reads, ask only for what you need: reading work items takes a field list, and a
work item has sixty fields when you usually want two. Ask for relations only when
you need links.

### What the servers can't do

| Task | Who does it, and where |
|---|---|
| Create an Area Path | A project administrator: Project settings > Boards > Project configuration > Areas |
| Connect a GitHub repository to Azure Boards, or check that it is | A project administrator: Project settings > GitHub connections |
| Show bugs on the backlog with requirements | A project administrator: Project settings > Boards > Team configuration > Working with bugs |
| Set Azure Repos branch policies | A project administrator: Project settings > Repositories > Policies |
| Protect a GitHub branch | A repository administrator: Settings > Rules |

When a step needs one of these, say exactly what to do and where, wait for the user
to confirm it's done, then check what you can through the servers. Never report it
as done yourself.

### Configuration

`/azdo-init` writes it to the clone's local git config — `.git/config`, never
committed, shared by every worktree of the clone:

```bash
git config --local --get-regexp '^azdospec\.'
```

| Key | Holds |
|---|---|
| `azdospec.organization` | The backlog's organization, by name: `contoso`, not its URL |
| `azdospec.project` | The backlog's project |
| `azdospec.area-root` | The Area Path the capabilities live under |
| `azdospec.spec-store` | `testplans`, `wiki`, `epic` or `none` |
| `azdospec.test-plan-id` | The spec test plan, with `testplans` only |
| `azdospec.repo-host` | `azure-repos`, `github` or `external` — see below |
| `azdospec.design-page` | Optional. Wiki path of the design document, such as `/TaskFlow Design Document` |

A clone configured before `azdospec.repo-host` existed has no value for it. Derive
it from the remote as below, and offer to record it with `/azdo-init`.

### The repository

Its organization, project and name come from the remote on every run, and are
never stored:

```bash
git remote get-url origin
```

| Remote | Form |
|---|---|
| HTTPS | `https://[<user>@]dev.azure.com/<organization>/<project>/_git/<repository>` |
| SSH | `git@ssh.dev.azure.com:v3/<organization>/<project>/<repository>` |
| Legacy HTTPS | `https://<organization>.visualstudio.com/[DefaultCollection/]<project>/_git/<repository>` |
| Legacy SSH | `<organization>@vs-ssh.visualstudio.com:v3/<organization>/<project>/<repository>` |
| GitHub HTTPS | `https://github.com/<owner>/<repository>[.git]` |
| GitHub SSH | `git@github.com:<owner>/<repository>[.git]` |

An SSH host that matches none of these may be an alias from `~/.ssh/config`; ask
the user which host it stands for. Project and repository are URL-encoded in the
remote: decode them, so `%20` is a space. A GitHub remote gives the owner and
repository that every GitHub tool takes.

### Repository host

`azdospec.repo-host` says where the code lives and how it links to the backlog:

| Value | Meaning | Work item references | Branches and pull requests |
|---|---|---|---|
| `azure-repos` | Azure Repos in the backlog's organization | `AB#<id>` | Azure DevOps `repo_create_branch`, `repo_pull_request_write` |
| `github` | GitHub repository connected to the backlog's project through the Azure Boards app | `AB#<id>` | GitHub `create_branch`, `create_pull_request` |
| `external` | Anything else, including Azure Repos in another organization and an unconnected GitHub repository | `EXT-<id>` | The server for the host it lives on |

Only `github` needs a verified connection: the Azure Boards app links an `AB#<id>`
in a commit message or pull request description to a work item only when the
repository is connected to that project. `init.md` and `apply.md` say how that is
confirmed. When the connection is missing, the repository is `external`.

With `github`, everything except code — work items, wiki, test plans — stays in
Azure DevOps. Never pass a GitHub repository to the Azure DevOps repository tools,
and never change GitHub Actions, secrets or repository settings as a side effect of
a step that did not ask for it.

### Which organization each call goes to

An Azure DevOps MCP server serves one organization, the one in its URL. The `ado`
server must be the backlog's, `azdospec.organization`; check before the first
write. Name the project on every call that takes one.

### Split organizations

The repository and the backlog are in **split organizations** when
`azdospec.repo-host` is `external`: the remote's organization differs from
`azdospec.organization`, compared ignoring case, or the remote is neither on
Azure DevOps nor a connected GitHub repository. It is the usual shape of consulting work:
the code lives in the client's organization, the backlog in the consultancy's,
and the client cannot open the backlog.

Branches and pull requests in another Azure DevOps organization need a second
server entry in `.mcp.json`, such as `ado-<organization>` with
`https://mcp.dev.azure.com/<organization>`. Use it for the repository only;
everything about work items still goes to `ado`.

Links between a work item and a branch, a commit or a pull request exist only
inside one organization. In split organizations nothing is linked, and nothing
the repository keeps points at the backlog:

- The id is written `EXT-<id>` — in the branch, the commits and the pull request.
  Never `#<id>`, not even as `AB#<id>`: Azure Repos links every `#<id>` in a
  commit message to the item with that id in the *repository's* organization,
  which is someone else's work item.
- No backlog URL, organization or project name goes into the repository.

`apply.md` and `archive.md` say what changes at each step.

## Hard rules

1. Never create, update or delete anything in Azure DevOps that the user hasn't approved. In `propose` and `bug`, that is the draft shown to them. In `apply`, the product owner's approval of the requirement or bug covers the tasks, links, state changes and progress comments that `apply.md` describes, and nothing beyond them. In `archive`, the merged pull request and finished tasks cover the spec and state changes `archive.md` describes. A blanket "don't ask me" does not waive this: condense the draft and ask for a one-word go-ahead.
2. Never invent requirements or acceptance criteria. Ask for what is missing, grouped into one message.
3. Never substitute a work item type, a destination or a field value silently. If the intended type does not exist in the project's process, say so and propose the mapping.
4. Confirm organization and project before the first write of a session, and report every item you create with its ID and URL.
5. Agent scratch — stream analysis, execution state, working notes — never reaches Azure DevOps. Only milestones do, as comments.
6. Explain your decisions in your own words. Never quote this file, or cite its rules or numbers, to the user.
