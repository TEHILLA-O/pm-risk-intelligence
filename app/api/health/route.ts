import { configuredModel } from "@/lib/ai/provider";
import { getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export function GET() {
  const store = getStore();
  return Response.json({
    ok: true,
    model: configuredModel(),
    projects: store.projects.length,
    risks: store.risks.length,
    updates: store.updates.length,
  });
}
