# 3. How weaver's daemons are kept from filling memory

Assessed: 2027-01-02

## Context

How does weaver stop its daemons from filling a machine's memory? Each workspace has its own daemon, which stays after the command ends so that the next call is fast. Someone who works across many workspaces, such as parallel worktrees or a script with a temp directory per case, collects one daemon for each.

A daemon and its type-check process hold about 280 MB for a workspace of two small files, about 540 MB for a clone of this repo and about 1.4 GB for a project of 3,000 files ([measurements](../specs/20270101-daemon-memory-spike.md)). The cost of one daemon therefore says little about the cost of the next, and machines differ in how much memory they have.

Daemons can start at about one a second, so a limit has to act on daemons that were used moments ago. Against that, a daemon that exits costs its workspace's next call a cold start, the wait of about 2 s on this repo while a new daemon starts and loads the project. One that exits during a request can leave files half changed.

In a container, Node's free-memory figure counts cached files as used, so a program that reads a large file looks the same as a machine running out.

weaver is a command other people install. They meet this problem only once their machine has slowed down, so a setting they have to know about beforehand does not protect them.

## Options considered

| Option | Bounds a fast burst | Fits project and machine size | False alarms | What a fault in one workspace reaches |
| :--- | :--- | :--- | :--- | :--- |
| A shared memory budget; the daemon unused for longest exits first | Yes | Yes: it measures what the daemons hold against the machine's limit | Some: memory the daemons share is counted once for each | That workspace |
| A fixed number of daemons | Yes | No: the same count can hold five times the memory | None | That workspace |
| An idle time alone | No: a minute of starts can hold about 16 GB | No | None | That workspace |
| Exit when the system is low on memory | Only if checked at each start | Yes | Cached files read as used memory | That workspace |
| One process for every workspace | Partly: each open project still adds memory | No limit of its own | None | Every workspace |

## Decision

weaver's daemons share a memory budget, set as a share of the machine's memory or of the container's limit when that is smaller. When they exceed it, the daemon unused for longest is asked to exit, however recently it was used. A daemon asked to exit does so only between requests, and the one that was just used is never asked.

The speed at which daemons start ruled out relying on an idle time alone, and the spread in their size ruled out a count. Counting cached files as used memory ruled out exiting when the system is low on memory. One shared process was ruled out because a crash in it would end every workspace's session, and it would still need a limit.

Two idle limits also apply, however much memory the daemons hold, and neither is a setting. A daemon exits after 30 minutes with no connection or request, because the two mistakes cost different amounts: an exit taken too early costs the next call one cold start, and an exit not taken holds hundreds of megabytes for days. After 5 minutes with no operation it stops only its type-check process and keeps its loaded projects, so finding and renaming symbols do not start cold.

The daemons enforce the budget among themselves: after finishing an operation, a daemon measures how much memory they all hold. No extra process has to be kept running.

## Consequences

Someone with more active workspaces than fit gets slower calls, because a workspace whose daemon has exited starts cold.

A daemon can exit at any moment between requests, so every caller has to cope with one that has just gone. Daemons act on each other through the files in the cache directory, so a test that shares that directory with the developer's own daemons can end them.

The total can pass the budget for a short time, while new daemons start or while several are busy. One project larger than the whole budget stays over it.

## Holds while

- **Checked:** daemons start at about one a second, and hold from 280 MB to 1.4 GB with their type-check process ([measurements](../specs/20270101-daemon-memory-spike.md)). Wrong if a daemon becomes cheap enough that dozens fit on a small machine.
- **Checked:** Node's `process.availableMemory()` counts cached files as used in a Linux container (same measurements). Wrong once it leaves them out, which would make reacting to low memory an option again.
- **Checked:** a cold start on a repo of this size takes about 2 s (same measurements). Wrong if cold starts become slow enough that losing a daemon is worse than a slow machine.
- **Assumed:** the chosen share holds as many projects as people work on at once. Wrong if a real user's calls keep starting cold while memory is free.
- **Assumed:** how much memory a process holds can be read on macOS as it can on Linux. Wrong if a macOS run shows the budget is never enforced.
