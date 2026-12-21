# Performance at Scale

Use this when planning, building, or reviewing code that reads or writes stored
data, or runs per request, per job, or per item of a growing collection. Tests
and development databases are small, so they pass over code whose cost grows
with the wrong thing. This reference covers how to find that cost and how to
show it.

## The Growth Question

For each new or changed query, loop, or remote call on a request or job path,
name the variable its cost grows with. Compare it with the work the caller asked
for:

- **Expected:** the page size, the caller's own rows within its tenant or
  parent, or the items in the request.
- **Defect:** total table size, other tenants' or users' data, how common a
  value is across the platform, history that only grows, or the number of
  related rows when only one is needed.

A query is scoped too late when it filters by tenant only after an unscoped
subquery, join, or aggregate has already done the expensive work. Pagination and
`LIMIT` do not help when that work happens before the limit applies, and a total
count repeats the cost.

## Data Access Traps

- Subqueries, joins, or aggregates that cover every tenant before the outer
  query narrows to one.
- Aggregating subqueries (`GROUP BY`, `HAVING`, `DISTINCT`) used as `IN (...)`
  filters. Some optimisers, MariaDB and MySQL among them, cannot turn these into
  semi-joins, so they materialise the whole subquery. A correlated `EXISTS` per
  condition, matched on a covering index, usually lets the outer scope drive the
  query.
- N+1 queries: a query per row in a loop, serialiser, view, or callback.
- Loading whole collections into memory to count, filter, or take the first
  item.
- `OFFSET` pagination deep into large results, and `COUNT(*)` totals over large
  scopes on every request.
- Indexes that the query cannot use: a leading column the filter skips, a
  function or cast on the indexed column, a collation or character set mismatch
  in a join, or a sort that no index covers.
- Indexes added for a query without checking their write cost and width, or
  whether the optimiser chooses them.
- Per-row writes, callbacks, or locks in bulk operations, and lock ranges that
  grow with the table.

## Beyond the Database

- Nested loops over two growing collections, or repeated linear searches in a
  loop where a lookup table would do.
- Remote or file-system calls inside a loop without batching or a bound.
- Unbounded buffers, caches, queues, or retries, and caches with no eviction or
  that many callers refill at once.
- Work on a hot path that could run once at startup, at write time, or in the
  background.

## Gathering Evidence

Reason about cardinality first: often the growth variable is visible in the
code, and that alone justifies a change or a finding. When the outcome depends
on the optimiser or on data distribution, measure:

- Seed synthetic data at a realistic or stress volume in a disposable database
  or scratch tables, including a skewed distribution and data from many tenants.
  Remove the data afterwards. Never use production or a shared database without
  explicit authorization.
- Read the plan with the engine's tools, such as `EXPLAIN`, `EXPLAIN ANALYZE`,
  MariaDB's `ANALYZE`, or rows-read counters, and check which index drives the
  query and how many rows it touches.
- Time with application caches bypassed. ORM query caches, such as Active
  Record's inside `rails runner` or a request, return repeated queries without
  touching the database. Prefer server-side measurements, run each case several
  times, and report the volume and engine version with the numbers.
- An optimiser may choose a different plan on a tiny table than on a large one,
  so a plan read on near-empty tables proves little.

## Pinning a Scale Regression

When a regression would be costly and a cheap, deterministic signal exists, add
a test that fails if the cost starts to follow unrelated data: assert the number
of queries, or the rows the database reads, while unrelated data is present.
Avoid wall-clock thresholds in tests.

## Reporting

A performance finding names the growth variable, the code path and how often it
runs, and its evidence: a plan, a measurement, or a cardinality argument from
the code. State the volume and environment of any measurement. Rank it by
realistic production volume and how often the path runs. A per-request path that
scans another tenant's data outranks a rare administrative task. Without a named
growth variable, a concern such as "this might be slow" belongs with plausible
but unverified concerns, not confirmed findings.
