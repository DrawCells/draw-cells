"use client";

import { useDispatch, useSelector, useStore } from "react-redux";
import { updateSprites, updateSpritesByIds } from "../../../Frames/actions";
import { Sprite } from "../../../Frames/reducers/frames";
import State from "../../../stateInterface";

// The selected sprites and the two ways the panel edits them. The panel shows
// the first sprite's values; edits go to every selected sprite.
export function useSelection() {
  const dispatch = useDispatch();
  const store = useStore<State>();
  // Selected as the array itself (not derived ids) so the reference is stable
  // and unrelated store changes don't re-render the panel.
  const sprites = useSelector((state: State) => state.frames.currentSprites);

  // The same fields on every selected sprite: one undo step.
  const update = (fields: Record<string, any>) =>
    dispatch(updateSpritesByIds({ ids: sprites.map((s) => s.id), fields }));

  // Fields worked out per sprite (e.g. a width that keeps each one's own aspect
  // ratio), still as one undo step. Reads the sprites from the store when it
  // runs, so it is safe to call after an await: sprites deleted meanwhile are
  // skipped rather than recreated in an empty undo entry.
  const patchEach = (fieldsFor: (sprite: Sprite) => Record<string, any> | null) => {
    const ids = new Set(sprites.map((s) => s.id.toString()));
    const patches = store
      .getState()
      .frames.currentFrame.sprites.filter((s) => ids.has(s.id.toString()))
      .map((s) => ({ id: s.id, fields: fieldsFor(s) }))
      .filter((p): p is { id: Sprite["id"]; fields: Record<string, any> } => !!p.fields);
    if (patches.length > 0) dispatch(updateSprites(patches));
  };

  return { sprites, first: sprites[0] ?? null, update, patchEach };
}

export type Selection = ReturnType<typeof useSelection>;
