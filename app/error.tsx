"use client";

import { COPY } from "@/lib/labels";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid gap-3 py-10" role="alert">
      <h1 className="font-serif text-4xl">{COPY.loadFailed}</h1>
      <button className="btn btn-primary w-fit" type="button" onClick={reset}>
        {COPY.tryAgain}
      </button>
    </div>
  );
}
