# 2. Which tools format, lint, test and build weaver

Assessed: 2027-01-01

## Context

Which tools format, lint, test and build weaver, and run its git hooks? They can be separate tools, each configured and upgraded on its own, or [Vite+](https://viteplus.dev/), which ships them as one package. [warp](https://github.com/yearofthedan/warp) and [working title](https://github.com/yearofthedan/working-title) run Vite+.

Two forces pull against sharing it. Oxlint, the linter in Vite+, reports less by default than Biome's recommended set. And tests import from `vite-plus/test`, so leaving Vite+ means editing every test file.

## Options considered

| Option | One pattern across projects | Tools to configure | Lint coverage | Cost of reversal |
| :--- | :--- | :--- | :--- | :--- |
| Vite+ for format, lint, tests and hooks; the pinned `tsc` for types and build | Shared with warp and working title | One, plus `tsc` | Oxlint's defaults report less than Biome's recommended set; rules are turned on one by one | Rewrite the lint config, the disable comments and each test's imports |
| Biome, Vitest and Husky | Its own | Three, plus `tsc` | Biome's recommended set | None |

## Decision

Vite+ formats, lints and tests weaver and installs the git hooks. `tsc` type-checks and builds, so the published package is compiled by the TypeScript the repo pins.

Sharing a toolchain with warp and working title decided it. The narrower default lint set is accepted, because a missing rule can be turned on by name.

## Consequences

The test runner, linter and formatter upgrade together, so a problem in one holds back all three. `@vitest/coverage-v8` is pinned separately and has to match the Vitest that Vite+ bundles.

## Holds while

- **Checked:** warp and working title run Vite+ (source: their `package.json`, read 2027-01-01). Wrong if they move off it.
- **Checked:** Stryker's Vitest runner kills mutants under the Vitest that Vite+ bundles (source: a run of `src/domain/security.ts`, 2027-01-01). Wrong if an upgrade reports covered mutants as survived.
- **Assumed:** sharing a toolchain saves more than leaving Vite+ would cost. Wrong if upgrading Vite+ breaks checks more often than separate tools did.
