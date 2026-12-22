#!/usr/bin/env bash
set -e
pnpm build
ln -sf ../../dist/adapters/cli/cli.js node_modules/.bin/weaver
