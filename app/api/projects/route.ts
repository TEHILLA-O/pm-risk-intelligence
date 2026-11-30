import { api } from "@/lib/http/api";
import { getStore } from "@/lib/store/store";
import { isOpenStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const store = await getStore();
  return Response.json({
    projects: store.projects.map((project) => ({
      ...project,
      openRisks: store.risks.filter((risk) => risk.projectId === project.id && isOpenStatus(risk.status)).length,
    })),
  });
});
