import { accessFromRequest, denialMessage } from "@/lib/auth/access";
import { buildHeatmap } from "@/lib/analysis/heatmap";
import { buildTrend, trendWeekEnds } from "@/lib/analysis/trend";
import { api } from "@/lib/http/api";
import { readJson } from "@/lib/http/read";
import { mcpRequestSchema } from "@/lib/http/schemas";
import {
  addUpdate,
  approveDraft,
  createDraft,
  dispatchQueued,
  getStore,
  patchRisk,
  runAnalysis,
  syncNotion,
  syncSheets,
  syncTickets,
} from "@/lib/store/store";
import { SOURCES, STATUSES, type RiskStatus, type Score, type UpdateSource } from "@/lib/types";

export const dynamic = "force-dynamic";

const tools = [
  { name: "list_projects", description: "List studio projects and how many open risks each one carries.", write: null },
  { name: "list_updates", description: "List project updates. Optional projectId and source.", write: null },
  { name: "ingest_update", description: "Add a project update. Requires projectId, title, body, and author.", write: "editor" as const },
  { name: "run_analysis", description: "Run identification, scoring, dedupe, and mitigation on updates that have not been reviewed.", write: "editor" as const },
  { name: "list_risks", description: "List the risk register. Optional projectId and status.", write: null },
  { name: "get_risk", description: "Read one risk, including signals, triggers, and mitigations.", write: null },
  { name: "update_risk", description: "Change owner, status, scores, review date, or a mitigation on a risk.", write: "editor" as const },
  { name: "get_heatmap", description: "Return the five by five probability and impact matrix.", write: null },
  { name: "get_trend", description: "Return eight weeks of open risk counts and average score.", write: null },
  { name: "list_mitigations", description: "List mitigation actions across the register.", write: null },
  { name: "create_draft", description: "Create a Slack or email draft. Nothing is sent.", write: "editor" as const },
  { name: "approve_draft", description: "Approve a draft. Sends only when that channel is connected.", write: "admin" as const },
  { name: "sync_source", description: "Pull Google Sheets, Notion, or tickets. Pass source: sheets, notion, or tickets.", write: "editor" as const },
  { name: "dispatch_make", description: "Deliver queued Make events. Mock mode records them locally.", write: "admin" as const },
];

export const GET = api(async () => {
  return Response.json({
    name: "marlow-risk",
    protocol: "2024-11-05",
    tools: tools.map(({ name, description }) => ({ name, description })),
  });
}, "mcp");

export const POST = api(async (request) => {
  const body = await readJson(request, mcpRequestSchema);
  if (!body.ok) return rpc(null, undefined, { code: -32600, message: "Invalid request." });
  const id = body.data.id ?? null;
  if (body.data.method === "initialize") {
    return rpc(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "marlow-risk", version: "1.0.0" },
    });
  }
  if (body.data.method === "ping") return rpc(id, {});
  if (body.data.method === "tools/list") {
    return rpc(id, {
      tools: tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: { type: "object", additionalProperties: true },
      })),
    });
  }
  if (body.data.method === "tools/call") {
    try {
      const text = await callTool(request, body.data.params?.name ?? "", body.data.params?.arguments ?? {});
      return rpc(id, { content: [{ type: "text", text }], isError: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The tool failed.";
      return rpc(id, { content: [{ type: "text", text: message }], isError: true });
    }
  }
  return rpc(id, undefined, { code: -32601, message: "Method not found." });
}, "mcp");

async function callTool(request: Request, name: string, args: Record<string, unknown>): Promise<string> {
  const tool = tools.find((item) => item.name === name);
  if (!tool) throw new Error("Unknown tool.");
  if (tool.write) {
    const access = await accessFromRequest(request);
    const denied = denialMessage(access, tool.write);
    if (denied) throw new Error(denied);
  }
  const store = await getStore();
  switch (name) {
    case "list_projects":
      return JSON.stringify(store.projects);
    case "list_updates":
      return JSON.stringify(
        store.updates.filter((update) => {
          if (typeof args.projectId === "string" && update.projectId !== args.projectId) return false;
          if (typeof args.source === "string" && update.source !== args.source) return false;
          return true;
        }),
      );
    case "ingest_update": {
      const projectId = requiredString(args.projectId, "projectId");
      if (!store.projects.some((project) => project.id === projectId)) throw new Error("That project is not in the studio.");
      const source = typeof args.source === "string" && (SOURCES as readonly string[]).includes(args.source) ? (args.source as UpdateSource) : "manual";
      return JSON.stringify(
        await addUpdate({
          projectId,
          source,
          title: requiredString(args.title, "title"),
          body: requiredString(args.body, "body"),
          author: requiredString(args.author, "author"),
        }),
      );
    }
    case "run_analysis":
      return JSON.stringify(await runAnalysis({ projectId: optionalString(args.projectId) }));
    case "list_risks":
      return JSON.stringify(
        store.risks.filter((risk) => {
          if (typeof args.projectId === "string" && risk.projectId !== args.projectId) return false;
          if (typeof args.status === "string" && (STATUSES as readonly string[]).includes(args.status) && risk.status !== args.status) return false;
          return true;
        }),
      );
    case "get_risk": {
      const risk = store.risks.find((entry) => entry.id === requiredString(args.riskId, "riskId"));
      if (!risk) throw new Error("That risk is not in the register.");
      return JSON.stringify(risk);
    }
    case "update_risk": {
      const status = optionalString(args.status);
      const risk = await patchRisk(requiredString(args.riskId, "riskId"), {
        owner: optionalString(args.owner),
        status: status && (STATUSES as readonly string[]).includes(status) ? (status as RiskStatus) : undefined,
        reviewDate: optionalString(args.reviewDate),
        probability: optionalScore(args.probability),
        impact: optionalScore(args.impact),
        mitigationId: optionalString(args.mitigationId),
        mitigationStatus:
          args.mitigationStatus === "proposed" || args.mitigationStatus === "accepted" || args.mitigationStatus === "done"
            ? args.mitigationStatus
            : undefined,
      });
      if (!risk) throw new Error("That risk is not in the register.");
      return JSON.stringify(risk);
    }
    case "get_heatmap":
      return JSON.stringify(buildHeatmap(store.risks.filter((risk) => !args.projectId || risk.projectId === args.projectId)));
    case "get_trend":
      return JSON.stringify(buildTrend(store.risks.filter((risk) => !args.projectId || risk.projectId === args.projectId), trendWeekEnds(new Date())));
    case "list_mitigations":
      return JSON.stringify(store.risks.flatMap((risk) => risk.mitigations.map((item) => ({ ...item, riskId: risk.id, title: risk.title }))));
    case "create_draft": {
      const channel = args.channel === "email" ? "email" : args.channel === "slack" ? "slack" : null;
      if (!channel) throw new Error("Channel must be slack or email.");
      const draft = await createDraft(requiredString(args.riskId, "riskId"), channel);
      if (!draft) throw new Error("That risk is not in the register.");
      return JSON.stringify(draft);
    }
    case "approve_draft": {
      const draft = await approveDraft(requiredString(args.draftId, "draftId"));
      if (!draft) throw new Error("That draft is not in the queue.");
      return JSON.stringify(draft);
    }
    case "sync_source": {
      const source = optionalString(args.source);
      if (source === "notion") return JSON.stringify(await syncNotion());
      if (source === "tickets") return JSON.stringify(await syncTickets());
      return JSON.stringify(await syncSheets());
    }
    case "dispatch_make":
      return JSON.stringify(await dispatchQueued());
    default:
      throw new Error("Unknown tool.");
  }
}

function rpc(id: string | number | null, result?: unknown, error?: { code: number; message: string }) {
  if (error) return Response.json({ jsonrpc: "2.0", id, error });
  return Response.json({ jsonrpc: "2.0", id, result });
}

function requiredString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > 4000) throw new Error(`${name} is required.`);
  return value.trim();
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 4000) : undefined;
}

function optionalScore(value: unknown): Score | undefined {
  if (value === 1 || value === 2 || value === 3 || value === 4 || value === 5) return value;
  return undefined;
}
