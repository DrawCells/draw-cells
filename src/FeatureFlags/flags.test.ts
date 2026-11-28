import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateFlags, FlagRow } from "./flags";

const row = (overrides: Partial<FlagRow> = {}): FlagRow => ({
  key: "ai_agent",
  enabled: false,
  admins: false,
  allowed_emails: [],
  ...overrides,
});

describe("evaluateFlags", () => {
  it("is off when the flag has no row", () => {
    assert.equal(evaluateFlags([], "a@x.com", true).ai_agent, false);
  });

  it("is on for everyone, signed out included, when enabled", () => {
    const rows = [row({ enabled: true })];
    assert.equal(evaluateFlags(rows, "a@x.com", false).ai_agent, true);
    assert.equal(evaluateFlags(rows, null, false).ai_agent, true);
  });

  it("is on for admins only when admins is set", () => {
    const rows = [row({ admins: true })];
    assert.equal(evaluateFlags(rows, "admin@x.com", true).ai_agent, true);
    assert.equal(evaluateFlags(rows, "user@x.com", false).ai_agent, false);
    assert.equal(evaluateFlags(rows, null, false).ai_agent, false);
  });

  it("ignores admin status when admins is not set", () => {
    assert.equal(evaluateFlags([row()], "admin@x.com", true).ai_agent, false);
  });

  it("matches allow-listed emails case- and whitespace-insensitively", () => {
    const rows = [row({ allowed_emails: [" Beta@X.com "] })];
    assert.equal(evaluateFlags(rows, "beta@x.com", false).ai_agent, true);
    assert.equal(evaluateFlags(rows, "BETA@x.com", false).ai_agent, true);
    assert.equal(evaluateFlags(rows, "other@x.com", false).ai_agent, false);
  });

  it("ignores rows for unknown flags", () => {
    const flags = evaluateFlags([row({ key: "something_else", enabled: true })], "a@x.com", true);
    assert.deepEqual(flags, { ai_agent: false });
  });
});
