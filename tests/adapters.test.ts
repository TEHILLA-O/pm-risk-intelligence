import { describe, expect, it } from "vitest";
import { makeInboundSchema, resolveProjectId } from "@/lib/adapters/make";
import { notionPagesToUpdates } from "@/lib/adapters/notion";
import { parseSheetValues, sheetRowsToUpdates } from "@/lib/adapters/sheets";
import { ticketsToUpdates } from "@/lib/adapters/tickets";
import { buildSeed } from "@/lib/store/seed";
import type { Project } from "@/lib/types";

const projects: Project[] = [
  { id: "prj_northwind", name: "Northwind portal", client: "Northwind Health", lead: "Priya Raman", phase: "Rollout", health: "watch" },
];

describe("sheets", () => {
  it("skips a header and rows that have no project", () => {
    const rows = parseSheetValues([
      ["Project", "Date", "Author", "Title", "Body", "Ticket"],
      ["Northwind portal", "2026-11-30", "Priya Raman", "Roster export failed", "The Monday export failed again.", ""],
      ["", "", "", "Missing project", "Nothing to attach.", ""],
    ]);
    expect(rows).toHaveLength(1);
    const updates = sheetRowsToUpdates(rows, projects, new Date("2026-11-30T12:00:00.000Z"), (index) => `upd_${index}`);
    expect(updates[0].projectId).toBe("prj_northwind");
    expect(updates[0].source).toBe("google_sheets");
    expect(updates[0].processed).toBe(false);
  });
});

describe("notion and tickets", () => {
  it("maps a notion page and a ticket onto the studio project", () => {
    const notion = notionPagesToUpdates(
      [
        {
          id: "page_1",
          properties: {
            Name: { title: [{ plain_text: "Consent is still with counsel" }] },
            Notes: { rich_text: [{ plain_text: "Legal has not replied." }] },
            Project: { select: { name: "Northwind portal" } },
            Author: { rich_text: [{ plain_text: "Priya Raman" }] },
          },
        },
      ],
      projects,
      new Date("2026-11-30T12:00:00.000Z"),
      () => "upd_notion",
    );
    const tickets = ticketsToUpdates(
      [
        {
          key: "NORTH 12",
          project: "Northwind portal",
          summary: "Roster job failed",
          description: "The export failed before open.",
          reporter: "Priya Raman",
          updated: "2026-11-30T12:00:00.000Z",
        },
      ],
      projects,
      () => "upd_ticket",
    );
    expect(notion[0].externalRef).toBe("notion:page_1");
    expect(tickets[0].ticketKey).toBe("NORTH 12");
    expect(tickets[0].source).toBe("ticket");
  });
});

describe("make inbound", () => {
  it("accepts a project name and rejects a payload with no title", () => {
    const parsed = makeInboundSchema.parse({
      project: "Northwind portal",
      title: "Roster export failed again",
      body: "The Monday file was empty.",
    });
    expect(resolveProjectId(parsed, projects)).toBe("prj_northwind");
    expect(makeInboundSchema.safeParse({ title: "Hi", body: "No" }).success).toBe(false);
  });
});

describe("seeded studio", () => {
  it("ships eight projects, repeated signals, and two updates still waiting", () => {
    const seed = buildSeed(new Date("2026-11-30T12:00:00.000Z"));
    expect(seed.projects).toHaveLength(8);
    expect(seed.updates.filter((update) => !update.processed)).toHaveLength(2);
    const hardware = seed.risks.find((item) => item.id === "risk_hardware");
    const sandbox = seed.risks.find((item) => item.id === "risk_sandbox");
    expect(hardware?.signals.length).toBeGreaterThan(1);
    expect(sandbox?.signals.length).toBeGreaterThan(1);
    const open = seed.risks.filter((item) => item.status === "emerging" || item.status === "active" || item.status === "mitigating");
    expect(open).toHaveLength(12);
    expect(seed.risks.filter((item) => item.status === "mitigated")).toHaveLength(3);
  });
});
