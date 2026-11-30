import { severityFor } from "@/lib/analysis/score";
import { getStore } from "@/lib/store/store";
import { SEVERITIES, STATUSES, type Severity, type RiskStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const store = getStore();
  const url = new URL(request.url);
  const projectId = url.searchParams.get("project") ?? undefined;
  const status = url.searchParams.get("status") ?? undefined;
  const severity = url.searchParams.get("severity") ?? undefined;
  const probability = numberParam(url.searchParams.get("probability"));
  const impact = numberParam(url.searchParams.get("impact"));
  const risks = store.risks.filter((risk) => {
    if (projectId && risk.projectId !== projectId) return false;
    if (status && isStatus(status) && risk.status !== status) return false;
    if (severity && isSeverity(severity) && severityFor(risk.probability, risk.impact) !== severity) return false;
    if (probability && risk.probability !== probability) return false;
    if (impact && risk.impact !== impact) return false;
    return true;
  });
  return Response.json({ risks });
}

function numberParam(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return parsed >= 1 && parsed <= 5 ? parsed : undefined;
}

function isStatus(value: string): value is RiskStatus {
  return (STATUSES as readonly string[]).includes(value);
}

function isSeverity(value: string): value is Severity {
  return (SEVERITIES as readonly string[]).includes(value);
}
