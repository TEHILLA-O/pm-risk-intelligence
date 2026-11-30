import { z } from "zod";
import { makeInboundSchema } from "@/lib/adapters/make";
import { SEVERITIES, SOURCES, STATUSES } from "@/lib/types";

const score = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);

export const updateBodySchema = z.object({
  projectId: z.string().min(1).max(80),
  title: z.string().min(3).max(180),
  body: z.string().min(3).max(4000),
  author: z.string().min(2).max(80),
  source: z.enum(SOURCES).optional(),
});

export const analyzeBodySchema = z.object({
  projectId: z.string().min(1).max(80).optional(),
});

export const riskPatchSchema = z
  .object({
    owner: z.string().min(2).max(80).optional(),
    status: z.enum(STATUSES).optional(),
    reviewDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    probability: score.optional(),
    impact: score.optional(),
    mitigationId: z.string().min(1).max(80).optional(),
    mitigationStatus: z.enum(["proposed", "accepted", "done"]).optional(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), { message: "empty" });

export const draftBodySchema = z.object({
  riskId: z.string().min(1).max(80),
  channel: z.enum(["slack", "email"]),
});

export const loginBodySchema = z.object({
  password: z.string().min(1).max(200),
});

export const idSchema = z.string().regex(/^[A-Za-z0-9_]+$/).max(80);

export const projectQuerySchema = z.object({
  project: z.string().min(1).max(80).optional(),
});

export const updateQuerySchema = z.object({
  project: z.string().min(1).max(80).optional(),
  source: z.enum(SOURCES).optional(),
});

export const riskQuerySchema = z.object({
  project: z.string().min(1).max(80).optional(),
  status: z.enum(STATUSES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  probability: z.coerce.number().int().min(1).max(5).optional(),
  impact: z.coerce.number().int().min(1).max(5).optional(),
});

export const makeBodySchema = makeInboundSchema;

export const mcpRequestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string().min(1).max(80),
  params: z
    .object({
      name: z.string().max(80).optional(),
      arguments: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
});
