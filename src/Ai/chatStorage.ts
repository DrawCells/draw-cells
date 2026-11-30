import type { MessageParam, ToolResultBlock } from "./conversation";
import type { SubmitPlanInput } from "./tools";

// Keeps each presentation's AI conversation in the browser (IndexedDB), so a
// reload or a trip back to the home page doesn't lose it. It stays on this
// device: nothing here reaches the server.
//
// The hook saves only at points where the conversation is consistent: when a
// phase has finished, and just before a build starts (see useAiChat). So what
// comes back can always be continued: every tool_use already has its result,
// apart from a pending plan's, which the user answers by approving or replying.

// Mirrors useAiChat's own types. Declared here rather than imported so this
// module stays free of React and can be tested on its own.
export interface StoredEntry {
  id: string;
  role: "user" | "assistant" | "tool" | "error" | "plan";
  text: string;
  plan?: { summary: string; steps: string[]; status: "pending" | "approved" | "revised" };
}

export interface StoredPendingPlan {
  entryId: string;
  toolUseId: string;
  plan: SubmitPlanInput;
}

export interface ChatSnapshot {
  v: 1;
  transcript: StoredEntry[];
  planner: MessageParam[];
  owed: ToolResultBlock[];
  requests: string[];
  pending: StoredPendingPlan | null;
  savedAt: number;
}

// Conversations nobody has opened in this long are dropped, so storage doesn't
// grow with every presentation ever touched in this browser.
export const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

// ── Pure helpers ────────────────────────────────────────────────────────────

const isObject = (v: unknown): v is Record<string, any> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// Checks a stored record before the hook trusts it. Storage outlives code
// versions and can be edited by hand, and a malformed history would make every
// request of the restored conversation fail. Returns null to start fresh.
export function parseSnapshot(raw: unknown): ChatSnapshot | null {
  if (!isObject(raw) || raw.v !== 1) return null;
  const { transcript, planner, owed, requests, pending, savedAt } = raw;
  if (
    !Array.isArray(transcript) ||
    !Array.isArray(planner) ||
    !Array.isArray(owed) ||
    !Array.isArray(requests) ||
    typeof savedAt !== "number"
  ) {
    return null;
  }
  if (
    !transcript.every(
      (e) => isObject(e) && typeof e.id === "string" && typeof e.text === "string",
    )
  ) {
    return null;
  }
  // The chat route only accepts a history that opens with a user turn and
  // holds nothing but user and assistant turns.
  if (planner.length > 0 && planner[0]?.role !== "user") return null;
  if (!planner.every((m) => isObject(m) && (m.role === "user" || m.role === "assistant"))) {
    return null;
  }
  if (
    pending !== null &&
    !(
      isObject(pending) &&
      typeof pending.entryId === "string" &&
      typeof pending.toolUseId === "string" &&
      isObject(pending.plan)
    )
  ) {
    return null;
  }
  return raw as ChatSnapshot;
}

// The highest "e<n>" entry id in a transcript, so ids made after a restore
// don't collide with restored ones (React keys, plan status updates).
export function highestEntrySeq(transcript: StoredEntry[]): number {
  return transcript.reduce((max, e) => {
    const n = /^e(\d+)$/.exec(e.id);
    return n ? Math.max(max, Number(n[1])) : max;
  }, 0);
}

export const isExpired = (snapshot: { savedAt: number }, now = Date.now()) =>
  now - snapshot.savedAt > RETENTION_MS;

// ── IndexedDB ───────────────────────────────────────────────────────────────
//
// Every call resolves (with null on failure) rather than rejecting: private
// windows, blocked storage or a full disk mean the chat simply isn't kept,
// never that it stops working.

const DB_NAME = "scillustrate-ai-chat";
const STORE = "conversations";

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, 1);
    } catch {
      resolve(null);
      return;
    }
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
}

const db = () => (dbPromise ??= openDb());

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  const database = await db();
  if (!database) return null;
  return new Promise((resolve) => {
    try {
      const req = run(database.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadChat(presentationId: string): Promise<ChatSnapshot | null> {
  const snapshot = parseSnapshot(await withStore("readonly", (s) => s.get(presentationId)));
  if (snapshot && isExpired(snapshot)) {
    void deleteChat(presentationId);
    return null;
  }
  return snapshot;
}

export async function saveChat(presentationId: string, snapshot: ChatSnapshot): Promise<void> {
  await withStore("readwrite", (s) => s.put(snapshot, presentationId));
}

export async function deleteChat(presentationId: string): Promise<void> {
  await withStore("readwrite", (s) => s.delete(presentationId));
}

// Drops every conversation past the retention window. Run once per editor load.
export async function pruneChats(now = Date.now()): Promise<void> {
  const database = await db();
  if (!database) return;
  try {
    const req = database.transaction(STORE, "readwrite").objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return;
      const value = cursor.value as { savedAt?: unknown };
      if (typeof value?.savedAt !== "number" || isExpired({ savedAt: value.savedAt }, now)) {
        cursor.delete();
      }
      cursor.continue();
    };
  } catch {
    // Pruning is housekeeping; failing it changes nothing the user sees.
  }
}
