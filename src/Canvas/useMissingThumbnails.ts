import { RefObject, useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { setFramePreview } from "../Frames/actions";
import { Frame } from "../Frames/reducers/frames";
import { CanvasSize, renderFrameThumbnail } from "../helpers";

// Frame thumbnails aren't saved with the presentation (they're derived from
// the frame and made up most of its size), so after a load every frame
// arrives without one. This renders them, one at a time, for the frames
// sidebar. The current frame's thumbnail is also kept up to date as it is
// edited, by the preview effect in AnimationCanvas.
export function useMissingThumbnails(
  presentationId: string,
  frames: Frame[],
  // Must be stable between renders (memoize it), or every render restarts
  // the queue.
  size: CanvasSize,
  // False until the presentation has loaded: the placeholder frame shown
  // before then can share an id with a real one.
  hasLoadedRef: RefObject<boolean>,
) {
  const dispatch = useDispatch();
  // Frames rendered or being rendered, so a re-render doesn't queue them again.
  const started = useRef(new Set<string | number>());
  const latest = useRef(frames);
  latest.current = frames;

  // A new presentation starts from scratch.
  useEffect(() => {
    started.current = new Set();
  }, [presentationId]);

  useEffect(() => {
    if (!hasLoadedRef.current) return;
    const todo = frames.filter(
      (f) => f.id != null && !f.preview && !started.current.has(f.id),
    );
    if (todo.length === 0) return;
    todo.forEach((f) => started.current.add(f.id!));

    let cancelled = false;
    (async () => {
      for (const { id } of todo) {
        if (cancelled) return;
        // Render the frame as it is now, not as it was when queued.
        const frame = latest.current.find((f) => f.id === id);
        if (!frame || frame.preview) continue;
        const dataUrl = await renderFrameThumbnail(
          frame.sprites,
          size,
          frame.backgroundUrl,
        );
        if (!cancelled) dispatch(setFramePreview(id!, dataUrl));
      }
    })();
    return () => {
      cancelled = true;
      // Whatever didn't finish is picked up by the next run.
      todo.forEach((f) => started.current.delete(f.id!));
    };
  }, [frames, size, hasLoadedRef, dispatch]);
}
