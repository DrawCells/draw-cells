import { useSelector } from "react-redux";
import State from "../../../stateInterface";
import { frameCaption } from "./helpers";

// The frames in order, with the current frame's live copy in its place, the
// current frame's position, and its caption ("Frame 2 of 4 · Seed plate").
export function useFrames() {
  const frames = useSelector((state: State) => state.frames.frames);
  const currentFrame = useSelector((state: State) => state.frames.currentFrame);
  const list = frames.map((f) => (f.id === currentFrame.id ? currentFrame : f));
  const index = Math.max(0, frames.findIndex((f) => f.id === currentFrame.id));
  return {
    frames: list,
    currentFrame,
    index,
    caption: frameCaption(currentFrame, index, frames.length),
  };
}
