import Link from "next/link";
import { getStore } from "@/lib/store/store";
import { EFFORT_LABEL } from "@/lib/labels";

const LABEL = { proposed: "Proposed", accepted: "Accepted", done: "Done" } as const;

export const metadata = { title: "Mitigations" };

export default async function MitigationsPage() {
  const store = await getStore();
  const projects = new Map(store.projects.map((project) => [project.id, project]));
  const rows = store.risks.flatMap((risk) =>
    risk.mitigations.map((item) => ({ ...item, risk, project: projects.get(risk.projectId)?.name ?? "" })),
  );
  const open = rows.filter((item) => item.status !== "done" && item.risk.status !== "mitigated" && item.risk.status !== "closed");

  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">Actions</p>
        <h1 className="mt-2 font-serif text-4xl">Mitigation recommendations</h1>
        <p className="mt-2 max-w-xl text-sm text-[var(--ink-soft)]">
          Accept an action to move the risk into treatment. Mark it done when the work has landed. Open a risk to change it.
        </p>
      </header>
      <p className="text-sm text-[var(--ink-soft)]">{open.length} recommendations still open.</p>
      {rows.length === 0 && <p className="card p-4 text-sm">No mitigation recommendations yet.</p>}
      <ul className="grid gap-3">
        {rows.map((item) => (
          <li key={item.id} className="card flex flex-wrap items-start justify-between gap-3 p-4">
            <div>
              <p className="font-medium">{item.action}</p>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">
                <Link href={`/risks/${item.risk.id}`}>{item.risk.title}</Link>
                {" · "}
                {item.project}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-faint)]">
                {item.owner} · {EFFORT_LABEL[item.effort]} · {LABEL[item.status]}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
