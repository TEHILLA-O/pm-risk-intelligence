import type { ReactNode } from "react";
import { DispatchButton, SyncButton } from "@/components/controls";
import { notionMode } from "@/lib/adapters/notion";
import { makeMode } from "@/lib/adapters/make";
import { gmailConfigured, slackConfigured } from "@/lib/adapters/messages";
import { sheetsMode } from "@/lib/adapters/sheets";
import { ticketsMode } from "@/lib/adapters/tickets";
import { configuredModel } from "@/lib/ai/provider";
import { formatWhen } from "@/lib/format";
import { adminReason, pageAccess, writeReason } from "@/lib/auth/access";
import { getStore } from "@/lib/store/store";

export const metadata = { title: "Sources" };

export default async function SourcesPage() {
  const [store, access] = await Promise.all([getStore(), pageAccess()]);
  const write = writeReason(access);
  const admin = adminReason(access);
  const now = new Date();
  const model = configuredModel();
  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">Adapters</p>
        <h1 className="mt-2 font-serif text-4xl">Sources</h1>
        <p className="mt-2 max-w-xl text-sm text-[var(--ink-soft)]">
          Sample data is the default. A connected tool replaces the mock for that source only. Analysis is using {model === "rules" ? "the built in rules" : model}.
        </p>
      </header>
      <div className="grid gap-3 md:grid-cols-2">
        <SourceCard title="Google Sheets" mode={sheetsMode()} body="Columns are project, date, author, title, body, and ticket. The first sync in demo mode imports one fresh roster note.">
          <SyncButton source="sheets" locked={!access.canWrite} reason={write} />
        </SourceCard>
        <SourceCard title="Notion" mode={notionMode()} body="Looks for Name, Notes, Project, Author, and Date on a database. Demo mode imports one consent note.">
          <SyncButton source="notion" locked={!access.canWrite} reason={write} />
        </SourceCard>
        <SourceCard title="Tickets" mode={ticketsMode()} body="Demo tickets are already in the inbox. A sync adds one staffing note. Live mode reads Jira when the token is set.">
          <SyncButton source="tickets" locked={!access.canWrite} reason={write} />
        </SourceCard>
        <SourceCard title="Make" mode={makeMode()} body="Inbound webhook is POST /api/integrations/make. Outbound events wait in the queue until a person dispatches them.">
          <DispatchButton locked={!access.canAdmin} reason={admin} />
        </SourceCard>
        <SourceCard title="Slack" mode={slackConfigured() ? "live" : "mock"} body="Messages are drafts. Approve on the Drafts page. With a bot token, approval is what sends." />
        <SourceCard title="Email" mode={gmailConfigured() ? "live" : "mock"} body="Email stays a draft until approval. Without a Gmail token, approval records the decision and sends nothing." />
      </div>
      <section className="card p-4">
        <h2 className="font-serif text-xl">Make outbox</h2>
        <ul className="mt-3 grid gap-3">
          {store.outbox.length === 0 && <li className="text-sm text-[var(--ink-soft)]">Nothing is waiting to go to Make.</li>}
          {store.outbox.map((item) => (
            <li key={item.id} className="rounded-2xl border border-[var(--line)] p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{item.payload.title}</p>
                <span className="pill pill-neutral">{labelStatus(item.status)}</span>
              </div>
              <p className="mt-1 text-xs text-[var(--ink-faint)]">
                {eventLabel(item.event)} · {item.payload.project} · {formatWhen(item.createdAt, now)}
              </p>
              <p className="mt-2 text-[var(--ink-soft)]">{item.detail}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SourceCard({
  title,
  mode,
  body,
  children,
}: {
  title: string;
  mode: "live" | "mock";
  body: string;
  children?: ReactNode;
}) {
  return (
    <article className="card flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">{title}</h2>
        <span className={mode === "live" ? "pill pill-low" : "pill pill-neutral"}>{mode === "live" ? "Live" : "Demo"}</span>
      </div>
      <p className="text-sm leading-relaxed text-[var(--ink-soft)]">{body}</p>
      {children}
    </article>
  );
}

function eventLabel(event: string) {
  if (event === "risk.created") return "Opened";
  if (event === "risk.merged") return "Repeated signal";
  if (event === "risk.score_changed") return "Score changed";
  return "Update";
}

function labelStatus(status: string) {
  if (status === "queued") return "Queued";
  if (status === "sent") return "Sent";
  if (status === "failed") return "Failed";
  return "Recorded";
}
