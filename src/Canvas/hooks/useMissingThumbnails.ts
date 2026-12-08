import { RefObject, useCallback, useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { setFramePreview } from "../../Frames/actions";
import { frameBackground } from "../../Frames/background";
import { Frame } from "../../Frames/reducers/frames";
import { CanvasSize, renderFrameThumbnail } from "../../helpers";

type FrameId = string | number;

// Frame thumbnails aren't saved with the presentation (they're derived from
// the frame and made up most of its size), so after a load every frame
// arrives without one. This renders them, one at a time, for the frames
// sidebar. The current frame's thumbnail is also kept up to date as it is
// edited, by the preview effect in AnimationCanvas.
//
// Frames are queued and drained by a single loop that outlives re-renders:
// each thumbnail it stores changes the frames list, and restarting on that
// would throw away work. Only leaving the presentation stops it.
export function useMissingThumbnails(
  presentationId: string,
  frames: Frame[],
  size: CanvasSize,
  // False until the presentation has loaded: the placeholder frame shown
  // before then can share an id with a real one.
  hasLoadedRef: RefObject<boolean>,
) {
  const dispatch = useDispatch();

  // The loop reads these between renders, so it always works from the
  // frames and size as they are now, not as they were when it started.
  const latest = useRef({ frames, size });
  latest.current = { frames, size };

  // Ids waiting for a thumbnail or being rendered.
  const queue = useRef(new Set<FrameId>());
  const running = useRef(false);
  // Bumped when leaving a presentation; a loop from an older one stops.
  const generation = useRef(0);

  const findFrame = (id: FrameId) =>
    latest.current.frames.find((f) => f.id === id);

  const drain = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    const gen = generation.current;
    try {
      while (gen === generation.current) {
        const next = queue.current.values().next();
        if (next.done) break;
        const id = next.value;

        const frame = findFrame(id);
        if (!frame || frame.preview) {
          queue.current.delete(id);
          continue;
        }
        const dataUrl = await renderFrameThumbnail(
          frame.sprites,
          latest.current.size,
          frameBackground(frame),
        );
        if (gen !== generation.current) break;
        queue.current.delete(id);
        // The editor may have rendered a fresher one (this frame is the
        // current one and was edited) while this one was rendering.
        const now = findFrame(id);
        if (now && !now.preview) dispatch(setFramePreview(id, dataUrl));
      }
    } finally {
      running.current = false;
    }
    // Stopped for an older presentation while the new one queued frames.
    if (gen !== generation.current && queue.current.size > 0) void drain();
  }, [dispatch]);

  // Queue frames that arrive without a thumbnail.
  useEffect(() => {
    if (!hasLoadedRef.current) return;
    for (const f of frames) {
      if (f.id != null && !f.preview) queue.current.add(f.id);
    }
    if (queue.current.size > 0) void drain();
  }, [frames, hasLoadedRef, drain]);

  // Leaving the presentation (or the editor) drops its queue and stops the
  // loop after the frame it is on.
  useEffect(() => {
    return () => {
      generation.current++;
      queue.current = new Set();
    };
  }, [presentationId]);
}
