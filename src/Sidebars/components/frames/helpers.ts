import { backgroundFields, frameBackground, withBackground } from "../../../Frames/background";
import { Frame, getFrameLabel } from "../../../Frames/reducers/frames";

// A frame's name, when it has one of its own rather than "Frame N".
export function customName(frame: Frame, index: number): string | null {
  const label = getFrameLabel(frame, index);
  return label === `Frame ${index + 1}` ? null : label;
}

// "Frame 2 of 4 · Seed plate", or "Frame 2 of 4" for an unnamed frame.
export function frameCaption(frame: Frame, index: number, total: number): string {
  const name = customName(frame, index);
  return `Frame ${index + 1} of ${total}${name ? ` · ${name}` : ""}`;
}

// A transition's length as the strip shows it: "1.0 s".
export function formatSeconds(seconds: number): string {
  return `${seconds.toFixed(1)} s`;
}

// A new frame to add after `frame`, with the same layout. Its sprites keep
// their ids, so they animate from one frame into the other. The reducer
// assigns the frame's id and clears its title. The background comes along.
export const duplicateOf = (frame: Frame): Frame =>
  withBackground<Frame>(
    { id: "", title: "", sprites: structuredClone(frame.sprites) },
    backgroundFields(frameBackground(frame)),
  );

export const blankFrame = (): Frame => ({ id: "", title: "", sprites: [] });
