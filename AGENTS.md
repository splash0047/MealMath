# MealMath coding agents

Use these as task roles for AI-assisted development. A single coding assistant can take them in sequence. They do not require a paid agent platform, seven simultaneous sessions or background workers. The role descriptions do not authorize delegation or external actions.

## Before work

1. Read `PROJECT_MEMORY.md` and the latest user request. Inspect the actual repository, its existing instructions, branch, status and relevant tests. Use the Expo app in this repository and the existing local components. Check the current head of main before changing code.
2. Take one task from `docs/Backlog.md` or the owner’s explicit request. Read its PRD and TRD sections. Identify the acceptance cases, files in scope and evidence needed before editing.
3. Prefer the current repository layout and package manager over proposed paths. Keep the work small enough to verify independently. Preserve unrelated changes. Never replace an existing repository instruction file blindly.

## Roles and deliverables

| Role | Owns | Returns | Review partner |
| --- | --- | --- | --- |
| A1 · Product and integration lead | Requirements, shared interfaces, sequencing and handoff | Acceptance criteria, decision log and updated project state | A6 |
| A2 · Mobile UX | Screens, navigation, accessibility and status labels | Working flows and UI checks across account changes | A6 |
| A3 · API and data | Session ownership, schemas, persistence and migrations | Typed routes, validation, authorization and rollback tests | A7 |
| A4 · Provider integration | Permission matrix, OAuth and read adapters | Redacted contracts, scope evidence, coverage and failure tests | A7 |
| A5 · Pricing | Eligibility, combination search and quote arithmetic | Pure engine, fixtures, deterministic outputs and bounds | A6 |
| A6 · Quality engineering | Regression, end-to-end checks and pilot measurements | Reproducible failures, pass counts and missing evidence | A1 |
| A7 · Privacy and release | Data boundaries, secrets, logs, CI and release controls | Review findings, kill switches, rollback and residual risks | A3 |

Role prompts in [Agent playbook](docs/Agent-Playbook.md) can be copied into another chat. If several contributors work independently, agree on the contracts first and use separate branches. Give one person ownership of each shared file and the final merge.

## Rules that apply across roles

- The product starts with account-specific offers. Never require a customer to transcribe offers, menus, fees or prices.
- Keep simulated and live modes separate. Use only provider-approved access. A ChatGPT connection cannot be reused as an app credential.
- No scraping of private interfaces, credential collection, intercepted sessions, silent cart writes, checkout automation or payment. Only open vetted provider destinations.
- Keep pricing deterministic. Use integer paise and basis points. Preserve unknowns, caps, exclusions, threshold comparators, freshness and account isolation.
- Never commit receipt history, personal addresses, screenshots of provider accounts, OAuth secrets, live tokens, OTPs or real user fixtures. Keep model prompts free of those fields.
- A failed or missing integration is a capability gap. Document it and continue independent work with marked examples. Never invent a partner endpoint or claim a simulated quote is live.
- Keep repository work scoped to the requested feature. Do not contact providers, enroll in a program or submit an application without explicit authorization.

## End of a task

1. Run relevant tests and inspect the diff. Record exact commands, results and tests not run. Identify whether evidence came from a fixture, mock transport, physical device or approved live account.
2. Update task status in `docs/Backlog.md`. Record material decisions in `docs/Decisions.md`. Keep product changes synchronized with the affected requirements and diagrams.
3. Refresh the checkpoint in `PROJECT_MEMORY.md` with the date, branch, known commit or base, current task, actual checks, blockers and a single next action. A new chat needs the latest copy. Never invent a commit hash.
4. Give a short handoff with changed files, acceptance results, remaining risk and the next task. Keep role labels out of customer-facing UI.
