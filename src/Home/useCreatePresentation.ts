"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { stashPendingPrompt } from "../Ai/pendingPrompt";
import { OPEN_ASSISTANT_PARAM } from "../Canvas/hooks/useOpenAssistantFromUrl";
import { createNewPresentation } from "../Header/actions";

interface CreateOptions {
  // Open the editor with the assistant showing.
  assistant?: boolean;
  // Also send this as the assistant's first message (implies `assistant`).
  prompt?: string;
}

// Creates a presentation and opens it in the editor. `isPending` stays true
// until the editor's page takes over.
export function useCreatePresentation() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const create = (options: CreateOptions = {}) => {
    startTransition(async () => {
      const res = await createNewPresentation();
      if (!res) {
        console.error("Failed to create new presentation");
        return;
      }
      const prompt = options.prompt?.trim();
      if (prompt) stashPendingPrompt(res.key, prompt);
      const withAssistant = options.assistant || Boolean(prompt);
      const query = withAssistant ? `?${OPEN_ASSISTANT_PARAM}=1` : "";
      router.push(`/presentations/${res.key}${query}`);
    });
  };

  return { create, isPending };
}
