import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts", "testwatch.mjs");

function run(args, cwd) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", cwd, env });
}

// A source file whose related node:test test fails.
function failingProject() {
  const dir = mkdtempSync(path.join(tmpdir(), "testwatch-exit-"));
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "app", type: "module", scripts: { test: "node --test" } }));
  mkdirSync(path.join(dir, "src"));
  mkdirSync(path.join(dir, "test"));
  writeFileSync(path.join(dir, "src", "math.js"), "export const add = (a, b) => a - b;\n");
  writeFileSync(
    path.join(dir, "test", "math.test.js"),
    'import { test } from "node:test";\nimport assert from "node:assert/strict";\nimport { add } from "../src/math.js";\ntest("adds", () => assert.equal(add(1, 2), 3));\n',
  );
  return dir;
}

test("a failing related test exits non-zero, for scripts and CI", () => {
  const dir = failingProject();
  const r = run([path.join("src", "math.js")], dir);
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /Running .* on .*math\.test\.js/);
});

test("--exit-zero shows the same failure and exits 0, for the slash command", () => {
  const dir = failingProject();
  const r = run(["--exit-zero", path.join("src", "math.js")], dir);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Running .* on .*math\.test\.js/);
  assert.match(r.stdout, /not ok|✖|fail/i);
});

test("--exit-zero reports a missing file on stdout", () => {
  const dir = failingProject();
  const r = run(["--exit-zero", "src/nope.js"], dir);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /file not found/);
});
