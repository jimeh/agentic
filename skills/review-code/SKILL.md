---
name: review-code
description: >-
  Review a code change against requirements. Use for requests such as "review
  this change"; selects direct inspection or an independent reviewer.
---

# Code Review

Own review judgment, not the reviewed change. During the review, remain
read-only: do not edit files, commit, push, post feedback, or mutate a pull
request. Temporary artifacts, safe ref fetches, and isolated review checkouts
are acceptable, but leave the caller's checkout and local work unchanged.

When another skill invokes this one, this skill owns the review brief,
inspection standard, finding acceptance, revision coverage, and report. Provider
skills own reviewer transport and process lifecycle; orchestration skills own
reviewer independence and synthesis.

When the user also authorizes fixes or pull-request stewardship, complete the
review first and hand confirmed findings to that workflow rather than absorbing
its responsibilities. Posting feedback is a separate step after the review; see
Post Selected Feedback.

## Select the Reviewer

When the user asks to review a pull request that the active GitHub CLI account
did not author and the user has not taken over, use `review-pr`. It applies this
standard and adds the merge verdict, follow-up scope, and posting grants. A
delegated reviewer ignores this routing and reviews directly.

For a generic review request, inspect directly if this session did not author
the change. If it did, use a fresh native reviewer without inherited history
(`fork_turns="none"` where supported). Supply a compact brief, not the authoring
conversation or conclusions. When the user set a session routing preference that
covers review, as `implement-feature` describes, use that engine's review skill
instead.

Use codex-review or claude-review when the user explicitly selects that CLI
transport, when the user names an engine the current host has no native worker
for, or when native tooling cannot provide required isolation or persisted
continuation. A request for a named engine selects that engine, not necessarily
a CLI: inside T3 Code those skills run the reviewer as a T3 child task. Outside
`review-pr`, never infer dual-review from a generic review request.

A delegated reviewer executes the review directly. Loading this shared standard
from a transport or orchestration skill does not authorize another delegation.
Do not launch further model workers unless the parent explicitly authorizes it.
The parent verifies candidate findings and owns the final response.

## Pin the Target and Brief

Resolve the repository, applicable instructions, review scope, requirements, and
exact target. For committed changes, record immutable base and head revisions.
For uncommitted work, record the base revision and snapshot staged, unstaged,
and untracked state so later movement is detectable. For a pull request, also
capture its URL, state, changed files, and available check evidence.

Avoid switching the caller's checkout; fetch safely or use a temporary checkout
when needed. Build a compact brief containing:

- repository, exact target, and scope;
- the user request and available specification, issue, or pull-request
  description;
- material invariants, risks, and non-goals; and
- existing validation evidence with its revision and environment limits.

State assumptions when requirements are incomplete. Do not derive a broader
contract from the implementation alone.

Label the brief's invariants and risks as the author's starting points, not a
complete list. A reviewer given only the author's risks inherits the author's
blind spots, and two reviewers given the same brief inherit them together.

## Brief an External Reviewer

When a provider launches a reviewer that cannot load this skill, put the review
contract directly in its prompt. Include:

- the repository, exact target, scope, requirements, material invariants, and
  supplied validation evidence;
- that the listed risks are the author's and not exhaustive, so the reviewer
  derives its own from the diff, always including what each new query, loop, or
  remote call's cost grows with at production data volumes, which invariants
  concurrent writers could break, and what each lock or locking read blocks
  beyond the rows it targets, including writers on other rows;
- the inspection-first execution policy and permission to run only focused
  reproducers for concrete suspected defects;
- the required finding fields: severity, file and line, triggering conditions,
  concrete impact, and fix direction, plus the broken invariant and other sites
  with the same pattern when they apply; and
- an explicit no-findings verdict when appropriate plus a separate validation
  and test-quality verdict covering material success, failure, boundary, and
  regression gaps and whether changed tests could pass over broken behavior.

Keep the reviewer read-only. Do not assume it can resolve this skill by name or
infer omitted requirements from the implementation.

## Inspect the Change

Read the requirements before judging the implementation. Inspect the complete
diff and the changed code in context, including relevant callers, boundaries,
tests, and configuration. Follow risk into unchanged code when needed, but do
not expand into an unrelated repository audit.

Look for requirement mismatches, correctness defects, edge cases, security and
authorization failures, unintended behavior, compatibility regressions,
performance at production scale, integrity under concurrent writers, and
maintainability problems with a concrete future failure mode.

For each new or changed query, loop, or remote call on a request or job path,
name what its cost grows with. When it grows with total table size, other
tenants' data, or history rather than the caller's own scope, that is a defect,
even when every test passes on a small database. Use the
[performance reference](references/performance.md) for common traps, evidence,
and how to report these findings.

For state that concurrent requests, jobs, or processes can change, name each
invariant the change relies on and what enforces it on every write path,
including writes that bypass the method the change added. For each lock or
locking read, also name what it blocks beyond the rows it targets, such as index
gaps, ranges, or foreign-key parents, and check two writers on different rows,
not only two on the same row. A deadlock breaks no invariant, so asking only
about invariants misses it. When two transactions can both pass a check, take
locks in different orders, or both lock the same gap and then insert into it,
that is a defect even when every test passes with one connection. A concurrency
finding names a concrete interleaving; without one, it belongs with plausible
but unverified concerns. Use the
[concurrency reference](references/concurrency.md) for common traps, evidence,
and how to report these findings.

Assess validation separately from implementation correctness. Decide whether the
supplied evidence is proportionate to the change's risk and whether material
success, failure, boundary, and regression scenarios are covered. For changed
tests, check that assertions observe behavior, external boundaries are mocked
only where needed, and the tests are deterministic and capable of failing over a
broken implementation.

Use an inspection-first execution policy. Do not repeat broad suites, builds,
lint, or CI-equivalent checks already covered by valid revision-bound evidence.
Run focused reproducers only to investigate a concrete suspected defect or
material evidence gap, and report the command and result. For a suspected
scaling defect, a focused reproducer can read the query plan over synthetic data
seeded in scratch tables or a rolled-back transaction in a disposable database.
For a suspected race or deadlock, it can drive two real connections through the
interleaving in a disposable database.

## Accept Findings from Evidence

Treat each observation as a candidate until the code, requirements, or
observable behavior supports a concrete failure path. A clear breach of a stated
requirement or of an explicit rule in the target repository's written
instructions needs no separate failure path; cite the rule. Verify cited
locations and relevant assumptions. Discard vague, speculative, purely
stylistic, or non-actionable suggestions unless they expose material risk.

For each confirmed finding, provide severity, file and line, triggering
conditions, concrete impact, and a concise fix direction. When the defect breaks
a rule the code must hold, name that invariant, and list the other sites with
the same pattern that you checked, saying which share the defect. Order severity
by user and system impact plus realistic likelihood, not reviewer emphasis.
Treat a validation gap as a finding only when it leaves material behavior or
risk unclosed.

Keep plausible but unverified concerns separate from confirmed findings. Say
explicitly when there are no substantive findings. Always provide a separate
validation and test-quality verdict, even when the implementation has no other
findings; an absent or perfunctory verdict makes the review incomplete.

## Preserve Coverage and Currentness

At the end, compare the reviewed target with the current target. If committed
base or head revisions moved, or the captured uncommitted state changed, report
the review as stale rather than silently chasing the new state or claiming
current coverage.

Continue an earlier review only when its session and revisions remain available,
each prior revision is an ancestor of its new counterpart, and the scope is a
genuine continuation. Inspect the effects of both base and head deltas and
identify the new pair covered. Use a fresh review when revision identity or
incremental coverage is uncertain or scope materially broadened. A fresh
reviewer that only replaces an unavailable session, or follows a rebase, still
gets a follow-up brief as described below, with the earlier findings.

A workflow's reviews cover a head when every material change up to it was
reviewed, across one or more rounds. A new SHA alone opens no gap: corrections
the owning workflow may verify directly need no review, and neither does a
rebase without conflicts when inspection shows that the new base commits cannot
affect the change, neither in the files it touches nor in behavior it relies on.
Name those commits and the last revision the reviewers read when reporting
coverage.

## Scope Follow-Up Rounds

A follow-up round verifies corrections; it is not another open-ended review. Ask
whether each prior finding is resolved and whether its correction introduced a
concrete defect or made earlier code wrong. Point the reviewer at the delta and
what it could invalidate, not at a list of further failure modes to search for.
A sweep for sites with the same pattern covers only the patterns of findings in
this round.

Keep the requirements identical to the first round's. When the user changed one,
say so and attribute the change. Never restate a correction as a requirement:
that raises the standard each round and hides whether the original contract is
met.

Mark each finding as located in the original change or in correction code, and
name the earlier finding whose fix it traces to when there is one. Report which
prior findings are resolved.

When the review of a batch of corrections still produces findings, the workflow
that owns the corrections decides how to proceed before fixing any of them. The
Check Convergence section of `babysit-pr` defines that decision; apply it when
the owning workflow has no rule of its own.

## Report

Lead with confirmed findings ordered by severity. Then give the exact target
reviewed, whether it still matches the current target, the validation and test
verdict, unresolved concerns, and residual risk. Explain dismissed material
suggestions when another reviewer or caller supplied them. Do not imply that a
check ran unless the evidence shows it did, and never describe partial or stale
coverage as a completed current review.

## Post Selected Feedback

Post only feedback the user selected or a `review-pr` grant covers, on any pull
request. Delegated reviewers never post.

- Refresh the pull request head. If it moved since the review, recheck each
  selected item and its inline anchor. When any no longer fits, report it and
  wait for the user's decision before posting anything.
- Submit one review containing every selected item, with `commit_id` set to the
  verified head and an explicit event: the one the user chose, the one
  `review-pr` assigns, or `COMMENT` by default. Never infer an approval or
  change request otherwise.
- Apply the GitHub attribution style from the global instructions to the review
  body and every inline comment.
- Confirm the submitted state from the response and report the review URL.
