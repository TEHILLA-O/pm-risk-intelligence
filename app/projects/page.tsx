import Link from "next/link";
import { severityFor } from "@/lib/analysis/score";
import { COPY, HEALTH_LABEL, SEVERITY_LABEL } from "@/lib/labels";
import { getStore } from "@/lib/store/store";
import { isOpenStatus } from "@/lib/types";

export const metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const store = await getStore();
  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--copper)]">Portfolio</p>
        <h1 className="mt-2 font-serif text-4xl">Projects</h1>
        <p className="mt-2 max-w-xl text-sm text-[var(--ink-soft)]">
          Eight client projects at Marlow Atelier. Open risks roll up from the register.
        </p>
      </header>
      {store.projects.length === 0 && <p className="card p-4 text-sm">{COPY.emptyProjects}</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {store.projects.map((project) => {
          const risks = store.risks.filter((risk) => risk.projectId === project.id && isOpenStatus(risk.status));
          const top = [...risks].sort((a, b) => b.probability * b.impact - a.probability * a.impact)[0];
          const severity = top ? severityFor(top.probability, top.impact) : undefined;
          return (
            <article key={project.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl leading-tight">{project.name}</h2>
                  <p className="mt-1 text-sm text-[var(--ink-soft)]">
                    {project.client} · {project.phase}
                  </p>
                </div>
                <span className={`pill pill-${project.health}`}>{HEALTH_LABEL[project.health]}</span>
              </div>
              <p className="mt-4 text-sm">
                Lead {project.lead} · {risks.length} open {risks.length === 1 ? "risk" : "risks"}
              </p>
              {top && severity && (
                <p className="mt-2 text-sm text-[var(--ink-soft)]">
                  Top risk:{" "}
                  <Link href={`/risks/${top.id}`} className="text-[var(--ink)]">
                    {top.title}
                  </Link>{" "}
                  <span className={`pill pill-${severity}`}>{SEVERITY_LABEL[severity]}</span>
                </p>
              )}
              <Link className="mt-4 inline-flex text-sm text-[var(--copper)]" href={`/risks?project=${project.id}`}>
                View register
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
