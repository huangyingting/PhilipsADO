---
name: azdo-bug
description: Reports a defect in the AzDoSpec workflow. Checks that it is really a bug, collects steps to reproduce, expected and actual results, finds the capability, test case, requirement and duplicates, shows a draft, then creates the Bug and any missing test case in Azure Boards. Use when the user runs /azdo-bug or /azdo:bug.
argument-hint: "<what went wrong>"
disable-model-invocation: true
---

# /azdo-bug — Report a bug

1. Read [the shared rules](../azdo/references/rules.md). They apply to every step.
   Without configuration, offer `/azdo-init` instead.
2. The text after the command is the report. If there is none, ask what went wrong, or
   offer to start from the latest failed CI run on the default branch.
3. Follow [the bug procedure](../azdo/references/bug.md). Nothing is created before the
   user confirms the draft.
4. Finish with "Offer the next step" in [the wizard](../azdo/references/wizard.md). The
   bug waits for the product owner's triage; then a developer claims and fixes it with
   `/azdo-apply <id>`.
