import { runAnalysis } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const json = (await request.json().catch(() => ({}))) as { projectId?: string };
  try {
    const result = await runAnalysis({ projectId: json.projectId });
    return Response.json(result);
  } catch {
    return Response.json({ error: "Analysis failed. The register was not changed." }, { status: 500 });
  }
}
