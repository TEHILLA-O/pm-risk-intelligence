import { syncNotion } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await syncNotion();
    return Response.json(result);
  } catch {
    return Response.json({ error: "Notion could not be read." }, { status: 502 });
  }
}
