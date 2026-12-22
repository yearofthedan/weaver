# Contributing to weaver

## Prerequisites

- Node.js 22+
- pnpm 12+ (via corepack)

## Setup

```bash
pnpm install
```

## Dev container

The repo includes a dev container configuration in `.devcontainer/`, which the harness uses to build a worker's environment.

## Build

```bash
pnpm run build
```

## Test

Tests are colocated with the code they exercise (`*.test.ts` beside each source file; cross-cutting integration tests as `*.integration.test.ts`).

```bash
pnpm test        # unit + integration
pnpm test:eval   # eval-harness invariants (no model server)
pnpm eval        # full LLM skill eval (needs a local model server — see docs/eval-design.md)
pnpm check       # biome + build + coverage + test:eval (full check; also what CI runs)
```

Tests that use `runBuiltCliCommand` (`src/__testHelpers__/process-helpers.ts`) run `dist/`, not `src/`, because build identity is only observable on the built entry. They need `pnpm build` first; `pnpm check` builds before it tests.

`src/__testHelpers__/test-cleanup.ts` deletes git's repository-discovery variables (`GIT_DIR`, `GIT_INDEX_FILE` and the rest) from the test process. A git hook exports them, and a child `git` that inherits them ignores its `cwd`. In a linked worktree `GIT_DIR` is absolute, so a test's `git commit` in a temp directory would write into the real repository.

The pre-commit hook (`scripts/pre-commit.sh`) runs biome on the staged files and
type-checks the source, the tests and the eval harness, so a commit takes seconds.
The test suites run in `pnpm check`, which `implement` runs before each block
lands and CI runs on every pull request. The commit-msg hook rejects the phrases
listed in `docs/communication-phrases.txt`.

## Project structure

The source layout is documented — and kept up to date — in one place rather than duplicated here:

- [`docs/handoff.md`](docs/handoff.md) — current source tree and per-file responsibilities
- [`docs/architecture.md`](architecture.md) — compiler/operation design and the daemon
- [`docs/eval-design.md`](docs/eval-design.md) — the skill-eval harness

## CI and automation

Every push and PR to `main` runs these checks:

| Workflow | What it does |
|---|---|
| **CI** (`ci.yml`) | `pnpm audit --prod --audit-level high` → Biome lint → build → full test suite |
| **CodeQL** (`codeql.yml`) | Static analysis with GitHub's `security-extended` query suite. Also runs on a weekly cron to catch newly-discovered patterns in existing code |
| **Quality feedback** (`quality-feedback.yml`) | Stryker mutation testing (weekly + on push to main). Triggers Claude Code triage when mutation score drops below 75 |

## Releasing

Releases are automated via [Release Please](https://github.com/googleapis/release-please):

1. Push conventional commits to `main` (e.g. `feat(cli): ...`, `fix(ts-engine): ...`)
2. Release Please opens (or updates) a PR titled "chore(main): release X.Y.Z" with a generated CHANGELOG entry and `package.json` version bump
3. That PR accumulates — every push to `main` updates it
4. When you merge the release PR, the publish job runs: `pnpm install` → `pnpm build` → `npm publish --provenance`
5. A GitHub Release is created automatically with npm provenance attestation

## Security tooling

- **CodeQL** scans every push, PR, and weekly for security vulnerabilities. Results appear in the repo's Security tab
- **`pnpm audit`** runs in CI and blocks merges when a production dependency has a known high-severity vulnerability
- **Branch protection** requires PRs for all contributors except the repo owner, preventing accidental direct pushes to `main`
- **Vulnerability reporting** follows the process in [SECURITY.md](SECURITY.md) — private advisory form, not public issues
```
