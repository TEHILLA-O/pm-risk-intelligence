import Link from "next/link";
import { COPY } from "@/lib/labels";

export default function NotFound() {
  return (
    <div className="grid gap-3 py-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">404</p>
      <h1 className="font-serif text-4xl">{COPY.missingPage}</h1>
      <Link className="btn btn-primary w-fit" href="/">
        {COPY.backHome}
      </Link>
    </div>
  );
}
