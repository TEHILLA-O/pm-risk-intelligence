import { createHash, timingSafeEqual } from "node:crypto";
import type { SessionPayload } from "@/lib/auth/token";

function same(left: string, right: string): boolean {
  const a = createHash("sha256").update(left).digest();
  const b = createHash("sha256").update(right).digest();
  return timingSafeEqual(a, b);
}

export function authConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD || process.env.EDITOR_PASSWORD);
}

export function apiKeyConfigured(): boolean {
  return Boolean(process.env.API_KEY);
}

export function roleForPassword(password: string): SessionPayload["role"] | null {
  const admin = process.env.ADMIN_PASSWORD;
  const editor = process.env.EDITOR_PASSWORD;
  if (admin && same(password, admin)) return "admin";
  if (editor && same(password, editor)) return "editor";
  return null;
}

export function apiKeyMatches(presented: string | null | undefined): boolean {
  const key = process.env.API_KEY;
  if (!key || !presented) return false;
  return same(presented, key);
}

export function presentedApiKey(request: Request): string | null {
  const header = request.headers.get("x-api-key");
  if (header) return header.trim();
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return null;
}
