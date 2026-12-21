# Tooling notes

Consult these notes when changing the installer, headless runners, or vendor
intake. They record tool-specific behavior that source inspection may miss.

- Octokit request v10 ignores the `request.timeout` option; only
  `request.signal` cancels a call, and an aborted fetch surfaces with
  `status: 500`, so check your own timer before classifying the error. The
  PR-monitor CLI tests use a local HTTP server through a test-only preload; they
  never contact a live GitHub repository.

- The external `skill-creator` `quick_validate.py` helper may lack an executable
  bit and requires `PyYAML`. Invoke it through `python3`; if that dependency is
  missing locally, rely on manual frontmatter checks plus `mise run lint` for
  repo-local skill edits.
- `codex/config.toml` supports the
  `#:schema https://developers.openai.com/codex/config-schema.json` header for
  editor autocomplete/validation in tools like VS Code or Cursor with Even
  Better TOML.
- Leave Codex's `git-commit-instructions` and `git-pr-instructions` unset. They
  customize app buttons that are not used here; the installed `commit` and
  `file-pr` skills own those workflows without mirrored config copies.
- When testing `agent-config install` with a temporary `HOME`, tools resolved
  through mise shims can fail trust checks. Prefer POSIX tools for setup helpers
  where possible, and validate symlink cleanup before plugin setup side effects.
- A temporary `HOME` does not isolate `agent-config install`. It links
  `~/.claude/settings.json` to the repo's `claude/settings.json`, then Claude
  plugin setup writes through that symlink — so the run mutates tracked repo
  files, including stamping `extraKnownMarketplaces` with the absolute path of
  whichever checkout it ran from. Exercise install behavior through
  `install.test.ts` with a synthetic `--root` instead; those tests never point
  at the real repo config.
- For gone-branch cleanup, `git branch -v` shows `[gone]` and `git branch -vv`
  adds the upstream ref. Prefer `git for-each-ref` for scripts that need stable
  gone-branch detection.
- Codex reads `~/.codex/AGENTS.md` only and never falls back to
  `~/.agents/AGENTS.md`; with no file at the former, it loads no global
  instructions at all. Verify what a session actually sees with
  `codex debug prompt-input`, which renders the model-visible prompt.
- Codex does not expand `@path` references — they reach the model as literal
  text. Content that must reach Codex has to be rendered inline.
- opencode reads `~/.config/opencode/AGENTS.md`, falling back to
  `~/.claude/CLAUDE.md` only when that file is absent. Populating the former
  stops opencode inheriting Claude-only rules.
- Claude CLI's built-in `fable` alias lags behind new Fable releases (2.1.252
  still resolves it to `claude-fable-5`), so `claude-headless` maps friendly
  names to explicit model IDs itself. The CLI accepts an ID it does not know,
  logging `unrecognized_model` and reporting a 200K context window in its own
  metadata; the API still uses the model's real window.
- `thirdparty:add-skills` reports and skips unrelated upstream skills with
  malformed or non-slug metadata. Explicitly selecting an invalid skill still
  fails instead of vendoring metadata the local harness would reject.
- Codex CLI (0.152.x): `codex exec resume` and `codex exec review` accept
  neither `-s` nor `-C` nor `--add-dir`; `-c sandbox_mode="..."` works on every
  subcommand, so `codex-headless` sets the sandbox that way and always runs from
  the current directory. Review scope flags (`--uncommitted`, `--base`,
  `--commit`) reject a prompt argument, and without a `-` positional stdin is
  ignored. On failure Codex emits `error` then `turn.failed` and never writes
  the `-o` file. `item.completed` events carry full command output, so keep them
  out of any condensed log.
- Codex `ultra` effort is an orchestration mode, not a level above `max`. Codex
  0.179.0 sends the model's `multi_agent_reasoning_effort` instead, which is
  `xhigh` for `gpt-6.3-astra`, and adds a proactive-delegation instruction.
  `codex debug models` and `codex debug prompt-input` show both.
  `features.multi_agent=false` does not remove that instruction;
  `agents.enabled=false` does. An `ultra` parent that called `spawn_agent` with
  `reasoning_effort: "high"` and `fork_turns: "none"` got a child that its
  session file recorded at `high`.
- T3 Code child tasks (`delegate_task`, server 0.0.46-nightly.20261005). Unless
  a line says otherwise, the parent was a Claude thread in `full-access` on
  Linux. A child starts in the parent thread's checkout and branch, receives no
  parent history, and still has its own subagent and `t3-code` tools plus the
  installed skills. `delegate_task` has no workspace parameter, and a child
  thread's metadata named the parent's checkout.
  - Codex sandbox: an inherited `full-access` parent gave `danger-full-access`
    with approval policy `never`. `auto` and `auto-accept-edits` gave
    `workspace-write` limited to the checkout and `/tmp` with restricted
    network; `auto` reported approval policy `auto_review`. No mode gave a
    read-only sandbox, and plan interaction mode changed only the collaboration
    mode.
  - Codex sandbox on macOS: the `auto` writable roots were the checkout,
    `/private/tmp`, and the per-user directory under `/private/var/folders`. A
    child wrote to a parent-created worktree under a `$TMPDIR` inside `/tmp`.
  - Codex network in `auto`: `gh pr view` and `git ls-remote` failed at once
    with no escalation, and Mise could not write its cache under the home
    directory. Other network commands were not tried.
  - Claude in `auto`: `gh pr view` and `git ls-remote` succeeded without a
    visible permission step. The shell's working directory reset to the thread's
    checkout after a call.
  - Worktrees: a child told to work in a parent-created worktree under `$TMPDIR`
    by absolute path edited only that worktree. This held for Codex in
    `full-access` and `auto`, and for Claude in `auto`, through its shell and
    through its Write and Edit tools.
  - Checks in `auto`, three children at once in separate worktrees. A Codex
    child in a worktree the parent had prepared passed `mise run lint` but
    failed 26 of 176 unit tests: the PR-monitor tests could not listen on a
    local port, and the vendor-skills fixtures could not sign commits because
    GnuPG writes under the home directory. A Codex child in an unprepared
    worktree could not run Mise at all, because Mise could not record the new
    config as trusted. A Claude child in an unprepared worktree installed
    dependencies and passed lint and the full test suite. Each child changed
    only its own worktree.
  - A Codex child in `approval-required` stopped at its first command on an
    approval request that `t3_pending_request_respond` cannot answer. A Claude
    child that inherited `auto-accept-edits` stopped the same way on
    `git ls-remote`; a Codex child there ran it, failed on the network, and
    requested no escalation.
  - Parent mode, tested with separate top-level threads: parents in `auto`,
    `auto-accept-edits`, and `approval-required` could all call `delegate_task`
    without an approval. T3 rejected every child mode broader than the parent's
    with `runtime_mode_escalation_denied`, in the order `approval-required`,
    `auto-accept-edits`, `auto`, `full-access`. A Codex child that inherited
    `auto` got the same sandbox as one lowered to `auto`.
  - Omitting `target.options` did not select the effort in the user's Codex
    configuration.
  - An earlier Codex child listed no computer-use tools. On 2026-10-26 a Codex
    child in `full-access` drove a macOS app in the background through
    `cua_repl` without an approval; in `auto`, `cua_repl` waited on a per-app
    approval prompt.
  - `orchestrator_capabilities` returned about 195,000 characters with three
    providers enabled.
- Bun drops a bare `--` when it is the first argument to a script
  (`./run.ts -- -c x` yields `["-c", "x"]`). The headless runners rely on
  `--artifact-dir` or another option preceding `--`; a leading `--` cannot be
  detected from inside the script.

- Fixture repositories in vendor-skills tests inherit global commit signing.
  When the signing agent is unavailable, run verification with command-scoped
  `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=commit.gpgsign GIT_CONFIG_VALUE_0=false`.
  This affects fixture commits only when scoped to the test command; retain
  normal signing for delivery commits.
