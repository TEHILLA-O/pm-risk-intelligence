import "server-only";

import { draftCopy, gmailConfigured, sendEmail, sendSlack, slackConfigured } from "@/lib/adapters/messages";
import { dispatchMake, makeInboundSchema, resolveProjectId, type MakeInbound } from "@/lib/adapters/make";
import { fetchNotionPages, notionMode, notionPagesToUpdates } from "@/lib/adapters/notion";
import { fetchSheetValues, parseSheetValues, sheetRowsToUpdates, sheetsMode } from "@/lib/adapters/sheets";
import { fetchJiraTickets, ticketsMode, ticketsToUpdates } from "@/lib/adapters/tickets";
import { analyzeUpdates } from "@/lib/ai/provider";
import { applyCandidates, runSentence } from "@/lib/analysis/register";
import { severityFor } from "@/lib/analysis/score";
import { recordAudit } from "@/lib/observe/audit";
import { memoryStore } from "@/lib/store/memory";
import { databaseUrl, loadSnapshot, withLockedStore } from "@/lib/store/postgres";
import type { Store } from "@/lib/store/types";
import {
  isOpenStatus,
  type Draft,
  type MakeOutboxItem,
  type Mitigation,
  type ProjectUpdate,
  type Risk,
  type RiskStatus,
  type RunSummary,
  type Score,
  type UpdateSource,
} from "@/lib/types";

export type { Store } from "@/lib/store/types";

async function readStore(): Promise<Store> {
  if (!databaseUrl()) return memoryStore();
  return loadSnapshot();
}

async function change<T>(fn: (store: Store) => Promise<T> | T): Promise<T> {
  if (!databaseUrl()) return fn(memoryStore());
  return withLockedStore(fn);
}

export async function getStore(): Promise<Store> {
  return readStore();
}

function nid(store: Store, prefix: string): string {
  store.seq += 1;
  return `${prefix}_${store.seq.toString(36)}`;
}

export type RiskPatch = {
  owner?: string;
  status?: RiskStatus;
  reviewDate?: string;
  probability?: Score;
  impact?: Score;
  mitigationId?: string;
  mitigationStatus?: Mitigation["status"];
};

export function addUpdateOn(
  store: Store,
  input: {
    projectId: string;
    source: UpdateSource;
    title: string;
    body: string;
    author: string;
    happenedAt?: string;
    externalRef?: string;
    ticketKey?: string;
  },
): { update: ProjectUpdate; created: boolean } {
  if (input.externalRef) {
    const existing = store.updates.find((update) => update.externalRef === input.externalRef);
    if (existing) return { update: existing, created: false };
  }
  const update: ProjectUpdate = {
    id: nid(store, "upd"),
    projectId: input.projectId,
    source: input.source,
    title: input.title.trim(),
    body: input.body.trim(),
    author: input.author.trim(),
    happenedAt: input.happenedAt ?? new Date().toISOString(),
    externalRef: input.externalRef,
    ticketKey: input.ticketKey,
    processed: false,
  };
  store.updates.unshift(update);
  return { update, created: true };
}

export async function addUpdate(input: {
  projectId: string;
  source: UpdateSource;
  title: string;
  body: string;
  author: string;
  happenedAt?: string;
  externalRef?: string;
  ticketKey?: string;
}): Promise<ProjectUpdate> {
  const { update, created } = await change((store) => addUpdateOn(store, input));
  if (created) await recordAudit({ action: "update.add", target: update.id, detail: "Added a project update." });
  return update;
}

export async function runAnalysis(options: { projectId?: string } = {}): Promise<{
  run: RunSummary;
  sentence: string;
  created: string[];
  merged: { riskId: string; updateIds: string[] }[];
}> {
  const preview = await readStore();
  const pending = preview.updates.filter(
    (update) => !update.processed && (!options.projectId || update.projectId === options.projectId),
  );
  const analysis = await analyzeUpdates(preview.projects, pending);
  const pendingIds = new Set(pending.map((update) => update.id));
  const result = await change((store) => {
    const now = new Date();
    const updates = store.updates.filter((update) => pendingIds.has(update.id) && !update.processed);
    const leads = new Map(store.projects.map((project) => [project.id, project.lead]));
    const applied = applyCandidates(store.risks, analysis.candidates, updates, leads, now);
    store.risks = applied.risks;
    for (const update of updates) update.processed = true;
    for (const risk of applied.created) queue(store, risk, "risk.created", now);
    for (const item of applied.merged) {
      const risk = store.risks.find((entry) => entry.id === item.riskId);
      if (risk) queue(store, risk, "risk.merged", now);
    }
    const run: RunSummary = {
      id: nid(store, "run"),
      at: now.toISOString(),
      model: analysis.model,
      usedFallback: analysis.usedFallback,
      updatesConsidered: updates.length,
      candidates: analysis.candidates.length,
      created: applied.created.length,
      merged: applied.merged.length,
      mitigations: applied.created.reduce((sum, risk) => sum + risk.mitigations.length, 0),
      openRisks: store.risks.filter((risk) => isOpenStatus(risk.status)).length,
    };
    store.lastRun = run;
    return { run, sentence: runSentence(run), created: applied.created.map((risk) => risk.id), merged: applied.merged };
  });
  await recordAudit({ action: "analysis.run", target: result.run.id, detail: result.sentence });
  if (process.env.MAKE_AUTO_DISPATCH === "true") await dispatchQueued();
  return result;
}

export async function patchRisk(id: string, patch: RiskPatch): Promise<Risk | undefined> {
  const risk = await change((store) => patchRiskOn(store, id, patch));
  if (risk) await recordAudit({ action: "risk.update", target: risk.id, detail: "Updated a risk." });
  return risk;
}

function patchRiskOn(store: Store, id: string, patch: RiskPatch): Risk | undefined {
  const risk = store.risks.find((entry) => entry.id === id);
  if (!risk) return undefined;
  const beforeP = risk.probability;
  const beforeI = risk.impact;
  const beforeStatus = risk.status;
  if (patch.owner) risk.owner = patch.owner.trim();
  if (patch.status) risk.status = patch.status;
  if (patch.reviewDate) risk.reviewDate = patch.reviewDate;
  if (patch.probability) risk.probability = patch.probability;
  if (patch.impact) risk.impact = patch.impact;
  if (patch.mitigationId && patch.mitigationStatus) {
    const mitigation = risk.mitigations.find((item) => item.id === patch.mitigationId);
    if (mitigation) {
      mitigation.status = patch.mitigationStatus;
      if (patch.mitigationStatus === "accepted" && (risk.status === "emerging" || risk.status === "active")) {
        risk.status = "mitigating";
      }
      if (risk.mitigations.every((item) => item.status === "done") && risk.status !== "closed") {
        risk.status = "mitigated";
      }
    }
  }
  risk.updatedAt = new Date().toISOString();
  if (risk.probability !== beforeP || risk.impact !== beforeI || risk.status !== beforeStatus) {
    risk.history.push({
      at: risk.updatedAt,
      probability: risk.probability,
      impact: risk.impact,
      status: risk.status,
    });
  }
  return risk;
}

export async function createDraft(riskId: string, channel: Draft["channel"]): Promise<Draft | undefined> {
  const draft = await change((store) => {
    const risk = store.risks.find((entry) => entry.id === riskId);
    if (!risk) return undefined;
    const project = store.projects.find((entry) => entry.id === risk.projectId);
    const copy = draftCopy(risk, project, channel);
    const next: Draft = {
      id: nid(store, "draft"),
      riskId,
      channel,
      to: channel === "email" ? `${slug(risk.owner)}@marlow.example` : copy.to,
      subject: copy.subject,
      body: copy.body,
      status: "draft",
      note: "Waiting for a person to approve.",
      createdAt: new Date().toISOString(),
    };
    store.drafts.unshift(next);
    return next;
  });
  if (draft) await recordAudit({ action: "draft.create", target: draft.id, detail: "Created a draft." });
  return draft;
}

export async function approveDraft(id: string): Promise<Draft | undefined> {
  const current = await readStore();
  const existing = current.drafts.find((entry) => entry.id === id);
  if (!existing) return undefined;
  if (existing.status === "sent") return existing;
  const channelReady = existing.channel === "slack" ? slackConfigured() : gmailConfigured();
  if (!channelReady) {
    const draft = await change((store) => {
      const item = store.drafts.find((entry) => entry.id === id);
      if (!item) return undefined;
      item.status = "approved";
      item.note = "Approved. Nothing was sent because the channel is not connected.";
      return item;
    });
    if (draft) await recordAudit({ action: "draft.approve", target: draft.id, detail: "Approved a draft without sending." });
    return draft;
  }
  const result = existing.channel === "slack" ? await sendSlack(existing.body) : await sendEmail(existing);
  const draft = await change((store) => {
    const item = store.drafts.find((entry) => entry.id === id);
    if (!item) return undefined;
    item.status = result.ok ? "sent" : "failed";
    item.note = result.detail;
    return item;
  });
  if (draft) await recordAudit({ action: "draft.approve", target: draft.id, detail: result.ok ? "Approved a draft and sent it." : "Approval did not send." });
  return draft;
}

export async function syncSheets(): Promise<{ mode: "live" | "mock"; imported: number }> {
  const mode = sheetsMode();
  const preview = await readStore();
  const values =
    mode === "live"
      ? await fetchSheetValues()
      : preview.flags.sheets
        ? []
        : [
            [
              "Northwind portal",
              new Date().toISOString().slice(0, 10),
              "Priya Raman",
              "Roster export failed before the Monday open",
              "The clinic roster export failed again before doors opened. The front desk rebuilt the list by hand.",
              "",
            ],
          ];
  const result = await change((store) => {
    if (mode === "mock") store.flags.sheets = true;
    const rows = parseSheetValues(values);
    const imported = importMany(store, sheetRowsToUpdates(rows, store.projects, new Date(), (index) => nid(store, `sheet${index}`)));
    return { mode, imported };
  });
  await recordAudit({ action: "source.sheets", detail: `Synced Google Sheets. Imported ${result.imported}.` });
  return result;
}

export async function syncNotion(): Promise<{ mode: "live" | "mock"; imported: number }> {
  const mode = notionMode();
  const preview = await readStore();
  const pages =
    mode === "live"
      ? await fetchNotionPages()
      : preview.flags.notion
        ? []
        : [
            {
              id: "notion_demo_consent",
              properties: {
                Name: { title: [{ plain_text: "Counsel still has the guardian consent wording" }] },
                Notes: {
                  rich_text: [
                    {
                      plain_text:
                        "Counsel still has the guardian consent wording. The parent invite stays blocked until legal answers.",
                    },
                  ],
                },
                Project: { select: { name: "Brightpath classroom" } },
                Author: { rich_text: [{ plain_text: "Sable Quinn" }] },
                Date: { date: { start: new Date().toISOString() } },
              },
            },
          ];
  const result = await change((store) => {
    if (mode === "mock") store.flags.notion = true;
    const imported = importMany(store, notionPagesToUpdates(pages, store.projects, new Date(), (index) => nid(store, `notion${index}`)));
    return { mode, imported };
  });
  await recordAudit({ action: "source.notion", detail: `Synced Notion. Imported ${result.imported}.` });
  return result;
}

export async function syncTickets(): Promise<{ mode: "live" | "mock"; imported: number }> {
  const mode = ticketsMode();
  const preview = await readStore();
  const tickets =
    mode === "live"
      ? await fetchJiraTickets()
      : preview.flags.tickets
        ? []
        : [
            {
              key: "ATLAS 310",
              project: "Atlas passenger app",
              summary: "Saturday station roster is understaffed",
              description:
                "The Saturday pilot roster is understaffed. Only one person can run the platform desk, and there is no cover.",
              reporter: "Noor Elbaz",
              updated: new Date().toISOString(),
            },
          ];
  const result = await change((store) => {
    if (mode === "mock") store.flags.tickets = true;
    const imported = importMany(store, ticketsToUpdates(tickets, store.projects, (index) => nid(store, `ticket${index}`)));
    return { mode, imported };
  });
  await recordAudit({ action: "source.tickets", detail: `Synced tickets. Imported ${result.imported}.` });
  return result;
}

export async function ingestMake(input: MakeInbound): Promise<{ update: ProjectUpdate; projectId: string } | { error: string }> {
  const parsed = makeInboundSchema.parse(input);
  const result = await change((store) => {
    const projectId = resolveProjectId(parsed, store.projects);
    if (!projectId) return { error: "That project is not in the studio." as const };
    const { update } = addUpdateOn(store, {
      projectId,
      source: "make",
      title: parsed.title,
      body: parsed.body,
      author: parsed.author?.trim() || "Make",
      happenedAt: parsed.happenedAt,
      externalRef: parsed.externalRef ? `make:${parsed.externalRef}` : undefined,
    });
    return { update, projectId };
  });
  if (!("error" in result)) await recordAudit({ action: "make.ingest", target: result.update.id, detail: "Accepted a Make update." });
  return result;
}

export async function dispatchQueued(): Promise<MakeOutboxItem[]> {
  const preview = await readStore();
  const queued = preview.outbox.filter((item) => item.status === "queued");
  const touched: MakeOutboxItem[] = [];
  for (const item of queued) {
    const result = await dispatchMake(item);
    const saved = await change((store) => {
      const current = store.outbox.find((entry) => entry.id === item.id);
      if (!current || current.status !== "queued") return undefined;
      current.status = result.status;
      current.detail = result.detail;
      return current;
    });
    if (saved) touched.push(saved);
  }
  if (touched.length > 0) await recordAudit({ action: "make.dispatch", detail: `Dispatched ${touched.length} Make events.` });
  return touched;
}

function importMany(store: Store, incoming: ProjectUpdate[]): number {
  let count = 0;
  for (const update of incoming) {
    const before = store.updates.length;
    addUpdateOn(store, update);
    if (store.updates.length > before) count += 1;
  }
  return count;
}

function queue(store: Store, risk: Risk, event: MakeOutboxItem["event"], now: Date) {
  const project = store.projects.find((entry) => entry.id === risk.projectId);
  store.outbox.unshift({
    id: nid(store, "make"),
    createdAt: now.toISOString(),
    status: "queued",
    event,
    payload: {
      riskId: risk.id,
      title: risk.title,
      projectId: risk.projectId,
      project: project?.name ?? risk.projectId,
      probability: risk.probability,
      impact: risk.impact,
      severity: severityFor(risk.probability, risk.impact),
      owner: risk.owner,
      reviewDate: risk.reviewDate,
      status: risk.status,
    },
    detail: "Queued for a person to dispatch.",
  });
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z\s]/g, "").trim().replace(/\s+/g, ".");
}
