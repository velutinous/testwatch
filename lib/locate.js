// Find the test file related to a source file (or recognize that the edited
// file IS a test). Pure — all fs access via the `exists` predicate.
//
//   locateTest(filePath, exists) -> testPath | null
//
// exists(path) -> boolean

import path from "node:path";

const JS_EXT = new Set([".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".mts", ".cts"]);

export function isTestFile(filePath) {
  const base = path.basename(filePath);
  if (/\.(test|spec)\.[a-z0-9]+$/i.test(base)) return true;
  if (/^test_.+\.py$/i.test(base)) return true;
  if (/_test\.(py|go)$/i.test(base)) return true;
  const parts = filePath.split("/");
  if (parts.some((p) => p === "__tests__")) return true;
  return false;
}

// Candidate test paths for a JS/TS source file, in priority order.
function jsCandidates(filePath) {
  const dir = path.dirname(filePath);
  const ext = path.extname(filePath);
  const stem = path.basename(filePath, ext);
  const out = [];
  for (const kind of ["test", "spec"]) {
    for (const e of [ext, ".js", ".ts", ".mjs"]) {
      out.push(path.join(dir, `${stem}.${kind}${e}`));
      out.push(path.join(dir, "__tests__", `${stem}.${kind}${e}`));
    }
  }
  // src/foo/bar.js -> test(s)/foo/bar.test.js
  const segs = filePath.split("/");
  const srcIdx = segs.lastIndexOf("src");
  if (srcIdx !== -1) {
    for (const testDir of ["test", "tests", "__tests__"]) {
      const mapped = [...segs];
      mapped[srcIdx] = testDir;
      const md = path.dirname(mapped.join("/"));
      for (const kind of ["test", "spec"]) {
        for (const e of [ext, ".js", ".ts", ".mjs"]) out.push(path.join(md, `${stem}.${kind}${e}`));
      }
    }
  }
  // top-level test/ and tests/ mirrors
  for (const testDir of ["test", "tests"]) {
    for (const kind of ["test", "spec"]) {
      for (const e of [ext, ".js", ".ts", ".mjs"]) out.push(path.join(testDir, `${stem}.${kind}${e}`));
    }
  }
  return out;
}

function pyCandidates(filePath) {
  const dir = path.dirname(filePath);
  const stem = path.basename(filePath, ".py");
  return [
    path.join(dir, `test_${stem}.py`),
    path.join(dir, `${stem}_test.py`),
    path.join("tests", `test_${stem}.py`),
    path.join("test", `test_${stem}.py`),
  ];
}

export function locateTest(filePath, exists) {
  if (!filePath) return null;
  if (isTestFile(filePath)) return exists(filePath) ? filePath : null;

  const ext = path.extname(filePath).toLowerCase();
  let candidates = [];
  if (JS_EXT.has(ext)) candidates = jsCandidates(filePath);
  else if (ext === ".py") candidates = pyCandidates(filePath);
  else return null;

  // Dedup preserving order.
  const seen = new Set();
  for (const c of candidates) {
    if (seen.has(c)) continue;
    seen.add(c);
    if (exists(c)) return c;
  }
  return null;
}

export { JS_EXT };
