import { createHmac, timingSafeEqual } from "node:crypto";
import type { Role } from "@/lib/auth/types";

export const SESSION_COOKIE = "marlow_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

export type SessionPayload = { role: Exclude<Role, "reader">; exp: number };

export function signingSecret(): string | null {
  const secret = process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || process.env.EDITOR_PASSWORD;
  return secret && secret.length > 0 ? secret : null;
}

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export function issueSession(role: SessionPayload["role"], now = Date.now()): string {
  const secret = signingSecret();
  if (!secret) throw new Error("Sign in is not turned on.");
  const payload: SessionPayload = { role, exp: now + SESSION_TTL_SECONDS * 1000 };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function readSession(token: string | undefined | null, now = Date.now()): SessionPayload | null {
  const secret = signingSecret();
  if (!secret || !token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = sign(body, secret);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if ((payload.role !== "admin" && payload.role !== "editor") || typeof payload.exp !== "number") return null;
    if (payload.exp <= now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionCookie(token: string, secure: boolean): string {
  const parts = [`${SESSION_COOKIE}=${token}`, "HttpOnly", "Path=/", "SameSite=Lax", `Max-Age=${SESSION_TTL_SECONDS}`];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(secure: boolean): string {
  const parts = [`${SESSION_COOKIE}=`, "HttpOnly", "Path=/", "SameSite=Lax", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function cookieFromHeader(header: string | null): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return rest.join("=");
  }
  return undefined;
}

export function requestIsSecure(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (proto) return proto === "https";
  return new URL(request.url).protocol === "https:";
}
