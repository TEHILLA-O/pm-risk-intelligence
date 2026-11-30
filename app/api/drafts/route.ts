import { z } from "zod";
import { createDraft, getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  riskId: z.string().min(1),
  channel: z.enum(["slack", "email"]),
});

export function GET() {
  return Response.json({ drafts: getStore().drafts });
}

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "A draft needs a risk and a channel." }, { status: 400 });
  }
  const draft = createDraft(parsed.data.riskId, parsed.data.channel);
  if (!draft) return Response.json({ error: "That risk is not in the register." }, { status: 404 });
  return Response.json({ draft }, { status: 201 });
}
