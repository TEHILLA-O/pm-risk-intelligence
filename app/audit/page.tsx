import type { Metadata } from "next";
import { adminReason, pageAccess } from "@/lib/auth/access";
import { COPY } from "@/lib/labels";
import { listAudit } from "@/lib/observe/audit";
import { formatWhen } from "@/lib/format";

export const metadata: Metadata = { title: "Audit log" };

const ACTION: Record<string, string> = {
  "update.add": "Update added",
  "analysis.run": "Analysis",
  "risk.update": "Risk updated",
  "draft.create": "Draft created",
  "draft.approve": "Draft approved",
  "source.sheets": "Sheets sync",
  "source.notion": "Notion sync",
  "source.tickets": "Ticket sync",
  "make.ingest": "Make update",
  "make.dispatch": "Make dispatch",
  "auth.login": "Sign in",
  "auth.logout": "Sign out",
  "auth.denied": "Sign in rejected",
};

export default async function AuditPage() {
  const access = await pageAccess();
  if (access.authMode === "password" && !access.canAdmin) {
    return <p className="banner">{adminReason(access)}</p>;
  }
  const events = await listAudit(40);
  const now = new Date();
  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">Record</p>
        <h1 className="mt-2 font-serif text-4xl">{COPY.audit}</h1>
        <p className="mt-2 max-w-xl text-sm text-[var(--ink-soft)]">
          {access.persistence === "postgres" ? COPY.savedDb : "This log stays in the current server process."}
        </p>
      </header>
      {events.length === 0 ? (
        <p className="card p-4 text-sm">{COPY.emptyAudit}</p>
      ) : (
        <div className="card table-wrap">
          <table className="register">
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Who</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td data-label="When">{formatWhen(event.at, now)}</td>
                  <td data-label="Action">{ACTION[event.action] ?? "Action"}</td>
                  <td data-label="Who">{event.role}</td>
                  <td data-label="Detail">{event.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
