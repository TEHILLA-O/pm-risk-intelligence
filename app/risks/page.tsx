import type { ReactNode } from "react";
import Link from "next/link";
import { ProjectFilter } from "@/components/controls";
import { RiskTable } from "@/components/risk-table";
import { getStore } from "@/lib/store/store";
import { SEVERITIES, STATUSES, type RiskStatus, type Severity } from "@/lib/types";
import { SEVERITY_LABEL, STATUS_LABEL } from "@/lib/labels";
import { severityFor } from "@/lib/analysis/score";

export default async function RisksPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; status?: string; severity?: string }>;
}) {
  const params = await searchParams;
  const store = await getStore();
  const now = new Date();
  const projectId = store.projects.some((project) => project.id === params.project) ? params.project : undefined;
  const status = (STATUSES as readonly string[]).includes(params.status ?? "") ? (params.status as RiskStatus) : undefined;
  const severity = (SEVERITIES as readonly string[]).includes(params.severity ?? "") ? (params.severity as Severity) : undefined;
  const projects = new Map(store.projects.map((project) => [project.id, project]));
  const risks = store.risks
    .filter((risk) => {
      if (projectId && risk.projectId !== projectId) return false;
      if (status && risk.status !== status) return false;
      if (severity && severityFor(risk.probability, risk.impact) !== severity) return false;
      return true;
    })
    .sort((a, b) => b.probability * b.impact - a.probability * a.impact);

  return (
    <div className="grid gap-5">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">Register</p>
          <h1 className="mt-2 font-serif text-4xl">Risk register</h1>
          <p className="mt-2 max-w-xl text-sm text-[var(--ink-soft)]">
            Owners, triggers, and review dates stay with the risk. Repeated signals fold into the same row.
          </p>
        </div>
        <ProjectFilter projects={store.projects} value={projectId} base="/risks" />
      </header>
      <div className="flex flex-wrap gap-2">
        <Chip href={href({ project: projectId, severity })} current={!status}>
          Any status
        </Chip>
        {STATUSES.map((item) => (
          <Chip key={item} href={href({ project: projectId, status: item, severity })} current={status === item}>
            {STATUS_LABEL[item]}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Chip href={href({ project: projectId, status })} current={!severity}>
          Any severity
        </Chip>
        {SEVERITIES.map((item) => (
          <Chip key={item} href={href({ project: projectId, status, severity: item })} current={severity === item}>
            {SEVERITY_LABEL[item]}
          </Chip>
        ))}
      </div>
      <article className="card p-3 sm:p-4">
        <RiskTable risks={risks} projects={projects} now={now} />
      </article>
    </div>
  );
}

function href(parts: { project?: string; status?: string; severity?: string }) {
  const params = new URLSearchParams();
  if (parts.project) params.set("project", parts.project);
  if (parts.status) params.set("status", parts.status);
  if (parts.severity) params.set("severity", parts.severity);
  const query = params.toString();
  return query ? `/risks?${query}` : "/risks";
}

function Chip({ href: to, current, children }: { href: string; current: boolean; children: ReactNode }) {
  return (
    <Link className={current ? "btn btn-primary btn-small" : "btn btn-ghost btn-small"} href={to}>
      {children}
    </Link>
  );
}
