import { api } from "@/lib/http/api";
import { jsonError } from "@/lib/http/json";
import { readJson } from "@/lib/http/read";
import { draftBodySchema } from "@/lib/http/schemas";
import { createDraft, getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  return Response.json({ drafts: (await getStore()).drafts });
});

export const POST = api(async (request) => {
  const body = await readJson(request, draftBodySchema);
  if (!body.ok) return body.response;
  const draft = await createDraft(body.data.riskId, body.data.channel);
  if (!draft) return jsonError(404, "That risk is not in the register.");
  return Response.json({ draft }, { status: 201 });
}, "write");
