---
name: codex-computer-use
description: >-
  Delegate GUI or runtime observation to Codex from Claude, as a T3 Code child
  task or through the Codex CLI. Use for running-app verification, not
  implementation or static review.
---

# Codex Computer Use

Use Codex when the right next step is to observe or operate a running UI. Claude
stays responsible for planning, interpretation, validation, summarising, and
deciding next actions.

This skill is for observation and verification, not implementation or code
review. A `ux-review` run may use it as its reviewer transport; that skill's
brief then replaces the prompting strategy below.

Codex drives an app in the background through its accessibility tree, so the
user keeps their pointer and keyboard. Use `gpt-6.3-astra`.

Inside T3 Code, start a Codex child task through `t3-delegation`, in
`full-access`, with the prompt shape below. Its computer-use tool, `cua_repl`,
worked there; in `auto` it stopped on a per-app approval prompt. Elsewhere, use
`codex-headless` as below.

## Workflow

1. Understand the user's goal.
2. Decide what must be observed.
3. Identify the app, browser, simulator, device, website, or local command to
   start from.
4. Define expected behavior and evidence to collect.
5. Create a temporary artifact directory for screenshots and run artifacts.
6. Run `codex-headless` with an explicit computer-use prompt.
7. Read `result.md` and inspect any screenshots or logs.
8. Validate important observations against the user's goal.
9. Summarise results and recommend next actions if needed.

## Command Shape

Prepare artifacts:

```bash
ARTIFACT_DIR="$(mktemp -d "${TMPDIR:-/tmp}/codex-computer-use.XXXXXX")"
PROMPT="$ARTIFACT_DIR/prompt.md"
```

Run Codex from the repository with enough access for local UI work:

```bash
codex-headless \
  --artifact-dir "$ARTIFACT_DIR" \
  --sandbox danger-full-access \
  -- --add-dir "$ARTIFACT_DIR" \
  < "$PROMPT"
```

Use `--sandbox workspace-write` instead when the task only needs local files and
a dev server, with no desktop, browser, simulator, or cross-app interaction.

The runner writes raw events to `events.ndjson`, concise progress to
`progress.log` and stderr, Codex diagnostics to `stderr.log`, the report to
`result.md`, and run state to `run.json`. Screenshots land beside them in the
artifact directory. UI sessions can run long; run in the background and tail
`progress.log` rather than waiting blind.

Treat the run as failed unless the runner exited 0 and `run.json` reports
`"status": "succeeded"`; only then read `result.md`. Exit 65 means the stream
carried malformed events, 66 means Codex produced no result, and 67 means Codex
reported a failed turn; `run.json` and `progress.log` hold the message in each
case. Retry at most once after diagnosing a transient failure.

## Prompting Strategy

Keep prompts short. Describe the observation task, not the whole codebase.

Include:

- Objective
- Application, browser, simulator, device, or URL
- Starting state or launch command, if known
- Expected behavior
- Success criteria
- Evidence to collect
- Actions to avoid

Use this shape:

```text
Verify this UI behavior.

Repository: <absolute repo path>
Artifacts: <artifact directory>
Target: <app/browser/simulator/URL>
Objective: <one sentence>

Expected behavior:
- <what should happen>

Collect:
- concise observations
- screenshots for important states or failures
- reproduction steps for any unexpected behavior

Avoid:
- editing repository files
- writing outside the artifact directory except unavoidable app/browser state
- changing real account data
- closing unrelated user apps
- changing system settings unless required and explicitly allowed

Report:
- summary
- observations
- screenshots produced
- unexpected behavior
- reproduction steps
- confidence level
- suggested follow-up
```

## Safety Boundaries

- Launching apps, browsers, simulators, and local dev servers is allowed when
  needed for verification.
- Ask before acting on real accounts, sending messages, making purchases,
  deleting data, changing system settings, or closing the user's unrelated apps.
- Avoid destructive actions unless the user explicitly requested them.
- Do not ask Codex to implement code through this skill. Use implementation
  delegation separately.

## Reporting Back

Treat Codex's output as observations, not final interpretation.

Report:

- What Codex tried
- What Codex observed
- Screenshots or artifacts produced
- Unexpected behavior and reproduction steps
- Confidence level
- Recommended next step

Do not claim behavior is verified unless Codex actually observed it.

## Failure Handling

If computer use is blocked, report:

- what happened
- where execution stopped
- whether screenshots or logs were captured
- likely cause
- recommended next step

Do not retry repeatedly without changing strategy.
