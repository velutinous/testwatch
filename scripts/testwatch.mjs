#!/usr/bin/env node
// testwatch CLI — find and run the test related to a source file.
//
//   testwatch <file>     locate and run that file's related test
//   testwatch --which <file>   just print the test it would run
//   testwatch --help
//
// Exits with the test runner's own status (1 on failure).

import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { locateTest } from "../lib/locate.js";
import { runnerFor } from "../lib/runner.js";

// --exit-zero: print the same report but always exit 0. The slash command
// passes it, because Claude Code throws away the output of a command that
// exits non-zero, and a report of problems is exactly what Claude should see.
const EXIT_ZERO = process.argv.includes("--exit-zero");
if (EXIT_ZERO) {
  process.argv = process.argv.filter((arg) => arg !== "--exit-zero");
  // Keep the whole report, error messages included, on stdout.
  process.stderr.write = process.stdout.write.bind(process.stdout);
}
const exit = (code) => process.exit(EXIT_ZERO ? 0 : code);

function usage() {
  process.stdout.write(
    [
      "testwatch — run the test related to a source file",
      "",
      "Usage:",
      "  testwatch <file>          locate and run that file's related test",
      "  testwatch --which <file>  print the test file it would run",
      "  testwatch --exit-zero     report a failing test but always exit 0",
      "",
    ].join("\n"),
  );
}

const argv = process.argv.slice(2);
if (argv.includes("-h") || argv.includes("--help") || argv.length === 0) {
  usage();
  exit(0);
}

const whichOnly = argv.includes("--which");
const file = argv.filter((a) => !a.startsWith("-"))[0];
if (!file || !existsSync(file)) {
  process.stderr.write(`testwatch: file not found: ${file}\n`);
  exit(1);
}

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

const testPath = locateTest(file, existsSync);
if (!testPath) {
  process.stdout.write(`No related test found for ${file}.\n`);
  exit(0);
}
if (whichOnly) {
  process.stdout.write(testPath + "\n");
  exit(0);
}

const run = runnerFor(testPath, io);
process.stdout.write(`Running ${run.tool} on ${testPath}\n\n`);
const childEnv = { ...process.env };
delete childEnv.NODE_TEST_CONTEXT;
delete childEnv.NODE_OPTIONS;
// With --exit-zero the runner's stderr joins stdout, so the whole result is in one place.
const res = spawnSync(run.command, run.args, { cwd: run.cwd, stdio: ["inherit", "inherit", EXIT_ZERO ? 1 : "inherit"], env: childEnv });
exit(res.status == null ? 1 : res.status);
