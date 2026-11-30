import Link from "next/link";
import { notFound } from "next/navigation";
import { DraftButtons, RiskForm } from "@/components/controls";
import { severityFor } from "@/lib/analysis/score";
import { formatDate, formatWhen, reviewState } from "@/lib/format";
import { CATEGORY_LABEL, COPY, IMPACT_LABELS, PROBABILITY_LABELS, SEVERITY_LABEL, STATUS_LABEL } from "@/lib/labels";
import { pageAccess, writeReason } from "@/lib/auth/access";
import { getStore } from "@/lib/store/store";

export default async function RiskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [store, access] = await Promise.all([getStore(), pageAccess()]);
  const reason = writeReason(access);
  const now = new Date();
  const risk = store.risks.find((entry) => entry.id === id);
  if (!risk) notFound();
  const project = store.projects.find((entry) => entry.id === risk.projectId);
  const severity = severityFor(risk.probability, risk.impact);
  const review = reviewState(risk.reviewDate, now);
  const updates = new Map(store.updates.map((update) => [update.id, update]));

  return (
    <div className="grid gap-5">
      <header>
        <Link href="/risks" className="text-xs text-[var(--copper)]">
          Back to the register
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className={`pill pill-${severity}`}>{SEVERITY_LABEL[severity]}</span>
          <span className="pill pill-neutral">{STATUS_LABEL[risk.status]}</span>
          <span className="pill pill-neutral">{CATEGORY_LABEL[risk.category]}</span>
          {risk.signals.length > 1 && <span className="pill pill-medium">{COPY.repeated}</span>}
        </div>
        <h1 className="mt-3 max-w-3xl font-serif text-4xl leading-tight">{risk.title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--ink-soft)]">{risk.summary}</p>
        <p className="mt-3 text-sm text-[var(--ink-faint)]">
          {project?.name} · score {risk.probability * risk.impact} · {PROBABILITY_LABELS[risk.probability]} probability · {IMPACT_LABELS[risk.impact]} impact
        </p>
      </header>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="grid gap-4">
          <section className="card p-4">
            <h2 className="font-serif text-xl">{COPY.triggers}</h2>
            <ul className="mt-3 grid gap-3">
              {risk.triggers.map((trigger) => (
                <li key={trigger.id} className="text-sm">
                  <p>{trigger.condition}</p>
                  <p className="text-xs text-[var(--ink-faint)]">Threshold: {trigger.threshold}</p>
                </li>
              ))}
            </ul>
            <p className={`mt-4 text-sm ${review === "overdue" ? "text-[var(--critical)]" : "text-[var(--ink-soft)]"}`}>
              Review {formatDate(risk.reviewDate)}
              {review === "overdue" ? " · overdue" : review === "soon" ? " · soon" : ""}
            </p>
          </section>
          <section className="card p-4">
            <h2 className="font-serif text-xl">{COPY.folded}</h2>
            <ul className="mt-3 grid gap-3">
              {risk.signals.map((signal) => {
                const update = updates.get(signal.updateId);
                return (
                  <li key={signal.updateId} className="rounded-2xl border border-[var(--line)] p-3 text-sm">
                    <p>{signal.excerpt}</p>
                    <p className="mt-2 text-xs text-[var(--ink-faint)]">
                      {update?.author ?? "Update"} · {formatWhen(signal.seenAt, now)}
                      {update?.ticketKey ? ` · ${update.ticketKey}` : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="card p-4">
            <h2 className="font-serif text-xl">Score history</h2>
            <ol className="mt-3 grid gap-2 text-sm">
              {[...risk.history].reverse().map((point) => (
                <li key={point.at} className="flex justify-between gap-3">
                  <span>{formatDate(point.at)}</span>
                  <span className="text-[var(--ink-faint)]">
                    {PROBABILITY_LABELS[point.probability]} · {IMPACT_LABELS[point.impact]} · {STATUS_LABEL[point.status]}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <div className="grid gap-4">
          <section className="card p-4">
            <h2 className="mb-3 font-serif text-xl">Living register</h2>
            <RiskForm risk={risk} locked={!access.canWrite} reason={reason} />
          </section>
          <section className="card p-4">
            <h2 className="mb-2 font-serif text-xl">Tell someone</h2>
            <p className="mb-3 text-sm text-[var(--ink-soft)]">Drafts wait for a person. Nothing is sent from this page.</p>
            <DraftButtons riskId={risk.id} locked={!access.canWrite} reason={reason} />
          </section>
        </div>
      </div>
    </div>
  );
}
