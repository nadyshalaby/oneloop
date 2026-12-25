#!/bin/bash
# Install the two packages the diagram scripts need (dagre for the layout, TypeScript to read model
# types) at the exact versions in package-lock.json. They go outside the plugin, because a plugin
# update replaces its whole folder. Safe to run again: it prints what is installed.
# DIAGRAMS_RUNTIME points it at another folder.
set -u
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd) || exit 1
RUNTIME="${DIAGRAMS_RUNTIME:-$HOME/.local/share/oneloop-diagrams}"
mkdir -p "$RUNTIME" || exit 1
cp "$here/package.json" "$here/package-lock.json" "$RUNTIME/" || exit 1

if ! npm_output=$(cd "$RUNTIME" && npm ci --no-audit --no-fund 2>&1); then
  printf 'npm could not install the packages: %s\n' "$(printf '%s\n' "$npm_output" | tail -n 1)" >&2
  exit 1
fi
for name in @dagrejs/dagre typescript; do
  printf '%s %s in %s\n' "$name" "$(node -p "require('$RUNTIME/node_modules/$name/package.json').version")" "$RUNTIME"
done
