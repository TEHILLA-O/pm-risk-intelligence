export const MAX_BODY_BYTES = 64 * 1024;

export function jsonError(status: number, error: string, extra?: Record<string, string>): Response {
  return Response.json({ error, ...extra }, { status });
}

export function withHeaders(response: Response, headers: Record<string, string>): Response {
  const next = new Response(response.body, response);
  for (const [key, value] of Object.entries(headers)) next.headers.set(key, value);
  return next;
}
