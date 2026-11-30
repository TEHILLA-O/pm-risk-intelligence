import { api } from "@/lib/http/api";
import { jsonError } from "@/lib/http/json";
import { idSchema } from "@/lib/http/schemas";
import { approveDraft } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const POST = api(async (_request, context: { params: Promise<{ id: string }> }) => {
  const { id } = await context.params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return jsonError(400, "That draft is not in the queue.");
  const draft = await approveDraft(parsed.data);
  if (!draft) return jsonError(404, "That draft is not in the queue.");
  return Response.json({ draft });
}, "admin");
