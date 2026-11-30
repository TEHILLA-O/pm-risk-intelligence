import { buildTrend, trendWeekEnds } from "@/lib/analysis/trend";
import { getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const projectId = new URL(request.url).searchParams.get("project");
  const store = getStore();
  const risks = store.risks.filter((risk) => !projectId || risk.projectId === projectId);
  return Response.json({ points: buildTrend(risks, trendWeekEnds(new Date())) });
}
