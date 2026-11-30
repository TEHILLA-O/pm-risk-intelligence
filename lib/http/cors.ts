export type CorsDecision = { headers: Record<string, string>; blocked: boolean };

function allowList(): string[] {
  return (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function sameHost(request: Request, origin: string): boolean {
  try {
    const left = new URL(origin);
    const right = new URL(request.url);
    const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    return left.host === (forwarded || right.host);
  } catch {
    return false;
  }
}

export function corsFor(request: Request): CorsDecision {
  const headers: Record<string, string> = {
    "access-control-allow-methods": "GET, POST, PATCH, OPTIONS",
    "access-control-allow-headers": "content-type, authorization, x-api-key, x-make-secret",
    vary: "origin",
  };
  const origin = request.headers.get("origin");
  if (!origin) return { headers, blocked: false };
  const allowed = sameHost(request, origin) || allowList().includes(origin);
  if (!allowed) return { headers, blocked: true };
  headers["access-control-allow-origin"] = origin;
  headers["access-control-allow-credentials"] = "true";
  return { headers, blocked: false };
}
