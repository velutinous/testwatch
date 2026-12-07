# testwatch

A Claude Code **hook** that runs a file's **related test the moment Claude edits it** — and reports a failure straight back, so Claude fixes a break in the same breath instead of discovering it later.

```
Claude edits src/math.js  →  node --test test/math.test.js  →  "FAILED: add(1,2) expected 3, got -1"
```

It runs **only the one related test**, and **only when one exists**, so it's fast and quiet — not a full suite on every keystroke.

## Install

```
/plugin marketplace add velutinous/claude-plugins
/plugin install testwatch@velutinous
```

The first line adds [one marketplace](https://github.com/velutinous/claude-plugins) that holds all of my Claude Code plugins; you only need it once.

Active immediately in every session.

## How it works

After each `Write`/`Edit`, testwatch:

1. **Finds the related test** for the edited file — a sibling (`foo.test.js`), an `__tests__/` entry, a `test/`–`src/` mirror, or a Python `test_foo.py`. If you edited a test file, it runs that. No match → it does nothing.
2. **Picks the runner** from your project: **Vitest**, **Jest**, or **Mocha** if they're in `package.json`, otherwise Node's built-in **`node --test`**; **pytest** for Python when configured.
3. **Runs just that test file** and, if it fails, hands Claude a short summary of the failing assertions (not the whole log). On success it stays silent.

It **never blocks** your work: a missing runner, a crash, or a timeout just exits quietly.

## Configure

Optional `.testwatch.json` at the project root:

```json
{
  "enabled": true,
  "timeoutMs": 60000,
  "ignore": ["src/generated/**", "*.min.js"]
}
```

## The `/testwatch:test` command and CLI

```
/testwatch:test src/math.js       # run that file's related test now
```

A plugin's command carries the plugin's name as a prefix; typing `/test` finds it in the menu.

From a shell, with nothing to install:

```
npx -y github:velutinous/testwatch src/math.js             # run that file's related test
npx -y github:velutinous/testwatch --which src/math.js     # just print the test it would run
```

## What it is not

Not a test framework and not a full-suite runner — it runs the single file-level test that maps to what you just changed. For the whole suite, run your own `npm test`. It won't invent a test that doesn't exist; pair it with a TDD workflow where tests already live beside the code.

## Development

```
node --test
```

Zero runtime dependencies. The test locator, runner detection, and output summarizer (`lib/`) are pure and fully unit-tested; the hook is tested end to end against a real passing and failing project (25 tests).

## License

MIT
