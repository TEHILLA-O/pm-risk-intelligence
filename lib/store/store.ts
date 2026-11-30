import "server-only";

import { draftCopy, gmailConfigured, sendEmail, sendSlack, slackConfigured } from "@/lib/adapters/messages";
import { dispatchMake, makeInboundSchema, resolveProjectId, type MakeInbound } from "@/lib/adapters/make";
import { fetchNotionPages, notionMode, notionPagesToUpdates } from "@/lib/adapters/notion";
import { fetchSheetValues, parseSheetValues, sheetRowsToUpdates, sheetsMode } from "@/lib/adapters/sheets";
import { fetchJiraTickets, ticketsMode, ticketsToUpdates } from "@/lib/adapters/tickets";
import { analyzeUpdates } from "@/lib/ai/provider";
import { applyCandidates, runSentence } from "@/lib/analysis/register";
import { severityFor } from "@/lib/analysis/score";
import { buildSeed } from "@/lib/store/seed";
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

export type Store = {
  projects: ReturnType<typeof buildSeed>["projects"];
  updates: ProjectUpdate[];
  risks: Risk[];
  drafts: Draft[];
  outbox: MakeOutboxItem[];
  lastRun: RunSummary | null;
  flags: { sheets: boolean; notion: boolean; tickets: boolean };
  seq: number;
};

type GlobalStore = typeof globalThis & { __marlowRisk?: Store };

function bag(): GlobalStore {
  return globalThis as GlobalStore;
}

export function resetStore(now = new Date()): Store {
  const seed = buildSeed(now);
  const store: Store = { ...seed, flags: { sheets: false, notion: false, tickets: false }, seq: 100 };
  bag().__marlowRisk = store;
  return store;
}

export function getStore(): Store {
  return bag().__marlowRisk ?? resetStore();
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

export function addUpdate(input: {
  projectId: string;
  source: UpdateSource;
  title: string;
  body: string;
  author: string;
  happenedAt?: string;
  externalRef?: string;
  ticketKey?: string;
}): ProjectUpdate {
  const store = getStore();
  if (input.externalRef && store.updates.some((update) => update.externalRef === input.externalRef)) {
    return store.updates.find((update) => update.externalRef === input.externalRef)!;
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
  return update;
}

export async function runAnalysis(options: { projectId?: string } = {}): Promise<{
  run: RunSummary;
  sentence: string;
  created: string[];
  merged: { riskId: string; updateIds: string[] }[];
}> {
  const store = getStore();
  const now = new Date();
  const updates = store.updates.filter(
    (update) => !update.processed && (!options.projectId || update.projectId === options.projectId),
  );
  const leads = new Map(store.projects.map((project) => [project.id, project.lead]));
  const analysis = await analyzeUpdates(store.projects, updates);
  const applied = applyCandidates(store.risks, analysis.candidates, updates, leads, now);
  store.risks = applied.risks;
  for (const update of updates) update.processed = true;

  for (const risk of applied.created) queue(store, risk, "risk.created", now);
  for (const item of applied.merged) {
    const risk = store.risks.find((entry) => entry.id === item.riskId);
    if (risk) queue(store, risk, "risk.merged", now);
  }
  if (process.env.MAKE_AUTO_DISPATCH === "true") await dispatchQueued();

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
}

export function patchRisk(id: string, patch: RiskPatch): Risk | undefined {
  const store = getStore();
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

export function createDraft(riskId: string, channel: Draft["channel"]): Draft | undefined {
  const store = getStore();
  const risk = store.risks.find((entry) => entry.id === riskId);
  if (!risk) return undefined;
  const project = store.projects.find((entry) => entry.id === risk.projectId);
  const copy = draftCopy(risk, project, channel);
  const draft: Draft = {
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
  store.drafts.unshift(draft);
  return draft;
}

export async function approveDraft(id: string): Promise<Draft | undefined> {
  const store = getStore();
  const draft = store.drafts.find((entry) => entry.id === id);
  if (!draft) return undefined;
  if (draft.status === "sent") return draft;
  const channelReady = draft.channel === "slack" ? slackConfigured() : gmailConfigured();
  if (!channelReady) {
    draft.status = "approved";
    draft.note = "Approved. Nothing was sent because the channel is not connected.";
    return draft;
  }
  const result = draft.channel === "slack" ? await sendSlack(draft.body) : await sendEmail(draft);
  draft.status = result.ok ? "sent" : "failed";
  draft.note = result.detail;
  return draft;
}

export async function syncSheets(): Promise<{ mode: "live" | "mock"; imported: number }> {
  const store = getStore();
  const mode = sheetsMode();
  const values =
    mode === "live"
      ? await fetchSheetValues()
      : store.flags.sheets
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
  if (mode === "mock") store.flags.sheets = true;
  const rows = parseSheetValues(values);
  const imported = importMany(
    sheetRowsToUpdates(rows, store.projects, new Date(), (index) => nid(store, `sheet${index}`)),
  );
  return { mode, imported };
}

export async function syncNotion(): Promise<{ mode: "live" | "mock"; imported: number }> {
  const store = getStore();
  const mode = notionMode();
  const pages =
    mode === "live"
      ? await fetchNotionPages()
      : store.flags.notion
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
  if (mode === "mock") store.flags.notion = true;
  const imported = importMany(
    notionPagesToUpdates(pages, store.projects, new Date(), (index) => nid(store, `notion${index}`)),
  );
  return { mode, imported };
}

export async function syncTickets(): Promise<{ mode: "live" | "mock"; imported: number }> {
  const store = getStore();
  const mode = ticketsMode();
  const tickets =
    mode === "live"
      ? await fetchJiraTickets()
      : store.flags.tickets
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
  if (mode === "mock") store.flags.tickets = true;
  const imported = importMany(ticketsToUpdates(tickets, store.projects, (index) => nid(store, `ticket${index}`)));
  return { mode, imported };
}

export function ingestMake(input: MakeInbound): { update: ProjectUpdate; projectId: string } | { error: string } {
  const store = getStore();
  const parsed = makeInboundSchema.parse(input);
  const projectId = resolveProjectId(parsed, store.projects);
  if (!projectId) return { error: "That project is not in the studio." };
  const update = addUpdate({
    projectId,
    source: "make",
    title: parsed.title,
    body: parsed.body,
    author: parsed.author?.trim() || "Make",
    happenedAt: parsed.happenedAt,
    externalRef: parsed.externalRef ? `make:${parsed.externalRef}` : undefined,
  });
  return { update, projectId };
}

export async function dispatchQueued(): Promise<MakeOutboxItem[]> {
  const store = getStore();
  const touched: MakeOutboxItem[] = [];
  for (const item of store.outbox) {
    if (item.status !== "queued") continue;
    const result = await dispatchMake(item);
    item.status = result.status;
    item.detail = result.detail;
    touched.push(item);
  }
  return touched;
}

function importMany(incoming: ProjectUpdate[]): number {
  let count = 0;
  for (const update of incoming) {
    const before = getStore().updates.length;
    addUpdate(update);
    if (getStore().updates.length > before) count += 1;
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
