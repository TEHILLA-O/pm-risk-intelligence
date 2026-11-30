import { fetchOutbound } from "@/lib/http/outbound";
import type { Project, ProjectUpdate } from "@/lib/types";
import { matchProject } from "@/lib/adapters/sheets";

export type Ticket = {
  key: string;
  project: string;
  summary: string;
  description: string;
  reporter: string;
  updated: string;
};

export function ticketsToUpdates(
  tickets: Ticket[],
  projects: Project[],
  idFor: (index: number) => string,
): ProjectUpdate[] {
  const updates: ProjectUpdate[] = [];
  tickets.forEach((ticket, index) => {
    const project = matchProject(ticket.project, projects);
    if (!project || !ticket.summary) return;
    updates.push({
      id: idFor(index),
      projectId: project.id,
      source: "ticket",
      title: ticket.summary,
      body: ticket.description || ticket.summary,
      author: ticket.reporter || "Tickets",
      happenedAt: ticket.updated,
      externalRef: `ticket:${ticket.key}`,
      ticketKey: ticket.key,
      processed: false,
    });
  });
  return updates;
}

export function ticketsMode(): "live" | "mock" {
  return process.env.JIRA_BASE_URL && process.env.JIRA_EMAIL && process.env.JIRA_API_TOKEN ? "live" : "mock";
}

export async function fetchJiraTickets(): Promise<Ticket[]> {
  const base = process.env.JIRA_BASE_URL?.replace(/\/$/, "");
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_API_TOKEN;
  if (!base || !email || !token) return [];
  const jql = process.env.JIRA_JQL || "statusCategory != Done ORDER BY updated DESC";
  const url = `${base}/rest/api/3/search?jql=${encodeURIComponent(jql)}&maxResults=20&fields=summary,description,reporter,updated,project`;
  const response = await fetchOutbound(
    url,
    {
      headers: {
        authorization: `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`,
        accept: "application/json",
      },
    },
    { timeoutMs: 12_000, retries: 2 },
  );
  if (!response.ok) throw new Error(`Ticket request failed (${response.status}).`);
  const payload = (await response.json()) as {
    issues?: {
      key: string;
      fields?: {
        summary?: string;
        description?: unknown;
        updated?: string;
        reporter?: { displayName?: string };
        project?: { name?: string };
      };
    }[];
  };
  return (payload.issues ?? []).map((issue) => ({
    key: issue.key.replace("-", " "),
    project: issue.fields?.project?.name ?? "",
    summary: issue.fields?.summary ?? "",
    description: flattenDescription(issue.fields?.description),
    reporter: issue.fields?.reporter?.displayName ?? "Tickets",
    updated: issue.fields?.updated ?? new Date().toISOString(),
  }));
}

function flattenDescription(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value !== "object") return "";
  const node = value as { text?: string; content?: unknown[] };
  const own = node.text ?? "";
  const nested = Array.isArray(node.content) ? node.content.map(flattenDescription).join(" ") : "";
  return `${own} ${nested}`.trim();
}
