import { test } from "node:test";
import assert from "node:assert/strict";
import { runnerFor } from "../lib/runner.js";

function io(files) {
  const map = new Map(Object.entries(files));
  return { exists: (p) => map.has(p), readText: (p) => (map.has(p) ? map.get(p) : null) };
}

test("defaults to the Node test runner for a JS project", () => {
  const r = runnerFor("/p/test/a.test.js", io({ "/p/package.json": "{}" }));
  assert.equal(r.tool, "node --test");
  assert.deepEqual(r.args, ["--test", "/p/test/a.test.js"]);
  assert.equal(r.cwd, "/p");
});

test("uses vitest when it is a dependency", () => {
  const r = runnerFor("/p/test/a.test.js", io({ "/p/package.json": JSON.stringify({ devDependencies: { vitest: "^1" } }) }));
  assert.equal(r.tool, "vitest");
  assert.deepEqual(r.args, ["--no-install", "vitest", "run", "/p/test/a.test.js"]);
});

test("uses jest when it is a dependency", () => {
  const r = runnerFor("/p/test/a.test.js", io({ "/p/package.json": JSON.stringify({ devDependencies: { jest: "^29" } }) }));
  assert.equal(r.tool, "jest");
});

test("uses mocha when it is a dependency", () => {
  const r = runnerFor("/p/test/a.test.js", io({ "/p/package.json": JSON.stringify({ devDependencies: { mocha: "^10" } }) }));
  assert.equal(r.tool, "mocha");
});

test("python: pytest via pytest.ini", () => {
  const r = runnerFor("/p/tests/test_a.py", io({ "/p/pytest.ini": "[pytest]\n" }));
  assert.equal(r.tool, "pytest");
  assert.deepEqual(r.args, ["-m", "pytest", "/p/tests/test_a.py", "-q"]);
});

test("python: pytest via [tool.pytest] in pyproject.toml", () => {
  const r = runnerFor("/p/tests/test_a.py", io({ "/p/pyproject.toml": "[tool.pytest.ini_options]\n" }));
  assert.equal(r.tool, "pytest");
});

test("python: no pytest config returns null", () => {
  assert.equal(runnerFor("/p/tests/test_a.py", io({ "/p/pyproject.toml": "[build-system]\n" })), null);
});

test("JS with no package.json still tries the Node runner", () => {
  const r = runnerFor("/p/test/a.test.js", io({}));
  assert.equal(r.tool, "node --test");
});
