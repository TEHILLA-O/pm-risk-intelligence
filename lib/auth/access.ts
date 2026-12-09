import "server-only";

import { cookies } from "next/headers";
import { COPY } from "@/lib/labels";
import { cookieFromHeader, readSession } from "@/lib/auth/token";
import { apiKeyConfigured, apiKeyMatches, authConfigured, presentedApiKey } from "@/lib/auth/passwords";
import type { PublicAccess, Role } from "@/lib/auth/types";
import { jsonError } from "@/lib/http/json";
import { databaseUrl } from "@/lib/store/postgres";
import { clientKey } from "@/lib/http/rate-limit";
import type { Actor } from "@/lib/auth/actor";

export function describeAccess(sessionRole: Role | null, viaApiKey: boolean): PublicAccess {
  const role: Role = viaApiKey ? "admin" : sessionRole ?? "reader";
  const signedIn = role === "admin" || role === "editor";
  return {
    authMode: authConfigured() ? "password" : "demo",
    persistence: databaseUrl() ? "postgres" : "memory",
    signedIn: signedIn || viaApiKey,
    role,
    canWrite: role === "admin" || role === "editor",
    canAdmin: role === "admin",
  };
}

export async function accessFromRequest(request: Request): Promise<PublicAccess> {
  const viaApiKey = apiKeyMatches(presentedApiKey(request));
  const session = readSession(cookieFromHeader(request.headers.get("cookie")));
  return describeAccess(session?.role ?? null, viaApiKey);
}

export async function pageAccess(): Promise<PublicAccess> {
  const jar = await cookies();
  const session = readSession(jar.get("marlow_session")?.value);
  return describeAccess(session?.role ?? null, false);
}

export function actorFor(access: PublicAccess, request: Request): Actor {
  const viaApiKey = apiKeyMatches(presentedApiKey(request));
  return {
    id: viaApiKey ? "api_key" : access.signedIn ? "session" : "public",
    role: access.role,
    ip: clientKey(request),
  };
}

export function writeReason(access: PublicAccess): string | undefined {
  if (access.canWrite) return undefined;
  return access.authMode === "demo" ? COPY.lockedDemo : COPY.signInShort;
}

export function adminReason(access: PublicAccess): string | undefined {
  if (access.canAdmin) return undefined;
  if (access.authMode === "demo") return COPY.lockedDemo;
  if (!access.signedIn) return COPY.signInShort;
  return COPY.adminOnly;
}

export function denialMessage(access: PublicAccess, minimum: "editor" | "admin"): string | null {
  const denied = requireAccess(access, minimum);
  if (!denied) return null;
  if (denied.status === 403 && access.canWrite) return "An admin has to approve that.";
  if (denied.status === 403) return "This site is read only. Set an admin password to make changes.";
  if (!authConfigured() && apiKeyConfigured()) return "This request needs an API key.";
  return "Sign in to change the register.";
}

export function requireAccess(access: PublicAccess, minimum: "editor" | "admin"): Response | null {
  const allowed = minimum === "admin" ? access.canAdmin : access.canWrite;
  if (allowed) return null;
  if (!authConfigured() && !apiKeyConfigured()) {
    return jsonError(403, "This site is read only. Set an admin password to make changes.");
  }
  if (minimum === "admin" && access.canWrite) return jsonError(403, "An admin has to approve that.");
  if (!authConfigured() && apiKeyConfigured()) return jsonError(401, "This request needs an API key.");
  return jsonError(401, "Sign in to change the register.");
}
