import { api } from "@/lib/http/api";
import { jsonError } from "@/lib/http/json";
import { readJson } from "@/lib/http/read";
import { idSchema, riskPatchSchema } from "@/lib/http/schemas";
import { getStore, patchRisk } from "@/lib/store/store";

export const dynamic = "force-dynamic";

async function readId(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false as const, response: jsonError(400, "That risk is not in the register.") };
  return { ok: true as const, id: parsed.data };
}

export const GET = api(async (_request, context: { params: Promise<{ id: string }> }) => {
  const id = await readId(context);
  if (!id.ok) return id.response;
  const risk = (await getStore()).risks.find((entry) => entry.id === id.id);
  if (!risk) return jsonError(404, "That risk is not in the register.");
  return Response.json({ risk });
});

export const PATCH = api(async (request, context: { params: Promise<{ id: string }> }) => {
  const id = await readId(context);
  if (!id.ok) return id.response;
  const body = await readJson(request, riskPatchSchema);
  if (!body.ok) return body.response;
  const risk = await patchRisk(id.id, body.data);
  if (!risk) return jsonError(404, "That risk is not in the register.");
  return Response.json({ risk });
}, "write");
