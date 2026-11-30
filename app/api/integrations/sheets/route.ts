import { api } from "@/lib/http/api";
import { syncSheets } from "@/lib/store/store";
import { jsonError } from "@/lib/http/json";
import { log } from "@/lib/observe/log";

export const dynamic = "force-dynamic";

export const POST = api(async () => {
  try {
    return Response.json(await syncSheets());
  } catch (error) {
    log("error", "sheets.failed", { message: error instanceof Error ? error.message : "error" });
    return jsonError(502, "Sheets could not be read.");
  }
}, "write");
