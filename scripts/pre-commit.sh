#!/usr/bin/env bash
set -eu

pnpm exec vp staged
pnpm exec tsc --noEmit
pnpm typecheck:test
pnpm typecheck:eval
