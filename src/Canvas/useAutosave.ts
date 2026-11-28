import { RefObject, useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { presentationPreviewFrom } from "../helpers";
import {
  classifySave,
  retryDelay,
  SaveState,
  SIGNED_OUT_RETRY_MS,
} from "./autosave";

// Saves the presentation's frames two seconds after the last change, and makes
// sure a failed save is noticed and retried rather than lost:
// - one request at a time, so an older save can't land after a newer one;
// - a failure keeps the unsaved frames and retries (see autosave.ts for which
//   failures are retried and how);
// - when the session has ended, the header asks the user to sign in, and the
//   save goes through once they have (checked when the tab regains focus);
// - leaving the page with unsaved changes asks for confirmation;
// - leaving the editor (Home, another presentation) sends what is pending
//   instead of dropping it.

const DEBOUNCE_MS = 2000;

// The save state lives outside Redux: it isn't presentation data, and only the
// header reads it.
let saveState: SaveState = "idle";
const listeners = new Set<() => void>();

function setSaveState(next: SaveState) {
  if (next === saveState) return;
  saveState = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSaveState(): SaveState {
  return useSyncExternalStore(subscribe, () => saveState, () => "idle");
}

interface SaveJob {
  presentationId: string;
  frames: unknown;
  // The first frame's thumbnail, which the presentation preview is made from.
  firstThumbnail: string | undefined;
}

async function postSave(body: {
  presentationId: string;
  frames: unknown;
  previewImage?: string;
}): Promise<number | null> {
  try {
    const res = await fetch("/api/presentations/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.status;
  } catch {
    return null;
  }
}

export function useAutosave(
  presentationId: string,
  frames: { preview?: unknown }[],
  // False until the presentation has loaded, so the default empty state is
  // never saved over the real one.
  hasLoadedRef: RefObject<boolean>,
) {
  // The newest frames not yet saved. A later snapshot replaces an earlier
  // one: each holds the whole presentation.
  const pending = useRef<SaveJob | null>(null);
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempt = useRef(0);
  // The first-frame thumbnail whose presentation preview was last saved, so
  // the preview is only made and sent when frame 1 has changed.
  const savedPreviewOf = useRef<{ presentationId: string; thumbnail: string } | null>(null);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const flush = useCallback(async () => {
    clearTimer();
    if (inFlight.current || !pending.current) return;
    const job = pending.current;
    pending.current = null;
    inFlight.current = true;

    const thumbnail = job.firstThumbnail;
    const previewChanged =
      !!thumbnail &&
      (savedPreviewOf.current?.presentationId !== job.presentationId ||
        savedPreviewOf.current.thumbnail !== thumbnail);
    let previewImage: string | undefined;
    if (previewChanged) {
      try {
        previewImage = await presentationPreviewFrom(thumbnail);
      } catch {
        // Save the frames regardless; the preview goes with a later save.
      }
    }

    const outcome = classifySave(
      await postSave({
        presentationId: job.presentationId,
        frames: job.frames,
        previewImage,
      }),
    );
    inFlight.current = false;

    if (outcome === "saved") {
      attempt.current = 0;
      if (previewImage) {
        savedPreviewOf.current = {
          presentationId: job.presentationId,
          thumbnail: thumbnail!,
        };
      }
      if (!pending.current) {
        setSaveState("idle");
      } else if (!timer.current) {
        // Changes made while this request was out. Their debounce fired
        // while it was in flight and did nothing, so send them now.
        setSaveState("saving");
        void flush();
      }
      return;
    }

    // Keep the frames unless newer ones arrived in the meantime.
    const superseded = pending.current !== null;
    if (!superseded) pending.current = job;
    clearTimer();
    if (outcome === "signed_out") {
      setSaveState("signed_out");
      timer.current = setTimeout(flush, SIGNED_OUT_RETRY_MS);
    } else if (outcome === "retry") {
      setSaveState("retrying");
      timer.current = setTimeout(flush, retryDelay(attempt.current++));
    } else if (superseded) {
      // The rejected frames are already out of date; try the newer ones.
      setSaveState("saving");
      timer.current = setTimeout(flush, DEBOUNCE_MS);
    } else {
      setSaveState("failed");
    }
  }, []);

  // Queue a save after each change.
  useEffect(() => {
    if (!hasLoadedRef.current) return;
    pending.current = {
      presentationId,
      // Thumbnails stay out of the saved frames: they're rebuilt on load
      // (useMissingThumbnails) and used to make up nearly all of the size.
      // The first one becomes the presentation preview (see flush).
      frames: frames.map(({ preview, ...frame }) => frame),
      firstThumbnail:
        typeof frames[0]?.preview === "string" ? frames[0].preview : undefined,
    };
    // Signed out, the header keeps saying so until a save goes through,
    // rather than flickering to "saving" on every edit.
    if (saveState !== "signed_out") setSaveState("saving");
    clearTimer();
    timer.current = setTimeout(flush, DEBOUNCE_MS);
  }, [frames, presentationId, hasLoadedRef, flush]);

  // Leaving this presentation: send what is pending now instead of dropping
  // it with the debounce timer.
  useEffect(() => {
    setSaveState("idle");
    return () => {
      void flush();
    };
  }, [presentationId, flush]);

  // Back in the tab, possibly after signing in elsewhere: retry straight away.
  useEffect(() => {
    const retryNow = () => {
      if (document.visibilityState !== "visible") return;
      if (saveState === "signed_out" || saveState === "retrying") void flush();
    };
    window.addEventListener("focus", retryNow);
    document.addEventListener("visibilitychange", retryNow);
    return () => {
      window.removeEventListener("focus", retryNow);
      document.removeEventListener("visibilitychange", retryNow);
    };
  }, [flush]);

  // Closing or reloading the tab with unsaved changes asks first.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!pending.current && !inFlight.current) return;
      e.preventDefault();
      // Older browsers need returnValue set to show the prompt.
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
}
