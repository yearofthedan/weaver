# weaver

A refactoring bridge between AI coding agents and compiler APIs. Provides a ts-morph (TypeScript) engine behind a CLI.

## Tech stack

- **Runtime**: Node.js 22.3+ with TypeScript (ESM)
- **Package manager**: pnpm
- **Build**: `tsc`
- **Test**: vitest
- **Lint/format**: Biome

## Commands

```bash
pnpm build        # compile TypeScript
pnpm test         # run main tests (accepts file args)
pnpm test:eval    # run eval tests only
pnpm test:all     # run both main + eval tests
pnpm check        # biome check + warp diff against origin/main + build + test:all
pnpm lint         # lint only
pnpm format       # format in place (whitespace/style only — does NOT fix import ordering)
pnpm exec biome check --write .  # fix everything: format + lint assists (organizeImports etc.)
pnpm test:mutate              # full mutation run (slow — hours)
pnpm test:mutate:file <path>  # targeted mutation on one file (minutes)
pnpm test:mutate:eval              # mutation run scoped to eval/harness (seconds)
pnpm test:mutate:eval:file <path>  # targeted mutation on one eval harness file
pnpm eval                     # LLM eval of skill files vs a local Ollama model (see docs/eval-design.md)
```

## Agent rules

The rules for how an agent works in any repo come from the dev-skills plugin in [`yearofthedan/snippets`](https://github.com/yearofthedan/snippets/tree/main/plugins/dev-skills). omp loads its rules into every session. **Claude Code doesn't, so at the start of a session read and follow [`claude-code.md`](https://github.com/yearofthedan/snippets/blob/main/plugins/dev-skills/claude-code.md).** The rules below are the ones specific to weaver. Rules about how code is *written* live in [`docs/code-standards.md`](docs/code-standards.md); rules about the *shape* of a change live in [`docs/design-principles.md`](docs/design-principles.md).

### Where the rules live

Every rule has one home, chosen by what it is about. Route new learnings by this table.

| If the rule is about… | It lives in |
|---|---|
| How **code is written** (naming, imports, comments, file size, casts, test structure) | [`docs/code-standards.md`](docs/code-standards.md) |
| The **shape** of a change (where logic lives, boundaries, what's exposed, minimal shape) | [`docs/design-principles.md`](docs/design-principles.md) |
| A **procedure scoped to one workflow** that only weaver has (scenario tests) | that workflow's **internal** skill in `.claude/skills/` (`internal: true`) |
| A **domain gotcha** (one command, engine, or tool) | the owning [`docs/internals/`](docs/internals/) or [`docs/tech/`](docs/tech/) doc |
| Why a **technical choice** was made, where it had real alternatives | [`docs/adr/`](docs/adr/) — its index is the entry point |
| How an agent **works, communicates and writes**, in any repo | the [dev-skills plugin](https://github.com/yearofthedan/snippets/tree/main/plugins/dev-skills) |
| How an agent works **in weaver** | this file |
| Current **state / status** of the project | [`docs/handoff.md`](docs/handoff.md) |

Never put agent policy or procedure into a shipped `weaver-*` skill — those are external tool-interface docs, not playbooks (see *Dogfood the tools*).

### Task workflow & tags

`implement` (from the dev-skills plugin) is how every change gets built. `investigate`, from the same plugin, comes before it when a bug's cause is not confirmed. Every task in `docs/handoff.md` carries one of three tags:

- **`[chore]`** — implementation is unambiguous; do it directly, with no plan. Any decision context is in the task description itself. Use for: text/doc edits, dependency bumps, dead code removal, small config changes. If you find yourself unsure how to implement it, change the tag to `[needs design]`.
- **`[needs investigation]`** — something is broken but the root cause is not yet confirmed. Run `investigate`: it reproduces the failure, confirms the cause, writes both into the handoff entry, and re-tags it. A bug whose cause is genuinely obvious is `[needs design]` or a `[chore]`, not this.
- **`[needs design]`** — problem understood, solution not agreed. Run `implement`: its plan, once the user approves it, is the design. When adding new work discovered during a session, add a `[needs design]` entry and move on — do not plan it in the same session, and do not start a plan during exploratory conversation (architecture Q&A stays conversational until the user asks for the change).

Planning stays frontier-led — design judgment is where a weaker model silently makes an expensive wrong call. A Sonnet-class main session is only for building a plan the user has already approved.

A `[needs investigation]` or `[needs design]` task cannot be downgraded to a direct fix by *claiming* you already know the cause or the design — the tag is lowered only by running `investigate`, or by the user approving an `implement` plan.

**A queued entry's stated cause is a claim you inherit, not a finding you can build on.** A `[needs design]` entry describes a problem someone already diagnosed, often with a mechanism and a measurement attached, and the tag says the *solution* is unsettled — never that the diagnosis was confirmed. Re-measure it before planning against it, because a plan inherits whatever the entry got wrong: the fix gets aimed at the path named in the entry rather than the one that costs anything. The tell is an entry that reasons from code structure to a cost ("N files means N rebuilds") without a measurement of the whole path, and the check is usually one probe. When the measurement contradicts the entry, rewrite the entry before writing the plan — leaving a disproven causal story in the queue means the next agent designs from it too.

**Reproduce in the real project, not a fixture copy.** The daemon, watcher, singleton compiler, and project detection behave differently in the real project (real `node_modules`, a real `tsconfig.json`, cached compiler state). A test that passes on a simplified copy proves nothing about the daemon path.

**A change is verified on its real path before it is done.** Drive it through the CLI on a fresh build, the daemon, or a live-model eval, and observe the behaviour the plan promised. A green `pnpm check` is not this: the daemon, watcher and project detection behave differently from the test fixtures. If the real path cannot run in the session (a missing credential, an unavailable service), the change is blocked — say so rather than leaving the check to the user for later.

**What outlives a change goes to its owning place, not to a record of the task.** A design reason goes in a decision record (the `writing-adrs` skill, `docs/adr/`); a measurement taken to decide something goes in a dated spike file in `docs/specs/`; a gotcha goes in its `docs/internals/` or `docs/tech/` doc. Command and internals docs describe shipped behaviour, never planned work. `docs/specs/archive/` holds the specs of the earlier spec/slice workflow as dated records; nothing new is added to it.

- **When fixing a handoff entry, remove it from `docs/handoff.md` in the same commit. Only touch entries you actually completed.**
- **A handoff entry is for work the change did not cause.** Queue what you found around the change: a pre-existing defect, follow-on scope, a limitation the change leaves in place. When the thing you would queue is a cost your own change introduced, or a review finding whose fix is a design call, that is a decision to put to the user — fix it now, accept it, or queue it. Filing it yourself spends their call and hands the next agent the problem with none of the context that produced it.
- **An entry's mechanism is measured before it is filed.** The queue is read by agents who cannot see your session, and whatever cause you state is what they will design against. A probe that contradicts the docs, or a mechanism you have not read, is a reason to investigate, not to write the entry.
- **Fix discovered small tech debt in the same session.** Misplaced tests, incorrect docs, or small structural problems found during a change: fix them now (in a separate commit). Deferring turns a 10-minute fix into a full session to pick up later. (An out-of-scope *bug* is different — log it as a `[needs design]` handoff entry and move on.)

### Dogfood the tools

- **Dogfood the CLI — you are the target user.** Use `pnpm exec weaver <command>` for refactoring during development, after `pnpm build`. This is the primary interface most users will have — if it doesn't work well for you, it won't work well for them. If the CLI can't do what you need, add it to `docs/handoff.md`. The shipped skill files at `.claude/skills/{weaver-search-and-replace,weaver-refactor,weaver-code-inspection}/SKILL.md` are the canonical refactoring guidance — the same files external users load. They are **interface documentation, not agent playbooks** — describe what the tool returns, never what the agent should do with it.
- **Default to weaver's CLI and skills over `grep`/`sed`/manual `Edit` for code search and structural change** — they're compiler-aware, so they catch the re-exports a text search misses and the importers a manual multi-file edit misses. (Which skill covers what is in the skill descriptions, surfaced every session — this is the standing preference, not a re-listing.)
- **A dispatch that searches or changes code names the `weaver-search-and-replace`, `weaver-refactor` and `weaver-code-inspection` skills**, since a dispatched agent reads none of the session's skills unprompted.

### Commits

Use conventional commits, imperative style — `type(scope): short description`:

- `feat(cli): add daemon mode support`
- `fix(ts-engine): handle missing tsconfig gracefully`
- `test(ts-engine): add cross-boundary rename cases`

The body explains why, not what.

### Long-running commands

dev-skills refuses a piped `./do` or `tsc` but doesn't watch `pnpm`, so send `pnpm check`'s output straight to a file (`> /tmp/check.log 2>&1`), then read its exit status and the file, rather than running it again to see another part of the output.
