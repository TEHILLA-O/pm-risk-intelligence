import { COPY } from "@/lib/labels";

export default function Loading() {
  return (
    <p className="text-sm text-[var(--ink-soft)]" role="status">
      {COPY.loading}
    </p>
  );
}
