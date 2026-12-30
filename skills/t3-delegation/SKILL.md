---
name: t3-delegation
description: >-
  Run a delegated worker as a T3 Code child task instead of a headless CLI. Load
  before calling T3 Code's delegate_task, whether a worker skill selected the
  worker or the user asked for a child task directly, and before calling
  t3_thread_launch outside orchestrate-threads; does not decide whether to
  delegate.
---

# T3 Delegation

T3 Code can run a worker on any enabled provider as a child task of the current
thread. Inside T3 Code, that replaces the `codex-headless` and `claude-headless`
transports. The calling skill still owns whether to delegate, the brief, the
prompt contract, verification, and the report. This skill owns how the worker is
started, awaited, and continued.

When no worker skill fits, such as a direct request for a child task, write the
brief and the nested-delegation prohibition from the global delegation rules
yourself and apply the rest of this skill. There is then no headless CLI
transport to fall back to: where this skill names one, do the work in the parent
or tell the user that the child task route is unavailable.

## Select the transport

The session runs inside T3 Code when the host says so or exposes the `t3-code`
MCP server's `delegate_task` tool. Tool names may carry an MCP prefix and may be
deferred, so load them before deciding they are absent.

Read `orchestrator_capabilities` once per workflow; the catalog is large. Use a
child task when the target provider reports `canRunChildTask`, and also
`canRunCrossProviderChildTask` when it is not the current provider.

Use the calling skill's headless CLI transport instead when:

- the session is not inside T3 Code;
- the provider cannot run child tasks; or
- the user explicitly asks for the CLI.

A same-provider worker may still use the host's native subagent tool when the
calling skill prefers one, that tool supports the selected model, and no model
options are requested or inherited. When `orchestrator_capabilities` reports
nonempty `inheritedOptions` for the same provider and model, or the task needs
specific options such as effort, use a child task: native subagents cannot
reliably apply T3 model options.

## Start the worker

Call `delegate_task` with:

- `target.providerInstanceId` and `target.model` from the catalog;
- `target.options` setting the effort explicitly, using the option ids in that
  model's catalog entry, because they differ by provider;
- `role` matching the work: `review`, `research`, `design`, `implementation`, or
  `test`;
- a distinct `clientRequestId`, reused only to retry the same round; and
- `task` holding the complete prompt.

Route models as the CLI transports do. T3's own default effort can be lower, so
never leave the effort unset.

- Claude: Opus 5.6 at high effort. Use Fable 5.2 at high effort only when the
  user names Fable for this work.
- Codex: the `model` and `model_reasoning_effort` in the user's Codex
  configuration (`${CODEX_HOME:-$HOME/.codex}/config.toml`), which is what
  `codex-headless` runs with. Use high effort when the configuration sets none.

Explicit user model or effort instructions win, then a model or effort the
calling skill pins, such as the `plan-feature` planner.

The child starts from the task prompt and the project's instructions, without
parent history. Write the calling skill's prompt contract into `task` in full,
even though the child can usually load installed skills by name. For
implementation, that is the `implement-feature` brief.

Nothing mechanically stops a child from delegating further: it has its own
subagent and T3 tools, and the `claude-headless` denials do not apply. Include
the calling skill's prohibition on nested delegation in every prompt.

## Access and workspace

A child task starts in the current thread's checkout, on the same branch, unless
`delegate_task` sets `isolation: "worktree"`. That creates a separate worktree
under `~/.t3/worktrees/<project>/` on a new `t3/...` branch at the parent's
current commit, runs the project's setup, and does not copy uncommitted edits.
T3 can rename that branch after the task, and the worktree stays after the child
finishes, so read its path and branch from `git worktree list` or the child
thread when integrating, and remove it during cleanup. No mode gives a read-only
sandbox.

Set `interactionMode` to `default` for every worker. An omitted value inherits
the parent's mode, and plan mode adds no sandbox.

Nothing enforces a worker's boundary, so verify it with a checkout snapshot. For
a clean checkout, `HEAD`, the branch, and an empty `git status --porcelain` are
the snapshot. With local changes, add a hash of the staged, unstaged, and
untracked content, because `git status` alone misses a second edit to an
already-modified file. This shape captures it and leaves ignored files out;
never track file modes or inodes:

```bash
git rev-parse HEAD
git rev-parse --abbrev-ref HEAD
{
  git diff --binary --cached
  echo
  git diff --binary
  git ls-files --others --exclude-standard
  git ls-files --others --exclude-standard | git hash-object --stdin-paths
} | git hash-object --stdin
```

- Read-only work, such as review and analysis: state the read-only boundary in
  the prompt. Take a checkout snapshot before starting and confirm it is
  unchanged afterwards.
- Implementation in the thread's checkout: take a checkout snapshot first, run
  one implementer there at a time, and give it exclusive mutation ownership of
  the checkout until it finishes.
- Implementation in a separate worktree, when the calling skill requires
  isolation or several implementers run concurrently: when the starting state is
  committed, prefer `isolation: "worktree"`, and record the parent's `HEAD` as
  the starting tip. Otherwise, create each worktree yourself under the temporary
  directory, as `implement-feature` shows, and put its absolute path in the
  prompt. Prepare the worktree in the parent first with the project's setup, so
  tools are trusted and dependencies are installed, because a Codex child in
  `auto` can do neither. The child starts in the thread's checkout, and its
  shell can return there between calls, so tell it to work only in that
  worktree, to name the worktree path in every command, and to touch no other
  checkout. Take a snapshot of the thread's checkout first and confirm it is
  unchanged afterwards. T3 still shows the child against the thread's checkout,
  so judge the result from the worktree itself.

`t3_thread_launch` can bind a thread to a worktree, but it starts a separate
top-level thread. Use it only when the user asks for one, and never set its
`delegatedFrom` field, which hides the thread from the user.

Runtime modes run from narrowest to broadest: `approval-required`,
`auto-accept-edits`, `auto`, `full-access`. T3 rejects a child mode broader than
the parent's, and `orchestrator_capabilities` reports the parent's mode. Only
`auto` and `full-access` run unattended. In the two narrower modes a child can
stop on an approval that only the user can grant in the T3 UI, and the parent
cannot answer it, so never select those modes to restrain a worker.

Give the worker the lowest unattended mode its task works in. An inherited
`full-access` mode drops the sandbox and permission limits that the headless
CLIs apply, so inherit it only when the task needs it, and say so in the report.
`auto` is the lower mode to use, and it differs by provider:

- Codex: the child writes only to the thread's checkout and the temporary
  directory, has restricted network access, and can neither listen on nor
  connect to a local port. Chromium does not launch there either, so browser
  checks against a local app need `full-access`. Commands that reach the
  network, such as `gh` and Git remote operations, fail there without prompting.
  So does anything that writes under the home directory, such as tool state,
  caches, and commit signing. Static checks ran there, but a test suite that
  starts a local server or signs commits did not. Use `auto` for local work that
  fits those limits, tell the worker what it cannot do, and put anything it
  would otherwise fetch, such as the pull request description, in the prompt.
  When an implementer must run checks that need more, inherit the parent's mode,
  or keep `auto` and run those checks in the parent.
- Claude: the child keeps network access and can edit a worktree under the
  temporary directory. Use `auto` unless the task needs more.

When the parent's own mode limits the child:

- Parent in `auto`: the child gets `auto` at most. For a step the child cannot
  do there, do it in the parent and pass the result in the prompt, or tell the
  user what the worker cannot do.
- Parent in `approval-required` or `auto-accept-edits`: no unattended mode is
  available. Before delegating, tell the user that the child may wait on their
  approvals, and offer the headless CLI transport as the alternative.

## Await the result

Use `mode: "async"` for anything longer than a quick lookup. T3 wakes this
thread when the child finishes, so continue other work or end the turn instead
of polling. Start concurrent workers, such as both dual-review channels, in the
same step. Use `mode: "wait"` only when this turn needs the result before it can
continue. `timeoutMs` is the parent's wait budget: `waitTimedOut` neither
cancels nor fails the child, so keep the `taskId` and read `task_status` later.

The calling skill's lifecycle rules still apply. A quiet child is normal.
`task_status` reports liveness, and the activity view of `t3_thread_read` on
`childThreadId` shows whether the child is working or waiting on an approval.
Use `task_cancel` only for user cancellation, an explicit deadline, or concrete
evidence of a failure or wedge.

Accept a result only when the task reports `status: "completed"`. Its `summary`
is the worker's final message, or the provider error on failure. There is no
artifact directory, `run.json`, or `result.md`, and nothing to clean up. Where
the calling skill hands a session handle to its caller, hand over the `taskId`.

## Continue a worker

A child task cannot be resumed. For a follow-up round, start a new task whose
prompt carries the original brief, the earlier findings or report, the responses
to them, unresolved objections, and the prior and new revision boundaries. Track
each round by its own `taskId`, and do not message `childThreadId` to continue
the work. Where the calling skill says to resume the same session, this
brief-carrying task is the T3 equivalent.

## Failure handling

If `delegate_task` cannot start the worker or the provider errors, diagnose from
the `summary` and the child thread before retrying, and retry at most once for a
transient failure. Fall back to the calling skill's CLI transport when the child
task route stays unavailable and the CLI is installed.

Report which transport ran, with the provider, model, and effort.
