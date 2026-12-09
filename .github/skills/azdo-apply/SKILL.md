---
name: azdo-apply
description: Step 3 of the AzDoSpec workflow. Builds an approved, scheduled Azure Boards requirement, or fixes an approved bug, creating its tasks, a branch, commits that reference the work item, and a linked pull request. Use when the user runs /azdo-apply or /azdo:apply.
argument-hint: "[requirement or bug ID]"
disable-model-invocation: true
---

# /azdo-apply — Build an approved requirement (step 3 of 4)

1. Read [the shared rules](../azdo/references/rules.md). They apply to every step.
   Without configuration, offer `/azdo-init` instead.
2. Choose the requirement or bug:
   - With an ID after the command, use it.
   - Without one, find the requirements and bugs that are ready to build, as
     [the wizard](../azdo/references/wizard.md) describes. With one, say which and
     use it. With several, ask which. With none, show which requirements are waiting
     for approval or scheduling, and offer the wizard's next steps instead.
   - When a requirement is already in progress, with tasks or a branch, continue it
     rather than starting again.
3. Follow [the apply procedure](../azdo/references/apply.md), starting with its
   readiness check.
4. Finish with "Offer the next step" in the wizard. The pull request now needs
   review and merging; `/azdo-archive` follows.
