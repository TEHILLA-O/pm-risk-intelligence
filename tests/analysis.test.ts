import { describe, expect, it } from "vitest";
import { identifyWithRules, sameTheme } from "@/lib/analysis/identify";
import { buildHeatmap } from "@/lib/analysis/heatmap";
import { applyCandidates, runSentence } from "@/lib/analysis/register";
import { monitoringCoverage, severityFor } from "@/lib/analysis/score";
import { buildTrend } from "@/lib/analysis/trend";
import { analysisSchema, parseModelJson } from "@/lib/analysis/schema";
import type { Candidate, Project, ProjectUpdate, Risk, Score } from "@/lib/types";

const projects: Project[] = [
  { id: "prj_atlas", name: "Atlas passenger app", client: "Atlas Rail", lead: "Noor Elbaz", phase: "Pilot", health: "pressure" },
  { id: "prj_vesper", name: "Vesper booking", client: "Vesper Hotels", lead: "Ellis Ward", phase: "Build", health: "watch" },
];

function update(partial: Partial<ProjectUpdate> & Pick<ProjectUpdate, "id" | "title" | "body">): ProjectUpdate {
  return {
    projectId: "prj_atlas",
    source: "status_note",
    author: "Noor Elbaz",
    happenedAt: "2026-11-30T12:00:00.000Z",
    processed: false,
    ...partial,
  };
}

function candidate(partial: Partial<Candidate> = {}): Candidate {
  return {
    projectId: "prj_atlas",
    title: "Station pilot hardware slips another week",
    summary: "The pilot install is still blocked.",
    category: "schedule",
    probability: 4,
    impact: 4,
    triggers: [{ condition: "The hardware slips again", threshold: "Any further move" }],
    owner: "Noor Elbaz",
    reviewInDays: 7,
    mitigations: [{ action: "Ask for a written ship date", owner: "Noor Elbaz", effort: "small" }],
    evidenceUpdateIds: ["upd_1"],
    confidence: 0.8,
    ...partial,
  };
}

function risk(partial: Partial<Risk> = {}): Risk {
  return {
    id: "risk_hardware",
    projectId: "prj_atlas",
    title: "Station pilot hardware arrives late",
    summary: "Installers are booked and there is no second supplier.",
    category: "schedule",
    probability: 4,
    impact: 4,
    status: "active",
    owner: "Noor Elbaz",
    triggers: [{ id: "t1", condition: "The hardware slips again", threshold: "Any further move" }],
    reviewDate: "2026-12-06",
    openedAt: "2026-11-20T12:00:00.000Z",
    updatedAt: "2026-11-28T12:00:00.000Z",
    mitigations: [],
    signals: [{ updateId: "upd_old", excerpt: "First slip.", seenAt: "2026-11-20T12:00:00.000Z" }],
    history: [{ at: "2026-11-20T12:00:00.000Z", probability: 4, impact: 4, status: "active" }],
    ...partial,
  };
}

const now = new Date("2026-11-30T12:00:00.000Z");

describe("severity", () => {
  it("bands the five by five score", () => {
    expect(severityFor(1, 1)).toBe("low");
    expect(severityFor(2, 2)).toBe("low");
    expect(severityFor(1, 5)).toBe("medium");
    expect(severityFor(3, 3)).toBe("medium");
    expect(severityFor(2, 5)).toBe("high");
    expect(severityFor(4, 4)).toBe("high");
    expect(severityFor(4, 5)).toBe("critical");
    expect(severityFor(5, 5)).toBe("critical");
  });
});

describe("identification", () => {
  it("ignores a calm update, including words that only look like keywords", () => {
    const found = identifyWithRules(
      [
        update({
          id: "upd_ok",
          title: "Client demo of the transfer flow",
          body: "The client shared kind feedback later in the day. The prototype felt ready.",
        }),
      ],
      projects,
    );
    expect(found).toHaveLength(0);
  });

  it("scores a budget note and a stronger schedule note", () => {
    const found = identifyWithRules(
      [
        update({
          id: "upd_fee",
          projectId: "prj_vesper",
          title: "Payment fees no longer match the contract",
          body: "The invoice crossed the budget and finance has not agreed the new fees.",
        }),
        update({
          id: "upd_late",
          title: "Vendor is late for the milestone",
          body: "The vendor slipped the date and the milestone is now blocked.",
        }),
      ],
      projects,
    );
    const fee = found.find((item) => item.projectId === "prj_vesper");
    const late = found.find((item) => item.title.includes("Vendor"));
    expect(fee?.category).toBe("budget");
    expect(fee?.impact).toBe(4);
    expect(late?.category).toBe("schedule");
    expect(late?.summary.toLowerCase()).toContain("vendor");
    expect(late && late.probability * late.impact).toBeGreaterThanOrEqual(16);
  });

  it("folds two updates about the same theme and raises probability", () => {
    const found = identifyWithRules(
      [
        update({ id: "upd_a", title: "Station pilot hardware slips", body: "The hardware slipped a week." }),
        update({ id: "upd_b", title: "Station pilot hardware slips again", body: "Another slip on the same hardware." }),
      ],
      projects,
    );
    expect(found).toHaveLength(1);
    expect(found[0].evidenceUpdateIds).toEqual(["upd_a", "upd_b"]);
    expect(found[0].probability).toBe(5);
  });
});

describe("dedupe into the register", () => {
  it("merges a repeated signal instead of opening a twin", () => {
    const updates = [update({ id: "upd_1", title: "Station pilot hardware slips another week", body: "Still blocked." })];
    const result = applyCandidates([risk()], [candidate()], updates, new Map([["prj_atlas", "Noor Elbaz"]]), now);
    expect(result.created).toHaveLength(0);
    expect(result.merged).toEqual([{ riskId: "risk_hardware", updateIds: ["upd_1"] }]);
    const next = result.risks[0];
    expect(next.signals).toHaveLength(2);
    expect(next.probability).toBe(5);
    expect(next.impact).toBe(4);
  });

  it("keeps a higher existing score when the new signal is milder", () => {
    const result = applyCandidates(
      [risk({ probability: 5, impact: 5 })],
      [candidate({ probability: 2, impact: 2 })],
      [update({ id: "upd_1", title: "Station pilot hardware slips another week", body: "A minor note." })],
      new Map(),
      now,
    );
    expect(result.risks[0].probability).toBe(5);
    expect(result.risks[0].impact).toBe(5);
  });

  it("opens a new risk when the theme is different", () => {
    const result = applyCandidates(
      [risk()],
      [candidate({ title: "Payment fees no longer match the contract", summary: "Finance has not agreed the new fees.", category: "budget", projectId: "prj_vesper", evidenceUpdateIds: ["upd_fee"] })],
      [update({ id: "upd_fee", projectId: "prj_vesper", title: "Payment fees no longer match the contract", body: "Fees went up." })],
      new Map([["prj_vesper", "Ellis Ward"]]),
      now,
    );
    expect(result.created).toHaveLength(1);
    expect(result.created[0].projectId).toBe("prj_vesper");
    expect(result.created[0].status).toBe("emerging");
    expect(result.created[0].mitigations.length).toBeGreaterThan(0);
    expect(result.risks).toHaveLength(2);
  });

  it("does not merge into a mitigated risk", () => {
    const result = applyCandidates(
      [risk({ status: "mitigated" })],
      [candidate()],
      [update({ id: "upd_1", title: "Station pilot hardware slips another week", body: "Back again." })],
      new Map(),
      now,
    );
    expect(result.created).toHaveLength(1);
    expect(result.merged).toHaveLength(0);
  });

  it("reopens an accepted risk when the new score is severe", () => {
    const result = applyCandidates(
      [risk({ status: "accepted", probability: 2, impact: 2 })],
      [candidate({ probability: 4, impact: 5 })],
      [update({ id: "upd_1", title: "Station pilot hardware slips another week", body: "This is now a blocker." })],
      new Map(),
      now,
    );
    expect(result.merged).toHaveLength(1);
    expect(result.risks[0].status).toBe("emerging");
    expect(result.risks[0].probability).toBe(4);
    expect(result.risks[0].impact).toBe(5);
  });

  it("treats the same words on another project as a different risk", () => {
    expect(
      sameTheme(
        { projectId: "prj_atlas", title: "Station pilot hardware arrives late", summary: "Hardware", category: "schedule" },
        { projectId: "prj_vesper", title: "Station pilot hardware arrives late", summary: "Hardware", category: "schedule" },
      ),
    ).toBe(false);
  });
});

describe("heatmap and trend", () => {
  it("counts only risks still on the register", () => {
    const cells = buildHeatmap([
      risk(),
      risk({ id: "risk_b", probability: 4, impact: 4 }),
      risk({ id: "risk_c", status: "mitigated", probability: 4, impact: 4 }),
      risk({ id: "risk_d", probability: 1, impact: 1 }),
    ]);
    const hot = cells.find((cell) => cell.probability === 4 && cell.impact === 4);
    const cool = cells.find((cell) => cell.probability === 1 && cell.impact === 1);
    expect(cells).toHaveLength(25);
    expect(hot?.count).toBe(2);
    expect(cool?.count).toBe(1);
  });

  it("drops a risk from the open count after it is mitigated", () => {
    const points = buildTrend(
      [
        risk({
          id: "risk_a",
          openedAt: "2026-11-10T12:00:00.000Z",
          history: [
            { at: "2026-11-10T12:00:00.000Z", probability: 4, impact: 4, status: "active" },
            { at: "2026-11-24T12:00:00.000Z", probability: 2, impact: 2, status: "mitigated" },
          ],
        }),
        risk({
          id: "risk_b",
          openedAt: "2026-11-18T12:00:00.000Z",
          history: [{ at: "2026-11-18T12:00:00.000Z", probability: 3, impact: 3, status: "active" }],
        }),
      ],
      ["2026-11-16T12:00:00.000Z", "2026-11-23T12:00:00.000Z", "2026-11-30T12:00:00.000Z"],
    );
    expect(points.map((point) => point.open)).toEqual([1, 2, 1]);
    expect(points[2].average).toBe(9);
    expect(points[1].opened).toBe(1);
  });
});

describe("coverage and run copy", () => {
  it("counts a risk covered only when the review is still ahead", () => {
    const ratio = monitoringCoverage(
      [
        { owner: "Noor Elbaz", triggers: [{}], reviewDate: "2026-12-02", status: "active" },
        { owner: "Ellis Ward", triggers: [{}], reviewDate: "2026-11-29", status: "active" },
      ],
      "2026-11-30",
    );
    expect(ratio).toBe(0.5);
  });

  it("describes an empty run and a mixed run", () => {
    expect(runSentence({ updatesConsidered: 0, created: 0, merged: 0 })).toMatch(/unchanged/);
    expect(runSentence({ updatesConsidered: 2, created: 1, merged: 1 })).toBe(
      "Reviewed 2 updates. Opened 1 risk. Updated 1 existing risk with a repeated signal.",
    );
  });
});

describe("model json", () => {
  it("parses fenced json and rejects a broken shape", () => {
    const parsed = parseModelJson('```json\n{"risks":[]}\n```');
    expect(analysisSchema.parse(parsed)).toEqual({ risks: [] });
    expect(() => parseModelJson("no object here")).toThrow();
    const bad = analysisSchema.safeParse({
      risks: [{ title: "x", probability: 9, impact: 1, projectId: "p", summary: "s", category: "schedule", triggers: [], owner: "A", reviewInDays: 3, mitigations: [], evidenceUpdateIds: [], confidence: 2 }],
    });
    expect(bad.success).toBe(false);
  });
});

void (0 as unknown as Score);
