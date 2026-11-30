import { api } from "@/lib/http/api";
import { jsonError } from "@/lib/http/json";
import { log } from "@/lib/observe/log";
import { syncNotion } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const POST = api(async () => {
  try {
    return Response.json(await syncNotion());
  } catch (error) {
    log("error", "notion.failed", { message: error instanceof Error ? error.message : "error" });
    return jsonError(502, "Notion could not be read.");
  }
}, "write");
