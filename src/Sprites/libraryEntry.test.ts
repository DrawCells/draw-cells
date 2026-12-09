import assert from "node:assert/strict";
import { test } from "node:test";
import { libraryEntry } from "./libraryEntry";

test("a sprite without variants drags its base file and offers no choice", () => {
  assert.deepEqual(libraryEntry("sprites/beaker", []), { defaultKey: "sprites/beaker.svg", variants: [] });
  assert.deepEqual(libraryEntry("sprites/beaker.svg", undefined), { defaultKey: "sprites/beaker.svg", variants: [] });
});

test("a single variant is dragged directly, with nothing to choose", () => {
  assert.deepEqual(libraryEntry("sprites/tube", ["Blue"]), { defaultKey: "sprites/tube - Blue.svg", variants: [] });
});

test("several variants: the first is the default, and each has its own key", () => {
  const entry = libraryEntry("sprites/tube", ["Blue", "Pink", "Open"]);
  assert.equal(entry.defaultKey, "sprites/tube - Blue.svg");
  assert.deepEqual(entry.variants, [
    { label: "Blue", key: "sprites/tube - Blue.svg", isDefault: true },
    { label: "Pink", key: "sprites/tube - Pink.svg", isDefault: false },
    { label: "Open", key: "sprites/tube - Open.svg", isDefault: false },
  ]);
});

test("a sprite with no file has nothing to drag", () => {
  assert.equal(libraryEntry("", ["Blue", "Pink"]).defaultKey, "");
});
