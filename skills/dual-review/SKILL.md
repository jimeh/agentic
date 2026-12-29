---
name: dual-review
description: >-
  Run and reconcile Codex and Claude reviews. Use only when explicitly requested,
  run by review-pr, or required by a user-selected ship-feature-pr workflow.
---

# Dual Review

Do not infer dual review from change size, risk, PR filing, or babysitting. A
plan or design document that a delivery workflow ships gets the single review
that `plan-feature` describes instead, unless the user asks for dual review of
that document.

When the user asks for a dual review of a pull request that the active GitHub
CLI account did not author and the user has not taken over, also apply
`review-pr`. It owns the merge verdict, follow-up scope, and what may be posted;
this skill supplies the reconciled review. Reviews that `babysit-pr` or
`ship-feature-pr` run do not apply it.

Read and apply the `review-code` skill as the shared standard for target
pinning, the review brief, inspection, finding acceptance, revision coverage,
and reporting. This skill owns only reviewer independence, lifecycle
coordination, and synthesis.

Remain read-only under that skill's authorization boundary. When the user also
authorizes fixes or pull-request stewardship, complete and reconcile this review
before handing confirmed findings to the owning workflow. Posting selected
feedback afterward follows `review-code`.

## Run Independent Reviewers

Use `review-code` to pin one exact target and build one compact brief. Give that
same brief and review contract to both reviewers.

Preflight both channels, then start exactly one fresh Codex reviewer and one
fresh Claude reviewer concurrently when practical. Use review-code transport
selection for each channel: prefer a fresh native reviewer for the current
engine when it provides the required isolation and continuation, otherwise use
the corresponding provider review skill. That skill selects its transport: a T3
child task inside T3 Code, the headless CLI elsewhere.

Do not count the orchestrator as a reviewer. Start native reviewers without
parent history, explicitly using `fork_turns="none"` where supported, do not
expose either initial report to the other reviewer, and do not seed them with
existing review conclusions unless the user asked to verify those conclusions or
`review-pr` is running a follow-up round.

Run both channels regardless of known or unknown implementation provenance. Do
not infer authorship or weight findings by engine. Reliable provenance may
describe an independence limitation, but it does not decide whether a finding is
correct.

Start one initial attempt per reviewer and let each provider-specific skill own
its process lifetime. A coordination deadline is a status and escalation
checkpoint, not permission to interrupt a healthy reviewer, shorten its provider
guidance, or restart it because the other reviewer or CI finished. Keep
resumable sessions when follow-up is expected, otherwise clean up one-shot
artifacts. Check liveness before retrying, retry only a diagnosed terminal or
transient failure, and do not loop blindly.

When one engine stays unavailable, such as through a usage limit, an outage, or
a policy refusal, replace it with a second fresh reviewer on the other engine
that does not see the first one's report. Give both the same brief, and ask one
to concentrate on requirements and correctness and the other on failure paths,
concurrency, and tests. Never retry or reword a request to get past a policy
refusal. This fallback satisfies a workflow that requires dual review, but
report it as same-engine coverage with the missing engine and the reason. When
neither engine is available, the review is incomplete.

## Reconcile the Reports

Accept a report only when it completed successfully and identifies the intended
revision. Return useful partial evidence, but mark the dual review incomplete if
either report is missing after the fallback above, is empty, or covers an
ambiguous or stale revision.

Wait for both initial reports before acting on either. Treat reports as
evidence, not votes. Apply `review-code` finding acceptance to each candidate.
Agreement increases confidence but is not proof, and one well-supported finding
remains actionable. Deduplicate shared root causes, resolve disagreements from
the evidence, and explain dismissals.

Apply the `review-code` currentness check after reconciliation. For a pull
request, read back both live base and head; if either moved, report the captured
review as stale.

## Continue When Requested

When the reviews serve a correction loop on the user's own change, check that
another round is due before starting it. None is when:

- the last review had no material finding, and nothing material changed since;
  or
- every change since then is an obvious correction that the caller's follow-up
  routing lets it verify directly, and it did. Rewriting the test that proves a
  material behavior is not one.

Then tell the caller the loop has ended, rather than reviewing the new head for
its own sake. The Check Convergence section of `babysit-pr` defines material
findings, the step back before a third correction round, and when to ask the
user; read it before the first continuation.

When a caller supplies both prior reviewer sessions, findings, and prior and new
immutable base-head pairs, apply the `review-code` continuation criteria to both
reviewers. Resume only when both sessions qualify and remain available. For a
reviewer that ran as a T3 child task, follow `t3-delegation` for continuation.

Use fresh reviewers when continuation is unavailable, revision identity is
uncertain, incremental coverage is ambiguous, or scope materially broadened. The
caller decides when both perspectives need renewed review; this skill executes
and reconciles that review. Brief resumed reviewers and their fresh replacements
as `review-code` prescribes for follow-up rounds; fresh reviewers of a broadened
or rethought scope get an initial brief. Keep each finding's origin through
reconciliation, because the caller's convergence decision depends on it.

## Report

Use the `review-code` reporting contract, adding separate reviewer and
validation/test verdicts for each channel, meaningful disagreements or
dismissals, and any session handles needed by a caller. Never describe
one-report, partial, or stale coverage as a completed current dual review, or
the same-engine fallback as cross-engine coverage.
