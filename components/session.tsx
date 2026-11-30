"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COPY } from "@/lib/labels";

export function SignOut() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function out() {
    setPending(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
    setPending(false);
  }

  return (
    <button className="btn btn-ghost btn-small" type="button" onClick={out} disabled={pending}>
      {pending ? "Signing out" : COPY.signOut}
    </button>
  );
}

export function LoginForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function onSubmit(formData: FormData) {
    setPending(true);
    setNote(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: formData.get("password") }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "That password does not match.");
      router.push("/");
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "That password does not match.");
      setPending(false);
    }
  }

  return (
    <form action={onSubmit} className="card grid gap-3 p-4">
      <p className="text-sm text-[var(--ink-soft)]">{COPY.loginHelp}</p>
      <label className="field">
        {COPY.password}
        <input name="password" type="password" autoComplete="current-password" required minLength={1} />
      </label>
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Checking" : COPY.signIn}
      </button>
      <p className="status-line" role="status">
        {note}
      </p>
    </form>
  );
}
