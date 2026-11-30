import { getStore } from "@/lib/store/store";
import { isOpenStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export function GET() {
  const store = getStore();
  return Response.json({
    projects: store.projects.map((project) => ({
      ...project,
      openRisks: store.risks.filter((risk) => risk.projectId === project.id && isOpenStatus(risk.status)).length,
    })),
  });
}
