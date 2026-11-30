import { getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export function GET() {
  const store = getStore();
  const mitigations = store.risks.flatMap((risk) =>
    risk.mitigations.map((item) => ({
      ...item,
      riskId: risk.id,
      riskTitle: risk.title,
      projectId: risk.projectId,
      riskStatus: risk.status,
    })),
  );
  return Response.json({ mitigations });
}
