// A prompt typed on the home page, waiting for the new presentation's
// assistant to send it (ChatPanel). Kept in sessionStorage rather than the URL
// so it never lands in browser history or a copied link; taken exactly once.

const key = (presentationId: string) =>
  `scillustrate:pending-prompt:${presentationId}`;

export function stashPendingPrompt(presentationId: string, prompt: string) {
  try {
    sessionStorage.setItem(key(presentationId), prompt);
  } catch {
    // Storage unavailable (private mode, quota): the editor just opens with
    // the assistant and an empty message box.
  }
}

export function takePendingPrompt(presentationId: string): string | null {
  try {
    const prompt = sessionStorage.getItem(key(presentationId));
    if (prompt !== null) sessionStorage.removeItem(key(presentationId));
    return prompt;
  } catch {
    return null;
  }
}
