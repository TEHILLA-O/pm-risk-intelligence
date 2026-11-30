import { afterAll, describe, expect, it } from "vitest";
import { buildSeed } from "@/lib/store/seed";
import { migrate } from "@/lib/store/migrate";
import { closePool, databaseUrl, loadSnapshot, saveSnapshot } from "@/lib/store/postgres";
import { addUpdate } from "@/lib/store/store";

const suite = databaseUrl() ? describe : describe.skip;

suite("postgres", () => {
  afterAll(async () => {
    await closePool();
  });

  it("keeps the register after the connection is closed", async () => {
    await migrate();
    const { getPool } = await import("@/lib/store/postgres");
    await getPool().query("TRUNCATE TABLE audit_log, drafts, outbox, updates, risks, runs, projects, app_state CASCADE");
    const seed = buildSeed(new Date("2026-11-30T12:00:00.000Z"));
    await saveSnapshot({ ...seed, flags: { sheets: false, notion: false, tickets: false }, seq: 100 });
    await closePool();
    const loaded = await loadSnapshot();
    expect(loaded.projects).toHaveLength(8);
    expect(loaded.risks).toHaveLength(seed.risks.length);
    expect(loaded.risks.find((risk) => risk.id === "risk_hardware")?.signals.length).toBeGreaterThan(1);
    const created = await addUpdate({
      projectId: loaded.projects[0].id,
      source: "manual",
      title: "Cold start note",
      body: "This must still be here after a new connection.",
      author: "Priya Raman",
    });
    await closePool();
    const again = await loadSnapshot();
    expect(again.updates.some((update) => update.id === created.id && update.title === "Cold start note")).toBe(true);
  });
});
