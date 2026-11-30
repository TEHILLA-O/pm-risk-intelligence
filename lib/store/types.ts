import type { Draft, MakeOutboxItem, Project, ProjectUpdate, Risk, RunSummary } from "@/lib/types";

export type Store = {
  projects: Project[];
  updates: ProjectUpdate[];
  risks: Risk[];
  drafts: Draft[];
  outbox: MakeOutboxItem[];
  lastRun: RunSummary | null;
  flags: { sheets: boolean; notion: boolean; tickets: boolean };
  seq: number;
};

export function emptyStore(): Store {
  return {
    projects: [],
    updates: [],
    risks: [],
    drafts: [],
    outbox: [],
    lastRun: null,
    flags: { sheets: false, notion: false, tickets: false },
    seq: 100,
  };
};
