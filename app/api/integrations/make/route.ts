import { inboundAuthorized } from "@/lib/adapters/make";
import { api } from "@/lib/http/api";
import { jsonError } from "@/lib/http/json";
import { readJson } from "@/lib/http/read";
import { makeBodySchema } from "@/lib/http/schemas";
import { ingestMake, runAnalysis } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const POST = api(async (request) => {
  if (!inboundAuthorized(request.headers.get("x-make-secret"))) {
    return jsonError(401, "The Make secret does not match.");
  }
  const body = await readJson(request, makeBodySchema);
  if (!body.ok) return jsonError(400, "The Make payload needs a title, a body, and a project.");
  const ingested = await ingestMake(body.data);
  if ("error" in ingested) return jsonError(400, ingested.error);
  if (body.data.analyze === false) return Response.json({ update: ingested.update, analyzed: false }, { status: 201 });
  const analysis = await runAnalysis({ projectId: ingested.projectId });
  return Response.json({ update: ingested.update, analyzed: true, ...analysis }, { status: 201 });
}, "write");
