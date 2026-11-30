import Link from "next/link";
import { severityFor } from "@/lib/analysis/score";
import { formatDate, reviewState } from "@/lib/format";
import { SEVERITY_LABEL, STATUS_LABEL } from "@/lib/labels";
import type { Project, Risk } from "@/lib/types";

export function RiskTable({
  risks,
  projects,
  now,
  compact = false,
}: {
  risks: Risk[];
  projects: Map<string, Project>;
  now: Date;
  compact?: boolean;
}) {
  if (risks.length === 0) {
    return <p className="text-sm text-[var(--ink-soft)]">No risks match this view.</p>;
  }
  const rows = compact ? risks.slice(0, 6) : risks;
  return (
    <div className="table-wrap">
      <table className="register">
        <thead>
          <tr>
            <th>Risk</th>
            <th>Owner</th>
            <th>Severity</th>
            <th>Status</th>
            {!compact && <th>Review</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((risk) => {
            const severity = severityFor(risk.probability, risk.impact);
            const project = projects.get(risk.projectId);
            const review = reviewState(risk.reviewDate, now);
            return (
              <tr key={risk.id}>
                <td data-label="Risk">
                  <Link href={`/risks/${risk.id}`} className="block">
                    <span className="risk-title font-medium">{risk.title}</span>
                    <span className="mt-0.5 block text-xs text-[var(--ink-faint)]">
                      {project?.name}
                      {risk.signals.length > 1 ? ` · ${risk.signals.length} signals` : ""}
                    </span>
                  </Link>
                </td>
                <td data-label="Owner">{risk.owner}</td>
                <td data-label="Severity">
                  <span className={`pill pill-${severity}`}>{SEVERITY_LABEL[severity]}</span>
                </td>
                <td data-label="Status">{STATUS_LABEL[risk.status]}</td>
                {!compact && (
                  <td data-label="Review">
                    <span className={review === "overdue" ? "text-[var(--critical)]" : undefined}>
                      {formatDate(risk.reviewDate)}
                      {review === "overdue" ? " · overdue" : ""}
                    </span>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
