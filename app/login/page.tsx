import type { Metadata } from "next";
import { pageAccess } from "@/lib/auth/access";
import { LoginForm } from "@/components/session";
import { COPY } from "@/lib/labels";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const access = await pageAccess();
  return (
    <div className="mx-auto grid w-full max-w-md gap-4">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">{COPY.studio}</p>
        <h1 className="mt-2 font-serif text-4xl">{COPY.signIn}</h1>
      </header>
      {access.authMode === "demo" ? <p className="card p-4 text-sm">{COPY.loginOff}</p> : <LoginForm />}
    </div>
  );
}
