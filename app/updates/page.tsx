import type { ReactNode } from "react";
import Link from "next/link";
import { ProjectFilter, RunAnalysis, UpdateForm } from "@/components/controls";
import { formatWhen } from "@/lib/format";
import { COPY, SOURCE_LABEL } from "@/lib/labels";
import { pageAccess, writeReason } from "@/lib/auth/access";
import { getStore } from "@/lib/store/store";
import { SOURCES, type UpdateSource } from "@/lib/types";

export default async function UpdatesPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; source?: string }>;
}) {
  const params = await searchParams;
  const [store, access] = await Promise.all([getStore(), pageAccess()]);
  const reason = writeReason(access);
  const now = new Date();
  const projectId = store.projects.some((project) => project.id === params.project) ? params.project : undefined;
  const source = (SOURCES as readonly string[]).includes(params.source ?? "") ? (params.source as UpdateSource) : undefined;
  const projects = new Map(store.projects.map((project) => [project.id, project]));
  const updates = store.updates.filter((update) => {
    if (projectId && update.projectId !== projectId) return false;
    if (source && update.source !== source) return false;
    return true;
  });
  const waiting = store.updates.filter((update) => !update.processed && (!projectId || update.projectId === projectId)).length;

  return (
    <div className="grid gap-5">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">Inbox</p>
          <h1 className="mt-2 font-serif text-4xl">Project updates</h1>
          <p className="mt-2 max-w-xl text-sm text-[var(--ink-soft)]">
            Status notes, tickets, Google Sheets, Notion, and Make all land here before they are scored.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <ProjectFilter projects={store.projects} value={projectId} base="/updates" />
          <RunAnalysis projectId={projectId} locked={!access.canWrite} reason={reason} />
        </div>
      </header>
      <p className="text-sm text-[var(--ink-soft)]">
        {waiting === 0 ? "Every update in this view has been reviewed." : `${waiting} ${waiting === 1 ? "update has" : "updates have"} not been reviewed.`}
      </p>
      <div className="flex flex-wrap gap-2">
        <Filter href={projectId ? `/updates?project=${projectId}` : "/updates"} current={!source}>
          All sources
        </Filter>
        {SOURCES.map((item) => (
          <Filter
            key={item}
            href={`/updates?source=${item}${projectId ? `&project=${projectId}` : ""}`}
            current={source === item}
          >
            {SOURCE_LABEL[item]}
          </Filter>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <ul className="grid gap-3">
          {updates.length === 0 && <li className="card p-4 text-sm">{COPY.noUpdates}</li>}
          {updates.map((update) => (
            <li key={update.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pill pill-neutral">{SOURCE_LABEL[update.source]}</span>
                {!update.processed && <span className="pill pill-medium">{COPY.notReviewed}</span>}
                {update.ticketKey && <span className="text-xs text-[var(--ink-faint)]">{update.ticketKey}</span>}
              </div>
              <h2 className="mt-2 font-medium">{update.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)]">{update.body}</p>
              <p className="mt-3 text-xs text-[var(--ink-faint)]">
                {projects.get(update.projectId)?.name} · {update.author} · {formatWhen(update.happenedAt, now)}
              </p>
            </li>
          ))}
        </ul>
        <aside className="card h-fit p-4">
          <h2 className="font-serif text-xl">Add an update</h2>
          <p className="mb-3 mt-1 text-sm text-[var(--ink-soft)]">It stays unread until you run analysis.</p>
          <UpdateForm projects={store.projects} locked={!access.canWrite || store.projects.length === 0} reason={store.projects.length === 0 ? COPY.emptyProjects : reason} />
        </aside>
      </div>
    </div>
  );
}

function Filter({ href, current, children }: { href: string; current: boolean; children: ReactNode }) {
  return (
    <Link className={current ? "btn btn-primary btn-small" : "btn btn-ghost btn-small"} href={href} aria-current={current ? "true" : undefined}>
      {children}
    </Link>
  );
}
