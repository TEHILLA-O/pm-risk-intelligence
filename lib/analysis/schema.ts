import { z } from "zod";
import { CATEGORIES, EFFORTS } from "@/lib/types";

export const candidateSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(3).max(140),
  summary: z.string().min(3).max(800),
  category: z.enum(CATEGORIES),
  probability: z.number().int().min(1).max(5),
  impact: z.number().int().min(1).max(5),
  triggers: z
    .array(
      z.object({
        condition: z.string().min(3).max(180),
        threshold: z.string().min(3).max(180),
      }),
    )
    .min(1)
    .max(4),
  owner: z.string().min(2).max(80),
  reviewInDays: z.number().int().min(1).max(60),
  mitigations: z
    .array(
      z.object({
        action: z.string().min(3).max(240),
        owner: z.string().min(2).max(80),
        effort: z.enum(EFFORTS),
      }),
    )
    .min(1)
    .max(4),
  evidenceUpdateIds: z.array(z.string().min(1)).min(1),
  confidence: z.number().min(0).max(1),
});

export const analysisSchema = z.object({
  risks: z.array(candidateSchema).max(12),
});

export type AnalysisPayload = z.infer<typeof analysisSchema>;

export function parseModelJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Model response did not contain JSON.");
  }
  return JSON.parse(trimmed.slice(start, end + 1));
}
