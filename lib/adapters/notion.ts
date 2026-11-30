import { fetchOutbound } from "@/lib/http/outbound";
import type { Project, ProjectUpdate } from "@/lib/types";
import { matchProject } from "@/lib/adapters/sheets";

type NotionProperty = {
  type?: string;
  title?: { plain_text?: string }[];
  rich_text?: { plain_text?: string }[];
  select?: { name?: string } | null;
  date?: { start?: string } | null;
};

export type NotionPageLike = {
  id: string;
  properties: Record<string, NotionProperty>;
};

function plain(property: NotionProperty | undefined): string {
  if (!property) return "";
  if (property.title) return property.title.map((part) => part.plain_text ?? "").join("").trim();
  if (property.rich_text) return property.rich_text.map((part) => part.plain_text ?? "").join("").trim();
  if (property.select?.name) return property.select.name;
  if (property.date?.start) return property.date.start;
  return "";
}

export function notionPagesToUpdates(
  pages: NotionPageLike[],
  projects: Project[],
  now: Date,
  idFor: (index: number) => string,
): ProjectUpdate[] {
  const updates: ProjectUpdate[] = [];
  pages.forEach((page, index) => {
    const title = plain(page.properties.Name) || plain(page.properties.Title);
    const body = plain(page.properties.Notes) || plain(page.properties.Body) || title;
    const projectName = plain(page.properties.Project);
    const author = plain(page.properties.Author) || "Notion";
    const date = plain(page.properties.Date);
    const project = matchProject(projectName, projects);
    if (!project || !title || !body) return;
    updates.push({
      id: idFor(index),
      projectId: project.id,
      source: "notion",
      title,
      body,
      author,
      happenedAt: date ? new Date(date).toISOString() : now.toISOString(),
      externalRef: `notion:${page.id}`,
      processed: false,
    });
  });
  return updates;
}

export function notionMode(): "live" | "mock" {
  return process.env.NOTION_API_KEY && process.env.NOTION_DATABASE_ID ? "live" : "mock";
}

export async function fetchNotionPages(): Promise<NotionPageLike[]> {
  const key = process.env.NOTION_API_KEY;
  const database = process.env.NOTION_DATABASE_ID;
  if (!key || !database) return [];
  const response = await fetchOutbound(
    `https://api.notion.com/v1/databases/${database}/query`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "notion-version": "2022-06-28",
        "content-type": "application/json",
      },
      body: JSON.stringify({ page_size: 20 }),
    },
    { timeoutMs: 12_000, retries: 2 },
  );
  if (!response.ok) throw new Error(`Notion request failed (${response.status}).`);
  const payload = (await response.json()) as { results?: NotionPageLike[] };
  return payload.results ?? [];
}
