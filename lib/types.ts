export const CATEGORIES = [
  "schedule",
  "budget",
  "vendor",
  "scope",
  "people",
  "quality",
  "compliance",
  "technical",
  "stakeholder",
] as const;

export const STATUSES = [
  "emerging",
  "active",
  "mitigating",
  "mitigated",
  "accepted",
  "closed",
] as const;

export const SOURCES = [
  "status_note",
  "ticket",
  "google_sheets",
  "notion",
  "make",
  "manual",
] as const;

export const EFFORTS = ["small", "medium", "large"] as const;

export const SEVERITIES = ["low", "medium", "high", "critical"] as const;

export const OPEN_STATUSES = ["emerging", "active", "mitigating"] as const;

export type Category = (typeof CATEGORIES)[number];
export type RiskStatus = (typeof STATUSES)[number];
export type UpdateSource = (typeof SOURCES)[number];
export type Effort = (typeof EFFORTS)[number];
export type Severity = (typeof SEVERITIES)[number];
export type Score = 1 | 2 | 3 | 4 | 5;
export type ModelId = "gemini" | "groq" | "openai" | "rules";

export type ProjectHealth = "steady" | "watch" | "pressure";

export type Project = {
  id: string;
  name: string;
  client: string;
  lead: string;
  phase: string;
  health: ProjectHealth;
};

export type ProjectUpdate = {
  id: string;
  projectId: string;
  source: UpdateSource;
  title: string;
  body: string;
  author: string;
  happenedAt: string;
  externalRef?: string;
  ticketKey?: string;
  processed: boolean;
};

export type Mitigation = {
  id: string;
  action: string;
  owner: string;
  effort: Effort;
  status: "proposed" | "accepted" | "done";
};

export type Trigger = {
  id: string;
  condition: string;
  threshold: string;
};

export type RiskSignal = {
  updateId: string;
  excerpt: string;
  seenAt: string;
};

export type HistoryPoint = {
  at: string;
  probability: Score;
  impact: Score;
  status: RiskStatus;
};

export type Risk = {
  id: string;
  projectId: string;
  title: string;
  summary: string;
  category: Category;
  probability: Score;
  impact: Score;
  status: RiskStatus;
  owner: string;
  triggers: Trigger[];
  reviewDate: string;
  openedAt: string;
  updatedAt: string;
  mitigations: Mitigation[];
  signals: RiskSignal[];
  history: HistoryPoint[];
};

export type DraftChannel = "slack" | "email";

export type Draft = {
  id: string;
  riskId: string;
  channel: DraftChannel;
  to: string;
  subject: string;
  body: string;
  status: "draft" | "approved" | "sent" | "failed";
  note: string;
  createdAt: string;
};

export type MakeEventName = "risk.created" | "risk.merged" | "risk.score_changed";

export type MakeOutboxItem = {
  id: string;
  createdAt: string;
  status: "queued" | "sent" | "mock" | "failed";
  event: MakeEventName;
  payload: {
    riskId: string;
    title: string;
    projectId: string;
    project: string;
    probability: Score;
    impact: Score;
    severity: Severity;
    owner: string;
    reviewDate: string;
    status: RiskStatus;
  };
  detail: string;
};

export type RunSummary = {
  id: string;
  at: string;
  model: ModelId;
  usedFallback: boolean;
  updatesConsidered: number;
  candidates: number;
  created: number;
  merged: number;
  mitigations: number;
  openRisks: number;
};

export type Candidate = {
  projectId: string;
  title: string;
  summary: string;
  category: Category;
  probability: Score;
  impact: Score;
  triggers: { condition: string; threshold: string }[];
  owner: string;
  reviewInDays: number;
  mitigations: { action: string; owner: string; effort: Effort }[];
  evidenceUpdateIds: string[];
  confidence: number;
};

export function isScore(value: number): value is Score {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function asScore(value: number): Score {
  const rounded = Math.max(1, Math.min(5, Math.round(value)));
  return rounded as Score;
}

export function isOpenStatus(status: RiskStatus): boolean {
  return status === "emerging" || status === "active" || status === "mitigating";
}

export function isOnRegister(status: RiskStatus): boolean {
  return status !== "mitigated" && status !== "closed";
}
