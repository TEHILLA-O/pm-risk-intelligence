import { buildHeatmap } from "@/lib/analysis/heatmap";
import { buildTrend, trendWeekEnds } from "@/lib/analysis/trend";
import {
  approveDraft,
  createDraft,
  dispatchQueued,
  getStore,
  ingestMake,
  patchRisk,
  runAnalysis,
  syncNotion,
  syncSheets,
  syncTickets,
  addUpdate,
} from "@/lib/store/store";
import { SOURCES, STATUSES, type RiskStatus, type UpdateSource } from "@/lib/types";

export const dynamic = "force-dynamic";

const tools = [
  { name: "list_projects", description: "List studio projects and how many open risks each one carries." },
  { name: "list_updates", description: "List project updates. Optional projectId and source." },
  { name: "ingest_update", description: "Add a project update. Requires projectId, title, body, and author." },
  { name: "run_analysis", description: "Run identification, scoring, dedupe, and mitigation on updates that have not been reviewed." },
  { name: "list_risks", description: "List the risk register. Optional projectId and status." },
  { name: "get_risk", description: "Read one risk, including signals, triggers, and mitigations." },
  { name: "update_risk", description: "Change owner, status, scores, review date, or a mitigation on a risk." },
  { name: "get_heatmap", description: "Return the five by five probability and impact matrix." },
  { name: "get_trend", description: "Return eight weeks of open risk counts and average score." },
  { name: "list_mitigations", description: "List mitigation actions across the register." },
  { name: "create_draft", description: "Create a Slack or email draft. Nothing is sent." },
  { name: "approve_draft", description: "Approve a draft. Sends only when that channel is connected." },
  { name: "sync_source", description: "Pull Google Sheets, Notion, or tickets. Pass source: sheets, notion, or tickets." },
  { name: "dispatch_make", description: "Deliver queued Make events. Mock mode records them locally." },
];

export function GET() {
  return Response.json({
    name: "marlow-risk",
    protocol: "2024-11-05",
    tools,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: { name?: string; arguments?: Record<string, unknown> };
  } | null;
  if (!body || body.jsonrpc !== "2.0" || !body.method) {
    return rpc(body?.id ?? null, undefined, { code: -32600, message: "Invalid request." });
  }
  if (body.method === "initialize") {
    return rpc(body.id ?? null, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "marlow-risk", version: "1.0.0" },
    });
  }
  if (body.method === "ping") return rpc(body.id ?? null, {});
  if (body.method === "tools/list") {
    return rpc(body.id ?? null, {
      tools: tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: { type: "object", additionalProperties: true },
      })),
    });
  }
  if (body.method === "tools/call") {
    try {
      const text = await callTool(body.params?.name ?? "", body.params?.arguments ?? {});
      return rpc(body.id ?? null, { content: [{ type: "text", text }], isError: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The tool failed.";
      return rpc(body.id ?? null, { content: [{ type: "text", text: message }], isError: true });
    }
  }
  return rpc(body.id ?? null, undefined, { code: -32601, message: "Method not found." });
}

async function callTool(name: string, args: Record<string, unknown>): Promise<string> {
  const store = getStore();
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
        addUpdate({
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
      const risk = patchRisk(requiredString(args.riskId, "riskId"), {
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
      const draft = createDraft(requiredString(args.riskId, "riskId"), channel);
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
  if (typeof value !== "string" || value.trim().length === 0) throw new Error(`${name} is required.`);
  return value.trim();
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function optionalScore(value: unknown): 1 | 2 | 3 | 4 | 5 | undefined {
  if (value === 1 || value === 2 || value === 3 || value === 4 || value === 5) return value;
  return undefined;
}
