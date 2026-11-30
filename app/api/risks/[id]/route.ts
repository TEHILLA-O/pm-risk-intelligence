import { z } from "zod";
import { getStore, patchRisk } from "@/lib/store/store";
import { STATUSES } from "@/lib/types";

export const dynamic = "force-dynamic";

const score = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);

const patchSchema = z.object({
  owner: z.string().min(2).max(80).optional(),
  status: z.enum(STATUSES).optional(),
  reviewDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  probability: score.optional(),
  impact: score.optional(),
  mitigationId: z.string().optional(),
  mitigationStatus: z.enum(["proposed", "accepted", "done"]).optional(),
});

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const risk = getStore().risks.find((entry) => entry.id === id);
  if (!risk) return Response.json({ error: "That risk is not in the register." }, { status: 404 });
  return Response.json({ risk });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const json = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "The register change could not be read." }, { status: 400 });
  }
  const risk = patchRisk(id, parsed.data);
  if (!risk) return Response.json({ error: "That risk is not in the register." }, { status: 404 });
  return Response.json({ risk });
}
