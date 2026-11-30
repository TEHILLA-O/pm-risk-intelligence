import { syncSheets } from "@/lib/store/store";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await syncSheets();
    return Response.json(result);
  } catch {
    return Response.json({ error: "Sheets could not be read." }, { status: 502 });
  }
}
