import { accessFromRequest, actorFor, requireAccess } from "@/lib/auth/access";
import { runWithActor } from "@/lib/auth/actor";
import { apiKeyConfigured, apiKeyMatches, presentedApiKey } from "@/lib/auth/passwords";
import { corsFor } from "@/lib/http/cors";
import { jsonError, withHeaders } from "@/lib/http/json";
import { clientKey, hitLimit } from "@/lib/http/rate-limit";
import { log } from "@/lib/observe/log";
import { captureException } from "@/lib/observe/sentry";

export type AccessLevel = "public" | "write" | "admin" | "mcp" | "login";

const LIMITS: Record<AccessLevel, { limit: number; windowMs: number }> = {
  public: { limit: 120, windowMs: 60_000 },
  write: { limit: 30, windowMs: 60_000 },
  admin: { limit: 30, windowMs: 60_000 },
  mcp: { limit: 60, windowMs: 60_000 },
  login: { limit: 8, windowMs: 10 * 60_000 },
};

export function api<C>(handler: (request: Request, context: C) => Promise<Response> | Response, access: AccessLevel = "public") {
  return async (request: Request, context: C): Promise<Response> => {
    const cors = corsFor(request);
    if (request.method === "OPTIONS") return withHeaders(new Response(null, { status: 204 }), cors.headers);
    if (cors.blocked) return withHeaders(jsonError(403, "This origin is not allowed."), cors.headers);
    const limit = LIMITS[access];
    const gate = hitLimit(`${access}:${clientKey(request)}`, limit.limit, limit.windowMs);
    if (!gate.ok) {
      return withHeaders(jsonError(429, "Too many requests. Wait a moment and try again."), {
        ...cors.headers,
        "retry-after": String(gate.retryAfter),
      });
    }
    try {
      if (access === "mcp" && apiKeyConfigured() && !apiKeyMatches(presentedApiKey(request))) {
        return withHeaders(jsonError(401, "This endpoint needs an API key."), cors.headers);
      }
      const who = await accessFromRequest(request);
      if (access === "write" || access === "admin") {
        const denied = requireAccess(who, access === "admin" ? "admin" : "editor");
        if (denied) return withHeaders(denied, cors.headers);
      }
      const response = await runWithActor(actorFor(who, request), () => Promise.resolve(handler(request, context)));
      return withHeaders(response, cors.headers);
    } catch (error) {
      const path = new URL(request.url).pathname;
      log("error", "request.failed", { path, message: error instanceof Error ? error.message : "error" });
      await captureException(error, { path });
      return withHeaders(jsonError(500, "Something went wrong. Nothing was changed."), cors.headers);
    }
  };
}
