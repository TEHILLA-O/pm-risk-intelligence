import { z } from "zod";
import { getStore, addUpdate } from "@/lib/store/store";
import { SOURCES } from "@/lib/types";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(3).max(180),
  body: z.string().min(3).max(4000),
  author: z.string().min(2).max(80),
  source: z.enum(SOURCES).optional(),
});

export function GET(request: Request) {
  const store = getStore();
  const url = new URL(request.url);
  const projectId = url.searchParams.get("project") ?? undefined;
  const source = url.searchParams.get("source") ?? undefined;
  const updates = store.updates.filter((update) => {
    if (projectId && update.projectId !== projectId) return false;
    if (source && update.source !== source) return false;
    return true;
  });
  return Response.json({ updates });
}

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "The update needs a title, a body, an author, and a project." }, { status: 400 });
  }
  const store = getStore();
  if (!store.projects.some((project) => project.id === parsed.data.projectId)) {
    return Response.json({ error: "That project is not in the studio." }, { status: 400 });
  }
  const update = addUpdate({ ...parsed.data, source: parsed.data.source ?? "manual" });
  return Response.json({ update }, { status: 201 });
}
