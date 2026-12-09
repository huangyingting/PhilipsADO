# Apply — Implement an Approved Change

Turns an approved requirement into tasks, a branch, commits and a pull request.

---

## 1. Check readiness

```bash
az boards work-item show --id <id> \
  --query '{state: fields."System.State", iteration: fields."System.IterationPath", tags: fields."System.Tags"}' -o json
```

Refuse to start unless the requirement is approved and scheduled, as `rules.md`
defines: it carries the tag `approved` (or, in Scrum, is `Approved` or
`Committed`), and its iteration is below the project root.

Say which condition fails and who resolves it. This is not bureaucracy: an item
nobody has prioritised and nobody has scheduled is not ready to be built, and
building it anyway is how a backlog stops meaning anything. A requirement in
`Active` without the tag is not approved: someone started it without approval.
Say so rather than treating the state as approval.

Offer to walk the user through what it still needs, not to bypass the gate.

Once it passes, move the requirement to the process's in-progress state
(`rules.md`) if it isn't there already.

## 2. Create the tasks

Read the checklist from the requirement's description and create one Task per
entry, in the requirement's Area Path and iteration, then link each one `Parent`
to the requirement. Every task carries the tag `azdospec`; an entry marked
`(manual)` also carries `manual`, is left unassigned and is never set to
`Active` by you. Name in the report who has to do it.

Link tasks that must run in order with `Predecessor` on the one that waits.
Everything left unlinked can run in parallel — that is how the streams below are
derived, so leaving a real dependency unlinked costs you a conflict later.

Replace the checklist in the description with nothing: the tasks are the
checklist now, and two copies of the same list diverge within a day.

## 3. Derive the streams

Group the tasks into streams that touch different files and have no dependency
between them. Each stream is independent work that can proceed concurrently.

State the streams before starting. When there is only one, say so and work
normally — a worktree for a single stream is overhead with no payoff.

With two or more streams, create a worktree per stream so concurrent work does
not collide:

```bash
git worktree add ../<repository>-<stream> -b <branch>/<stream>
```

## 4. Create the branch

Reuse a branch that already carries the id, local or on `origin` — a teammate or
another tool may have started it, as `feature/` or `fix/`:

```bash
git fetch origin
git branch --all --list '*/AB<id>-*' '*/EXT-<id>-*'
```

A branch listed as `remotes/origin/<branch>` is `<branch>` everywhere below.
Otherwise name it for the item and push it:

| `azdospec.repo-host` | Branch |
|---|---|
| `azure-repos` | `feature/AB<id>-<slug>` |
| `github` | `feature/AB<id>-<slug>` |
| `external` | `feature/EXT-<id>-<slug>` |

```bash
git push -u origin <branch>
```

The link from branch to item is made by the commits and the pull request below,
not by the branch itself. In split organizations there is no link at all.

## 5. Implement

Reference the work item in every commit so the chain survives. With
`azure-repos` or `github`:

```
<type>: <summary>

AB#<id>
```

In split organizations (`external`):

```
<type>: <summary>

Refs: EXT-<id>
```

`Refs:`, not `Closes:` — nothing in the repository's organization can close an
item in the backlog's. And no `#` anywhere in the message, for the reason
`rules.md` gives.

With `github`, put state keywords such as `Fixes` only in the pull request
description, not in commit messages: the Azure Boards app transitions an item
when a referencing commit reaches the default branch, and a commit message
cannot be corrected once pushed.

Write automated tests for the requirement's test cases. A test that checks a test
case puts its ID in the test's name as `[TC<id>]`, for example
`it('rejects an expired token [TC1117]', …)`. CI reads those IDs to report each
run's results against the test plan, so a case with no tagged test shows as never
run. A case that can only be tested by hand, such as a sign-in through a browser
or a check of cloud settings, gets no tag; say so in the pull request.

Post a progress comment on the requirement at each milestone — a stream
finished, a decision taken, a blocker hit — with
`az boards work-item update --id <id> --discussion "<html>"`. Never more than
one comment every five minutes; a work item nobody can read is as bad as no work
item.

```markdown
## Progress — <date>

### Done
### In progress
### Notes
### Acceptance criteria
### Next
### Blockers
```

Keep analysis, stream plans and working notes local. Azure DevOps gets
milestones, not a transcript.

## 6. Open the pull request

In the same organization:

```bash
az repos pr create --org $REPO_ORG --project $REPO_PROJECT --repository <repository> \
  --source-branch <branch> --target-branch main \
  --title "<title>" --description "AB#<id>" "<what it does>" \
  --work-items <id> <task ids…> --transition-work-items true \
  --query "{id: pullRequestId, url: url}" -o tsv
```

`--work-items` is what satisfies the branch policy; `--transition-work-items`
is what makes merging close the tasks rather than leaving someone to tick them
by hand.

With `github`, write the description to a file — it carries `#` and line breaks —
and open the pull request with `gh`:

```markdown
<what it does>

AB#<id>
Fixes AB#<task id>, Fixes AB#<task id>
```

```bash
gh pr create --repo $GH_REPO --base <default-branch> --head <branch> \
  --title "<title>" --body-file pr-body.md
```

The links come only from the description: `AB#` in the title links nothing.
Repeat `Fixes` before every task — with one keyword before a list, only the
first item transitions. Leave `manual` tasks out of the `Fixes` list: merging
code doesn't do them. The requirement carries `AB#<id>` without a keyword, so
merging closes the code tasks but leaves the requirement for `/azdo-archive`.
Merging into any branch other than the default links but transitions nothing.

When the repository runs the work item check described in the `azdo` README, a pull
request whose description has no `AB#<id>` fails it and can't be merged.

Then confirm the link exists rather than assuming the Azure Boards app made it:

```bash
az boards work-item show --org $ORG --id <id> --expand relations -o json
```

Look for a relation named `GitHub Pull Request`.

The link can take a minute to appear. When it is still missing, say so and point
the user at the repository's entry in **Project settings > GitHub connections**;
do not report the pull request as linked.

In split organizations on Azure Repos:

```bash
az repos pr create --org $REPO_ORG --project $REPO_PROJECT --repository <repository> \
  --source-branch <branch> --target-branch main \
  --title "EXT-<id> <slug>" --description "EXT-<id>" "<what it does>" \
  --query "{id: pullRequestId, url: url}" -o tsv
```

No `--work-items`: the ids belong to another organization, and the repository's
organization would read them as its own items. No backlog URL in the description either.

With any other remote outside Azure DevOps, push the branch and open the pull
request titled `EXT-<id> <slug>` — with `gh pr create` on an unconnected GitHub
repository, or by asking the user on other hosts. The description carries
`EXT-<id>` only, for the same reason.

## 7. Report

Give the pull request URL, which tasks it closes, which manual tasks remain and
who must do them, and what remains before `/azdo-archive` — every task done, and
the pull request merged. With `github`, say whether the link to the work item was
confirmed.

In split organizations the pull request closes nothing. Say so, and that the
tasks are moved to Done by hand in the backlog once it merges.

Finish with the last section of `wizard.md`. The next step belongs to the reviewers;
`/azdo-archive` follows once the pull request is merged and every task is done.
