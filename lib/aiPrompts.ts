import {
  AI_PROMPT_KEYS,
  AiPromptKey,
  AiPrompts,
  DEFAULT_AI_PROMPTS,
  isAiPromptKey,
} from "../src/Ai/prompts";
import { supabaseAdmin } from "./supabaseAdmin";

// Reads the AI chat prompts admins have saved (ai_prompts, migration
// 20261128170000_ai_prompts.sql). Server-only.

export interface AiPromptVersion {
  id: number;
  key: AiPromptKey;
  content: string;
  createdAt: string;
  createdBy: string | null;
}

// The current text of every prompt, falling back to the built-in default for
// any prompt without a saved version. Read on every chat request, so an edit
// applies from the next message.
//
// Fails soft: the defaults are a working prompt, so a database hiccup (or the
// migration not being applied yet) degrades to them instead of breaking the
// chat. The daily-limit check in the route still fails closed.
export async function loadAiPrompts(): Promise<AiPrompts> {
  const prompts: AiPrompts = { ...DEFAULT_AI_PROMPTS };
  const { data, error } = await supabaseAdmin
    .from("ai_prompts_current")
    .select("key, content");
  if (error) {
    console.error("Failed to load AI prompts; using the defaults", error);
    return prompts;
  }
  for (const row of data ?? []) {
    if (isAiPromptKey(row.key) && row.content.trim()) {
      prompts[row.key] = row.content;
    }
  }
  return prompts;
}

// Recent versions of every prompt, newest first, for the admin page. Throws on
// a database error: the caller decides how to show it.
export async function listAiPromptVersions(
  perKey = 20,
): Promise<Record<AiPromptKey, AiPromptVersion[]>> {
  const entries = await Promise.all(
    AI_PROMPT_KEYS.map(async (key) => {
      const { data, error } = await supabaseAdmin
        .from("ai_prompts")
        .select("id, key, content, created_at, created_by")
        .eq("key", key)
        .order("id", { ascending: false })
        .limit(perKey);
      if (error) throw error;
      const versions: AiPromptVersion[] = (data ?? []).map((row) => ({
        id: row.id,
        key,
        content: row.content,
        createdAt: row.created_at,
        createdBy: row.created_by,
      }));
      return [key, versions] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<AiPromptKey, AiPromptVersion[]>;
}
