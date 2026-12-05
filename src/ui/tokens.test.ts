import assert from "node:assert/strict";
import { test } from "node:test";
import { color, cssVar, tokensCss } from "./tokens";

test("tokensCss declares every token as a custom property", () => {
  const css = tokensCss();
  assert.match(css, /^:root \{\n/);
  assert.match(css, /\n  --brand: #1C3A2D;\n/);
  assert.match(css, /\n  --space-4: 16px;\n/);
  assert.match(css, /\n  --radius-full: 999px;\n/);
  assert.match(css, /\n  --shadow-toast: 0 12px 28px rgba\(23,34,29,0.30\);\n/);
  assert.match(css, /\n  --font-sans: var\(--font-inter\), /);
  assert.match(css, /\n  --font-display: var\(--font-nunito\), /);
  for (const name of Object.keys(color)) {
    assert.ok(css.includes(`--${name}: `), `missing --${name}`);
  }
});

test("cssVar wraps a token name", () => {
  assert.equal(cssVar("brand"), "var(--brand)");
  assert.equal(cssVar("radius-lg"), "var(--radius-lg)");
});
