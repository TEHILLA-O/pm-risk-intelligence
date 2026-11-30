import { describe, expect, it } from "vitest";
import { corsFor } from "@/lib/http/cors";
import { securityHeaders } from "@/lib/http/headers";
import { fetchOutbound } from "@/lib/http/outbound";
import { hitLimit, resetLimits } from "@/lib/http/rate-limit";
import { readJson } from "@/lib/http/read";
import { loginBodySchema, updateBodySchema } from "@/lib/http/schemas";
import { buildHealth } from "@/lib/observe/health";
import { parseDsn } from "@/lib/observe/sentry";
import { addUpdateOn } from "@/lib/store/store";
import { freshMemory } from "@/lib/store/memory";

describe("validation", () => {
  it("rejects a short update and an empty password", async () => {
    expect(updateBodySchema.safeParse({ projectId: "prj", title: "Hi", body: "No", author: "A" }).success).toBe(false);
    expect(loginBodySchema.safeParse({ password: "" }).success).toBe(false);
    const request = new Request("http://localhost/api/updates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ projectId: "prj_northwind", title: "A real title", body: "A real note.", author: "Ada" }),
    });
    const parsed = await readJson(request, updateBodySchema);
    expect(parsed.ok).toBe(true);
    const upload = new Request("http://localhost/api/updates", {
      method: "POST",
      headers: { "content-type": "multipart/form-data; boundary=x" },
      body: "nope",
    });
    const rejected = await readJson(upload, updateBodySchema);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.response.status).toBe(415);
  });
});

describe("limits and cors", () => {
  it("blocks a burst and a foreign origin", () => {
    resetLimits();
    expect(hitLimit("ip", 2, 10_000, 0).ok).toBe(true);
    expect(hitLimit("ip", 2, 10_000, 1).ok).toBe(true);
    const blocked = hitLimit("ip", 2, 10_000, 2);
    expect(blocked.ok).toBe(false);
    const same = corsFor(new Request("http://localhost:3000/api/risks", { headers: { origin: "http://localhost:3000" } }));
    expect(same.blocked).toBe(false);
    const foreign = corsFor(new Request("http://localhost:3000/api/risks", { headers: { origin: "https://evil.example" } }));
    expect(foreign.blocked).toBe(true);
    process.env.CORS_ORIGINS = "https://studio.example";
    const listed = corsFor(new Request("http://localhost:3000/api/risks", { headers: { origin: "https://studio.example" } }));
    expect(listed.blocked).toBe(false);
    delete process.env.CORS_ORIGINS;
  });
});

describe("headers and outbound calls", () => {
  it("locks framing and retries a failed call", async () => {
    const headers = securityHeaders(true).map((item) => item.value).join(" ");
    expect(headers).toContain("frame-ancestors 'none'");
    expect(headers).not.toContain("connect-src *");
    let calls = 0;
    const original = globalThis.fetch;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) return new Response("busy", { status: 503 });
      return new Response("ok", { status: 200 });
    }) as typeof fetch;
    try {
      const response = await fetchOutbound("https://example.com/resource?key=secret", {}, { retries: 1, wait: async () => undefined });
      expect(response.status).toBe(200);
      expect(calls).toBe(2);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe("memory store", () => {
  it("folds a repeated external reference into the existing update", () => {
    const store = freshMemory(new Date("2026-11-30T12:00:00.000Z"));
    const first = addUpdateOn(store, {
      projectId: store.projects[0].id,
      source: "manual",
      title: "Roster export failed again",
      body: "The Monday file was empty.",
      author: "Priya Raman",
      externalRef: "sheet:once",
    });
    const second = addUpdateOn(store, {
      projectId: store.projects[0].id,
      source: "manual",
      title: "Roster export failed again",
      body: "The Monday file was empty.",
      author: "Priya Raman",
      externalRef: "sheet:once",
    });
    expect(second.created).toBe(false);
    expect(second.update.id).toBe(first.update.id);
  });
});

describe("health", () => {
  it("reports live or demo without copying secrets", () => {
    const saved = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "super-secret-gemini";
    const report = buildHealth({ projects: 2, risks: 3, updates: 4 });
    expect(JSON.stringify(report)).not.toContain("super-secret-gemini");
    expect(report.integrations.model.mode).toBe("live");
    expect(report.ok).toBe(true);
    if (saved === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = saved;
  });
});

describe("sentry", () => {
  it("reads a DSN without keeping it in the report shape", () => {
    expect(parseDsn("https://public-key@o123.ingest.sentry.io/456")?.project).toBe("456");
    expect(parseDsn("not a dsn")).toBeNull();
  });
});
