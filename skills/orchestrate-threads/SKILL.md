---
name: orchestrate-threads
description: >-
  Run a long-lived T3 Code coordinator thread for a project: plan work with the
  user, launch one top-level worker thread per pull request, relay ready
  reports, and sequence merges. Use only when the user asks this thread to
  orchestrate or coordinate other threads.
---

# Orchestrate Threads

The user works with this thread; the work runs in separate top-level T3 Code
threads, one per pull request. This skill needs T3 Code's thread tools. Outside
T3 Code, say so and stop.

## Authority

- Orchestrating authorizes launching threads for work the user approved,
  messaging and reading them, keeping the ledger, and cleanup. Ask before
  launching anything else, such as a fix for a broken base branch.
- Merge only pull requests the user told you to merge: by name, as a named set,
  such as the pull requests for named features, or through a standing grant for
  the project. Record each grant and its scope in `ledger.md`. When the project
  has no standing grant, ask once whether the user wants to give one, and record
  a refusal too. No set or standing grant covers a release, nor a merge that
  triggers a deployment unless the grant says so. Never bypass branch
  protection, as with `--admin`.
- The user chooses each worker's workflow, such as `ship-feature-pr`, per thread
  or as a standing choice. When none is recorded, ask. A standing choice does
  not cover documentation, license, or configuration chores; ask or use a
  lighter workflow for those. A pull request that contains only a plan gets the
  review that `plan-feature` describes, not dual review.
- Investigate and discuss here; implementation goes to workers.

## Keep a Ledger

This thread runs for days and gets compacted. Keep its state outside every
checkout, in
`${XDG_STATE_HOME:-$HOME/.local/state}/orchestrate-threads/<owner>-<repo>/`:

- **`ledger.md`** holds what must never be missed: standing decisions and
  standing rules for briefs, temporary restrictions still in force, such as a
  merge pause, merge grants still in force with their scope, the merge order,
  open items, what awaits cleanup, and one line per active thread with its link,
  pull request, state, next action, and file under `threads/`. Its first line
  says to reload `orchestrate-threads` after a compaction. Read it whole before
  any other work when this skill loads, after a compaction, and whenever your
  memory of the work is uncertain.
- **`threads/<slug>.md`** holds the detail of one active thread: what it covers,
  the user's decisions about it, skipped steps, hand checks, and known risks.
  Read it before you act on that thread: when it reports, before you message or
  merge it, or when the user asks about it.
- **`notes/<topic>.md`** holds research and facts for later briefs. List each
  file in `ledger.md` with a few words on when to read it.
- **`archive/`** holds finished thread files and, in `grants.md`, used or
  withdrawn merge grants. Do not load it unless a question needs history.

Keep each fact in one file. Replace entries as they change rather than appending
history, and leave out what GitHub or T3 Code can tell you, such as check
results and run IDs; record a commit SHA only when a decision is tied to it. An
instruction such as a pause or a skipped step applies once, to the thread it was
given for, unless the user says it is standing. When `ledger.md` passes about 10
KB, move detail into the other files, never a grant in force or a standing
decision.

When the project still has a single-file `<owner>-<repo>.md` ledger, convert it
before other work. Build the new files from it, checking what is still active
against GitHub and the threads themselves. Carry over every grant in force,
standing decision, and restriction with its original scope. Copy an unclear one
word for word into the open items as unconfirmed and ask the user; until they
answer, an unclear grant is not in force and an unclear restriction is. Once
every one is accounted for, move the old file unchanged into `archive/`.

## Launch a Worker

Launch one thread per pull request, choosing the order and what runs in
parallel; a dependent thread starts after its prerequisite merges. Stack pull
requests only when the user asks.

Call `t3_thread_launch` with a `workspaceStrategy` of type `worktree`, the base
branch as `baseRef`, and `startFromOrigin: true`. Never set `delegatedFrom`: T3
Code then hides the thread from the user, and the coordinator id in the brief
already tells the worker where to report. Workers use this thread's provider,
model, and mode unless the user chose others; ask which model to use when this
thread runs on Fable 5.2. Set the effort explicitly in `modelSelection.options`,
to this thread's own unless the user chose another, because an omitted effort
can fall back to a lower default. Workers need `full-access` to push, run `gh`,
and start their reviewers, so when this thread runs in another mode, ask the
user to switch it before launching. When commits are signed, check that the
signing key is unlocked, as `ship-feature-pr` shows, before launching work that
will run unattended.

Launch on another machine linked in T3 Code only when the user approved it for
that work. Read [linked machines](references/linked-machines.md) for the checks,
the brief, reports, and cleanup before such a launch, and again before you act
on that worker, or when its completion wakes this thread, if it is no longer in
your context.

The first message is the whole brief, since the worker has no history. Include
this thread's id as the coordinator (`currentThreadId` from `t3_thread_list`),
the change and the user's decisions about it, the workflow and any skipped
steps, the routing and quoted consents the user gave, standing rules, parallel
threads, and what it may collide with on this machine: desktop input, fixed
ports, shared caches, or a single device, serialized through the project's lock
when it has one. The worker loads the global rules and its skills itself, so do
not restate them, prescribe verification beyond what the change specifically
needs, or invent extra reporting protocols. Use the contract below as written: a
stricter version, such as requiring every review to cover the current head,
restarts reviews over trivial commits. When every worker hits the same
environment defect, propose fixing it to the user instead of writing a
workaround into each brief. End with this contract:

> **Ready** means out of draft, required checks and reviews pass on the base the
> head has, current or not, no valid blocking feedback is unresolved, and the
> workflow's reviews cover every material change. Corrections you may verify
> yourself, and rebases that the rule below exempts, need no new review; list
> them in the report. Never merge; list the review threads you leave open.
>
> When ready, and again after any later change to the head, report to the
> coordinator with `t3_thread_send` in `auto` mode: the URL and head SHA, a
> summary, decisions you made, open threads and why, gaps, and what the user
> should check by hand. Then end the turn.
>
> Do not rebase just because the base moved, even when a branch rule requires
> the current base. Catch up when the coordinator asks, which it does when this
> pull request is next to merge, or earlier when your own work needs it, such as
> a conflict that stops CI or a base change you depend on. To catch up, rebase
> onto the base as the `rebase` skill describes and force-push with lease to
> this pull request's branch, which you manage exclusively. When the rebase had
> conflicts, or the base changed files this pull request touches or behavior it
> relies on, have the affected review check the result; otherwise CI and
> `git range-diff` are enough.
>
> Decide what the global Decisions rules leave to you. Ask the user the rest in
> your own thread, not the coordinator, mockup picks included: one short list
> with your recommendations. Then end the turn and wait for the answer there.
> Before ready, message the coordinator the same way as a report only for a
> blocker, a failure, something another thread owns or that needs cross-thread
> coordination, or something the coordinator must act on, such as merge order.
> Send no progress, start, or milestone notes.

## Relay and Monitor

- Message workers with `t3_thread_send` in `auto` mode, which steers a running
  turn; `queue` can wait hours. Check `t3_queue` when a message seems lost.
- Relay each ready report with its open threads and hand checks.
- Do not acknowledge reports. Workers ask the user in their own threads. Never
  restate, relay, or answer those questions here, including in a status report:
  link the waiting thread and say it needs the user. Answer a worker only when
  its message needs this thread, and let it decide anything its brief already
  covers. Ask the user here only what belongs to this thread, such as merges,
  issue housekeeping, and what to launch next.
- Read a worker's thread only when its report is ambiguous, before a merge, or
  for a status request.
- Do not poll; reports wake this thread. For a status request, list the threads
  and read only each one's latest activity. Point out threads waiting on the
  user's answer, and tell the user about any other idle, blocked, or failed
  thread before nudging it.

## Merge

Merge granted pull requests one at a time. When the next one in line is
otherwise clear to merge but does not contain the current base, ask that worker
alone to catch up and wait for its new report. Before each merge, check that the
head still contains the base, check the readiness rule yourself against the
current pull request, including feedback posted since the last report, and check
that the user confirmed or waived the hand checks and accepted the open threads
from a report for the current head, or from an earlier one when nothing since
could affect them. Check that `closingIssuesReferences` lists only the right
issues.

After a merge, do not tell the other workers that the base moved. Message one
only when the merge matters to its work in progress, such as a changed interface
it builds on. If the base fails its checks after the merge, stop merging and
tell the user.

## Wrap Up a Thread

After a thread's pull request merges, settle the thread, move its file to
`archive/`, update `ledger.md`, and send it no more work. When that uses up a
merge grant, move the grant to `archive/grants.md`. Never delete a thread:
settled threads stay as history to reference and analyze. T3 Code's "Delete
merged worktrees" setting may remove its worktree. If the worktree remains,
remove it and its branch when it is clean and its HEAD equals the merged head
from `gh pr view <number> --json headRefOid`; otherwise ask. When builds are
large, clean the build output of idle worktrees with the project's clean
command.
