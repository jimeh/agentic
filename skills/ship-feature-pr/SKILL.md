---
name: ship-feature-pr
description: >-
  Deliver a non-trivial feature through implementation, dual review, and a ready
  PR. Use only when the user explicitly selects ship-feature-pr.
---

# Ship Feature PR

Deliver a feature as a reviewed, ready pull request. Invocation authorizes the
planning, branch, worktree, implementation, commit, push, draft PR, internal
review, correction, and readiness mutations named here. It does not authorize
merging, deploying, or releasing.

Do not infer this workflow from requests to implement, file a PR, or babysit.
Use `implement-feature`, `commit`, `file-pr`, and `babysit-pr` for those
requests unless the user explicitly selects this skill.

When the pull request contains only a plan or design document for people to
read, review it as the Review the Plan section of `plan-feature` describes: one
reviewer on the other engine, one round, and your own check of the revisions,
with a second round only if the approach changed. That review also serves as the
plan review and replaces every `dual-review` and `ux-review` step below. Let the
implementation's pull request test the plan's details. Skills, prompts, and
agent rules change behavior, so treat them, and any pull request that also
contains code, as code.

## Preserve the Delivery Checkout

Treat the checkout active at invocation as the delivery checkout and final local
home of the feature branch. Record its path, branch or detached head, and
current revision before mutation. When it starts clean, as a worktree created
for this run does, `HEAD` plus an empty `git status --porcelain` is the whole
snapshot. Only when unrelated local changes exist, record them per path as
`implement-feature` shows. Preservation covers tracked content, the index, and
untracked files, not filesystem metadata such as modes or inodes.

Preserve unrelated, non-overlapping local work exactly. Stop when existing work
overlaps the feature, makes a branch move unsafe, or leaves ownership ambiguous.
Do not stash, discard, normalize, or silently absorb it.

Use a temporary orchestrator checkout only when a concrete Git or environment
constraint makes delivery from the invocation checkout unsafe. Retain whichever
checkout is the only safe home of the feature branch until handback succeeds.

## Settle Scope and Evidence

Load each dependent skill when its phase starts, not all of them up front.

Resolve the remote base and run the preflight below, then use `plan-feature` to
settle and freeze the implementation contract, including its verification map
and, for a user-facing change, its experience decisions. For a non-trivial
feature, ask it for a plan review, and ask for a plan file when the implementer
will need one. Choices that `plan-feature` returns to the user go back to them.

Deliver one pull request per run. When the contract splits into several pull
requests, settle the split and deliver the one that should land first. Report
the rest as proposed follow-up runs, each with its scope, contract section, and
dependencies, for the user or a coordinating thread to start. Do not continue
into them here.

Apply the global testing and verification rules. Keep a short evidence list:
what ran, its outcome, what it proves, and the commit SHA it ran on. Carry it
into the review brief and the PR description. Evidence carries forward when its
commit is an ancestor and the later changes cannot affect what it proves.

Use `show-me-your-work` only when the user requests a decision trail.

Before implementation, verify repository and base access plus both channels
required by `dual-review`; `orchestrator_capabilities` answers the channel check
inside T3 Code. If one engine stays unavailable, now or later, use the fallback
in `dual-review` and report it. If both do, stop before mutation when practical,
or retain the draft and report the coverage gap. When `ux-review` is likely,
also confirm that the app can run in a local or test environment, and report
that coverage gap the same way when it cannot. When its review will need
computer use or other real-desktop automation and no brief already quotes the
user's consent, ask for it now, while the user is present; it covers this run's
reviews.

When commits are signed, check before starting work that the signing key is
unlocked, and ask the user to unlock it while they are present. For GPG, take
the signing key's keygrip from `gpg --list-secret-keys --with-keygrip` and find
its row in `gpg-connect-agent 'keyinfo --list' /bye`, which does not prompt. A
`1` in the cached column means unlocked, and protection `C` means it has no
passphrase.

Honor explicit user correction budgets, and with or without one follow Stop the
Review Loop below. Reassess repeated unsuccessful attempts; ask for a decision
when progress stalls, scope materially expands, or the next step requires new
authority.

Include an external PR reviewer when the user or repository requires it. When a
change is complex, large, architectural, security-sensitive, concerned with
authorization, persistence, concurrency, lifecycle, multiple platforms, or
otherwise benefits materially from another perspective, recommend one and ask
once before invoking it. Otherwise omit external review by default. The
`dual-review` gate below remains required.

## Implement and Integrate

Prepare the feature branch in the delivery checkout from a refreshed and
verified base. Commit any tracked, feature-owned plan file separately when the
implementer needs it.

Use `implement-feature` for the implementation, with these workflow choices,
which are authoritative over its defaults:

- Use a fresh implementer for the implementation and for each correction batch,
  on the same engine unless the user's instruction or session routing preference
  names another. Correction batches follow the
  [corrections reference](../implement-feature/references/corrections.md).
  Implement directly only a change of a few lines, or a mechanical,
  documentation, or test-only correction.
- The delivery checkout is the implementer's checkout by default, and the intake
  snapshot is its starting baseline. Isolate under `implement-feature`'s
  conditions; non-overlapping intake dirt alone does not require isolation.
- Give the implementer the frozen contract, its verification map, and, for a
  user-facing change, the experience decisions and guideline rules the contract
  settled.

The implementer owns focused tests and checks while building. The orchestrator
owns inspection and evidence sufficiency, filling only missing or invalidated
evidence. Reviewers inspect independently and run focused reproducers only for
concrete suspected defects. CI owns the clean-environment and repository-wide
gates it actually runs.

In the delivery checkout, use `commit` to create each feature commit with
explicit feature-owned scope. When unrelated local changes exist, compare them
with the intake snapshot before and after each feature commit, and stop before
push if any changed. Integrate isolated results as `implement-feature`
describes, and keep each implementation worktree and session until handback.

## Review the Experience

Decide whether the change needs `ux-review`. Run it for a new or reworked
interaction, or a surface where users could get lost or lose work; skip it for
changes the implementer's running-app check covers well, such as copy or small
visual adjustments, and when the user skipped it. Say which and why in the
report.

Run it on the committed feature head after the implementer's running-app check.
It owns the review environment, the reviewer brief, triage, and the re-check.
Send its accepted findings to the implementer as one batch, commit the
corrections, and let its re-check confirm them before filing, so `dual-review`
covers the corrected code in its first pass. Carry its decisions and deferred
follow-ups into the PR description, and keep its brief, findings, decisions, and
UX correction commits for later rounds.

Check Convergence counts rounds in two ways. For deciding which findings to fix
and when to step back, count UX and code-review rounds separately, so the first
`dual-review` findings count as a first round. For an explicit user correction
budget and the fifth-round checkpoint, count every correction batch from both
streams together, unless the user scoped the budget otherwise.

A blocked `ux-review` verdict is a coverage gap, not a pass. Keep the pull
request in draft until the user accepts the uncovered checks, and report them.

## File the Draft PR

Use `file-pr` to push the delivery branch and create a draft pull request. Its
`write-pr-copy` dependency owns the title, description, template, and provenance
footer.

Record the pushed head SHA. Start CI and `dual-review` concurrently when
practical, but treat CI as a delivery gate only on the intended final head.

## Run Independent Review

Use `dual-review` against the pushed exact head. Supply the repository, base and
head revisions, condensed feature contract, evidence list, and any UX correction
commits as a risk area, and ask it to retain resumable reviewer sessions for
follow-up.

Accept only two complete reports on the intended revision, from Codex and Claude
or from the fallback in `dual-review`. Recheck the reconciled findings against
the feature contract, then batch the ones to fix into one correction round. Keep
the PR draft while a report is missing or a material change in the live head is
unreviewed. A new SHA alone does not invalidate unaffected evidence.

## Stop the Review Loop

The goal is a pull request with no known material defect, not a review with no
findings. After each review, and before fixing anything, decide whether the loop
is over:

- **No material finding:** it is over. After the first review, fix in one batch
  what is worth fixing and safe to verify yourself under Babysit to Readiness.
  After later reviews, fix none of the findings. Report the rest and request no
  further review.
- **Material findings:** fix those in one batch and choose the follow-up review
  as Babysit to Readiness describes.
- **Before a third correction round:** step back and look for a simpler design
  first. Pause for the user only when it would change scope, user-visible
  behavior, or a requirement, or accept a security or data-loss risk.
- **Before a fifth:** ask the user, unless they set a correction budget.

The Check Convergence section of `babysit-pr` defines these terms and how to
handle fixes that keep causing new defects. Read it before the first correction
round, including for internal findings that precede the babysitting handoff.

## Babysit to Readiness

Hand `babysit-pr` the open draft, reconciled internal findings, reviewed
revisions and resumable session handles, evidence list, correction rounds
already completed with their convergence outcomes, the `ux-review` brief,
findings, and decisions, any explicit user correction budget, and the
implementer routing above, which also covers correction batches made while
babysitting. Local reviewer findings remain actionable even when they are not
represented on GitHub. That skill owns checks, feedback rounds, fixes, replies,
thread resolution, normal correction commits and pushes, exact-head monitoring,
and the final draft-to-ready transition.

Choose follow-up internal review by what the correction invalidates:

- orchestrator verification for obvious documentation, hygiene, mechanical, or
  test-only corrections;
- by default, the original reviewer whose findings the correction addresses; and
- `dual-review` continuation only when the correction changes concurrency,
  lifecycle, cancellation or timeouts, shared state, persistence, security or
  authentication, or the architecture or scope of the change.

When a correction changes what a user sees or how they interact with it, name it
as a UX risk area in the code follow-up review, and decide whether it needs
`ux-review` as you did for the change: a re-check carrying the original brief,
findings, and decisions when one ran.

When an external reviewer was selected, use its provider-specific skill once on
an internally accepted candidate rather than on every push. Feed its findings
through the same convergence rules and `babysit-pr` loop. Keep technical
verification separate from clearing a provider's blocking GitHub review state.

## Hand Back

Before marking the PR ready, verify that the exact remote head has all required
CI, that the reviews cover it as `review-code` defines coverage, including any
required `ux-review` re-check, and that no valid blocking feedback remains,
material risks are closed or explicitly accepted, and the delivery checkout
safely holds the expected branch with the intended upstream.

Remove only workflow-created worktrees and implementation branches, and only
after the delivery branch is safely handed back. Preserve any unrelated local
changes. If handback or cleanup is unsafe, retain the branch and draft PR and
report the blocker.

Report the PR URL and base, final head, shipped scope and deviations, review
outcomes including the UX review or why it was skipped, proportionate
verification, accepted risk, correction pushes, final checkout and branch,
cleanup, and preserved local work. When a decision trail was used, include its
material pivots, unresolved flags, path, and lifecycle. Leave merging to a
separate explicit user instruction or a standing merge grant for the project.
