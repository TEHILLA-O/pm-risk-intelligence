import { severityFor } from "@/lib/analysis/score";
import { SEVERITY_LABEL } from "@/lib/labels";
import { isOpenStatus, SEVERITIES, type Risk, type Severity } from "@/lib/types";

const STROKE: Record<Severity, string> = {
  low: "#3f6b52",
  medium: "#c4922a",
  high: "#d0653a",
  critical: "#8f2d2d",
};

export function Monitoring({ risks, coverage }: { risks: Risk[]; coverage: number }) {
  const open = risks.filter((risk) => isOpenStatus(risk.status));
  const accepted = risks.filter((risk) => risk.status === "accepted").length;
  const slices = SEVERITIES.map((severity) => ({
    severity,
    count: open.filter((risk) => severityFor(risk.probability, risk.impact) === severity).length,
  }));
  const total = open.length;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" role="img" aria-label={`${total} active risks`}>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#efeae2" strokeWidth="12" />
        {total > 0 &&
          slices.map((slice) => {
            const length = (slice.count / total) * circumference;
            const dash = `${length} ${circumference - length}`;
            const node = (
              <circle
                key={slice.severity}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={STROKE[slice.severity]}
                strokeWidth="12"
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                transform="rotate(-90 60 60)"
              />
            );
            offset += length;
            return node;
          })}
        <text x="60" y="56" textAnchor="middle" fontSize="22" fontWeight="650" fill="#1c1915">
          {total}
        </text>
        <text x="60" y="74" textAnchor="middle" fontSize="9" fill="#746b62">
          ACTIVE
        </text>
      </svg>
      <ul className="grid flex-1 gap-1.5 text-sm">
        {slices.map((slice) => {
          const percent = total === 0 ? 0 : Math.round((slice.count / total) * 100);
          return (
            <li key={slice.severity} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <i className="h-2 w-2 rounded-full" style={{ background: STROKE[slice.severity] }} aria-hidden="true" />
                {SEVERITY_LABEL[slice.severity]}
              </span>
              <span className="tabular-nums text-[var(--ink-faint)]">
                {slice.count} · {percent}%
              </span>
            </li>
          );
        })}
        <li className="mt-1 text-xs text-[var(--ink-faint)]">
          Coverage {Math.round(coverage * 100)}%{accepted > 0 ? ` · ${accepted} accepted` : ""}
        </li>
      </ul>
    </div>
  );
}
