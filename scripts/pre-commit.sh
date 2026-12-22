#!/usr/bin/env bash
set -eu

pnpm exec biome check --staged --no-errors-on-unmatched
pnpm exec tsc --noEmit
pnpm typecheck:test
pnpm typecheck:eval
