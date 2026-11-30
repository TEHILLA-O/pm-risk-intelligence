import { api } from "@/lib/http/api";
import { readQuery } from "@/lib/http/read";
import { projectQuerySchema } from "@/lib/http/schemas";
import { buildTrend, trendWeekEnds } from "@/lib/analysis/trend";
import { getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const GET = api(async (request) => {
  const query = readQuery(request, projectQuerySchema);
  if (!query.ok) return query.response;
  const store = await getStore();
  const risks = store.risks.filter((risk) => !query.data.project || risk.projectId === query.data.project);
  return Response.json({ points: buildTrend(risks, trendWeekEnds(new Date())) });
});
