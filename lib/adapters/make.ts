import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { fetchOutbound } from "@/lib/http/outbound";
import type { MakeOutboxItem, Project } from "@/lib/types";

export const makeInboundSchema = z.object({
  projectId: z.string().min(1).optional(),
  project: z.string().min(1).optional(),
  title: z.string().min(3).max(180),
  body: z.string().min(3).max(4000),
  author: z.string().min(2).max(80).optional(),
  happenedAt: z.string().optional(),
  analyze: z.boolean().optional(),
  externalRef: z.string().max(120).optional(),
});

export type MakeInbound = z.infer<typeof makeInboundSchema>;

export function resolveProjectId(input: MakeInbound, projects: Project[]): string | undefined {
  if (input.projectId && projects.some((project) => project.id === input.projectId)) return input.projectId;
  if (!input.project) return undefined;
  const needle = input.project.trim().toLowerCase();
  const match = projects.find(
    (project) => project.name.toLowerCase() === needle || project.client.toLowerCase() === needle,
  );
  return match?.id;
}

export function makeMode(): "live" | "mock" {
  return process.env.MAKE_WEBHOOK_URL ? "live" : "mock";
}

export async function dispatchMake(item: MakeOutboxItem): Promise<{ status: MakeOutboxItem["status"]; detail: string }> {
  const url = process.env.MAKE_WEBHOOK_URL;
  if (!url) {
    return { status: "mock", detail: "Recorded in the mock outbox. Set MAKE_WEBHOOK_URL to deliver it." };
  }
  try {
    const response = await fetchOutbound(
      url,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          event: item.event,
          sentAt: new Date().toISOString(),
          ...item.payload,
        }),
      },
      { timeoutMs: 12_000, retries: 1 },
    );
    if (!response.ok) {
      return { status: "failed", detail: `Make responded with ${response.status}.` };
    }
    return { status: "sent", detail: "Delivered to the Make webhook." };
  } catch {
    return { status: "failed", detail: "The Make webhook could not be reached." };
  }
}

export function inboundAuthorized(header: string | null): boolean {
  const secret = process.env.MAKE_INBOUND_SECRET;
  if (!secret) return true;
  if (!header) return false;
  const left = createHash("sha256").update(header).digest();
  const right = createHash("sha256").update(secret).digest();
  return timingSafeEqual(left, right);
}
