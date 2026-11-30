import { fetchOutbound } from "@/lib/http/outbound";
import type { Project, ProjectUpdate, UpdateSource } from "@/lib/types";

export type SheetRow = {
  project: string;
  date: string;
  author: string;
  title: string;
  body: string;
  ticket: string;
};

const HEADER_HINTS = ["project", "date", "author", "title", "body", "ticket"];

export function parseSheetValues(values: string[][]): SheetRow[] {
  if (values.length === 0) return [];
  const first = values[0].map((cell) => cell.trim().toLowerCase());
  const hasHeader = HEADER_HINTS.filter((hint) => first.includes(hint)).length >= 2;
  const rows = hasHeader ? values.slice(1) : values;
  return rows
    .map((row) => ({
      project: (row[0] ?? "").trim(),
      date: (row[1] ?? "").trim(),
      author: (row[2] ?? "").trim(),
      title: (row[3] ?? "").trim(),
      body: (row[4] ?? "").trim(),
      ticket: (row[5] ?? "").trim(),
    }))
    .filter((row) => row.project && row.title && row.body);
}

export function sheetRowsToUpdates(
  rows: SheetRow[],
  projects: Project[],
  now: Date,
  idFor: (index: number) => string,
): ProjectUpdate[] {
  const updates: ProjectUpdate[] = [];
  rows.forEach((row, index) => {
    const project = matchProject(row.project, projects);
    if (!project) return;
    updates.push({
      id: idFor(index),
      projectId: project.id,
      source: "google_sheets" satisfies UpdateSource,
      title: row.title,
      body: row.body,
      author: row.author || "Sheets",
      happenedAt: row.date ? normalizeDate(row.date, now) : now.toISOString(),
      externalRef: `sheet:${project.id}:${row.title}:${row.date}`,
      ticketKey: row.ticket || undefined,
      processed: false,
    });
  });
  return updates;
}

export function matchProject(name: string, projects: Project[]): Project | undefined {
  const needle = name.trim().toLowerCase();
  return projects.find(
    (project) => project.name.toLowerCase() === needle || project.client.toLowerCase() === needle || project.id === name,
  );
}

function normalizeDate(value: string, now: Date): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return now.toISOString();
  return new Date(parsed).toISOString();
}

export function sheetsMode(): "live" | "mock" {
  return process.env.GOOGLE_SHEETS_API_KEY && process.env.GOOGLE_SHEETS_ID ? "live" : "mock";
}

export async function fetchSheetValues(): Promise<string[][]> {
  const id = process.env.GOOGLE_SHEETS_ID;
  const key = process.env.GOOGLE_SHEETS_API_KEY;
  const range = process.env.GOOGLE_SHEETS_RANGE || "Updates!A1:F200";
  if (!id || !key) return [];
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values/${encodeURIComponent(range)}?key=${encodeURIComponent(key)}`;
  const response = await fetchOutbound(url, {}, { timeoutMs: 12_000, retries: 2 });
  if (!response.ok) {
    throw new Error(`Sheets request failed (${response.status}).`);
  }
  const payload = (await response.json()) as { values?: string[][] };
  return payload.values ?? [];
}
