import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SECRET = /process\.env\.(ADMIN_PASSWORD|EDITOR_PASSWORD|AUTH_SECRET|API_KEY|DATABASE_URL|SENTRY_DSN|GEMINI_API_KEY|GROQ_API_KEY|OPENAI_API_KEY|GMAIL_ACCESS_TOKEN|SLACK_BOT_TOKEN|JIRA_API_TOKEN|MAKE_INBOUND_SECRET)/;

function clientFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...clientFiles(full));
    else if (/\.(tsx|ts)$/.test(entry.name)) {
      const text = readFileSync(full, "utf8");
      if (text.includes('"use client"') || text.includes("'use client'")) found.push(full);
    }
  }
  return found;
}

describe("client bundles", () => {
  it("does not read secrets from the browser", () => {
    const files = [...clientFiles(path.join(process.cwd(), "components")), ...clientFiles(path.join(process.cwd(), "app"))];
    const hits = files.filter((file) => SECRET.test(readFileSync(file, "utf8")));
    expect(hits).toEqual([]);
  });
});
