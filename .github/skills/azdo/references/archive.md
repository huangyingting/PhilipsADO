# Archive — Merge the Change Into the Spec

The step that keeps the specification alive. Skip it and the backlog becomes a
changelog: a record of what was done, with nothing that states what is true now.

---

## 1. Verify the change is finished

Every task Done, and the pull request merged. "Done" here and below means the
Completed category of the process: `Done` in Scrum and Basic, `Closed` in Agile
and CMMI. If something is open, list it and
stop — archiving a change that is not delivered writes behaviour into the spec
that does not exist in the product.

A `manual` task is closed by the person who did the work. If one is open, name it
and what it needs, and stop. Never close it yourself, even when the user says it's
done: ask them to close it, so the record shows who confirmed it.

When CI reports results to the test plan, read the latest outcome of each of the
requirement's test cases. A failed case stops the archive. A case with no result
is listed for the user to confirm it was tested by hand.

```bash
az boards query --wiql "SELECT [System.Id], [System.State] FROM WorkItemLinks
  WHERE [Source].[System.Id] = <id>
    AND [System.Links.LinkType] = 'System.LinkTypes.Hierarchy-Forward'
  MODE (MustContain)" --query "[].[id, fields.\"System.State\"]" -o tsv
```

The pull request is found by its branch, not by its links, so the check is the
same in split organizations. Find the branch as `apply.md` does, then:

```bash
az repos pr list --org $REPO_ORG --project $REPO_PROJECT --repository <repository> \
  --source-branch <branch> --status completed --query "[].pullRequestId" -o tsv
```

With a GitHub remote, connected or not:

```bash
gh pr list --repo $GH_REPO --head <branch> --state merged --json number,url,baseRefName
```

A pull request merged into a branch other than the default one has not delivered
the change: treat it as open.

When there is no branch or no merged pull request — the branch was deleted
with no local copy, or the remote is on another host — ask the user whether
it merged rather than assuming either way.

## 2. Apply the deltas

For each requirement, read its delta tag and update the spec store accordingly.

| Tag | What to do |
|---|---|
| `ADDED` | Add the requirement and its scenarios to the capability's spec |
| `MODIFIED` | Replace what it supersedes, in place |
| `REMOVED` | Retire what it names |

Resolve what a `MODIFIED` or `REMOVED` supersedes by its link first, and by its
prose only when it carries no link. One that identifies neither cannot be
applied. Ask rather than guess: a spec that quietly accumulates two
contradictory versions of the same behaviour is worse than no spec.

The link names the requirement; with the `wiki` and `epic` stores it does not
name the passage. Use the prose to find the passage and the link to be sure it
is the right one. Where the prose no longer matches what the spec says, apply by
the link and report the drift.

### Per store

**`testplans`** — Move the test cases of `ADDED` and `MODIFIED` requirements from
`Design` to `Ready` with `az boards work-item update --id <case> --state Ready`;
edit the ones a `MODIFIED` supersedes rather than adding a second copy; close
the ones a `REMOVED` names. The suite for the Area Path is the spec.

**`wiki`** — Rewrite the page for the Area Path with the deltas applied. Read it
with its version, write the new content to a file, and update with that version,
which is how the wiki refuses to overwrite an edit made in between:

```bash
az devops wiki page show --wiki <wiki> --path "<area path>" --include-content \
  --query "[eTag, content]" -o tsv
az devops wiki page update --wiki <wiki> --path "<area path>" \
  --version <eTag> --file-path page.md --comment "AB#<id>"
```

The page states current behaviour, not history: no changelog section, no "as of
version X". The page's revision history already records how it got here.

**`epic`** — The same, in the description of the capability Epic, with
`az boards work-item update --id <epic> --description "<html>"`.

**`none`** — Nothing to merge. The Done requirements are the record.

### Design page

With `azdospec.design-page` set, fold the requirement's **Decisions** into that wiki
page, in the section each belongs to, and drop the "proposed" wording: once
archived they are what was built. Leave out decisions about how the work was done
rather than how the product behaves. Read and update the page with its eTag, as
for the `wiki` store, so an edit made in between isn't overwritten.

## 3. Close the change

Move the requirements to the first state of the process's Completed category —
`Done` in Scrum and Basic, `Closed` in Agile and CMMI — with
`az boards work-item update --id <id> --state <state>`. Leave `REMOVED`
requirements in that state as well — they were delivered; what they described
is what no longer exists. Close the Feature only when every requirement under it
is closed.

Use `Removed`, not that state, only for work that was abandoned without being built.

## 4. Report

Post a closing comment on the requirement, and on the Feature when it closes, with
`--discussion`, stating what changed in the spec — which requirements were added,
which behaviour was replaced, which was retired — and link the spec store page,
suite or Epic, and the design page when it changed.

Then tell the user the same, with the URL, and finish with the last section of
`wizard.md`.
