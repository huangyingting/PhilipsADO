---
name: azdo-archive
description: Step 4 of the AzDoSpec workflow. Checks that a requirement's or bug's final pull request is merged into the default branch, its checklist and tasks are done, and its tests passed on the merged code, then merges its changes into the living specification and closes it last. Use when the user runs /azdo-archive or /azdo:archive.
argument-hint: "[requirement or bug ID]"
disable-model-invocation: true
---

# /azdo-archive — Verify a delivered change, update the spec and close it (step 4 of 4)

1. Read [the shared rules](../azdo/references/rules.md). They apply to every step.
   Without configuration, offer `/azdo-init` instead.
2. Choose the requirement or bug:
   - With an ID after the command, use it.
   - Without one, find the signed-in user's items awaiting verification, as
     [the wizard](../azdo/references/wizard.md) describes. With one, say which and use
     it. With several, ask which. With none, say what each finished-looking item still
     needs.
3. Follow [the archive procedure](../azdo/references/archive.md), starting with
   its check that the change is delivered and its evidence check. Apart from recording
   `Resolved` once a merge is confirmed, nothing is written before both pass.
4. Finish with "Offer the next step" in the wizard, usually the next requirement
   that is ready, or `/azdo-propose`.
