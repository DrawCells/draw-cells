import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSessionUser } from "../../lib/auth";
import LoginPageClient from "./LoginPageClient";

// Reads the session before rendering anything, so there is no static shell
// to prerender: render the whole page per request, as before Cache
// Components. app/page.tsx shows the streaming alternative.
export const instant = false;

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/");

  return (
    <Suspense>
      <LoginPageClient />
    </Suspense>
  );
}
