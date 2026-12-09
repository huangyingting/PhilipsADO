---
name: azdo
description: Start here for the AzDoSpec workflow, spec-driven development with the backlog, wiki and test plans in Azure DevOps and the code in Azure Repos or a connected GitHub repository. Shows where each requirement stands (not set up, draft, ready to build, in progress, ready to archive) and offers the next step among /azdo-init, /azdo-propose, /azdo-apply and /azdo-archive. Use when the user runs /azdo, asks what to do next, or asks about this Azure Boards spec workflow.
argument-hint: "[requirement ID]"
license: MIT. Derived from AzDOSpec 0.4.0 by Gn0m0-dei; see LICENSE.
compatibility: Requires git and the Azure CLI with the azure-devops extension, signed in with `az login`. A GitHub repository also requires the GitHub CLI (`gh`), signed in.
metadata:
    author: PhilipsADO team
    version: 1.1.0
---

# /azdo — Where things stand, and what comes next

1. Read [the shared rules](references/rules.md). They apply to every step.
2. Follow [the wizard](references/wizard.md): work out where things
   stand, show the progress, then offer the next step.

With a requirement ID after the command, report on that requirement only.

This command only reads. It changes nothing in Azure DevOps or the repository
unless the user picks a step, and then that step's own rules apply.
