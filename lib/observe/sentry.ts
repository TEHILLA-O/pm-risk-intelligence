const EVENT_ID = () => crypto.randomUUID().replace(/-/g, "");

export function parseDsn(dsn: string): { key: string; host: string; project: string } | null {
  try {
    const url = new URL(dsn);
    const key = decodeURIComponent(url.username);
    const project = url.pathname.replace(/^\//, "");
    if (!key || !url.host || !project) return null;
    return { key, host: url.host, project };
  } catch {
    return null;
  }
}

export function sentryConfigured(): boolean {
  return Boolean(process.env.SENTRY_DSN && parseDsn(process.env.SENTRY_DSN));
}

export async function captureException(error: unknown, context: Record<string, string> = {}): Promise<void> {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  const parsed = parseDsn(dsn);
  if (!parsed) return;
  const message = error instanceof Error ? error.message : "Unknown error";
  const eventId = EVENT_ID();
  const envelopeHeader = JSON.stringify({ event_id: eventId, dsn });
  const itemHeader = JSON.stringify({ type: "event" });
  const event = JSON.stringify({
    event_id: eventId,
    timestamp: new Date().toISOString(),
    platform: "node",
    level: "error",
    message,
    extra: context,
    exception: {
      values: [{ type: error instanceof Error ? error.name : "Error", value: message }],
    },
  });
  const body = `${envelopeHeader}\n${itemHeader}\n${event}`;
  try {
    await fetch(`https://${parsed.host}/api/${parsed.project}/envelope/?sentry_key=${encodeURIComponent(parsed.key)}`, {
      method: "POST",
      headers: { "content-type": "application/x-sentry-envelope" },
      body,
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // A reporting failure must not change the response the person sees.
  }
}
