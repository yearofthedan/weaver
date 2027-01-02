**Purpose:** The technical choices that have a record, so you can find the one to read.
**Audience:** Anyone about to change a choice a record covers, or to build on it.

---

# Decision records

**Follow the decision.** If a *Holds while* line is false, or a new option has appeared, say which, propose a reassessment, and keep following the decision until the person agrees to one.

| # | Question | Decision |
| :--- | :--- | :--- |
| [1](./0001-which-typescript-answers-the-write-check.md) | Which TypeScript answers the type check after a write | The host's TypeScript 7.1, in a child process |
| [2](./0002-which-tools-check-and-test-weaver.md) | Which tools format, lint, test and build weaver | Vite+ for format, lint, tests and git hooks; the pinned `tsc` for types and build |
| [3](./0003-how-daemons-are-kept-from-filling-memory.md) | How weaver's daemons are kept from filling memory | A shared memory budget; the daemon unused for longest exits first |
