import { describe, expect, it } from "vitest";
import { PLAYBOOK, RULES } from "@/lib/analysis/playbooks";
import { containsHyphen } from "@/lib/format";
import { CATEGORY_LABEL, COPY, EFFORT_LABEL, HEALTH_LABEL, SEVERITY_LABEL, SOURCE_LABEL, STATUS_LABEL } from "@/lib/labels";
import { buildSeed } from "@/lib/store/seed";

const SKIP_KEYS = new Set([
  "id",
  "projectId",
  "updateId",
  "riskId",
  "externalRef",
  "happenedAt",
  "openedAt",
  "updatedAt",
  "seenAt",
  "createdAt",
  "at",
  "reviewDate",
  "weekEnd",
]);

function walk(value: unknown, path: string, hits: string[]) {
  if (typeof value === "string") {
    if (containsHyphen(value)) hits.push(`${path}: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`, hits));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (SKIP_KEYS.has(key)) continue;
      walk(child, `${path}.${key}`, hits);
    }
  }
}

describe("user facing copy", () => {
  it("keeps hyphens out of the studio, the playbook, and the interface labels", () => {
    const hits: string[] = [];
    walk(buildSeed(new Date("2026-11-30T12:00:00.000Z")), "seed", hits);
    walk(COPY, "copy", hits);
    walk(RULES, "rules", hits);
    walk(PLAYBOOK, "playbook", hits);
    walk({ CATEGORY_LABEL, STATUS_LABEL, SEVERITY_LABEL, SOURCE_LABEL, EFFORT_LABEL, HEALTH_LABEL }, "labels", hits);
    expect(hits).toEqual([]);
  });
});
