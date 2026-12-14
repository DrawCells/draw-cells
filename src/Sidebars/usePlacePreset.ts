import { useDispatch, useStore } from "react-redux";
import { addSpriteAndGetId } from "../Ai/dispatch";
import { editTextOnCanvas } from "../Canvas/actions";
import { setCurrentSprite } from "../Frames/actions";
import State from "../stateInterface";
import { PresetId, presetSprite } from "./presets";

type Point = { x: number; y: number };

// Adds a Text or Arrows preset to the current frame and selects it: where it
// was dropped, or in the middle of the slide when it was clicked. A new text
// box opens its editor, ready to type over.
export function usePlacePreset() {
  const dispatch = useDispatch();
  const store = useStore<State>();

  return (id: PresetId, at?: Point) => {
    const { width, height } = store.getState().canvas;
    const sprite = presetSprite(id, at ?? { x: width / 2, y: height / 2 });
    const spriteId = addSpriteAndGetId(store, sprite);
    if (spriteId === null) return;
    dispatch(setCurrentSprite(spriteId));
    if (sprite.kind === "text") dispatch(editTextOnCanvas(spriteId));
  };
}
