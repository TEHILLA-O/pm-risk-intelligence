import { api } from "@/lib/http/api";
import { jsonError } from "@/lib/http/json";
import { readJson, readQuery } from "@/lib/http/read";
import { updateBodySchema, updateQuerySchema } from "@/lib/http/schemas";
import { addUpdate, getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const GET = api(async (request) => {
  const query = readQuery(request, updateQuerySchema);
  if (!query.ok) return query.response;
  const store = await getStore();
  const updates = store.updates.filter((update) => {
    if (query.data.project && update.projectId !== query.data.project) return false;
    if (query.data.source && update.source !== query.data.source) return false;
    return true;
  });
  return Response.json({ updates });
});

export const POST = api(async (request) => {
  const body = await readJson(request, updateBodySchema);
  if (!body.ok) return body.response;
  const store = await getStore();
  if (!store.projects.some((project) => project.id === body.data.projectId)) {
    return jsonError(400, "That project is not in the studio.");
  }
  const update = await addUpdate({ ...body.data, source: body.data.source ?? "manual" });
  return Response.json({ update }, { status: 201 });
}, "write");
