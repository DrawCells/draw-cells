import assert from "node:assert/strict";
import { test } from "node:test";
import { openLeftPanel, setAiBusy, setPanelsOpen, toggleLeftPanel, toggleRightPanel } from "./actions";
import { ARROW_PRESETS, presetSprite, TEXT_PRESETS } from "./presets";
import { sidebars } from "./reducers/sidebars";

const initial = sidebars(undefined, { type: "@@INIT" } as any);

test("a rail icon opens its tab, and closes the panel when its tab is open", () => {
  const text = sidebars(initial, toggleLeftPanel("text"));
  assert.equal(text.isSpritesOpen, true);
  assert.equal(text.leftPanelTab, "text");
  const layers = sidebars(text, toggleLeftPanel("layers"));
  assert.equal(layers.isSpritesOpen, true);
  assert.equal(layers.leftPanelTab, "layers");
  const closed = sidebars(layers, toggleLeftPanel("layers"));
  assert.equal(closed.isSpritesOpen, false);
  // Opening on a tab (a shortcut, a link) never closes it.
  assert.equal(sidebars(layers, openLeftPanel("layers")).isSpritesOpen, true);
});

test("the right rail toggles the same way", () => {
  const props = sidebars(initial, toggleRightPanel("properties"));
  assert.equal(props.isPropertiesOpen, true);
  const chat = sidebars(props, toggleRightPanel("assistant"));
  assert.equal(chat.isPropertiesOpen, true);
  assert.equal(chat.rightPanelTab, "assistant");
  assert.equal(sidebars(chat, toggleRightPanel("assistant")).isPropertiesOpen, false);
});

test("focus mode closes every panel, and opens them again on their tabs", () => {
  const open = sidebars(sidebars(sidebars(initial, toggleLeftPanel("layers")), toggleRightPanel("assistant")), setPanelsOpen(true));
  const focused = sidebars(open, setPanelsOpen(false));
  assert.equal(focused.isSpritesOpen, false);
  assert.equal(focused.isPropertiesOpen, false);
  assert.equal(focused.isFramesOpen, false);
  const back = sidebars(focused, setPanelsOpen(true));
  assert.equal(back.isSpritesOpen && back.isPropertiesOpen && back.isFramesOpen, true);
  assert.equal(back.leftPanelTab, "layers");
  assert.equal(back.rightPanelTab, "assistant");
  // Mid AI turn the right panel keeps the chat's stop button in view.
  assert.equal(sidebars(sidebars(open, setAiBusy(true)), setPanelsOpen(false)).isPropertiesOpen, true);
});

test("a preset lands centred where it's placed", () => {
  for (const { id } of [...TEXT_PRESETS, ...ARROW_PRESETS]) {
    const s = presetSprite(id, { x: 300, y: 200 });
    assert.deepEqual(s.position, { x: 300, y: 200 });
    // The elbow climbs, or it would be a straight line.
    if (id !== "arrow-elbow") assert.equal(s.rotation, 0);
  }
});

test("text presets carry their type style", () => {
  const title = presetSprite("title", { x: 0, y: 0 });
  assert.equal(title.kind, "text");
  if (title.kind !== "text") return;
  assert.equal(title.fontFamily, "Nunito");
  assert.equal(title.fontSize, 22);
  assert.equal(title.fontStyle, "bold");
  assert.ok(title.height >= title.fontSize);
});
