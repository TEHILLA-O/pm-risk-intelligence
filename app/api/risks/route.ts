import { api } from "@/lib/http/api";
import { readQuery } from "@/lib/http/read";
import { riskQuerySchema } from "@/lib/http/schemas";
import { severityFor } from "@/lib/analysis/score";
import { getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const GET = api(async (request) => {
  const query = readQuery(request, riskQuerySchema);
  if (!query.ok) return query.response;
  const store = await getStore();
  const { project, status, severity, probability, impact } = query.data;
  const risks = store.risks.filter((risk) => {
    if (project && risk.projectId !== project) return false;
    if (status && risk.status !== status) return false;
    if (severity && severityFor(risk.probability, risk.impact) !== severity) return false;
    if (probability && risk.probability !== probability) return false;
    if (impact && risk.impact !== impact) return false;
    return true;
  });
  return Response.json({ risks });
});
