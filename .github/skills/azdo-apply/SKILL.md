---
name: azdo-apply
description: Step 3 of the AzDoSpec workflow. Claims a requirement or bug the product owner approved for the signed-in developer, then builds it: a branch, commits that reference the work item, tests tagged with its test cases, tasks only for manual or split work, and a linked pull request. Use when the user runs /azdo-apply or /azdo:apply.
argument-hint: "[requirement or bug ID]"
disable-model-invocation: true
---

# /azdo-apply — Claim and build a ready requirement or bug (step 3 of 4)

1. Read [the shared rules](../azdo/references/rules.md). They apply to every step.
   Without configuration, offer `/azdo-init` instead.
2. Choose the requirement or bug:
   - With an ID after the command, use it.
   - Without one, find the items assigned to the signed-in user that are in progress,
     then the ready ones, as [the wizard](../azdo/references/wizard.md) describes. With
     one, say which and use it. With several, ask which. With none, show which items are
     waiting for the product owner's approval, and offer the wizard's next steps instead.
   - When the signed-in user already owns an item in progress, continue it rather than
     starting again.
3. Follow [the apply procedure](../azdo/references/apply.md), starting with its
   readiness check and the claim. Nothing is built before the claim succeeds.
4. Finish with "Offer the next step" in the wizard. The pull request now needs
   review and merging; `/azdo-archive` follows.
