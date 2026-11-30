import { sameTheme } from "@/lib/analysis/identify";
import { reviewWindow } from "@/lib/analysis/score";
import { PLAYBOOK } from "@/lib/analysis/playbooks";
import { addUtcDays, isoDate, stripHyphens } from "@/lib/format";
import {
  asScore,
  isOnRegister,
  type Candidate,
  type HistoryPoint,
  type ProjectUpdate,
  type Risk,
} from "@/lib/types";

export type ApplyResult = {
  risks: Risk[];
  created: Risk[];
  merged: { riskId: string; updateIds: string[] }[];
};

let counter = 0;

export function nextId(prefix: string, now: Date): string {
  counter += 1;
  return `${prefix}_${now.getTime().toString(36)}_${counter.toString(36)}`;
}

function excerptFor(update: ProjectUpdate | undefined, fallback: string): string {
  const source = update?.body || fallback;
  const clean = stripHyphens(source);
  return clean.length > 180 ? `${clean.slice(0, 177).trim()}...` : clean;
}

function fillCandidate(candidate: Candidate, lead: string): Candidate {
  const play = PLAYBOOK[candidate.category];
  const owner = stripHyphens(candidate.owner || lead || "Unassigned");
  const probability = asScore(candidate.probability);
  const impact = asScore(candidate.impact);
  return {
    ...candidate,
    title: stripHyphens(candidate.title),
    summary: stripHyphens(candidate.summary),
    owner,
    probability,
    impact,
    reviewInDays: candidate.reviewInDays || reviewWindow(probability, impact),
    triggers:
      candidate.triggers.length > 0
        ? candidate.triggers.map((trigger) => ({
            condition: stripHyphens(trigger.condition),
            threshold: stripHyphens(trigger.threshold),
          }))
        : play.triggers.map((trigger) => ({ ...trigger })),
    mitigations:
      candidate.mitigations.length > 0
        ? candidate.mitigations.map((item) => ({
            action: stripHyphens(item.action),
            owner: stripHyphens(item.owner || owner),
            effort: item.effort,
          }))
        : play.mitigations.map((item) => ({ action: item.action, owner, effort: item.effort })),
    evidenceUpdateIds: [...candidate.evidenceUpdateIds],
  };
}

export function applyCandidates(
  existing: Risk[],
  rawCandidates: Candidate[],
  updates: ProjectUpdate[],
  leads: Map<string, string>,
  now: Date,
): ApplyResult {
  const risks = existing.map(cloneRisk);
  const updatesById = new Map(updates.map((update) => [update.id, update]));
  const created: Risk[] = [];
  const merged: { riskId: string; updateIds: string[] }[] = [];

  const candidates = rawCandidates
    .filter((candidate) => candidate.confidence >= 0.3)
    .map((candidate) => fillCandidate(candidate, leads.get(candidate.projectId) ?? "Unassigned"));

  for (const candidate of candidates) {
    const evidence = candidate.evidenceUpdateIds.filter((id) => updatesById.has(id));
    if (evidence.length === 0) continue;

    const match = risks.find(
      (risk) => isOnRegister(risk.status) && sameTheme(risk, candidate),
    );

    if (!match) {
      const risk = createRisk(candidate, evidence, updatesById, now);
      risks.push(risk);
      created.push(risk);
      continue;
    }

    const fresh = evidence.filter((id) => !match.signals.some((signal) => signal.updateId === id));
    if (fresh.length === 0) continue;

    const beforeP = match.probability;
    const beforeI = match.impact;
    const beforeStatus = match.status;
    let probability = Math.max(match.probability, candidate.probability);
    if (candidate.probability <= match.probability) {
      probability = Math.min(5, match.probability + 1);
    }
    match.probability = asScore(probability);
    match.impact = asScore(Math.max(match.impact, candidate.impact));
    if (match.status === "accepted" && match.probability * match.impact >= 15 && match.probability * match.impact > beforeP * beforeI) {
      match.status = "emerging";
    }
    for (const id of fresh) {
      match.signals.push({
        updateId: id,
        excerpt: excerptFor(updatesById.get(id), candidate.summary),
        seenAt: now.toISOString(),
      });
    }
    match.updatedAt = now.toISOString();
    match.summary = candidate.summary || match.summary;
    if (match.probability !== beforeP || match.impact !== beforeI || match.status !== beforeStatus) {
      match.history.push(point(match, now));
    }
    merged.push({ riskId: match.id, updateIds: fresh });
  }

  return { risks, created, merged };
}

function createRisk(
  candidate: Candidate,
  evidence: string[],
  updatesById: Map<string, ProjectUpdate>,
  now: Date,
): Risk {
  const id = nextId("risk", now);
  const history: HistoryPoint[] = [
    {
      at: now.toISOString(),
      probability: candidate.probability,
      impact: candidate.impact,
      status: "emerging",
    },
  ];
  return {
    id,
    projectId: candidate.projectId,
    title: candidate.title,
    summary: candidate.summary,
    category: candidate.category,
    probability: candidate.probability,
    impact: candidate.impact,
    status: "emerging",
    owner: candidate.owner,
    triggers: candidate.triggers.map((trigger) => ({ ...trigger, id: nextId("trg", now) })),
    reviewDate: isoDate(addUtcDays(now, candidate.reviewInDays)),
    openedAt: now.toISOString(),
    updatedAt: now.toISOString(),
    mitigations: candidate.mitigations.map((item) => ({
      ...item,
      id: nextId("mit", now),
      status: "proposed" as const,
    })),
    signals: evidence.map((updateId) => ({
      updateId,
      excerpt: excerptFor(updatesById.get(updateId), candidate.summary),
      seenAt: now.toISOString(),
    })),
    history,
  };
}

function point(risk: Risk, now: Date): HistoryPoint {
  return {
    at: now.toISOString(),
    probability: risk.probability,
    impact: risk.impact,
    status: risk.status,
  };
}

function cloneRisk(risk: Risk): Risk {
  return {
    ...risk,
    triggers: risk.triggers.map((trigger) => ({ ...trigger })),
    mitigations: risk.mitigations.map((item) => ({ ...item })),
    signals: risk.signals.map((signal) => ({ ...signal })),
    history: risk.history.map((item) => ({ ...item })),
  };
}

export function runSentence(run: {
  updatesConsidered: number;
  created: number;
  merged: number;
}): string {
  if (run.updatesConsidered === 0) {
    return "No new updates to review. The register is unchanged.";
  }
  const updateWord = run.updatesConsidered === 1 ? "update" : "updates";
  const bits = [`Reviewed ${run.updatesConsidered} ${updateWord}.`];
  if (run.created > 0) {
    bits.push(`Opened ${run.created} ${run.created === 1 ? "risk" : "risks"}.`);
  }
  if (run.merged > 0) {
    bits.push(
      `Updated ${run.merged} existing ${run.merged === 1 ? "risk" : "risks"} with a repeated signal.`,
    );
  }
  if (run.created === 0 && run.merged === 0) {
    bits.push("No new risk crossed the threshold.");
  }
  return bits.join(" ");
}
