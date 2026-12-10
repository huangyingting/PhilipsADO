---
name: azdo
description: Start here for the AzDoSpec workflow, spec-driven development with the backlog, wiki and test plans in Azure DevOps and the code in Azure Repos or a connected GitHub repository. Shows what is waiting for the signed-in user first, then where each requirement and bug stands (not set up, draft, ready, in progress, awaiting verification) and offers the next step among /azdo-init, /azdo-propose, /azdo-bug, /azdo-apply and /azdo-archive. Use when the user runs /azdo, asks what to do next, or asks about this Azure Boards spec workflow.
argument-hint: "[requirement or bug ID]"
license: MIT. Derived from AzDOSpec 0.4.0 by Gn0m0-dei; see LICENSE.
compatibility: Requires git, the Azure DevOps MCP server (the `ado` entry in `.mcp.json`) and, for a GitHub repository, the GitHub MCP server that comes with VS Code, Copilot CLI or the Copilot app.
metadata:
    author: PhilipsADO team
    version: 2.0.0
---

# /azdo — Where things stand, and what comes next

1. Read [the shared rules](references/rules.md). They apply to every step.
2. Follow [the wizard](references/wizard.md): work out where things
   stand, show the progress, then offer the next step.

With an ID after the command, report on that requirement or bug only.

This command only reads. It changes nothing in Azure DevOps or the repository
unless the user picks a step, and then that step's own rules apply. Approving work
is the product owner's action on the board, never this command's.
