# Workers on Linked Machines

T3 Code can run a worker on another of the user's machines that is linked to
this one. Everything in the skill still applies; this covers what differs.

Links are one-way. Yours lets you act on the worker's machine; the worker needs
its own link back to message you. Each expires separately, and
`t3_environment_links` shows only the links of the machine it runs on, so you
cannot check the worker's.

## Before the launch

- In `t3_environment_links`, check that the machine is `reachable`, that its
  `access` is `full-access`, and that `expiresAt` leaves time for the work and
  its merge. If the link expired, call `t3_environment_link` with its
  `environmentId` and `requestedAccess: full-access`. That tool leaves a live
  link as it is, so for too little access or time, ask the user to link the
  machine again. If it is unreachable, tell the user.
- Find the project with `t3_project_list` on that machine. Its id differs from
  the one here. If it is missing, ask the user before cloning the repository
  with `t3_project_clone` and registering it with `t3_project_create`.
- Look up the worker's provider, model, and effort in
  `orchestrator_capabilities` for that machine. If it does not offer them, ask
  the user which to use.

Launch with that machine's `environmentId` and `projectId`, an explicit
`modelSelection` and `runtimeMode`, and `notifyOnCompletion: true`. Pass the
same `environmentId` to every later T3 call about the worker, including reads,
sends, and settling, and record it in `ledger.md` next to the thread's link.

## The brief

The brief must not depend on local paths, unpushed commits, or files on this
machine. Name what the worker may collide with on its own machine. Skills and
global rules there may be older, so spell out any recent change to them that the
work depends on. Add this before the contract, with the `environmentId` that
`t3_environment_links` reports for this machine and this thread's mode:

> You run on a different machine from the coordinator, whose `environmentId` is
> `<id>`. Pass it with the coordinator's thread id in every `t3_thread_send`;
> the thread id alone fails.
>
> Before other work, look for that id in `t3_environment_links`. If the link is
> missing or expired, call `t3_environment_link` with that `environmentId` and
> `requestedAccess: <mode>`, and tell the user in this thread that the machines
> need linking again. If it is unreachable or its access is below `<mode>`, tell
> the user that. In each case, carry on without waiting, and until a send works,
> say in the last message of every turn that you cannot reach the coordinator.
> Leave any report you could not send in full in that message. Once the machines
> are linked again, send the coordinator the latest report it has not received.
>
> Also before other work, when commits are signed, check that the signing key on
> this machine is unlocked, as `ship-feature-pr` shows. If it is locked, ask the
> user here to unlock it, and do what needs no commit meanwhile.

## Reports

`notifyOnCompletion` wakes this thread once, when the worker's first run ends,
and is best effort. That run may end with a question or a wait rather than a
ready report, so read the thread to see which, and whether the worker can reach
you. Later runs wake this thread only if the worker can send its report. When it
cannot, tell the user that you will not see later reports, including the one
after a catch-up, and read the thread when they ask or say that it is done. Do
not poll it.

## After the merge

Settle the thread as usual. You have no shell on that machine, and the T3
worktree tools can list worktrees but not remove them. Call `t3_worktree_list`
with the worker's `environmentId` and `threadId`. If its worktree or branch is
still there, record the machine, path, branch, and merged head in `ledger.md`
under what awaits cleanup, and ask the user to remove them there. The list does
not show uncommitted changes or the checked-out commit, so tell them to check
that the worktree is clean and at the merged head first.
