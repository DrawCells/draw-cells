import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ALL_FLAGS_OFF, evaluateFlags, FlagRow, isFeatureFlag } from "./flags";

const row = (overrides: Partial<FlagRow> = {}): FlagRow => ({
  key: "ai_agent",
  enabled: false,
  admins: false,
  ...overrides,
});

describe("evaluateFlags", () => {
  it("is off when the flag has no row, even if granted or admin", () => {
    assert.equal(evaluateFlags([], ["ai_agent"], true).ai_agent, false);
  });

  it("is on for everyone when enabled", () => {
    assert.equal(evaluateFlags([row({ enabled: true })], [], false).ai_agent, true);
  });

  it("is on for admins only when admins is set", () => {
    const rows = [row({ admins: true })];
    assert.equal(evaluateFlags(rows, [], true).ai_agent, true);
    assert.equal(evaluateFlags(rows, [], false).ai_agent, false);
  });

  it("ignores admin status when admins is not set", () => {
    assert.equal(evaluateFlags([row()], [], true).ai_agent, false);
  });

  it("is on for a user it was granted to individually", () => {
    assert.equal(evaluateFlags([row()], ["ai_agent"], false).ai_agent, true);
    assert.equal(evaluateFlags([row()], ["something_else"], false).ai_agent, false);
  });

  it("ignores rows for unknown flags", () => {
    const flags = evaluateFlags([row({ key: "something_else", enabled: true })], [], true);
    assert.deepEqual(flags, ALL_FLAGS_OFF);
  });
});

describe("isFeatureFlag", () => {
  it("accepts known keys only", () => {
    assert.equal(isFeatureFlag("ai_agent"), true);
    assert.equal(isFeatureFlag("nope"), false);
  });
});
