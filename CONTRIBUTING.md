# Contributing to weaver

## Prerequisites

- Node.js 22.3+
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

## Checks

Tests are colocated with the code they exercise (`*.test.ts` beside each source file; cross-cutting integration tests as `*.integration.test.ts`).

```bash
pnpm check                    # every check CI runs: format, lint, module rules, build, tests with coverage, eval tests, typechecks
pnpm test                     # unit + integration (accepts file args)
pnpm test:eval                # eval-harness invariants (no model server)
pnpm eval                     # LLM eval of the skill files on a hosted model, paid (setup in eval/README.md)
pnpm format                   # format and sort imports
pnpm exec vp check --fix      # format plus safe lint fixes
pnpm test:mutate              # full mutation run, slow (see docs/tech/mutation-testing.md)
pnpm test:mutate:file <path>  # one file (minutes)
pnpm test:mutate:eval         # the eval harness lane (seconds); test:mutate:eval:file <path> for one file
```

Tests that use `runBuiltCliCommand` (`src/__testHelpers__/process-helpers.ts`) run `dist/`, not `src/`, because build identity is only observable on the built entry. They need `pnpm build` first; `pnpm check` builds before it tests.

`src/__testHelpers__/test-home.ts` points `HOME` at a fresh temporary directory per test file and removes it afterwards, so a test that starts a real daemon never lists or ends one of the developer's. It is listed before `test-cleanup.ts`, and both before anything that loads `paths.ts`, which reads the home directory when it loads. Stryker must run its tests in the `forks` pool: in a worker thread, `os.homedir()` ignores a change to `process.env.HOME`.

`src/__testHelpers__/test-cleanup.ts` deletes git's repository-discovery variables (`GIT_DIR`, `GIT_INDEX_FILE` and the rest) from the test process. A git hook exports them, and a child `git` that inherits them ignores its `cwd`. In a linked worktree `GIT_DIR` is absolute, so a test's `git commit` in a temp directory would write into the real repository.

The pre-commit hook (`scripts/pre-commit.sh`) runs `vp check --fix` on the staged files and
type-checks the source, the tests and the eval harness, so a commit takes seconds.
The test suites run in `pnpm check`, which `implement` runs before each block
lands and CI runs on every pull request. The commit-msg hook rejects the phrases
listed in `docs/communication-phrases.txt`.

## Project structure

`src/` is laid out as the modules in [`warp.yaml`](warp.yaml); `pnpm exec warp model` lists them with their descriptions. Outside `src/`:

- `eval/`: the skill-eval harness (`harness/`), its case table (`cases/`) and canned CLI output (`fixtures/`). The `test:eval` lane runs in `pnpm check`; the LLM lane runs only under `pnpm eval`. See [`docs/eval-design.md`](docs/eval-design.md) and [`eval/README.md`](eval/README.md).
- `scripts/`: the scripts behind `pnpm` tasks and the git hooks, such as `eval-gate.ts`, which runs `pnpm eval` once per roster model for `pnpm eval:gate`.
- `.claude/skills/`: the `weaver-*` skills shipped in the npm package, and the internal skills.
- `.github/workflows/`: the workflows in [CI and automation](#ci-and-automation).
- `tsconfig.test.json` and `tsconfig.eval.json`: type-check the tests and the eval harness in `pnpm check`.

See [`docs/architecture.md`](docs/architecture.md) for how the modules fit together.

## CI and automation

Every push and PR to `main` runs these checks:

| Workflow | What it does |
|---|---|
| **CI** (`ci.yml`) | `pnpm check` |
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
