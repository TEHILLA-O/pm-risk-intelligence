import Link from "next/link";
import { ApproveButton } from "@/components/controls";
import { formatWhen } from "@/lib/format";
import { gmailConfigured, slackConfigured } from "@/lib/adapters/messages";
import { adminReason, pageAccess } from "@/lib/auth/access";
import { getStore } from "@/lib/store/store";

export const metadata = { title: "Drafts" };

export default async function DraftsPage() {
  const [store, access] = await Promise.all([getStore(), pageAccess()]);
  const reason = adminReason(access);
  const now = new Date();
  const risks = new Map(store.risks.map((risk) => [risk.id, risk]));
  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">Outbox</p>
        <h1 className="mt-2 font-serif text-4xl">Drafts</h1>
        <p className="mt-2 max-w-xl text-sm text-[var(--ink-soft)]">
          Slack is {slackConfigured() ? "connected" : "not connected"}. Email is {gmailConfigured() ? "connected" : "not connected"}. Approving a draft never sends unless that channel is connected.
        </p>
      </header>
      <ul className="grid gap-3">
        {store.drafts.length === 0 && <li className="card p-4 text-sm">No drafts yet. Open a risk and write one.</li>}
        {store.drafts.map((draft) => {
          const risk = risks.get(draft.riskId);
          return (
            <li key={draft.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pill pill-neutral">{draft.channel === "slack" ? "Slack" : "Email"}</span>
                <span className="pill pill-neutral">{draft.status === "draft" ? "Draft" : draft.status === "approved" ? "Approved" : draft.status === "sent" ? "Sent" : "Failed"}</span>
              </div>
              <h2 className="mt-2 font-medium">{draft.subject}</h2>
              <p className="mt-1 text-xs text-[var(--ink-faint)]">
                To {draft.to} · {formatWhen(draft.createdAt, now)}
                {risk ? (
                  <>
                    {" · "}
                    <Link href={`/risks/${risk.id}`}>{risk.title}</Link>
                  </>
                ) : null}
              </p>
              <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--ink-soft)]">{draft.body}</pre>
              <p className="mt-3 text-sm">{draft.note}</p>
              {draft.status !== "sent" && (
                <div className="mt-3">
                  <ApproveButton id={draft.id} locked={!access.canAdmin} reason={reason} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
