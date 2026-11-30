"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COPY, IMPACT_LABELS, PROBABILITY_LABELS, STATUS_LABEL } from "@/lib/labels";
import { STATUSES, type Project, type Risk } from "@/lib/types";

export function RunAnalysis({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function run() {
    setPending(true);
    setNote(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      const data = (await response.json()) as { sentence?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Analysis failed. The register was not changed.");
      setNote(data.sentence ?? "The register is up to date.");
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Analysis failed. The register was not changed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-1">
      <button className="btn btn-primary" type="button" onClick={run} disabled={pending}>
        {pending ? COPY.running : COPY.run}
      </button>
      <p className="status-line" role="status">
        {note}
      </p>
    </div>
  );
}

export function ProjectFilter({
  projects,
  value,
  base = "/",
}: {
  projects: Project[];
  value?: string;
  base?: string;
}) {
  const router = useRouter();
  return (
    <label className="field min-w-[180px]">
      <span className="sr-only">{COPY.projects}</span>
      <select
        value={value ?? ""}
        onChange={(event) => {
          const next = event.target.value;
          router.push(next ? `${base}?project=${encodeURIComponent(next)}` : base);
        }}
      >
        <option value="">{COPY.allProjects}</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function UpdateForm({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function onSubmit(formData: FormData) {
    setPending(true);
    setNote(null);
    try {
      const response = await fetch("/api/updates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId: formData.get("projectId"),
          author: formData.get("author"),
          title: formData.get("title"),
          body: formData.get("body"),
          source: "manual",
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "The update could not be saved.");
      setNote("Saved. Run analysis when you want it scored.");
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The update could not be saved.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={onSubmit} className="grid gap-3">
      <label className="field">
        Project
        <select name="projectId" required defaultValue={projects[0]?.id}>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Author
        <input name="author" required minLength={2} placeholder="Your name" />
      </label>
      <label className="field">
        Title
        <input name="title" required minLength={3} placeholder="What changed?" />
      </label>
      <label className="field">
        Note
        <textarea name="body" required minLength={3} placeholder="The detail a reviewer should see" />
      </label>
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Saving" : COPY.addUpdate}
      </button>
      <p className="status-line" role="status">
        {note}
      </p>
    </form>
  );
}

export function SyncButton({ source }: { source: "sheets" | "notion" | "tickets" }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const path = source === "sheets" ? "/api/integrations/sheets" : source === "notion" ? "/api/integrations/notion" : "/api/integrations/tickets";

  async function sync() {
    setPending(true);
    setNote(null);
    try {
      const response = await fetch(path, { method: "POST" });
      const data = (await response.json()) as { imported?: number; error?: string };
      if (!response.ok) throw new Error(data.error || "The source could not be read.");
      const count = data.imported ?? 0;
      setNote(count === 0 ? "Nothing new to import." : `Imported ${count} ${count === 1 ? "update" : "updates"}. Run analysis to score them.`);
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The source could not be read.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-1">
      <button className="btn btn-ghost btn-small" type="button" onClick={sync} disabled={pending}>
        {pending ? "Syncing" : COPY.sync}
      </button>
      <p className="status-line" role="status">
        {note}
      </p>
    </div>
  );
}

export function DispatchButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function dispatch() {
    setPending(true);
    setNote(null);
    try {
      const response = await fetch("/api/integrations/make/dispatch", { method: "POST" });
      const data = (await response.json()) as { dispatched?: number; error?: string };
      if (!response.ok) throw new Error(data.error || "Make could not be reached.");
      const count = data.dispatched ?? 0;
      setNote(count === 0 ? COPY.emptyQueue : `Dispatched ${count} ${count === 1 ? "event" : "events"}.`);
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Make could not be reached.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-1">
      <button className="btn btn-copper btn-small" type="button" onClick={dispatch} disabled={pending}>
        {pending ? "Dispatching" : COPY.dispatch}
      </button>
      <p className="status-line" role="status">
        {note}
      </p>
    </div>
  );
}

export function ApproveButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function approve() {
    setPending(true);
    setNote(null);
    try {
      const response = await fetch(`/api/drafts/${id}/approve`, { method: "POST" });
      const data = (await response.json()) as { draft?: { note: string }; error?: string };
      if (!response.ok) throw new Error(data.error || "The draft could not be approved.");
      setNote(data.draft?.note ?? "Approved.");
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The draft could not be approved.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-1">
      <button className="btn btn-primary btn-small" type="button" onClick={approve} disabled={pending}>
        {pending ? "Sending" : COPY.approve}
      </button>
      <p className="status-line" role="status">
        {note}
      </p>
    </div>
  );
}

export function DraftButtons({ riskId }: { riskId: string }) {
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);

  async function draft(channel: "slack" | "email") {
    setNote(null);
    const response = await fetch("/api/drafts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ riskId, channel }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setNote(data.error || "The draft could not be created.");
      return;
    }
    setNote(channel === "slack" ? "Slack draft is waiting in Drafts." : "Email draft is waiting in Drafts.");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button className="btn btn-ghost btn-small" type="button" onClick={() => draft("slack")}>
        {COPY.draftSlack}
      </button>
      <button className="btn btn-ghost btn-small" type="button" onClick={() => draft("email")}>
        {COPY.draftEmail}
      </button>
      <p className="status-line basis-full" role="status">
        {note}
      </p>
    </div>
  );
}

export function RiskForm({ risk }: { risk: Risk }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function save(formData: FormData) {
    setPending(true);
    setNote(null);
    try {
      const response = await fetch(`/api/risks/${risk.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          owner: formData.get("owner"),
          status: formData.get("status"),
          reviewDate: formData.get("reviewDate"),
          probability: Number(formData.get("probability")),
          impact: Number(formData.get("impact")),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "The register could not be saved.");
      setNote("Saved to the register.");
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The register could not be saved.");
    } finally {
      setPending(false);
    }
  }

  async function setMitigation(mitigationId: string, mitigationStatus: "accepted" | "done") {
    setNote(null);
    const response = await fetch(`/api/risks/${risk.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mitigationId, mitigationStatus }),
    });
    if (!response.ok) {
      setNote("The mitigation could not be updated.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="grid gap-4">
      <form action={save} className="grid gap-3">
        <label className="field">
          {COPY.owner}
          <input name="owner" required minLength={2} defaultValue={risk.owner} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field">
            {COPY.status}
            <select name="status" defaultValue={risk.status}>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {COPY.reviewDate}
            <input name="reviewDate" type="date" required defaultValue={risk.reviewDate} />
          </label>
          <label className="field">
            {COPY.probability}
            <select name="probability" defaultValue={risk.probability}>
              {[1, 2, 3, 4, 5].map((score) => (
                <option key={score} value={score}>
                  {score} {PROBABILITY_LABELS[score]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {COPY.impact}
            <select name="impact" defaultValue={risk.impact}>
              {[1, 2, 3, 4, 5].map((score) => (
                <option key={score} value={score}>
                  {score} {IMPACT_LABELS[score]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Saving" : COPY.save}
        </button>
      </form>
      <ul className="grid gap-2">
        {risk.mitigations.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] px-3 py-2">
            <span className="text-sm">
              {item.action}
              <span className="mt-0.5 block text-xs text-[var(--ink-faint)]">
                {item.owner} · {item.status === "proposed" ? "Proposed" : item.status === "accepted" ? "Accepted" : "Done"}
              </span>
            </span>
            <span className="flex gap-2">
              {item.status === "proposed" && (
                <button className="btn btn-ghost btn-small" type="button" onClick={() => setMitigation(item.id, "accepted")}>
                  {COPY.accept}
                </button>
              )}
              {item.status !== "done" && (
                <button className="btn btn-ghost btn-small" type="button" onClick={() => setMitigation(item.id, "done")}>
                  {COPY.markDone}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="status-line" role="status">
        {note}
      </p>
    </div>
  );
}
