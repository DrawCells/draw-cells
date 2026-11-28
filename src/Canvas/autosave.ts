// Rules for the editor's autosave, kept free of React so they can be tested.
// The hook that uses them is useAutosave.

// What the header shows.
// - idle: everything is saved.
// - saving: a change is waiting for its debounce or is being sent.
// - retrying: a save failed for a reason that may pass (network, server
//   error); it is retried with backoff.
// - signed_out: the session has ended. Retried when the tab regains focus
//   (the user signs in again in another tab) and on a slow timer.
// - failed: the server rejected the save and retrying won't change that. The
//   next edit tries again.
export type SaveState = "idle" | "saving" | "retrying" | "signed_out" | "failed";

export type SaveOutcome = "saved" | "signed_out" | "retry" | "failed";

// `status` is the HTTP status, or null when the request never got a response.
export function classifySave(status: number | null): SaveOutcome {
  if (status === null) return "retry";
  if (status >= 200 && status < 300) return "saved";
  if (status === 401) return "signed_out";
  if (status === 408 || status === 429 || status >= 500) return "retry";
  // 400, 404 (not found or not the owner), 409 (the empty-overwrite guard),
  // 413 (too large): sending the same thing again gets the same answer.
  return "failed";
}

const RETRY_BASE_MS = 2000;
const RETRY_MAX_MS = 60_000;

// 2s, 4s, 8s … capped at a minute. `attempt` counts from 0.
export function retryDelay(attempt: number): number {
  return Math.min(RETRY_BASE_MS * 2 ** Math.max(0, attempt), RETRY_MAX_MS);
}

// How often a signed-out editor checks whether the session is back, in case
// the user signs in without leaving and refocusing this tab.
export const SIGNED_OUT_RETRY_MS = 15_000;
