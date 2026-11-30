import { api } from "@/lib/http/api";
import { jsonError } from "@/lib/http/json";
import { readJson } from "@/lib/http/read";
import { analyzeBodySchema } from "@/lib/http/schemas";
import { runAnalysis } from "@/lib/store/store";
import { log } from "@/lib/observe/log";
import { captureException } from "@/lib/observe/sentry";

export const dynamic = "force-dynamic";

export const POST = api(async (request) => {
  const body = await readJson(request, analyzeBodySchema);
  if (!body.ok) return body.response;
  try {
    const result = await runAnalysis({ projectId: body.data.projectId });
    return Response.json(result);
  } catch (error) {
    log("error", "analysis.failed", { message: error instanceof Error ? error.message : "error" });
    await captureException(error, { path: "/api/analyze" });
    return jsonError(500, "Analysis failed. The register was not changed.");
  }
}, "write");
