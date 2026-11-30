import { buildHeatmap } from "@/lib/analysis/heatmap";
import { getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const projectId = new URL(request.url).searchParams.get("project");
  const risks = getStore().risks.filter((risk) => !projectId || risk.projectId === projectId);
  return Response.json({ cells: buildHeatmap(risks) });
}
