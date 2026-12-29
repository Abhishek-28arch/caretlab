#!/usr/bin/env bash
set -euo pipefail

TARGETS=()
for path in src server shared functions package.json wrangler.toml; do
  if [ -e "$path" ]; then
    TARGETS+=("$path")
  fi
done

if [ "${#TARGETS[@]}" -eq 0 ]; then
  echo "OK: no target files found to scan."
  exit 0
fi

PATTERN='gemini-[0-9]|openai|openrouter|groq|nvidia|qwen|@cf/|VITE_[A-Z_]*KEY|AIza'

if MATCHES=$(grep -rnE "$PATTERN" "${TARGETS[@]}" 2>/dev/null); then
  echo "ERROR: disallowed model, provider, or key pattern found:"
  echo "$MATCHES"
  exit 1
fi

echo "OK: Gemma-only compliance check passed (${TARGETS[*]})."
exit 0
