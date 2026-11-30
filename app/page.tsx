import Link from "next/link";
import { Bell, CheckCheck, Shield, Activity } from "lucide-react";
import { Heatmap } from "@/components/heatmap";
import { Monitoring } from "@/components/monitoring";
import { ProjectFilter, RunAnalysis } from "@/components/controls";
import { RiskTable } from "@/components/risk-table";
import { TrendChart } from "@/components/trend-chart";
import { buildHeatmap } from "@/lib/analysis/heatmap";
import { monitoringCoverage, severityFor } from "@/lib/analysis/score";
import { buildTrend, trendWeekEnds } from "@/lib/analysis/trend";
import type { ReactNode } from "react";
import { formatWhen, isoDate } from "@/lib/format";
import { COPY, SEVERITY_LABEL } from "@/lib/labels";
import { configuredModel } from "@/lib/ai/provider";
import { pageAccess, writeReason } from "@/lib/auth/access";
import { getStore } from "@/lib/store/store";
import { isOpenStatus, type Risk } from "@/lib/types";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; probability?: string; impact?: string }>;
}) {
  const params = await searchParams;
  const [store, access] = await Promise.all([getStore(), pageAccess()]);
  const reason = writeReason(access);
  const now = new Date();
  const projectId = store.projects.some((project) => project.id === params.project) ? params.project : undefined;
  const probability = scoreParam(params.probability);
  const impact = scoreParam(params.impact);
  const scoped = store.risks.filter((risk) => !projectId || risk.projectId === projectId);
  const projects = new Map(store.projects.map((project) => [project.id, project]));
  const emerging = scoped.filter((risk) => risk.status === "emerging").sort(byUpdated);
  const active = scoped.filter((risk) => isOpenStatus(risk.status));
  const mitigated = scoped.filter((risk) => risk.status === "mitigated");
  const coverage = monitoringCoverage(scoped, isoDate(now));
  const ranked = [...scoped].filter((risk) => risk.status !== "closed").sort(byScore);
  const preview = ranked.filter((risk) => {
    if (probability && risk.probability !== probability) return false;
    if (impact && risk.impact !== impact) return false;
    return true;
  });
  const recommendations = scoped
    .flatMap((risk) => risk.mitigations.filter((item) => item.status !== "done").map((item) => ({ ...item, risk })))
    .slice(0, 4);
  const points = buildTrend(scoped, trendWeekEnds(now));
  const model = configuredModel();

  return (
    <div className="grid gap-5">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">{COPY.studio}</p>
          <h1 className="mt-2 font-serif text-[2rem] leading-tight text-[var(--ink)] sm:text-4xl">{COPY.product}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--ink-soft)]">{COPY.lede}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <ProjectFilter projects={store.projects} value={projectId} />
          <RunAnalysis projectId={projectId} locked={!access.canWrite} reason={reason} />
          <Link className="btn btn-ghost" href="/risks">
            {COPY.openRegister}
          </Link>
        </div>
      </header>

      <section className="card px-4 py-4" aria-label={COPY.pipeline}>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-xl">{COPY.pipeline}</h2>
          <p className="text-xs text-[var(--ink-faint)]">
            {store.lastRun ? `${modelLabel(model)} · ${formatWhen(store.lastRun.at, now)}` : "No run yet"}
          </p>
        </div>
        <ol className="pipe">
          {COPY.steps.map((step, index) => (
            <li key={step} className="pipe-step rounded-2xl bg-[rgba(28,25,21,0.03)] px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.08em] text-[var(--ink-faint)]">0{index + 1}</p>
              <p className="mt-1 text-sm font-medium">{step}</p>
              <p className="mt-2 font-serif text-2xl tabular-nums">{pipelineValue(store.lastRun, index)}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-[var(--ink-faint)]">
          {store.lastRun?.usedFallback ? COPY.fallbackNote : model === "rules" ? COPY.rulesNote : `Last model: ${modelLabel(model)}.`}
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat tone="clay" icon={<Bell size={16} />} label={COPY.newAlerts} value={String(emerging.length)} hint={COPY.newAlertsHint} />
        <Stat tone="sage" icon={<Shield size={16} />} label={COPY.activeRisks} value={String(active.length)} hint={COPY.activeRisksHint} />
        <Stat tone="sand" icon={<CheckCheck size={16} />} label={COPY.mitigated} value={String(mitigated.length)} hint={COPY.mitigatedHint} />
        <Stat tone="ink" icon={<Activity size={16} />} label={COPY.coverage} value={`${Math.round(coverage * 100)}%`} hint={COPY.coverageHint} />
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <article className="card p-4 xl:col-span-4">
          <header className="mb-3 flex items-baseline justify-between">
            <h2 className="font-serif text-xl">{COPY.emerging}</h2>
            <span className="text-xs text-[var(--ink-faint)]">{emerging.length} new</span>
          </header>
          <div className="grid gap-3">
            {emerging.length === 0 && <p className="text-sm text-[var(--ink-soft)]">{COPY.noEmerging}</p>}
            {emerging.slice(0, 4).map((risk) => (
              <EmergingCard key={risk.id} risk={risk} project={projects.get(risk.projectId)?.name ?? ""} now={now} />
            ))}
          </div>
        </article>
        <article className="card p-4 xl:col-span-4">
          <header className="mb-3">
            <h2 className="font-serif text-xl">{COPY.matrix}</h2>
            <p className="mt-1 text-xs text-[var(--ink-faint)]">{COPY.matrixHint}</p>
          </header>
          <Heatmap
            cells={buildHeatmap(scoped)}
            project={projectId}
            active={probability && impact ? { probability, impact } : undefined}
          />
        </article>
        <article className="card p-4 xl:col-span-4">
          <header className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl">{COPY.register}</h2>
            <Link href="/risks" className="text-xs text-[var(--copper)]">
              {COPY.openRegister}
            </Link>
          </header>
          {(probability || impact) && (
            <p className="mb-2 text-xs text-[var(--ink-soft)]">
              Filtered to this cell. <Link href={projectId ? `/?project=${projectId}` : "/"}>{COPY.clearFilter}</Link>
            </p>
          )}
          <RiskTable risks={preview} projects={projects} now={now} compact />
        </article>
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <article className="card p-4 lg:col-span-3">
          <h2 className="font-serif text-xl">{COPY.trend}</h2>
          <p className="mb-2 mt-1 text-xs text-[var(--ink-faint)]">{COPY.trendHint}</p>
          <TrendChart points={points} />
        </article>
        <div className="grid gap-4 lg:col-span-2">
          <article className="card p-4">
            <h2 className="mb-3 font-serif text-xl">{COPY.mitigations}</h2>
            <ul className="grid gap-3">
              {recommendations.length === 0 && <li className="text-sm text-[var(--ink-soft)]">No open recommendations.</li>}
              {recommendations.map((item) => (
                <li key={item.id} className="text-sm">
                  <Link href={`/risks/${item.risk.id}`} className="font-medium">
                    {item.action}
                  </Link>
                  <p className="text-xs text-[var(--ink-faint)]">
                    {item.risk.title} · {item.owner}
                  </p>
                </li>
              ))}
            </ul>
          </article>
          <article className="card p-4">
            <h2 className="mb-3 font-serif text-xl">{COPY.monitoring}</h2>
            <Monitoring risks={scoped} coverage={coverage} />
          </article>
        </div>
      </section>
    </div>
  );
}

function Stat({
  tone,
  icon,
  label,
  value,
  hint,
}: {
  tone: string;
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <article className="card rise flex gap-3 p-4">
      <span className="stat-icon" data-tone={tone} aria-hidden="true">
        {icon}
      </span>
      <div>
        <p className="font-serif text-3xl leading-none tabular-nums">{value}</p>
        <p className="mt-2 text-sm font-medium">{label}</p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--ink-faint)]">{hint}</p>
      </div>
    </article>
  );
}

function EmergingCard({ risk, project, now }: { risk: Risk; project: string; now: Date }) {
  const severity = severityFor(risk.probability, risk.impact);
  return (
    <Link href={`/risks/${risk.id}`} className="block rounded-2xl border border-[var(--line)] p-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-medium leading-snug">{risk.title}</h3>
        <span className={`pill pill-${severity}`}>{SEVERITY_LABEL[severity]}</span>
      </div>
      <p className="mt-2 line-clamp-3 text-sm text-[var(--ink-soft)]">{risk.summary}</p>
      <p className="mt-2 text-xs text-[var(--ink-faint)]">
        {project} · {formatWhen(risk.updatedAt, now)}
        {risk.signals.length > 1 ? " · repeated" : ""}
      </p>
    </Link>
  );
}

function pipelineValue(run: { updatesConsidered: number; candidates: number; mitigations: number; openRisks: number } | null, index: number) {
  if (!run) return "0";
  return [run.updatesConsidered, run.candidates, run.candidates, run.mitigations, run.openRisks][index];
}

function modelLabel(model: string) {
  if (model === "gemini") return "Gemini";
  if (model === "groq") return "Groq";
  if (model === "openai") return "OpenAI";
  return "Rules";
}

function byUpdated(a: Risk, b: Risk) {
  return b.updatedAt.localeCompare(a.updatedAt);
}

function byScore(a: Risk, b: Risk) {
  return b.probability * b.impact - a.probability * a.impact || b.updatedAt.localeCompare(a.updatedAt);
}

function scoreParam(value: string | undefined): number | undefined {
  const parsed = Number(value);
  return parsed >= 1 && parsed <= 5 ? parsed : undefined;
}
