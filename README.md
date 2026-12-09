# PhilipsADO

TaskFlow, built with spec-driven development: requirements, tests and design live in
[Azure DevOps](https://dev.azure.com/pipelineonazure/PhilipsADO), and the code lives here.

**Start with the [development workflow guide](docs/workflow.md).** It explains how a user
story becomes tested, merged code, who does what, and how to set up your machine.

| Folder | Holds |
|---|---|
| `api/` | The TaskFlow API |
| `e2e/` | End-to-end UI tests (Playwright) |
| `docs/` | The workflow guide |
| `.github/skills/` | The `/azdo` Copilot commands that run the workflow |
| `.github/workflows/`, `.github/scripts/` | CI checks and test-result reporting |

Quick start, once you have cloned the repository and opened it with GitHub Copilot:

```
/azdo-init      connect your clone to Azure DevOps (once)
/azdo           see where every story stands and what to do next
```
