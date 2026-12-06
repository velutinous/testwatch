import { test } from "node:test";
import assert from "node:assert/strict";
import { summarizeRun } from "../lib/report.js";

test("a passing run is summarized as passed", () => {
  const r = summarizeRun({ status: 0, stdout: "# tests 3\n# pass 3\n", tool: "node --test" });
  assert.equal(r.passed, true);
  assert.match(r.text, /passed/);
  assert.match(r.text, /pass 3/);
});

test("a failing run surfaces the relevant failure lines", () => {
  const stdout = "ok 1 - a\nnot ok 2 - b\n  AssertionError: 1 !== 2\n# fail 1\n";
  const r = summarizeRun({ status: 1, stdout, tool: "node --test" });
  assert.equal(r.passed, false);
  assert.match(r.text, /FAILED/);
  assert.match(r.text, /not ok 2/);
  assert.match(r.text, /AssertionError/);
});

test("a failing run with no obvious markers still returns a tail", () => {
  const r = summarizeRun({ status: 1, stdout: "line a\nline b\nline c\n", tool: "jest" });
  assert.equal(r.passed, false);
  assert.match(r.text, /line c/);
});
