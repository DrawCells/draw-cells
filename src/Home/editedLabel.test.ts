import assert from "node:assert/strict";
import { test } from "node:test";
import { editedLabel } from "./editedLabel";

// Local-time dates, so the tests hold in any timezone.
const now = new Date(2026, 11, 5, 15, 0);
const at = (...args: [number, number, number, number?, number?]) =>
  new Date(args[0], args[1], args[2], args[3] ?? 0, args[4] ?? 0);

test("recent edits read as minutes or hours", () => {
  assert.equal(editedLabel(at(2026, 11, 5, 14, 59), now), "Edited 1 minute ago");
  assert.equal(editedLabel(new Date(now.getTime() - 20 * 1000), now), "Edited just now");
  assert.equal(editedLabel(at(2026, 11, 5, 14, 15), now), "Edited 45 minutes ago");
  assert.equal(editedLabel(at(2026, 11, 5, 12, 0), now), "Edited 3 hours ago");
  assert.equal(editedLabel(at(2026, 11, 4, 16, 0), now), "Edited 23 hours ago");
});

test("older edits count calendar days, then show the date", () => {
  assert.equal(editedLabel(at(2026, 11, 4, 9, 0), now), "Edited yesterday");
  assert.equal(editedLabel(at(2026, 11, 1, 18, 0), now), "Edited 4 days ago");
  assert.equal(editedLabel(at(2026, 10, 12, 10, 0), now), "Edited 12 Nov");
  assert.equal(editedLabel(at(2025, 10, 12, 10, 0), now), "Edited 12 Nov 2025");
});

test("a future time reads as just now; a bad date as nothing", () => {
  assert.equal(editedLabel(at(2026, 11, 5, 15, 5), now), "Edited just now");
  assert.equal(editedLabel("not a date", now), "");
  assert.equal(editedLabel("2026-11-28T10:00:00Z", now).startsWith("Edited "), true);
});
