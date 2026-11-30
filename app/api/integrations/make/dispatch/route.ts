import { api } from "@/lib/http/api";
import { dispatchQueued } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export const POST = api(async () => {
  const events = await dispatchQueued();
  return Response.json({ dispatched: events.length, events });
}, "admin");
