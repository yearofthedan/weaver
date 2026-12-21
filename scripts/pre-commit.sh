#!/usr/bin/env bash
# Fast gate on every commit: lint and format the staged files, then type-check
# the source, the tests and the eval harness. The test suites run in
# `pnpm check`, which implement runs before each block lands and CI runs on
# every pull request.
set -eu

pnpm exec biome check --staged --no-errors-on-unmatched
pnpm exec tsc --noEmit
pnpm typecheck:test
pnpm typecheck:eval
