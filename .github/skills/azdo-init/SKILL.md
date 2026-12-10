---
name: azdo-init
description: Step 1 of the AzDoSpec workflow. Connects this clone to an Azure DevOps project, choosing the backlog, area path, living-spec store and repository host, and records them in local git config. Use when the user runs /azdo-init or /azdo:init.
disable-model-invocation: true
---

# /azdo-init — Connect this clone to Azure DevOps (step 1 of 4)

1. Read [the shared rules](../azdo/references/rules.md). They apply to every step.
2. Follow [the init procedure](../azdo/references/init.md).
3. Finish with "Offer the next step" in [the wizard](../azdo/references/wizard.md).
   The usual next step is `/azdo-propose`.
