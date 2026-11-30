const RETRY_STATUSES = new Set([429, 502, 503, 504]);

export type OutboundOptions = {
  timeoutMs?: number;
  retries?: number;
  wait?: (ms: number) => Promise<void>;
};

const defaultWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function safeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return "invalid-url";
  }
}

export async function fetchOutbound(url: string, init: RequestInit = {}, options: OutboundOptions = {}): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 8000;
  const retries = options.retries ?? 2;
  const wait = options.wait ?? defaultWait;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      if (RETRY_STATUSES.has(response.status) && attempt < retries) {
        await wait(150 * 3 ** attempt);
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt >= retries) break;
      await wait(150 * 3 ** attempt);
    }
  }

  if (lastError instanceof Error && lastError.name === "TimeoutError") {
    throw new Error("The outbound request timed out.");
  }
  throw lastError instanceof Error ? lastError : new Error("The outbound request failed.");
}
