#!/usr/bin/env bash
# Reads changed file paths, one per line, and prints how much CI has to run:
#   none    nothing in the change is checked
#   static  types, code style and unit tests
#   full    static, plus the Workers build and the browser tests
# A path that isn't listed here gets the full run.
set -euo pipefail

scope=none
while IFS= read -r path; do
  case "$path" in
    .claude/* | docs/*) ;;
    *.md | *.test.ts | *.test.tsx | eslint.config.mjs | vitest.config.mts | .prettierignore)
      [[ "$scope" == full ]] || scope=static
      ;;
    *) scope=full ;;
  esac
done
echo "$scope"
