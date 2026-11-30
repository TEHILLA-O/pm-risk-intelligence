import { api } from "@/lib/http/api";
import { buildHealth } from "@/lib/observe/health";
import { log } from "@/lib/observe/log";
import { DatabaseNotReady } from "@/lib/store/postgres";
import { getStore } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  try {
    const store = await getStore();
    return Response.json(buildHealth({ projects: store.projects.length, risks: store.risks.length, updates: store.updates.length }));
  } catch (error) {
    const message = error instanceof DatabaseNotReady ? error.message : "The database could not be reached.";
    log("error", "health.failed", { message: error instanceof Error ? error.message : "error" });
    return Response.json({ ...buildHealth({ projects: 0, risks: 0, updates: 0 }), ok: false, error: message }, { status: 503 });
  }
});
