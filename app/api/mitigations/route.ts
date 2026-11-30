import { api } from "@/lib/http/api";
import { getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const store = await getStore();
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
});
