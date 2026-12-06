// Turn a test run's raw output into a short, Claude-friendly summary.
// Pure — operates on strings only.
//
//   summarizeRun({ status, stdout, stderr, tool }) -> { passed, text }

const FAIL_LINE =
  /(^|\s)(not ok\b|✖|✗|×|FAIL\b|failing\b|AssertionError|Error:|Expected|Received|●|✕)/;

function tail(lines, n) {
  return lines.slice(Math.max(0, lines.length - n));
}

export function summarizeRun({ status, stdout = "", stderr = "", tool = "tests" }) {
  const passed = status === 0;
  if (passed) {
    // Try to echo a count line if the runner printed one (e.g. "# pass 34").
    const countLine =
      (stdout.match(/^# pass \d+/m) || [])[0] ||
      (stdout.match(/Tests:.*\d+ passed/m) || [])[0] ||
      (stdout.match(/\d+ passing/m) || [])[0] ||
      "";
    return { passed: true, text: `testwatch: ${tool} passed${countLine ? ` (${countLine.replace(/^#\s*/, "")})` : ""}.` };
  }

  // Failed — surface the most relevant lines, not the whole log.
  const combined = (stdout + "\n" + stderr).split("\n").map((l) => l.replace(/\s+$/, ""));
  const failing = combined.filter((l) => l && FAIL_LINE.test(l));
  const picked = (failing.length ? failing : combined.filter(Boolean));
  const snippet = tail(picked, 12).join("\n");
  return {
    passed: false,
    text:
      `testwatch: ${tool} FAILED after your edit. Relevant output:\n` +
      snippet +
      `\n\nFix the failure before continuing, or tell the user if the test itself is wrong.`,
  };
}
