# Planner

How the parent starts the planner that drafts the contract, and what its brief
says. The planner is a Codex worker on `gpt-6.3-astra` at `ultra` effort. An
explicit user choice of model or effort wins.

On this model, `ultra` reasons at `xhigh` and tells Codex to delegate
proactively. Codex agents it spawns can inherit that effort, so research run
that way is expensive. The brief therefore lets the planner delegate planning
work freely and sends substantial research to agents at `high`.

## Gather Evidence First

The parent does the bulk of the research before the planner starts, on the
thread's own model. Research directly, or for broad research use subagents on
that same model at `high` effort, started without parent history. Each one gets
a bounded read-only question and returns findings with file paths and lines.

Write the evidence so the planner can decide without repeating the search:

- the request in the user's words, with any decisions the user already made;
- the repository path, base revision, and binding repository instructions;
- the relevant callers, data flow, state, errors, tests, and conventions, each
  with its file and line, quoting code only where the exact text matters;
- external facts, with sources; and
- what was looked for and not found, and what is still unknown.

Mark inferences as inferences. Leave out your preferred solution unless the user
or an `architect` pass settled it.

## Start the Planner

Inside T3 Code, read and apply `t3-delegation` and start a child task on the
Codex provider with role `design`, model `gpt-6.3-astra`, and the reasoning
effort option set to `ultra`. Everywhere else, and when `t3-delegation` selects
the CLI, use the transport in `codex-analysis` with its default read-only
sandbox and these flags:

```bash
codex-headless --artifact-dir "$ARTIFACT_DIR" --model gpt-6.3-astra \
  --effort ultra < "$PROMPT"
```

Put long evidence in a file under the temporary directory and give its absolute
path. This brief replaces the worker skills' ban on nested delegation:

```text
Draft an implementation contract. You are the planner: the parent gathered the
evidence, checks your draft, and owns every decision with the user.

Repository: <absolute checkout path> at <base revision>
Request: <the user's request and settled decisions>
Evidence: <inline, or the absolute path to the evidence file>
Contract format: the "Write the Contract" section of <absolute path to this
skill's SKILL.md>, plus "Plan the Experience" for a user-facing change. Do not
run the rest of that skill.

Boundaries:
- Plan only. Do not edit files, change Git state, or implement anything.
- Start from the evidence. Do not repeat its research or survey the repository.
  Make small targeted reads yourself to check or complete a specific point.
- You may delegate planning work, such as developing a competing approach or
  looking for flaws in the draft.
- Give any larger research to agents at high effort, never your own effort:
  call spawn_agent with reasoning_effort "high" and fork_turns "none", and a
  bounded read-only question.
- Tell every agent you start not to delegate further.
- Use only your native spawn_agent for this. Do not start model CLIs or T3
  tasks, or load delegation skills.

Return the complete contract as your final message, followed by:
- evidence you found wrong or had to add, with file paths and lines
- open questions, each with a recommendation
```

## Use the Draft

Check the draft's claims about the code before presenting it, and correct small
errors yourself. The parent, not the planner, presents the plan, asks the user
the open questions, and accepts the contract.

Start another planner round only when an answer or a finding changes the
approach. Resume the CLI session with the same model and effort flags, or start
a new T3 child task that carries the brief, the draft, and what changed.

When Codex, the model, or the effort is unavailable, or the host's mode blocks
starting a worker, draft the contract in the parent and tell the user. Do not
substitute another planner model silently.
