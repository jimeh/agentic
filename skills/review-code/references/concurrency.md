# Concurrency and Integrity

Use this when planning, building, or reviewing code that changes state other
requests, jobs, or processes can change at the same time. Tests usually run one
connection at a time, so they pass over code that breaks an invariant or
deadlocks once two writers overlap. This reference covers how to find those
interleavings and how to show them.

## The Invariant Question

For each rule the change relies on, such as uniqueness, a count limit, a balance
that must not go negative, or a state machine's allowed transitions, name what
enforces it:

- **Enforced:** a unique index or other database constraint, a lock on a row
  every writer takes first, an atomic conditional update such as
  `UPDATE ... WHERE count < limit`, or a single writer such as a serialised
  queue.
- **Defect:** a check in application code followed by a write, with nothing that
  stops another transaction from passing the same check before the write lands.

Then check every write path, not only the one the change added. An invariant
held by one method is broken by an ORM association, a bulk update, an admin
tool, a console script, or a background job that writes the same rows another
way. Either the store enforces the rule, or the other paths are closed off.

## The Lock-Scope Question

A deadlock or a long lock wait breaks no invariant, so the invariant question
alone misses it. For each lock or locking read, name what it blocks beyond the
rows it targets: the index gaps and ranges a locking read covers, the
foreign-key parent an insert locks, and any table or advisory lock. Then check
two writers on different rows, not only two on the same row. Two transactions
that each lock their own empty range can still share a gap, and each insert then
waits on the other's gap lock.

## Common Traps

- Check-then-act: read, decide, then write, without a lock or constraint.
  Model-level uniqueness validations without a unique index are this pattern.
- Read-modify-write on a counter or JSON column without a lock or an atomic
  update, which loses one of two concurrent changes.
- Limits counted in application code, such as "at most 64 labels", without a
  lock on the parent row that every writer takes.
- Locks taken in different orders by different code paths. Lock rows in one
  consistent order, such as parent before child, then by primary key.
- Locking reads over a range or a missing row under InnoDB's REPEATABLE READ,
  the MariaDB and MySQL default. `SELECT ... FOR UPDATE`, `UPDATE`, and `DELETE`
  take next-key and gap locks. Gap locks do not conflict with each other, so two
  transactions can both lock the same empty range and then deadlock when each
  inserts into it. Lock an existing parent row instead, or rely on a unique
  index and handle the duplicate-key error.
- Inserting a child row takes a shared lock on its foreign-key parent. Two
  transactions that insert children and then update the same parent can deadlock
  when each tries to upgrade its shared lock.
- Reading before locking. Under InnoDB's REPEATABLE READ the first plain read
  fixes the transaction's snapshot, while locking reads see the latest committed
  rows. A plain read after the lock can still return the stale snapshot, so take
  the lock first and read through it. MariaDB 11.6.2 and later enable
  `innodb_snapshot_isolation` by default, which turns some of these reads into
  "Record has changed since last read" errors that need a retry.
- ORM query caches returning a result read before the lock was taken.
- PostgreSQL's default READ COMMITTED takes no gap locks, so
  `SELECT ... FOR UPDATE` on a missing row locks nothing. Use a unique
  constraint, `INSERT ... ON CONFLICT`, or an advisory lock.
- Long transactions: remote calls, file I/O, or job enqueueing inside a
  transaction hold locks for their duration, and their side effects survive a
  rollback. Enqueue jobs and call other services after commit.

## Retries and Idempotency

The database rolls back the whole transaction that loses a deadlock, so retry
the whole transaction at its outermost boundary, never one statement or a nested
block. A retry inside a nested ORM transaction runs against a transaction that
no longer exists. InnoDB's lock wait timeout rolls back only the statement by
default, so code that catches it must roll back or retry the transaction itself.
Bound retries and make retried work, including background jobs, idempotent.

## Gathering Evidence

Reason about the interleaving first: often it is visible in the code and the
engine's documented lock behaviour, and that alone justifies a change or a
finding. When the outcome depends on the engine's locking, reproduce it:

- Use two real connections against a disposable database, with committed data.
  Test frameworks that wrap each test in one transaction hide races, because
  every query shares one connection.
- Drive the interleaving step by step rather than racing threads. Synchronise on
  an observable signal: a connection waiting for a lock, which the process list,
  `information_schema.innodb_lock_waits` or `performance_schema.data_lock_waits`
  on MySQL and MariaDB, or `pg_locks` and `pg_stat_activity` on PostgreSQL show.
  Poll under a bounded deadline and report the last observed state on timeout,
  never a fixed sleep.
- Set a short lock wait timeout so a wrong guess fails fast instead of hanging
  the test run.
- Read `SHOW ENGINE INNODB STATUS` for the latest detected deadlock, or the
  PostgreSQL log, to confirm which locks each transaction held and wanted.
- Never use production or a shared database without explicit authorization.

## Pinning a Race

When a regression would be costly, add a test that runs the two transactions on
separate connections through the interleaving and asserts the invariant still
holds or the expected error is raised. Synchronise on observable lock waits,
bound every wait, and clean up committed data afterwards.

## Reporting

A concurrency finding names the invariant, the write paths that can break it,
and a concrete interleaving: which transaction does what, in what order, under
which engine and isolation level. Give its evidence: a reproduction with two
connections, or the documented lock behaviour that makes the interleaving
possible. State the impact, such as a duplicate row, an exceeded limit, a lost
update, or a deadlock error surfaced to the caller, and how often the
interleaving is likely given the path's traffic. Without a named interleaving, a
concern such as "this might race" belongs with plausible but unverified
concerns, not confirmed findings.
