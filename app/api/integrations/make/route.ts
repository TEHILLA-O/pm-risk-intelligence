import { inboundAuthorized, makeInboundSchema } from "@/lib/adapters/make";
import { ingestMake, runAnalysis } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!inboundAuthorized(request.headers.get("x-make-secret"))) {
    return Response.json({ error: "The Make secret does not match." }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = makeInboundSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "The Make payload needs a title, a body, and a project." }, { status: 400 });
  }
  const ingested = ingestMake(parsed.data);
  if ("error" in ingested) return Response.json({ error: ingested.error }, { status: 400 });
  if (parsed.data.analyze === false) return Response.json({ update: ingested.update, analyzed: false }, { status: 201 });
  const analysis = await runAnalysis({ projectId: ingested.projectId });
  return Response.json({ update: ingested.update, analyzed: true, ...analysis }, { status: 201 });
}
