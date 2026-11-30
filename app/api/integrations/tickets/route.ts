import { syncTickets } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await syncTickets();
    return Response.json(result);
  } catch {
    return Response.json({ error: "Tickets could not be read." }, { status: 502 });
  }
}
