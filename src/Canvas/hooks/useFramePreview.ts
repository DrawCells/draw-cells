import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setFramePreview } from "../../Frames/actions";
import { useCurrentFrameBackground } from "../../Frames/useCurrentFrameBackground";
import { renderFrameThumbnail } from "../../helpers";
import State from "../../stateInterface";

// Re-renders the current frame's thumbnail for the frames strip 200 ms after
// its last change. Paused while the presentation preview is open.
export function useFramePreview() {
  const dispatch = useDispatch();
  const sprites = useSelector((state: State) => state.frames.currentFrame.sprites);
  const currentFrameId = useSelector((state: State) => state.frames.currentFrame.id);
  const background = useCurrentFrameBackground();
  const canvasWidth = useSelector((state: State) => state.canvas.width);
  const canvasHeight = useSelector((state: State) => state.canvas.height);
  const isPreviewOpen = useSelector((state: State) => state.presentations.isModalOpen);

  useEffect(() => {
    if (isPreviewOpen) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      if (!currentFrameId) return;
      const dataUrl = await renderFrameThumbnail(
        sprites,
        { width: canvasWidth, height: canvasHeight },
        background,
      );
      if (!cancelled) dispatch(setFramePreview(currentFrameId, dataUrl));
    }, 200);

    return () => {
      clearTimeout(t);
      cancelled = true;
    };
  }, [
    sprites,
    currentFrameId,
    background,
    canvasWidth,
    canvasHeight,
    isPreviewOpen,
    dispatch,
  ]);
}
