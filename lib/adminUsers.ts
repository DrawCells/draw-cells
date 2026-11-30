import type { User } from "@supabase/supabase-js";
import { supabaseAdmin } from "./supabaseAdmin";

const PER_PAGE = 1000;

// Every auth user. Supabase caps a page at 1000, so page through them all to
// match what the Supabase dashboard shows. Service role; admin pages only.
export async function listAuthUsers(): Promise<User[]> {
  const users: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: PER_PAGE,
    });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < PER_PAGE) break;
  }
  return users;
}

// The name to show for a user, from whatever their provider filled in.
export function displayNameOf(user: User): string | null {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const first = meta.first_name as string | undefined;
  const last = meta.last_name as string | undefined;
  if (first && last) return `${first} ${last}`;
  return (meta.full_name as string) || (meta.name as string) || null;
}

export function avatarUrlOf(user: User): string | null {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  return (meta.avatar_url as string) ?? (meta.picture as string) ?? null;
}
