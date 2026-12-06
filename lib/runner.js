// Decide how to run a single test file, based on the project's config.
// Pure — fs access via io.{exists,readText}. Returns a ready-to-spawn command
// with "$FILE" already replaced by the test path, or null.
//
//   runnerFor(testPath, io) -> { tool, command, args, cwd } | null

import path from "node:path";

function parseJson(t) {
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
}

function findUp(startDir, visit) {
  let dir = path.resolve(startDir);
  for (;;) {
    const hit = visit(dir);
    if (hit) return hit;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function hasDep(pkg, name) {
  for (const f of ["dependencies", "devDependencies", "optionalDependencies"]) {
    if (pkg[f] && Object.prototype.hasOwnProperty.call(pkg[f], name)) return true;
  }
  return false;
}

function withFile(result, abs) {
  if (!result) return null;
  return {
    tool: result.tool,
    command: result.command,
    args: result.args.map((a) => (a === "$FILE" ? abs : a)),
    cwd: result.cwd,
  };
}

export function runnerFor(testPath, io) {
  const abs = path.resolve(testPath);
  const ext = path.extname(abs).toLowerCase();
  const start = path.dirname(abs);

  if (ext === ".py") {
    const found = findUp(start, (dir) => {
      const py = path.join(dir, "pyproject.toml");
      if (
        io.exists(path.join(dir, "pytest.ini")) ||
        io.exists(path.join(dir, "conftest.py")) ||
        io.exists(path.join(dir, "tox.ini")) ||
        (io.exists(py) && /\[tool\.pytest/.test(io.readText(py) || ""))
      ) {
        return { tool: "pytest", command: "python", args: ["-m", "pytest", "$FILE", "-q"], cwd: dir };
      }
      return null;
    });
    return withFile(found, abs);
  }

  // JS/TS: find the nearest package.json and choose a runner from it.
  const found = findUp(start, (dir) => {
    const pkgPath = path.join(dir, "package.json");
    if (!io.exists(pkgPath)) return null;
    const pkg = parseJson(io.readText(pkgPath) || "") || {};
    if (hasDep(pkg, "vitest")) {
      return { tool: "vitest", command: "npx", args: ["--no-install", "vitest", "run", "$FILE"], cwd: dir };
    }
    if (hasDep(pkg, "jest")) {
      return { tool: "jest", command: "npx", args: ["--no-install", "jest", "$FILE"], cwd: dir };
    }
    if (hasDep(pkg, "mocha")) {
      return { tool: "mocha", command: "npx", args: ["--no-install", "mocha", "$FILE"], cwd: dir };
    }
    // Default to the Node built-in test runner.
    return { tool: "node --test", command: "node", args: ["--test", "$FILE"], cwd: dir };
  });

  if (found) return withFile(found, abs);
  // No package.json anywhere: still try the Node runner for a bare test file.
  return withFile({ tool: "node --test", command: "node", args: ["--test", "$FILE"], cwd: start }, abs);
}
