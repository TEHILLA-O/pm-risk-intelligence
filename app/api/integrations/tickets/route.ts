import { api } from "@/lib/http/api";
import { jsonError } from "@/lib/http/json";
import { log } from "@/lib/observe/log";
import { syncTickets } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const POST = api(async () => {
  try {
    return Response.json(await syncTickets());
  } catch (error) {
    log("error", "tickets.failed", { message: error instanceof Error ? error.message : "error" });
    return jsonError(502, "Tickets could not be read.");
  }
}, "write");
