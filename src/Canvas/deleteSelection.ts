import { useMemo } from "react";
import { useStore } from "react-redux";
import { removeSpritesByIds, removeSpritesByIdsFromAllFrames, SpriteId } from "../Frames/actions";
import { Frame } from "../Frames/reducers/frames";
import { selectionName } from "../Sidebars/components/properties/selectionTitle";
import State from "../stateInterface";
import { setDeleteNotice } from "./actions";

// The frames, with the current frame's live copy in its place.
function liveFrames(state: State): Frame[] {
  const { frames, currentFrame } = state.frames;
  return frames.map((f) => (f.id === currentFrame.id ? currentFrame : f));
}

const hasAny = (frame: Frame, ids: Set<string>) => frame.sprites.some((s) => ids.has(s.id.toString()));

// The numbers (from 1) of the frames that have any of the sprites.
export function framesWith(state: State, ids: SpriteId[]): number[] {
  const set = new Set(ids.map(String));
  return liveFrames(state).flatMap((f, i) => (hasAny(f, set) ? [i + 1] : []));
}

// Deleting the selection, from the current frame or from every frame, and
// the toast that follows with Undo. After a delete from this frame of
// something other frames still have, the toast offers to remove it from
// those too.
export function useDeleteSprites() {
  const store = useStore<State>();

  return useMemo(() => {
    const run = (ids: SpriteId[], everywhere: boolean) => {
      if (ids.length === 0) return;
      const state = store.getState();
      const { frames, currentFrame } = state.frames;
      const set = new Set(ids.map(String));
      const name = selectionName(currentFrame.sprites.filter((s) => set.has(s.id.toString())));
      const frameNo = frames.findIndex((f) => f.id === currentFrame.id) + 1;
      const containing = framesWith(state, ids);
      store.dispatch(everywhere ? removeSpritesByIdsFromAllFrames(ids) : removeSpritesByIds(ids));
      store.dispatch(
        setDeleteNotice({
          ids,
          name,
          everywhere,
          frameNo,
          frameCount: everywhere ? containing.length : 1,
          inOtherFrames: everywhere ? 0 : containing.filter((n) => n !== frameNo).length,
          steps: 1,
        }),
      );
    };

    return {
      deleteHere: (ids: SpriteId[]) => run(ids, false),
      deleteEverywhere: (ids: SpriteId[]) => run(ids, true),
    };
  }, [store]);
}
