import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { getSession } from "@/lib/auth-server";
import { LOCAL_PREVIEW } from "@/lib/local-preview";
import { GoogleSignIn } from "./google-signin";

export default async function LoginPage() {
  if (LOCAL_PREVIEW) {
    redirect("/");
  }

  const cookie = (await cookies()).toString();
  const session = await getSession(cookie);

  if (session?.user) {
    redirect("/");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-lg border border-border bg-card p-8 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2">
          <Logo showWord={false} />
          <h1 className="font-mono text-xl font-medium tracking-tight">links</h1>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Short links, kept simple.</p>
        <h2 className="mt-7 text-base font-medium">Sign in</h2>
        <div className="mt-6">
          <GoogleSignIn />
        </div>
      </div>
    </main>
  );
}
