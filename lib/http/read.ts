import { z } from "zod";
import { jsonError, MAX_BODY_BYTES } from "@/lib/http/json";

export async function readJson<T>(request: Request, schema: z.ZodType<T>): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("multipart/")) return { ok: false, response: jsonError(415, "File uploads are not accepted.") };
  if (type && !type.includes("json")) return { ok: false, response: jsonError(415, "Send the body as JSON.") };
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { ok: false, response: jsonError(413, "That request is too large.") };
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return { ok: false, response: jsonError(413, "That request is too large.") };
  let json: unknown = {};
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      return { ok: false, response: jsonError(400, "The body could not be read.") };
    }
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) return { ok: false, response: jsonError(400, "The request could not be read.") };
  return { ok: true, data: parsed.data };
}

export function readQuery<T>(request: Request, schema: z.ZodType<T>): { ok: true; data: T } | { ok: false; response: Response } {
  const url = new URL(request.url);
  const raw: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    if (value !== "") raw[key] = value;
  });
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, response: jsonError(400, "Those filters could not be read.") };
  return { ok: true, data: parsed.data };
}
