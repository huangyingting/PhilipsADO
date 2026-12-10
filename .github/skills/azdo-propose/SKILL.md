---
name: azdo-propose
description: Step 2 of the AzDoSpec workflow. Turns an idea, or a Feature or story already filed on the board, into a draft change (requirements with Gherkin acceptance criteria, a checklist and test cases), shows the draft for confirmation, then creates or updates it in Azure Boards. With an ID and a change, revises an item that is ready or in progress. Use when the user runs /azdo-propose or /azdo:propose.
argument-hint: "<what the change should do> | <id> [change]"
disable-model-invocation: true
---

# /azdo-propose — Draft a change in Azure Boards (step 2 of 4)

1. Read [the shared rules](../azdo/references/rules.md). They apply to every step.
   Without configuration, offer `/azdo-init` instead.
2. The text after the command is the idea, or a work item ID followed by an optional
   change. If there is none, ask what the change should do and who it is for, or offer
   to start from a work item, wiki page or document the user names.
3. Follow [the propose procedure](../azdo/references/propose.md). Nothing is
   created or changed before the user confirms the draft.
4. Finish with "Offer the next step" in [the wizard](../azdo/references/wizard.md).
   The new requirements are drafts: the next step is the product owner's approval on
   the board, then a developer claims one with `/azdo-apply`.
