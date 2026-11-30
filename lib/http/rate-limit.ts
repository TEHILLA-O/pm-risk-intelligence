type WindowState = { count: number; start: number };

const windows = new Map<string, WindowState>();

export type LimitResult = { ok: true } | { ok: false; retryAfter: number };

export function hitLimit(key: string, limit: number, windowMs: number, now = Date.now()): LimitResult {
  const current = windows.get(key);
  if (!current || now - current.start >= windowMs) {
    windows.set(key, { count: 1, start: now });
    return { ok: true };
  }
  if (current.count >= limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((windowMs - (now - current.start)) / 1000)) };
  }
  current.count += 1;
  return { ok: true };
}

export function resetLimits(): void {
  windows.clear();
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const raw = forwarded || request.headers.get("x-real-ip")?.trim() || "local";
  return raw.slice(0, 64);
}
