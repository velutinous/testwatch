---
description: Run the test related to a file (the same one testwatch runs after edits)
argument-hint: "<file>"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/testwatch.mjs" *)
---

Run the related test for a file.

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/testwatch.mjs" --exit-zero $ARGUMENTS`

If the test failed, read the output above, fix the cause, and run it again. If
no related test was found, say so.
