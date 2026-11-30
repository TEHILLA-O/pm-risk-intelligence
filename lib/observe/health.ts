import { makeMode } from "@/lib/adapters/make";
import { gmailConfigured, slackConfigured } from "@/lib/adapters/messages";
import { notionMode } from "@/lib/adapters/notion";
import { sheetsMode } from "@/lib/adapters/sheets";
import { ticketsMode } from "@/lib/adapters/tickets";
import { configuredModel } from "@/lib/ai/provider";
import { authConfigured, apiKeyConfigured } from "@/lib/auth/passwords";
import { sentryConfigured } from "@/lib/observe/sentry";
import { databaseUrl } from "@/lib/store/postgres";

export type Mode = "live" | "demo";

export type HealthReport = {
  ok: boolean;
  persistence: "postgres" | "memory";
  auth: "password" | "demo";
  apiKey: "required" | "unset";
  sentry: "configured" | "unset";
  counts: { projects: number; risks: number; updates: number };
  integrations: Record<string, { mode: Mode }>;
  error?: string;
};

export function buildHealth(counts: { projects: number; risks: number; updates: number }): HealthReport {
  const model = configuredModel();
  return {
    ok: true,
    persistence: databaseUrl() ? "postgres" : "memory",
    auth: authConfigured() ? "password" : "demo",
    apiKey: apiKeyConfigured() ? "required" : "unset",
    sentry: sentryConfigured() ? "configured" : "unset",
    counts,
    integrations: {
      model: { mode: model === "rules" ? "demo" : "live" },
      sheets: { mode: sheetsMode() === "live" ? "live" : "demo" },
      notion: { mode: notionMode() === "live" ? "live" : "demo" },
      tickets: { mode: ticketsMode() === "live" ? "live" : "demo" },
      slack: { mode: slackConfigured() ? "live" : "demo" },
      email: { mode: gmailConfigured() ? "live" : "demo" },
      make: { mode: makeMode() === "live" ? "live" : "demo" },
    },
  };
}
