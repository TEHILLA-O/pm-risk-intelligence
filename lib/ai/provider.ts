import { fetchOutbound } from "@/lib/http/outbound";
import { identifyWithRules } from "@/lib/analysis/identify";
import { analysisSchema, parseModelJson, type AnalysisPayload } from "@/lib/analysis/schema";
import { stripHyphens } from "@/lib/format";
import { asScore, type Candidate, type ModelId, type Project, type ProjectUpdate } from "@/lib/types";
import { buildPrompt, SYSTEM_PROMPT } from "@/lib/ai/prompt";

export type AnalysisResult = {
  model: ModelId;
  usedFallback: boolean;
  candidates: Candidate[];
};

type ChatBody = {
  model: string;
  temperature: number;
  messages: { role: "system" | "user"; content: string }[];
  response_format: { type: "json_object" };
};

async function postJson(url: string, init: RequestInit): Promise<unknown> {
  const response = await fetchOutbound(url, init, { timeoutMs: 20_000, retries: 2 });
  if (!response.ok) {
    throw new Error(`Model request failed (${response.status}).`);
  }
  return response.json();
}

function textFromChat(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const choices = (payload as { choices?: { message?: { content?: unknown } }[] }).choices;
  const content = choices?.[0]?.message?.content;
  return typeof content === "string" ? content : "";
}

function textFromGemini(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const parts = (
    payload as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    }
  ).candidates?.[0]?.content?.parts;
  return parts?.map((part) => part.text ?? "").join("") ?? "";
}

function sanitize(candidates: AnalysisPayload["risks"]): Candidate[] {
  return candidates.map((candidate) => {
    const next: Candidate = {
      projectId: candidate.projectId,
      title: stripHyphens(candidate.title),
      summary: stripHyphens(candidate.summary),
      category: candidate.category,
      probability: asScore(candidate.probability),
      impact: asScore(candidate.impact),
      owner: stripHyphens(candidate.owner),
      reviewInDays: candidate.reviewInDays,
      confidence: candidate.confidence,
      evidenceUpdateIds: candidate.evidenceUpdateIds,
      triggers: candidate.triggers.map((trigger) => ({
        condition: stripHyphens(trigger.condition),
        threshold: stripHyphens(trigger.threshold),
      })),
      mitigations: candidate.mitigations.map((item) => ({
        action: stripHyphens(item.action),
        owner: stripHyphens(item.owner),
        effort: item.effort,
      })),
    };
    return next;
  });
}

async function completeOpenAICompatible(url: string, apiKey: string, model: string, prompt: string): Promise<string> {
  const body: ChatBody = {
    model,
    temperature: 0.2,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_object" },
  };
  const payload = await postJson(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return textFromChat(payload);
}

async function completeGemini(apiKey: string, model: string, prompt: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const payload = await postJson(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
    }),
  });
  return textFromGemini(payload);
}

function candidatesFromText(text: string, knownProjects: Set<string>, knownUpdates: Set<string>): Candidate[] {
  const parsed = analysisSchema.parse(parseModelJson(text));
  return sanitize(parsed.risks).filter(
    (candidate) =>
      knownProjects.has(candidate.projectId) &&
      candidate.evidenceUpdateIds.some((id) => knownUpdates.has(id)),
  );
}

export function configuredModel(): ModelId {
  const forced = process.env.AI_PROVIDER?.toLowerCase();
  if (forced === "rules" || forced === "gemini" || forced === "groq" || forced === "openai") {
    if (forced === "gemini" && !process.env.GEMINI_API_KEY) return "rules";
    if (forced === "groq" && !process.env.GROQ_API_KEY) return "rules";
    if (forced === "openai" && !process.env.OPENAI_API_KEY) return "rules";
    return forced;
  }
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.GROQ_API_KEY) return "groq";
  if (process.env.OPENAI_API_KEY) return "openai";
  return "rules";
}

export async function analyzeUpdates(projects: Project[], updates: ProjectUpdate[]): Promise<AnalysisResult> {
  const rules = identifyWithRules(updates, projects);
  const model = configuredModel();
  if (model === "rules" || updates.length === 0) {
    return { model: "rules", usedFallback: false, candidates: rules };
  }

  const prompt = buildPrompt(projects, updates);
  const knownProjects = new Set(projects.map((project) => project.id));
  const knownUpdates = new Set(updates.map((update) => update.id));

  try {
    const text =
      model === "gemini"
        ? await completeGemini(
            process.env.GEMINI_API_KEY ?? "",
            process.env.GEMINI_MODEL || "gemini-2.5-flash",
            prompt,
          )
        : model === "groq"
          ? await completeOpenAICompatible(
              "https://api.groq.com/openai/v1/chat/completions",
              process.env.GROQ_API_KEY ?? "",
              process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
              prompt,
            )
          : await completeOpenAICompatible(
              "https://api.openai.com/v1/chat/completions",
              process.env.OPENAI_API_KEY ?? "",
              process.env.OPENAI_MODEL || "gpt-4o-mini",
              prompt,
            );
    const candidates = candidatesFromText(text, knownProjects, knownUpdates);
    return { model, usedFallback: false, candidates };
  } catch {
    return { model: "rules", usedFallback: true, candidates: rules };
  }
}
