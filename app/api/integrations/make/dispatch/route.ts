import { dispatchQueued } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export async function POST() {
  const events = await dispatchQueued();
  return Response.json({ dispatched: events.length, events });
}
