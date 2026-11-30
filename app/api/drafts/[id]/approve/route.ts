import { approveDraft } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const draft = await approveDraft(id);
  if (!draft) return Response.json({ error: "That draft is not in the queue." }, { status: 404 });
  return Response.json({ draft });
}
