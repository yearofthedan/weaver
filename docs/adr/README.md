**Purpose:** The architecture decision records, one line each — the technical choices that had real alternatives and do not explain themselves.
**Audience:** Anyone about to change a choice a record covers, or to build on it.

---

# Decision records

A record answers one technical question that had real alternatives, that is expensive to reverse, and that the code cannot explain on its own. It holds the choice as it stands, with the forces that decided it and what it rests on. The rule a decision leads to lives in a standard, a lint rule or a test — not here.

**Follow the decision.** If a *Holds while* line is false, or a new option has appeared, say which, propose a reassessment, and keep following the decision until the person agrees to one.

| # | Question | Decision |
| :--- | :--- | :--- |
| [1](./0001-which-typescript-answers-the-write-check.md) | Which TypeScript answers the type check after a write | The host's TypeScript 7.1, in a child process |
