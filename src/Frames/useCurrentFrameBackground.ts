import { useMemo } from "react";
import { useSelector } from "react-redux";
import State from "../stateInterface";
import { FrameBackground, frameBackground } from "./background";

// The current frame's background. The same object until one of its fields
// changes, so it can sit in effect and memo dependencies.
export function useCurrentFrameBackground(): FrameBackground {
  const url = useSelector((state: State) => state.frames.currentFrame.backgroundUrl);
  const color = useSelector((state: State) => state.frames.currentFrame.backgroundColor);
  const fit = useSelector((state: State) => state.frames.currentFrame.backgroundFit);
  const dim = useSelector((state: State) => state.frames.currentFrame.backgroundDim);
  return useMemo(
    () =>
      frameBackground({
        backgroundUrl: url,
        backgroundColor: color,
        backgroundFit: fit,
        backgroundDim: dim,
      }),
    [url, color, fit, dim],
  );
}
