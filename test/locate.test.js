import { test } from "node:test";
import assert from "node:assert/strict";
import { locateTest, isTestFile } from "../lib/locate.js";

function has(...paths) {
  const set = new Set(paths);
  return (p) => set.has(p);
}

test("isTestFile recognizes conventional test names", () => {
  assert.equal(isTestFile("foo.test.js"), true);
  assert.equal(isTestFile("foo.spec.ts"), true);
  assert.equal(isTestFile("test_foo.py"), true);
  assert.equal(isTestFile("foo_test.go"), true);
  assert.equal(isTestFile("src/__tests__/foo.js"), true);
  assert.equal(isTestFile("src/foo.js"), false);
});

test("finds a sibling test file", () => {
  const t = locateTest("/p/src/foo.js", has("/p/src/foo.test.js"));
  assert.equal(t, "/p/src/foo.test.js");
});

test("finds a __tests__ test file", () => {
  const t = locateTest("/p/src/foo.js", has("/p/src/__tests__/foo.test.js"));
  assert.equal(t, "/p/src/__tests__/foo.test.js");
});

test("maps src/ to test/ mirror", () => {
  const t = locateTest("/p/src/math.js", has("/p/test/math.test.js"));
  assert.equal(t, "/p/test/math.test.js");
});

test("finds a python test_ file", () => {
  const t = locateTest("/p/pkg/calc.py", has("/p/pkg/test_calc.py"));
  assert.equal(t, "/p/pkg/test_calc.py");
});

test("an edited test file returns itself", () => {
  const t = locateTest("/p/test/foo.test.js", has("/p/test/foo.test.js"));
  assert.equal(t, "/p/test/foo.test.js");
});

test("returns null when no related test exists", () => {
  assert.equal(locateTest("/p/src/foo.js", has("/p/src/foo.js")), null);
});

test("returns null for a non-source extension", () => {
  assert.equal(locateTest("/p/readme.md", () => true), null);
});

test("prefers the sibling over the mirror when both exist", () => {
  const t = locateTest("/p/src/foo.js", has("/p/src/foo.test.js", "/p/test/foo.test.js"));
  assert.equal(t, "/p/src/foo.test.js");
});
