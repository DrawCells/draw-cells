import assert from "node:assert/strict";
import { test } from "node:test";
import { classifySave, retryDelay } from "./autosave";

test("2xx is saved", () => {
  assert.equal(classifySave(200), "saved");
  assert.equal(classifySave(204), "saved");
});

test("401 means the session has ended", () => {
  assert.equal(classifySave(401), "signed_out");
});

test("network errors, timeouts, rate limits and server errors are retried", () => {
  for (const status of [null, 408, 429, 500, 502, 503, 504]) {
    assert.equal(classifySave(status), "retry", String(status));
  }
});

test("other client errors fail without retrying", () => {
  for (const status of [400, 403, 404, 409, 413]) {
    assert.equal(classifySave(status), "failed", String(status));
  }
});

test("retry delay doubles and is capped at a minute", () => {
  assert.equal(retryDelay(0), 2000);
  assert.equal(retryDelay(1), 4000);
  assert.equal(retryDelay(4), 32000);
  assert.equal(retryDelay(5), 60000);
  assert.equal(retryDelay(50), 60000);
  assert.equal(retryDelay(-1), 2000);
});
