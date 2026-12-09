---
name: azdo-propose
description: Step 2 of the AzDoSpec workflow. Turns an idea into a draft change (a Feature with requirements, Gherkin acceptance criteria and a task checklist), shows the draft for approval, then creates it in Azure Boards. Use when the user runs /azdo-propose or /azdo:propose.
argument-hint: "<what the change should do>"
disable-model-invocation: true
---

# /azdo-propose — Draft a change in Azure Boards (step 2 of 4)

1. Read [the shared rules](../azdo/references/rules.md). They apply to every step.
   Without configuration, offer `/azdo-init` instead.
2. The text after the command is the idea. If there is none, ask what the change
   should do and who it is for, or offer to start from a wiki page or document the
   user names.
3. Follow [the propose procedure](../azdo/references/propose.md). Nothing is
   created before the user approves the draft.
4. Finish with "Offer the next step" in [the wizard](../azdo/references/wizard.md).
   The new requirements are drafts: the next step is the product owner's approval and
   scheduling, then `/azdo-apply`.
