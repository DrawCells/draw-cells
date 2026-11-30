import { redirect } from "next/navigation";
import { listAiPromptVersions } from "../../../lib/aiPrompts";
import { getAdminUser, getSessionUser } from "../../../lib/auth";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import AdminNav from "../../../src/Admin/components/AdminNav";
import AiPromptsEditor, {
  PromptView,
} from "../../../src/Admin/components/AiPromptsEditor";
import {
  AI_PROMPT_INFO,
  AI_PROMPT_KEYS,
  DEFAULT_AI_PROMPTS,
} from "../../../src/Ai/prompts";

// Reads the session before rendering anything, so there is no static shell
// to prerender: render the whole page per request, as before Cache
// Components. app/page.tsx shows the streaming alternative.
export const instant = false;

export default async function AdminAiPage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) redirect("/login");
  // Signed in but not an admin: don't reveal the page exists.
  if (!(await getAdminUser())) redirect("/");

  // Without the ai_prompts migration the page still shows the defaults, read
  // only, with a note saying why.
  let versions: Awaited<ReturnType<typeof listAiPromptVersions>> | null = null;
  try {
    versions = await listAiPromptVersions();
  } catch (error) {
    console.error("Failed to load AI prompt versions", error);
  }

  // Authors' emails, for "saved by". Only a handful of admins ever save.
  const authorIds = new Set(
    Object.values(versions ?? {})
      .flat()
      .map((v) => v.createdBy)
      .filter((id): id is string => !!id),
  );
  const emails = new Map<string, string | null>();
  await Promise.all(
    [...authorIds].map(async (id) => {
      const { data } = await supabaseAdmin.auth.admin.getUserById(id);
      emails.set(id, data.user?.email ?? null);
    }),
  );

  const prompts: PromptView[] = AI_PROMPT_KEYS.map((key) => ({
    key,
    ...AI_PROMPT_INFO[key],
    defaultContent: DEFAULT_AI_PROMPTS[key],
    versions: (versions?.[key] ?? []).map((v) => ({
      id: v.id,
      content: v.content,
      createdAt: v.createdAt,
      author: v.createdBy ? (emails.get(v.createdBy) ?? null) : null,
    })),
  }));

  return (
    <>
      <AdminNav />
      <AiPromptsEditor prompts={prompts} unavailable={versions === null} />
    </>
  );
}
