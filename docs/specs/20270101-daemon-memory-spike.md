# Spike: what weaver's daemons cost in memory, and what can limit them

**Status:** Findings recorded. The daemons share a memory budget ([decision record 3](../adr/0003-how-daemons-are-kept-from-filling-memory.md))
**Date:** 2027-01-01
**Related:** [daemon internals](../internals/daemon.md)

## Question

A script ran the CLI over one temp workspace per case and stopped none of the daemons. 27 were running when the host, with 7.7 GiB of memory and no swap, slowed until they were killed. How much does a daemon hold, how fast can they start, and which signal can a limit rest on?

## Method

A build of `f279f3ca`, run as `node dist/main.js` with a temp `HOME`, on Linux arm64 in a container limited to 5 GB. Resident memory (RSS) comes from `/proc/<pid>/smaps_rollup`. One run each unless stated, so the figures give the order of magnitude. Nothing here was measured on macOS.

## Results

| Workspace, after a `rename` | Daemon RSS | Type-check process RSS | Cold call | Warm call |
| --- | --- | --- | --- | --- |
| Two small files | 239-245 MB | 39 MB | about 1 s | not run |
| A clone of this repo | 396-425 MB | 111-133 MB | 2.3 s | 0.3 s |
| Generated, 3,000 files and 54,000 lines | 955-961 MB | 468 MB | not recorded | not recorded |

**Daemons start faster than an idle limit can act.** Six cold renames in six workspaces, one after another, took 6.3 s and left six daemons. Eight in parallel took 4.2 s and left 2247 MB resident. Even one after another, the daemons started within a minute would hold about 16 GB.

**Node's free-memory reading counts cached files as used.** `process.availableMemory()` fell from 4224 MB to 2727 MB after a 1,500 MB file was written and read, and returned to 4220 MB once it was deleted. The memory held by programs stayed at 663 MB.

**The memory limit is readable.** `process.constrainedMemory()` returned the container's 5120 MB, and `os.totalmem()` the host's 7924 MB.

**RSS reads high for a group of daemons.** It counts the pages they share once for each. In the six small workspaces a daemon's RSS was about 44 MB above its proportional share (PSS).

## Decision

The daemons share a budget measured in memory, and the one unused for longest exits first. [Decision record 3](../adr/0003-how-daemons-are-kept-from-filling-memory.md) gives the reasons.
