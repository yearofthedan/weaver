# 2. Which tools format, lint, test and build weaver

Assessed: 2027-01-01

## Context

Weaver ran Biome, Vitest and Husky, each configured and upgraded on its own. [warp](https://github.com/yearofthedan/warp) and [working title](https://github.com/yearofthedan/working-title) run Vite+, which ships a test runner, linter, formatter and git hooks as one package.

## Options considered

| Option | One pattern across projects | Agents copy | Lint coverage | Cost of reversal |
| :--- | :--- | :--- | :--- | :--- |
| Vite+ for format, lint, tests and hooks; the pinned `tsc` for types and build | Shared with warp and working title | One config | Oxlint's defaults report less than Biome's recommended set; rules are turned on one by one | Rewrite the lint config, the disable comments and each test's imports |
| Biome, Vitest and Husky | Its own | Three configs | Biome's recommended set | None |

## Decision

Vite+ formats, lints and tests weaver and installs the git hooks, from `vite.config.ts`. `tsc` type-checks and builds, so the published package is compiled by the TypeScript the repo pins.

One pattern across projects decided it, with one config for agents to copy.

## Consequences

Upgrades move the test runner, linter and formatter together. `no-explicit-any` and `no-non-null-assertion` are named in the config because Oxlint leaves them off by default.

## Holds while

- **Checked:** warp and working title run Vite+ (source: their `package.json`, read 2027-01-01). Wrong if they move off it.
- **Checked:** Stryker's Vitest runner kills mutants under the Vitest that Vite+ bundles (source: a run of `src/domain/security.ts`, 2027-01-01). Wrong if an upgrade reports covered mutants as survived.
- **Assumed:** one config and one version save more than leaving Vite+ would cost. Wrong if upgrading Vite+ breaks checks more often than separate tools did.
