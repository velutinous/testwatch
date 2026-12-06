#!/usr/bin/env node
// testwatch PostToolUse hook.
//
// After Claude writes or edits a file, testwatch finds that file's related test
// (or uses it directly if it IS a test), runs just that one test file, and — if
// it fails — reports the failure back to Claude so it can fix it immediately.
// When there's no related test, or the test passes, it stays silent. It never
// blocks: a missing runner, a crash, or a timeout just exits 0 quietly.

import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { locateTest } from "../lib/locate.js";
import { runnerFor } from "../lib/runner.js";
import { summarizeRun } from "../lib/report.js";

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}
function done() {
  process.exit(0);
}

let payload = null;
try {
  payload = JSON.parse(readStdin());
} catch {
  done();
}
const filePath = payload && payload.tool_input && payload.tool_input.file_path;
if (typeof filePath !== "string" || !filePath || !existsSync(filePath)) done();

// Optional config: { "timeoutMs": 60000, "ignore": ["glob"], "enabled": false }
let timeoutMs = 60000;
let ignore = [];
try {
  const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const cfgPath = path.join(projectDir, ".testwatch.json");
  if (existsSync(cfgPath)) {
    const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
    if (cfg.enabled === false) done();
    if (Number.isFinite(cfg.timeoutMs)) timeoutMs = Math.min(Math.max(cfg.timeoutMs, 1000), 300000);
    if (Array.isArray(cfg.ignore)) ignore = cfg.ignore.map(String);
  }
} catch {
  /* ignore malformed config */
}

function globToRe(g) {
  const esc = g
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "\u0000")
    .replace(/\*/g, "[^/]*")
    .replace(/\u0000/g, ".*");
  return new RegExp("(^|/)" + esc + "$");
}
if (ignore.some((g) => globToRe(g).test(filePath))) done();

const io = {
  exists: existsSync,
  readText: (p) => {
    try {
      return readFileSync(p, "utf8");
    } catch {
      return null;
    }
  },
};

const testPath = locateTest(filePath, existsSync);
if (!testPath) done(); // no related test → nothing to do

const run = runnerFor(testPath, io);
if (!run) done();

// Run the child test cleanly: strip any inherited node:test coordination env,
// so a nested `node --test` reports normally instead of as a child reporter.
const childEnv = { ...process.env };
delete childEnv.NODE_TEST_CONTEXT;
delete childEnv.NODE_OPTIONS;

let res = null;
try {
  res = spawnSync(run.command, run.args, {
    cwd: run.cwd,
    encoding: "utf8",
    timeout: timeoutMs,
    stdio: ["ignore", "pipe", "pipe"],
    env: childEnv,
  });
} catch {
  done();
}
if (!res) done();
if (res.error && res.error.code === "ETIMEDOUT") {
  // Report a timeout as information, not a failure verdict.
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: `testwatch: ${path.basename(testPath)} did not finish within ${Math.round(
          timeoutMs / 1000,
        )}s and was stopped. Run it manually if you need the result.`,
      },
    }) + "\n",
  );
  done();
}
if (res.error) done(); // runner not installed, etc. — stay quiet

const summary = summarizeRun({ status: res.status, stdout: res.stdout, stderr: res.stderr, tool: run.tool });
if (summary.passed) done(); // silent on success

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      additionalContext: summary.text + `\n(test file: ${testPath})`,
    },
  }) + "\n",
);
done();
