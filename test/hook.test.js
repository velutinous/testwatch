import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const HOOK = path.join(here, "..", "hooks", "run.mjs");

function runHook(filePath, cwd) {
  const res = spawnSync("node", [HOOK], {
    input: JSON.stringify({ tool_input: { file_path: filePath } }),
    encoding: "utf8",
    cwd,
    env: { ...process.env, CLAUDE_PROJECT_DIR: cwd || process.cwd() },
  });
  return { status: res.status, stdout: res.stdout };
}

// Build a tiny node:test project; `addBody` is the body of add().
function project(addBody) {
  const dir = mkdtempSync(path.join(tmpdir(), "testwatch-"));
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "tw-fixture", type: "module" }));
  mkdirSync(path.join(dir, "src"));
  mkdirSync(path.join(dir, "test"));
  writeFileSync(path.join(dir, "src", "math.js"), `export function add(a, b) { ${addBody} }\n`);
  writeFileSync(
    path.join(dir, "test", "math.test.js"),
    `import { test } from "node:test";\nimport assert from "node:assert/strict";\nimport { add } from "../src/math.js";\ntest("adds", () => { assert.equal(add(1, 2), 3); });\n`,
  );
  return dir;
}

test("stays silent when the related test passes", () => {
  const dir = project("return a + b;");
  const r = runHook(path.join(dir, "src", "math.js"), dir);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
});

test("reports the failure when the related test fails", () => {
  const dir = project("return a - b;"); // wrong
  const r = runHook(path.join(dir, "src", "math.js"), dir);
  assert.equal(r.status, 0); // never blocks
  const out = JSON.parse(r.stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, "PostToolUse");
  assert.match(out.hookSpecificOutput.additionalContext, /FAILED/);
  assert.match(out.hookSpecificOutput.additionalContext, /math\.test\.js/);
});

test("stays silent when there is no related test", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "testwatch-"));
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ type: "module" }));
  mkdirSync(path.join(dir, "src"));
  writeFileSync(path.join(dir, "src", "lonely.js"), "export const x = 1;\n");
  const r = runHook(path.join(dir, "src", "lonely.js"), dir);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
});

test("malformed JSON on stdin exits 0", () => {
  const res = spawnSync("node", [HOOK], { input: "not json", encoding: "utf8" });
  assert.equal(res.status, 0);
  assert.equal(res.stdout, "");
});

test("respects enabled:false in .testwatch.json", () => {
  const dir = project("return a - b;"); // would fail, but disabled
  writeFileSync(path.join(dir, ".testwatch.json"), JSON.stringify({ enabled: false }));
  const r = runHook(path.join(dir, "src", "math.js"), dir);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
});
