# weaver

A refactoring bridge between AI coding agents and compiler APIs: a ts-morph (TypeScript) engine behind a CLI. Node.js 22.3+, TypeScript (ESM), pnpm, `tsc`, vitest, Biome.

## Commands

```bash
pnpm check        # biome check, warp diff against origin/main, build, tests with coverage, eval tests, eval and test typechecks
pnpm test         # main tests (accepts file args)
pnpm format       # whitespace and style only; does NOT fix import ordering
pnpm exec biome check --write .  # format plus lint assists (organizeImports etc.)
pnpm test:mutate              # full mutation run (hours)
pnpm test:mutate:file <path>  # one file (minutes); test:mutate:eval[:file] for eval/harness (seconds)
pnpm eval                     # LLM eval of skill files on a local Ollama model (docs/eval-design.md)
```

dev-skills refuses a piped `./do` or `tsc` but doesn't watch `pnpm`, so send `pnpm check`'s output straight to a file (`> /tmp/check.log 2>&1`), then read its exit status and the file instead of re-running.

## Agent rules

The rules for any repo come from the dev-skills plugin in [`yearofthedan/snippets`](https://github.com/yearofthedan/snippets/tree/main/plugins/dev-skills). omp loads them itself. **Claude Code doesn't, so at the start of a session read and follow [`claude-code.md`](https://github.com/yearofthedan/snippets/blob/main/plugins/dev-skills/claude-code.md).** The rules below are specific to weaver.

### Where the rules live

Every rule has one home. Route new learnings by this table. What outlives a change goes to its owning place, not to a record of the task.

| If it is… | It lives in |
|---|---|
| How **code is written** (naming, imports, comments, file size, casts, test structure) | [`docs/code-standards.md`](docs/code-standards.md) |
| The **shape** of a change (where logic lives, boundaries, what's exposed, minimal shape) | [`docs/design-principles.md`](docs/design-principles.md) |
| A **procedure for one workflow** only weaver has (scenario tests) | an internal skill (`internal: true`) in `.claude/skills/` |
| A **domain gotcha** (one command, engine, or tool) | the owning [`docs/internals/`](docs/internals/) or [`docs/tech/`](docs/tech/) doc |
| A **design reason** | a decision record in [`docs/adr/`](docs/adr/) (the `writing-adrs` skill) |
| A **measurement taken to decide something** | a dated spike file in `docs/specs/` |
| How an agent **works, communicates and writes**, in any repo | the dev-skills plugin |
| How an agent works **in weaver** | this file |
| Current **state / status** of the project | [`docs/handoff.md`](docs/handoff.md) |

Command and internals docs describe shipped behaviour, never planned work. `docs/specs/archive/` holds dated records of the earlier spec/slice workflow; add nothing to it.

### Building a change

`implement` (dev-skills) is how every change gets built, with `investigate` first when a bug's cause is not confirmed. Tasks in `docs/handoff.md` carry a tag, defined there under *Start here*, that says which applies.

Planning stays frontier-led, because a weaker model silently makes expensive design mistakes: a Sonnet-class main session only builds a plan the user has already approved.

**Reproduce and verify on the real path, not a fixture copy.** The daemon, watcher, singleton compiler and project detection behave differently with real `node_modules`, a real `tsconfig.json` and cached compiler state, so a green `pnpm check` is not enough. Before a change is done, observe the promised behaviour through the CLI on a fresh build, the daemon, or a live-model eval. If that can't run in the session, the change is blocked: say so rather than leaving the check to the user.

### Handoff entries

- **Ask before adding an entry.** Collect candidates while you work and put them to the user together at the end, each with who it hurts, how likely and how badly. A candidate that hardly ever hurts anyone is dropped.
- **Measure a mechanism before filing it, and re-measure a queued one before planning on it.** The next agent designs from the stated cause, and a `[needs design]` tag says only that the solution is unsettled. The tell is a cost inferred from code structure ("N files means N rebuilds") with no measurement of the whole path; one probe usually settles it. If a probe contradicts the docs, or you haven't read the mechanism, investigate instead of filing. If a measurement contradicts an entry, rewrite the entry before planning.
- **Remove a fixed entry in the same commit as the fix.** Only touch entries you actually completed.
- **An entry is for work the change did not cause:** a pre-existing defect, follow-on scope, a limitation the change leaves in place. A cost your change introduced, or a review finding whose fix is a design call, is the user's decision: fix it now, accept it, or queue it.
- **Small tech debt you fix along the way goes in a separate commit.**

### Dogfood the tools

- **You are the target user.** Default to weaver's CLI and skills over `grep`/`sed`/manual `Edit` for code search and structural change: they're compiler-aware, so they catch re-exports and importers those miss. Run `pnpm exec weaver <command>` after `pnpm build`. A gap in what the CLI can do is a candidate handoff entry.
- **A dispatch that searches or changes code names the `weaver-search-and-replace`, `weaver-refactor` and `weaver-code-inspection` skills**, since a dispatched agent reads none of the session's skills unprompted.
- **Those three shipped skills (`.claude/skills/weaver-*`) are the canonical refactoring guidance and are interface documentation**, the same files external users load. Describe what the tool returns; never put agent policy or procedure in them.

### Commits

Conventional commits, imperative style: `type(scope): short description`, e.g. `fix(ts-engine): handle missing tsconfig gracefully`. The body explains why, not what.
