import assert from "node:assert/strict";
import { test } from "node:test";
import {
  baseCandidates,
  CatalogueSprite,
  isStorageKey,
  matchCatalogue,
  variantStorageKey,
} from "./catalogue";

const tube: CatalogueSprite = {
  name: "Tube",
  baseImageUrl: "sprites/Lab/Tube",
  variants: ["Closed", "Open"],
};
const neuron: CatalogueSprite = { name: "Neuron", baseImageUrl: "sprites/Brain/Neuron", variants: [] };

test("baseCandidates tries the whole key, then each ' - ' split from the right", () => {
  assert.deepEqual(baseCandidates("sprites/Lab/Foo - 2D - light blue.svg"), [
    "sprites/Lab/Foo - 2D - light blue",
    "sprites/Lab/Foo - 2D",
    "sprites/Lab/Foo",
  ]);
  assert.deepEqual(baseCandidates("sprites/Brain/Neuron.svg"), ["sprites/Brain/Neuron"]);
});

test("matchCatalogue finds the variant a key points at", () => {
  assert.deepEqual(matchCatalogue("sprites/Lab/Tube - Open.svg", [tube]), {
    sprite: tube,
    variant: "Open",
  });
  assert.deepEqual(matchCatalogue("sprites/Brain/Neuron.svg", [neuron]), {
    sprite: neuron,
    variant: null,
  });
});

test("matchCatalogue settles a base name that itself contains ' - '", () => {
  const dashed: CatalogueSprite = {
    name: "Foo - 2D",
    baseImageUrl: "sprites/Lab/Foo - 2D",
    variants: ["red"],
  };
  // A different sprite whose base is a prefix of the first one's.
  const foo: CatalogueSprite = { name: "Foo", baseImageUrl: "sprites/Lab/Foo", variants: ["blue"] };
  assert.deepEqual(matchCatalogue("sprites/Lab/Foo - 2D - red.svg", [foo, dashed]), {
    sprite: dashed,
    variant: "red",
  });
});

test("matchCatalogue rejects keys the row couldn't have produced", () => {
  assert.equal(matchCatalogue("sprites/Lab/Tube - Shattered.svg", [tube]), null);
  // The plain file of a sprite that only exists as variants.
  assert.equal(matchCatalogue("sprites/Lab/Tube.svg", [tube]), null);
  assert.equal(matchCatalogue("uploads/photo.png", [tube, neuron]), null);
});

test("variantStorageKey rebuilds the file a variant lives in", () => {
  assert.equal(variantStorageKey("sprites/Lab/Tube", "Open"), "sprites/Lab/Tube - Open.svg");
  assert.equal(variantStorageKey("sprites/Brain/Neuron.svg", null), "sprites/Brain/Neuron.svg");
});

test("isStorageKey leaves out URLs and local assets", () => {
  assert.equal(isStorageKey("sprites/Lab/Tube - Open.svg"), true);
  assert.equal(isStorageKey("https://cdn.test/x.svg"), false);
  assert.equal(isStorageKey("data:image/png;base64,AAAA"), false);
  assert.equal(isStorageKey("/assets/cells/x.svg"), false);
  assert.equal(isStorageKey(undefined), false);
});
