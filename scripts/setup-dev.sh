#!/usr/bin/env bash
set -e
pnpm build
ln -sf ../../dist/main.js node_modules/.bin/weaver
