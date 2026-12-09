---
name: azdo-archive
description: Step 4 of the AzDoSpec workflow. Checks that a requirement's or bug's tasks are done, its pull request is merged and its tests pass, merges its changes into the living specification, and closes it in Azure Boards. Use when the user runs /azdo-archive or /azdo:archive.
argument-hint: "[requirement or bug ID]"
disable-model-invocation: true
---

# /azdo-archive — Merge a finished change into the spec (step 4 of 4)

1. Read [the shared rules](../azdo/references/rules.md). They apply to every step.
   Without configuration, offer `/azdo-init` instead.
2. Choose the requirement or bug:
   - With an ID after the command, use it.
   - Without one, find the requirements and bugs that are ready to archive, as
     [the wizard](../azdo/references/wizard.md) describes. With one, say which and
     use it. With several, ask which. With none, say what each finished-looking
     requirement still needs.
3. Follow [the archive procedure](../azdo/references/archive.md), starting with
   its check that the change is finished.
4. Finish with "Offer the next step" in the wizard, usually the next requirement
   that is ready to build, or `/azdo-propose`.
